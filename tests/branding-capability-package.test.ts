import { describe, it, expect, vi } from "vitest";
import { BRANDING_COMPILE_ID, createBrandingCapabilityPackage, brandingContractDigest } from "../packages/domain/src/branding-capability-package.ts";

const reference = { sourceRef: "company:brand", revision: 1, sourceDigest: "a".repeat(64) };
const snapshot = () => ({ ...reference, tokenSet: { tokenSetId: "tokens_001", tenantId: "tenant_001", theme: "light", version: 1, tokens: [
  { path: "color.text", type: "color", value: "#111111", aliasOf: null },
  { path: "color.background", type: "color", value: "#ffffff", aliasOf: null },
]}, contrastPairs: [{ pairId: "body", foreground: "color.text", background: "color.background", usage: "body_text" }], formats: ["json","css"] });
const context = () => ({ tenantId: "tenant_001", actorId: "actor_001", idempotencyKey: "claim_001", signal: new AbortController().signal });
describe("branding C8", () => {
  it("exports exact manifest parity and deterministic output from approved source", async () => {
    const reader = vi.fn(async () => snapshot());
    const pkg = createBrandingCapabilityPackage(reader);
    expect(pkg.manifest.packageName).toBe("@agntia-branding/domain");
    expect(Object.keys(pkg.executors)).toEqual(pkg.manifest.capabilities.map(c=>c.id));
    expect(brandingContractDigest()).toMatch(/^[a-f0-9]{64}$/);
    const ctx = context();
    const a = await pkg.executors[BRANDING_COMPILE_ID](reference,ctx);
    expect(reader).toHaveBeenCalledWith(reference,ctx);
    expect(a.output.status).toBe("compiled");
    expect(a.output.artifacts).toHaveLength(2);
    expect(await pkg.executors[BRANDING_COMPILE_ID](reference,ctx)).toEqual(a);
  });
  it("rejects model snapshot and invalid reference before calling host", async () => {
    const reader = vi.fn(async () => snapshot());
    const run = createBrandingCapabilityPackage(reader).executors[BRANDING_COMPILE_ID];
    await expect(run(snapshot(),context())).rejects.toThrow();
    await expect(run({...reference, revision:-1},context())).rejects.toThrow();
    expect(reader).not.toHaveBeenCalled();
  });
  it("rejects cross-tenant, stale revision, digest or source substitutions", async () => {
    const wrongTenant = snapshot(); wrongTenant.tokenSet.tenantId = "tenant_other";
    for (const data of [wrongTenant, {...snapshot(), revision:2}, {...snapshot(), sourceDigest:"b".repeat(64)}, {...snapshot(),sourceRef:"company:other"}]) {
      await expect(createBrandingCapabilityPackage(async()=>data).executors[BRANDING_COMPILE_ID](reference,context())).rejects.toThrow();
    }
  });
  it("propagates host denial and blocks cancellation during lookup", async () => {
    await expect(createBrandingCapabilityPackage(async()=>{throw Error("denied")}).executors[BRANDING_COMPILE_ID](reference,context())).rejects.toThrow("denied");
    const controller = new AbortController();
    const run = createBrandingCapabilityPackage(async()=>{controller.abort();return snapshot()}).executors[BRANDING_COMPILE_ID];
    await expect(run(reference,{...context(),signal:controller.signal})).rejects.toThrow();
  });
  it("returns review status without artifacts on failed contrast", async () => {
    const data = snapshot(); data.tokenSet.tokens[0]!.value = "#eeeeee";
    const result = await createBrandingCapabilityPackage(async()=>data).executors[BRANDING_COMPILE_ID](reference,context());
    expect(result.output.status).toBe("needs_review");
    expect(result.output.artifacts).toEqual([]);
  });
});
