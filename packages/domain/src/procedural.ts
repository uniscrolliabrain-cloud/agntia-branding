import {z} from "zod";
import {BrandBriefSchema,isBriefReady} from "./strategy.ts";
const ref=z.string().trim().min(1).max(256);
export const positioningSchema=z.object({brief:BrandBriefSchema,claims:z.array(z.object({statement:z.string().trim().min(1).max(1000),kind:z.enum(["aspiration","hypothesis","observed"]),sourceRefs:z.array(ref).max(30)}).strict()).max(100)}).strict();
export function preparePositioning(raw:unknown){
 const x=positioningSchema.parse(raw);
 const missing=[...x.brief.pendingFacts];
 if(!x.brief.purpose?.trim())missing.push("purpose_not_declared");
 if(!x.brief.audienceDeclared?.trim())missing.push("audience_not_declared");
 const unsupported=x.claims.filter(c=>c.kind==="observed"&&!c.sourceRefs.length);
 return {briefId:x.brief.briefId,version:x.brief.version,missing:[...new Set(missing)],claims:x.claims,unsupported,state:!isBriefReady(x.brief)||missing.length||unsupported.length||!x.claims.length?"needs_input":"review_required",approved:false as const};
}
export const brandPresentationSchema=z.object({artifactRef:ref,revisionHash:z.string().regex(/^[a-f0-9]{64}$/),state:z.enum(["draft","review","approved","delivered","unknown"]),receipt:z.object({kind:z.enum(["approval","delivery"]),ref:ref,revisionHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict().optional()}).strict();
export function describeBrandArtifact(raw:unknown){
 const x=brandPresentationSchema.parse(raw);
 const matched=x.receipt?.revisionHash===x.revisionHash;
 const confirmed=matched&&((x.state==="approved"&&x.receipt?.kind==="approval")||(x.state==="delivered"&&x.receipt?.kind==="delivery"));
 return {artifactRef:x.artifactRef,phase:confirmed?"result_explanation": ["approved","delivered","unknown"].includes(x.state)?"blocked_explanation":"explanation",claim:confirmed?x.state:"unconfirmed",authorizesEffect:false as const};
}
