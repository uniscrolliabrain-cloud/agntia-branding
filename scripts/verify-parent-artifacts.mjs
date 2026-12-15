// Verify the existing seven-package transport before installing any code.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join } from "node:path";
export const BRANDING_PACKAGES = Object.freeze(["contracts","domain","identity","persistence","adapters","sdk","api"].map(n => "@agntia-branding/"+n));
export function verifyBrandingArtifacts(directory, expectedDigest) {
  if (!/^[a-f0-9]{64}$/.test(expectedDigest ?? "")) throw Error("BRANDING_MANIFEST_PIN_REQUIRED");
  const hash = data => createHash("sha256").update(data).digest("hex");
  const read = name => {
    const path = join(directory,name);
    if (!lstatSync(path).isFile()) throw Error("BRANDING_ARTIFACT_NOT_REGULAR");
    return readFileSync(path);
  };
  const raw = read("parent-install.json");
  if (hash(raw) !== expectedDigest) throw Error("BRANDING_MANIFEST_PIN_MISMATCH");
  const manifest = JSON.parse(raw.toString("utf8"));
  if (!Array.isArray(manifest.packages) || manifest.packages.length !== BRANDING_PACKAGES.length) throw Error("BRANDING_PACKAGE_COUNT");
  const seen = new Set(), files = new Set(), dependencies = {};
  for (const p of manifest.packages) {
    if (!BRANDING_PACKAGES.includes(p.name) || seen.has(p.name) ||
        typeof p.version !== "string" || !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(p.version) ||
        p.tarball !== p.name.slice(1).replace("/", "-")+"-"+p.version+".tgz" ||
        files.has(p.tarball) || !Number.isSafeInteger(p.bytes) || p.bytes <= 0 ||
        !/^[a-f0-9]{64}$/.test(p.sha256)) throw Error("BRANDING_PACKAGE_INVALID");
    const bytes = read(p.tarball);
    if (bytes.length !== p.bytes || hash(bytes) !== p.sha256) throw Error("BRANDING_ARTIFACT_MISMATCH");
    seen.add(p.name); files.add(p.tarball);
    dependencies[p.name] = "file:./"+p.tarball;
  }
  if (new Set(manifest.packages.map(p=>p.version)).size !== 1) throw Error("BRANDING_VERSION_MISMATCH");
  if (readdirSync(directory).filter(n=>n.endsWith(".tgz")).some(n=>!files.has(n))) throw Error("BRANDING_UNDECLARED_ARTIFACT");
  return { manifestDigest: expectedDigest, dependencies, packages: manifest.packages };
}
