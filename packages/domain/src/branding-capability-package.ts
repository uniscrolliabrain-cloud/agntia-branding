import { compileBrandTokens, BrandTokenSnapshotSchema } from "./brand-token-compiler.ts";
import { invalid, forbidden } from "./_shared.ts";

export const BRANDING_COMPILE_ID = "branding.compile-design-tokens";
export const brandingManifest = {
  packageName: "@agntia/domain",
  version: "0.1.0",
  contractVersion: 1 as const,
  origin: "agntia-branding",
  capabilities: [{
    id: BRANDING_COMPILE_ID, version: "1.0.0", name: "Compilar tokens de marca",
    description: "Compila una revisión de marca aprobada en CSS/JSON deterministas, con contraste declarado y evidencia. No publica ni escribe archivos.",
    kind: "tool" as const,
    inputs: { sourceRef: "string", revision: "integer", sourceDigest: "sha256", tokenSet: "TokenSet", contrastPairs: "declared token pairs", formats: ["css", "json"] },
    outputs: { status: ["compiled", "needs_review"], artifacts: "content and digest", report: "contrast findings", manifest: "source and artifact evidence", manifestDigest: "sha256" },
    preconditions: ["Host resolves and authorizes the approved source revision before execution; never accept a model-authored snapshot as approved.", "Snapshot tenant matches execution tenant."],
    sideEffects: [], permissions: [], risk: "low" as const, cost: {},
    idempotency: "idempotent" as const, retryable: false, compensatable: false, requiresApproval: false,
    tags: ["branding", "design-tokens"],
  }],
};

export interface BrandingExecutionContext {
  tenantId: string; actorId: string; idempotencyKey: string; signal: AbortSignal;
}

/** A trusted host resolves the approved revision; this port must not be provided by tool input. */
export type ApprovedBrandSnapshotReader = (reference: { sourceRef: string; revision: number; sourceDigest: string }, context: BrandingExecutionContext) => Promise<unknown>;

export function createBrandingCapabilityPackage(readApprovedSnapshot: ApprovedBrandSnapshotReader) {
  return {
    manifest: brandingManifest,
    executors: {
      [BRANDING_COMPILE_ID]: async (input: unknown, ctx: BrandingExecutionContext) => {
        if (ctx.signal.aborted) throw invalid("branding execution cancelled");
        if (!ctx.tenantId || !ctx.actorId || !ctx.idempotencyKey) throw forbidden("branding execution context required");
        const requested = BrandTokenSnapshotSchema.parse(input);
        if (requested.tokenSet.tenantId !== ctx.tenantId) throw forbidden("branding tenant mismatch");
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
