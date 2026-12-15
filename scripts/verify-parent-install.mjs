#!/usr/bin/env node
/**
 * End-to-end installability check for the parent repo:
 *   1. build + pack every workspace package
 *   2. npm install the tarballs in a throw-away project (file: specs)
 *   3. run scripts/parent-consumer-smoke.mjs from that project
 *
 * This is evidence of installability, not of a real parent-repo integration:
 * /agente is never modified.
 */
import { createHash } from "node:crypto";
import { verifyBrandingArtifacts } from "./verify-parent-artifacts.mjs";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(root, "artifacts", "parent-install");
const consumerDir = join(root, "artifacts", "parent-verify");

const git = args => execFileSync("git",args,{cwd:root,encoding:"utf8"}).trim();
const sourceCommit = git(["rev-parse","HEAD"]);
if (git(["status","--porcelain","--untracked-files=normal"])) throw Error("BRANDING_SOURCE_NOT_CLEAN");
console.log("[verify:parent] packing");
execFileSync(process.execPath, [join(root, "scripts", "pack-parent.mjs")], { cwd: root, stdio: "inherit" });

const manifestDigest = createHash("sha256").update(readFileSync(join(outDir, "parent-install.json"))).digest("hex");
const snapshot = verifyBrandingArtifacts(outDir, manifestDigest);
rmSync(consumerDir, { recursive: true, force: true });
mkdirSync(consumerDir, { recursive: true });

const dependencies = Object.fromEntries(
  snapshot.packages.map((entry) => [entry.name, `file:${join(outDir, entry.tarball)}`]),
);
writeFileSync(
  join(consumerDir, "package.json"),
  `${JSON.stringify(
    {
      name: "agntia-branding-parent-consumer",
      version: "0.0.0",
      private: true,
      type: "module",
      description: "Throw-away parent-repo consumer used by scripts/verify-parent-install.mjs",
      dependencies,
    },
    null,
    2,
  )}\n`,
);

console.log("[verify:parent] npm install (file: tarballs)");
execFileSync("npm", ["install", "--no-audit", "--no-fund", "--ignore-scripts", "--no-package-lock"], {
  cwd: consumerDir,
  stdio: "inherit",
});

copyFileSync(join(root, "scripts", "parent-consumer-smoke.mjs"), join(consumerDir, "smoke.mjs"));
console.log("[verify:parent] running consumer smoke");
const smoke = execFileSync(process.execPath, [join(consumerDir, "smoke.mjs")], { cwd: consumerDir, encoding:"utf8", stdio:["ignore","pipe","inherit"] });
console.log(smoke);
const evidenceLine = smoke.split("\n").find(line=>line.startsWith("BRANDING_C8_CONSUMER "));
if (!evidenceLine) throw Error("BRANDING_C8_EVIDENCE_MISSING");
const evidence = JSON.parse(evidenceLine.slice("BRANDING_C8_CONSUMER ".length));
if(evidence.id!=="branding.compile-design-tokens" || !/^[a-f0-9]{64}$/.test(evidence.contractDigest) || !/^[a-f0-9]{64}$/.test(evidence.manifestDigest)) throw Error("BRANDING_C8_EVIDENCE_INVALID");

copyFileSync(join(root, "scripts", "parent-consumer-typecheck.ts"), join(consumerDir, "typecheck.ts"));
writeFileSync(
  join(consumerDir, "tsconfig.json"),
  `${JSON.stringify(
    {
      compilerOptions: {
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "Bundler",
        strict: true,
        noUncheckedIndexedAccess: true,
        skipLibCheck: false,
        noEmit: true,
        types: [],
      },
      include: ["typecheck.ts"],
    },
    null,
    2,
  )}\n`,
);
console.log("[verify:parent] typechecking a TypeScript consumer");
execFileSync(
  process.execPath,
  [join(root, "node_modules", "typescript", "bin", "tsc"), "-p", join(consumerDir, "tsconfig.json")],
  { cwd: consumerDir, stdio: "inherit" },
);

if (git(["rev-parse","HEAD"]) !== sourceCommit || git(["status","--porcelain","--untracked-files=normal"])) throw Error("BRANDING_SOURCE_CHANGED_DURING_BUILD");
writeFileSync(join(outDir,"c8-evidence.json"), JSON.stringify({schemaVersion:1,sourceCommit,packageManifestDigest:manifestDigest,packages:snapshot.packages.map(({name,version,tarball,sha256,bytes})=>({name,version,tarball,sha256,bytes})),fixture:evidence,consumer:"PASS",typecheck:"PASS",scope:"synthetic clean consumer; not production authorization"},null,2)+"\n");
// Emit measured per-tarball pins in CI logs as well as the private evidence file.
console.log("BRANDING_C8_PINS", JSON.stringify({sourceCommit,packageManifestDigest:manifestDigest,packages:snapshot.packages.map(({name,version,tarball,sha256,bytes})=>({name,version,tarball,sha256,bytes}))}));
console.log(`[verify:parent] PASS · ${snapshot.packages.length} packages installed, imported and typechecked`);
