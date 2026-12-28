import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { verifyC8Release } from "./verify-c8-release.mjs";
import { BRANDING_PACKAGES } from "./verify-parent-artifacts.mjs";
const hash = value => createHash("sha256").update(value).digest("hex");
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(),"branding-c8-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const packages = BRANDING_PACKAGES.map(name=>{
    const tarball=name.slice(1).replace("/","-")+"-0.1.0.tgz";
    const bytes=Buffer.from(name);
    writeFileSync(join(dir,tarball),bytes);
    return {name,version:"0.1.0",tarball,sha256:hash(bytes),bytes:bytes.length};
  });
  const raw=JSON.stringify({packages});
  writeFileSync(join(dir,"parent-install.json"),raw);
  const pins={sourceCommit:"a".repeat(40),packageManifestDigest:hash(raw),packages,fixture:{id:"branding.compile-design-tokens",contractDigest:"b".repeat(64),manifestDigest:"c".repeat(64)}};
  writeFileSync(join(dir,"c8-evidence.json"),JSON.stringify({...pins,schemaVersion:1,consumer:"PASS",typecheck:"PASS"}));
  return {dir,pins};
}
test("accepts matching release and rejects different source SHA",t=>{
  const {dir,pins}=fixture(t);
  assert.equal(verifyC8Release(dir,pins).packageCount,7);
  assert.throws(()=>verifyC8Release(dir,{...pins,sourceCommit:"d".repeat(40)}),/EVIDENCE_MISMATCH/);
});
test("rejects changed package bytes",t=>{
  const {dir,pins}=fixture(t);
  writeFileSync(join(dir,pins.packages[0].tarball),"tampered");
  assert.throws(()=>verifyC8Release(dir,pins),/ARTIFACT_MISMATCH/);
});
test("rejects mismatched individual pins and missing digest",t=>{
  const {dir,pins}=fixture(t);
  const altered=structuredClone(pins); altered.packages[0].sha256="e".repeat(64);
  assert.throws(()=>verifyC8Release(dir,altered),/PACKAGE_PINS_MISMATCH/);
  assert.throws(()=>verifyC8Release(dir,{...pins,fixture:{...pins.fixture,manifestDigest:undefined}}),/TRUSTED_PINS_REQUIRED/);
});
test("rejects falsified consumer evidence",t=>{
  const {dir,pins}=fixture(t);
  const p=join(dir,"c8-evidence.json"), e=JSON.parse(readFileSync(p,"utf8"));
  e.consumer="FAIL"; writeFileSync(p,JSON.stringify(e));
  assert.throws(()=>verifyC8Release(dir,pins),/EVIDENCE_MISMATCH/);
});
