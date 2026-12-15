import { compileBrandTokens, BrandTokenSnapshotSchema } from "./brand-token-compiler.ts";
import { z } from "zod";
import { invalid, forbidden, HashHex, sha256Hex } from "./_shared.ts";

export const BRANDING_COMPILE_ID = "branding.compile-design-tokens";
export const BrandCompilationReferenceSchema = z.object({ sourceRef: z.string().min(1).max(300), revision: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER), sourceDigest: HashHex }).strict();
export const brandingManifest = {
  packageName: "@agntia-branding/domain",
  version: "0.1.0",
  contractVersion: 1 as const,
  origin: "agntia-branding",
  capabilities: [{
    id: BRANDING_COMPILE_ID, version: "1.0.0", name: "Compilar tokens de marca",
    description: "Compila una revisión de marca aprobada en CSS/JSON deterministas, con contraste declarado y evidencia. No publica ni escribe archivos.",
    kind: "tool" as const,
    inputs: { sourceRef: "string", revision: "integer", sourceDigest: "sha256" },
    outputs: { status: ["compiled", "needs_review"], artifacts: "content and digest", report: "contrast findings", manifest: "source and artifact evidence", manifestDigest: "sha256" },
    preconditions: ["Host resolves and authorizes the approved source revision before execution; never accept a model-authored snapshot as approved.", "Snapshot tenant matches execution tenant."],
    sideEffects: [], permissions: [], risk: "low" as const, cost: {},
    idempotency: "idempotent" as const, retryable: false, compensatable: false, requiresApproval: false,
    tags: ["branding", "design-tokens"],
  }],
};

export function brandingContractDigest() { return sha256Hex(brandingManifest); }

export interface BrandingExecutionContext {
  tenantId: string; actorId: string; idempotencyKey: string; signal: AbortSignal;
}

/** A trusted host resolves the approved revision; this port must not be provided by tool input. */
export type ApprovedBrandSnapshotReader = (reference: { sourceRef: string; revision: number; sourceDigest: string }, context: BrandingExecutionContext) => Promise<unknown>;

export function createBrandingCapabilityPackage(readApprovedSnapshot: ApprovedBrandSnapshotReader) {
  if (typeof readApprovedSnapshot !== "function") throw forbidden("approved snapshot reader required");
  return {
    manifest: structuredClone(brandingManifest),
    executors: {
      [BRANDING_COMPILE_ID]: async (input: unknown, ctx: BrandingExecutionContext) => {
        if (ctx.signal.aborted) throw invalid("branding execution cancelled");
        if (!ctx.tenantId || !ctx.actorId || !ctx.idempotencyKey) throw forbidden("branding execution context required");
        const requested = BrandCompilationReferenceSchema.parse(input);
        const approved = BrandTokenSnapshotSchema.parse(await readApprovedSnapshot({
          sourceRef: requested.sourceRef, revision: requested.revision, sourceDigest: requested.sourceDigest,
        }, ctx));
        if (ctx.signal.aborted) throw invalid("branding execution cancelled");
        if (approved.tokenSet.tenantId !== ctx.tenantId || approved.sourceRef !== requested.sourceRef ||
            approved.revision !== requested.revision || approved.sourceDigest !== requested.sourceDigest)
          throw forbidden("approved branding revision mismatch");
        // Only the host-resolved snapshot is compiled; model-provided content is never authoritative.
        const output = compileBrandTokens(approved);
        if (ctx.signal.aborted) throw invalid("branding execution cancelled");
        return { output };
      },
    },
  };
}
