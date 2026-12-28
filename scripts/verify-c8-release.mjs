#!/usr/bin/env node
import { readFileSync, lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { verifyBrandingArtifacts } from "./verify-parent-artifacts.mjs";

// Pins are supplied by the trusted deployment channel, never inferred from the archive.
export function verifyC8Release(directory, pins) {
  const hex = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
  if (!/^[a-f0-9]{40}$/.test(pins?.sourceCommit ?? "") ||
      !hex(pins.packageManifestDigest) || !hex(pins.fixture?.contractDigest) ||
      !hex(pins.fixture?.manifestDigest) || pins.fixture?.id !== "branding.compile-design-tokens" ||
      !Array.isArray(pins.packages)) throw Error("BRANDING_C8_TRUSTED_PINS_REQUIRED");
  const release = verifyBrandingArtifacts(directory, pins.packageManifestDigest);
  const fields = p => [p.name,p.version,p.tarball,p.sha256,p.bytes];
  const ordered = ps => ps.map(fields).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const expected = JSON.stringify(ordered(pins.packages));
  if (JSON.stringify(ordered(release.packages)) !== expected) throw Error("BRANDING_C8_PACKAGE_PINS_MISMATCH");
  const path = join(directory,"c8-evidence.json");
  if (!lstatSync(path).isFile()) throw Error("BRANDING_C8_EVIDENCE_NOT_REGULAR");
  const evidence = JSON.parse(readFileSync(path,"utf8"));
  if (evidence.schemaVersion !== 1 || evidence.sourceCommit !== pins.sourceCommit ||
      evidence.packageManifestDigest !== pins.packageManifestDigest ||
      evidence.consumer !== "PASS" || evidence.typecheck !== "PASS" ||
      !Array.isArray(evidence.packages) || JSON.stringify(ordered(evidence.packages)) !== expected ||
      evidence.fixture?.id !== "branding.compile-design-tokens" ||
      evidence.fixture.contractDigest !== pins.fixture.contractDigest ||
      evidence.fixture.manifestDigest !== pins.fixture.manifestDigest)
    throw Error("BRANDING_C8_EVIDENCE_MISMATCH");
  return {sourceCommit:evidence.sourceCommit, packageManifestDigest:release.manifestDigest,
    packageCount:release.packages.length, contractDigest:evidence.fixture.contractDigest,
    scope:"verified release bytes and synthetic evidence; not runtime authorization"};
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 4) throw Error("usage: node scripts/verify-c8-release.mjs <extracted-directory> <trusted-pins.json>");
  console.log(JSON.stringify(verifyC8Release(process.argv[2],JSON.parse(readFileSync(process.argv[3],"utf8")))));
}
