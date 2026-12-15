#!/usr/bin/env node
/**
 * Consumer smoke test, executed inside a throw-away npm project that installed
 * the tarballs from artifacts/parent-install. It proves that the packed
 * packages load and compose outside this monorepo.
 */
import assert from "node:assert/strict";
import { ApiError, money, sha256Hex } from "@agntia-branding/contracts";
import {
  buildTokens,
  BRANDING_COMPILE_ID,
  createBrandingCapabilityPackage,
  brandingContractDigest,
  documentHash,
  evaluatePalette,
  isBriefReady,
  proposeBrief,
} from "@agntia-branding/domain";
import { resolvePrincipal } from "@agntia-branding/identity";
import { ResourceStore } from "@agntia-branding/persistence";
import * as adapters from "@agntia-branding/adapters";
import { BrandingClient } from "@agntia-branding/sdk";
import { createApp } from "@agntia-branding/api";
import { BrandingService } from "@agntia-branding/api/service";
import { VERTICAL_STAGES, VerticalService } from "@agntia-branding/api/verticals";

assert.equal(money("1.00").amount, "1.00", "money parses outside the monorepo");
assert.equal(sha256Hex({ b: 2, a: 1 }), sha256Hex({ a: 1, b: 2 }), "canonical hashing is stable");

const brief = proposeBrief({
  briefId: "brief_consumer_1",
  tenantId: "tenant_consumer",
  resourceId: "res_consumer_1",
  purpose: null,
  audienceDeclared: null,
  deliverables: ["brandbook"],
  constraints: [],
  acceptance: ["owner_approval"],
});
assert.equal(isBriefReady(brief), false, "unknown brief facts stay pending");

