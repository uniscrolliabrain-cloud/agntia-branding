import { describe, it, expect } from "vitest";
import { compileBrandTokens } from "../packages/domain/src/brand-token-compiler.ts";

const fixture = () => ({
  sourceRef: "company:brand", revision: 1, sourceDigest: "a".repeat(64),
  tokenSet: { tokenSetId: "tokens_001", tenantId: "tenant_001", theme: "light", version: 1,
    tokens: [
      { path: "color.text", type: "color", value: "#111111", aliasOf: null },
      { path: "color.background", type: "color", value: "#ffffff", aliasOf: null },
    ] },
  contrastPairs: [{ pairId: "body", foreground: "color.text", background: "color.background", usage: "body_text" }],
  formats: ["json","css"],
});
describe("parent brand compiler", () => {
  it("produces stable artifacts across input order", () => {
    const a=fixture(), b=fixture(); b.tokenSet.tokens.reverse(); b.formats.reverse();
    const result=compileBrandTokens(a);
    expect(result.status).toBe("compiled");
    expect(result.artifacts).toHaveLength(2);
    expect(compileBrandTokens(b)).toEqual(result);
  });
  it("blocks exports on insufficient contrast", () => {
    const input=fixture(); input.tokenSet.tokens[0]!.value="#eeeeee";
    const result=compileBrandTokens(input);
    expect(result.status).toBe("needs_review"); expect(result.artifacts).toEqual([]);
  });
  it("rejects transparent colors without compositing evidence", () => {
    const input=fixture(); input.tokenSet.tokens[0]!.value="#11111100";
    expect(()=>compileBrandTokens(input)).toThrow();
  });
  it("rejects unsafe output names and missing references", () => {
    const a=fixture(); a.tokenSet.theme="../escape";
    expect(()=>compileBrandTokens(a)).toThrow();
    const b=fixture(); b.contrastPairs[0]!.foreground="color.missing";
    expect(()=>compileBrandTokens(b)).toThrow();
  });
  it("rejects cyclic aliases and mismatched revisions", () => {
    const a=fixture(); a.tokenSet.tokens[0]!.aliasOf="color.background" as never;
    a.tokenSet.tokens[1]!.aliasOf="color.text" as never;
    expect(()=>compileBrandTokens(a)).toThrow();
    const b=fixture(); b.revision=2;
    expect(()=>compileBrandTokens(b)).toThrow();
  });
});
