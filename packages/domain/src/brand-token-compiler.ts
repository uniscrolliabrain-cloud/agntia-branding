import { z } from "zod";
import { HashHex, sha256Hex, invalid } from "./_shared.ts";
import { TokenSetSchema, validateTokenSet, resolveTokenValue, buildTokens, contrastRatio, CONTRAST_THRESHOLDS } from "./tokens.ts";

export const BRANDING_COMPILER_VERSION = "1.0.0";
const pairSchema = z.object({
  pairId: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  foreground: z.string().max(200), background: z.string().max(200),
  usage: z.enum(["body_text", "large_text", "non_text_ui", "decorative"]),
}).strict();
export const BrandTokenSnapshotSchema = z.object({
  sourceRef: z.string().min(1).max(300),
  revision: z.number().int().nonnegative(),
  sourceDigest: HashHex,
  tokenSet: TokenSetSchema,
  contrastPairs: z.array(pairSchema).min(1).max(1000),
  formats: z.array(z.enum(["css", "json"])).min(1).max(2),
}).strict();
export type BrandTokenSnapshot = z.infer<typeof BrandTokenSnapshotSchema>;

/** Pure projection of a parent-owned snapshot. No storage, authority or creative inference. */
export function compileBrandTokens(raw: unknown) {
  const snapshot = BrandTokenSnapshotSchema.parse(raw);
  const { tokenSet, sourceRef, revision, sourceDigest } = snapshot;
  if (!/^[a-z][a-z0-9-]{0,59}$/.test(tokenSet.theme) || tokenSet.tokens.length > 1000)
    throw invalid("unsafe theme or token count");
  if (tokenSet.version !== revision) throw invalid("token revision mismatch");
  const names = new Set<string>();
  for (const token of tokenSet.tokens) {
    if (token.path.length > 200) throw invalid("token path too long");
    const name = token.path.replace(/\./g, "-");
    if (names.has(name)) throw invalid("CSS name collision");
    names.add(name);
    if (typeof token.value === "number" && !Number.isFinite(token.value)) throw invalid("non-finite token");
    if (token.type === "fontFamily" && (typeof token.value !== "string" ||
        !/^[a-zA-Z0-9 _-]+(?:, *[a-zA-Z0-9 _-]+)*$/.test(token.value)))
      throw invalid("unsafe font family");
  }
  const set = validateTokenSet({ ...tokenSet, tokens: [...tokenSet.tokens].sort((a,b)=>a.path < b.path ? -1 : a.path > b.path ? 1 : 0) });
  const byPath = new Map(set.tokens.map(t=>[t.path,t]));
  const color = (path: string) => {
    if (byPath.get(path)?.type !== "color") throw invalid("contrast requires color token references");
    const value = resolveTokenValue(set,path);
    if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value))
      throw invalid("contrast requires opaque colors; composite background not provided");
    return value;
  };
  const ids = new Set<string>();
  const findings = [...snapshot.contrastPairs].sort((a,b)=>a.pairId < b.pairId ? -1 : a.pairId > b.pairId ? 1 : 0).map(p=>{
    if (ids.has(p.pairId)) throw invalid("duplicate contrast pair");
    ids.add(p.pairId);
    const ratio = contrastRatio(color(p.foreground),color(p.background));
    const required = CONTRAST_THRESHOLDS[p.usage];
    return { ...p, ratio, required, status: p.usage === "decorative" ? "not_applicable" : ratio >= required ? "pass" : "fail" };
  });
  const formats = [...new Set(snapshot.formats)].sort();
  if (formats.length !== snapshot.formats.length) throw invalid("duplicate format");
  const inputDigest = sha256Hex({sourceRef, revision, sourceDigest, tokenSet:set, contrastPairs:findings.map(({ratio,required,status,...p})=>p), formats});
  const report = { findings, passed: findings.every(f=>f.status !== "fail"), coverage:"declared_pairs_only" as const };
  const built = report.passed ? buildTokens(set,{ formats, transforms:["name/kebab"], engineVersion:BRANDING_COMPILER_VERSION }) : null;
  const artifacts = Object.entries(built?.outputs ?? {}).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,content])=>({name,content,sha256:sha256Hex(content),mediaType:name.endsWith(".css")?"text/css":"application/json"}));
  const manifest = { schemaVersion:1, compilerVersion:BRANDING_COMPILER_VERSION, sourceRef, revision, sourceDigest, inputDigest, tenantId:set.tenantId, artifacts:artifacts.map(({content,...a})=>a) };
  return { status: report.passed ? "compiled" : "needs_review", artifacts, report, manifest, manifestDigest:sha256Hex(manifest) };
}