const tokens = buildTokens(
  {
    tokenSetId: "tokens_consumer",
    tenantId: "tenant_consumer",
    theme: "light",
    version: 1,
    tokens: [{ path: "color.brand.primary", type: "color", value: "#0a58ca", aliasOf: null }],
  },
  { formats: ["css"], transforms: ["name/kebab"], engineVersion: "0.1.0" },
);
assert.match(tokens.outputs["light.tokens.css"], /--color-brand-primary: #0a58ca;/, "token build works");

const contrast = evaluatePalette([
  { pairId: "body", foreground: "#111111", background: "#ffffff", usage: "body_text" },
]);
assert.equal(contrast.passed, true, "contrast gate works");

const principal = resolvePrincipal({
  claims: { sub: "user_consumer", app_metadata: { tenant_id: "tenant_consumer" } },
  memberships: [
    {
      tenantId: "tenant_consumer",
      userId: "user_consumer",
      role: "owner",
      status: "active",
      scopes: ["brand.review.decide"],
      provisionedAt: new Date().toISOString(),
    },
  ],
});
assert.equal(principal.tenantId, "tenant_consumer", "principal resolves from signed tenant claim");

const resources = new ResourceStore();
const stored = resources.put({
  tenantId: "tenant_consumer",
  resourceId: "res_consumer_1",
  payload: { ok: true },
  expectedVersion: null,
  actorId: "user_consumer",
  now: new Date(),
});
assert.equal(stored.version, 1, "resource store works");
assert.throws(() => resources.get("tenant_other", "res_consumer_1"), /not found/, "cross-tenant read is not found");

assert.ok(Object.keys(adapters).length > 0, "adapters package exports runtime symbols");
assert.equal(VERTICAL_STAGES.length, 12, "vertical slice stages are exported");

const document = {
  documentId: "doc_consumer_1",
  tenantId: "tenant_consumer",
  resourceId: "res_consumer_1",
  version: 0,
  engine: "branding-dom",
  engineVersion: "0.1.0",
  nodes: [],
  constraints: [],
  textSources: [],
  fontHashes: [],
  updatedAt: new Date().toISOString(),
};
assert.match(documentHash(document), /^[0-9a-f]{64}$/, "document hash works");

const service = new BrandingService();
const app = createApp({
  verifier: {
    verify: async () => {
      throw new ApiError("unauthenticated", "consumer smoke has no signing key");
    },
  },
  memberships: [],
  service,
});
assert.equal((await app.request("/health")).status, 200, "Hono app serves /health");
assert.equal((await app.request("/v1/branding/verticals/vertical_smoke_1")).status, 401, "vertical routes are deny-by-default");

new VerticalService(service);
new BrandingClient({ baseUrl: "http://127.0.0.1:1", accessToken: "unused" });
// C8 consumer: synthetic authorized snapshot, never a production grant.
const reference = {sourceRef:"company:brand", revision:1, sourceDigest:"a".repeat(64)};
const snapshot = {...reference, tokenSet:{tokenSetId:"tokens_consumer",tenantId:"tenant_consumer",theme:"light",version:1,tokens:[
  {path:"color.text",type:"color",value:"#111111",aliasOf:null},
  {path:"color.background",type:"color",value:"#ffffff",aliasOf:null},
]},contrastPairs:[{pairId:"body",foreground:"color.text",background:"color.background",usage:"body_text"}],formats:["css","json"]};
const context = {tenantId:"tenant_consumer",actorId:"user_consumer",idempotencyKey:"consumer_claim",signal:new AbortController().signal};
const pkg = createBrandingCapabilityPackage(async (ref,ctx)=>{
  assert.deepEqual(ref,reference);
  if(ctx.tenantId!==context.tenantId || ctx.actorId!==context.actorId) throw Error("fixture denied");
  return structuredClone(snapshot);
});
// Resolve the installed package's actual metadata, not a second hardcoded manifest.
const { readFileSync } = await import("node:fs");
const { fileURLToPath } = await import("node:url");
const { dirname, join } = await import("node:path");
const installed = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.resolve("@agntia-branding/domain"))),"..","package.json"),"utf8"));
assert.equal(pkg.manifest.packageName,installed.name);
assert.equal(pkg.manifest.version,installed.version);
assert.equal(installed.private,true);
assert.equal(pkg.manifest.packageName,"@agntia-branding/domain");
assert.deepEqual(Object.keys(pkg.executors),pkg.manifest.capabilities.map(c=>c.id));
const run = pkg.executors[BRANDING_COMPILE_ID];
const result = await run(reference,context);
assert.equal(result.output.status,"compiled");
assert.equal(result.output.artifacts.length,2);
assert.deepEqual(await run(reference,context),result);
await assert.rejects(run(reference,{...context,tenantId:"tenant_other"}));
await assert.rejects(run(snapshot,context));
await assert.rejects(run(reference,{...context,actorId:"user_other"}));
await assert.rejects(run({...reference,revision:2},context));
const controller = new AbortController();
controller.abort();
await assert.rejects(run(reference,{...context,signal:controller.signal}));
const revoked = createBrandingCapabilityPackage(async()=>{throw Error("approval revoked");});
await assert.rejects(revoked.executors[BRANDING_COMPILE_ID](reference,context),/approval revoked/);
const lowContrast = structuredClone(snapshot);
lowContrast.tokenSet.tokens[0].value="#eeeeee";
const review = await createBrandingCapabilityPackage(async()=>lowContrast).executors[BRANDING_COMPILE_ID](reference,context);
assert.equal(review.output.status,"needs_review");
assert.deepEqual(review.output.artifacts,[]);
for(const artifact of result.output.artifacts) {
  assert.equal(sha256Hex(artifact.content),artifact.sha256);
}
assert.equal(sha256Hex(result.output.manifest),result.output.manifestDigest);
assert.match(brandingContractDigest(),/^[a-f0-9]{64}$/);
console.log("BRANDING_C8_CONSUMER", JSON.stringify({id:BRANDING_COMPILE_ID,contractDigest:brandingContractDigest(),manifestDigest:result.output.manifestDigest,artifacts:result.output.manifest.artifacts}));
console.log("PARENT_INSTALL_SMOKE PASS");
