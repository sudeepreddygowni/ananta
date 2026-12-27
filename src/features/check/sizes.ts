import { clausesOf, type Read, type Reading } from "./facts";
import { known } from "./glossary";
import { tokensOf } from "./numbers";

/** A relation is usable only if both sides explicitly bind one garment per size clause.
 * Never infer an owner by position across clauses or by a matching number. */
function garments(r: Read) {
  return tokensOf(r.text).flatMap(t => {
    const k = known(t.text, r.language);
    return k && ["shirt", "trouser", "kurta"].includes(k[0]) ? [{ ...t, key: k[0] }] : [];
  });
}
function owners(r: Read, items: ReturnType<typeof garments>) {
  const out = new Map<Reading, string>();
  for (const c of clausesOf(r.text, r.language)) {
    const inside = (x: { start: number; end: number }) => x.start >= c.start && x.end <= c.end;
    const sizes = r.readings.filter(x => x.fact.kind === "size" && inside(x));
    const group = items.filter(inside);
    if (!sizes.length) continue;
    if (sizes.length !== 1 || group.length !== 1) return null;
    const colors = tokensOf(r.text).filter(inside).map(t => known(t.text, r.language)).filter(k => k?.[1] === "colour");
    if (colors.length > 1) return null;
    const owner = group[0]!.key + "/" + (colors[0]?.[0] ?? "");
    if ([...out.values()].includes(owner)) return null;
    out.set(sizes[0]!, owner);
  }
  return out;
}

export function sizeComparison(a: Read, b: Read) {
  const multi = (r: Read) => r.readings.filter(x => x.fact.kind === "size").length > 1;
  // One requested size with several candidates must reach the duplicate-value
  // check in compare(), even if a candidate has no garment.
  if (!multi(a) && multi(b)) return null;
  const left = garments(a), right = garments(b);
  if (!multi(a) && !multi(b) && left.length <= 1 && right.length <= 1) {
    if (!left.length || !right.length || left[0]!.key === right[0]!.key) return null;
  }
  const first = owners(a, left), second = owners(b, right);
  return (x: Reading, y: Reading) => {
    const from = first?.get(x), to = second?.get(y);
    return !from || !to ? "unknown" : from === to ? "same" : "other";
  };
}
