import { hash } from "@/lib/rng";
import { encodeWav } from "@/lib/wav";
import type { LatestTtsConfig } from "../sarvam/latestConfig";

const put = (path: string, value: unknown, into: Record<string, unknown> = {}) => {
  const steps = path.split(".");
  let at: Record<string, unknown> = into;
  steps.forEach((s, n) => { if (n === steps.length - 1) at[s] = value; else at = (at[s] ??= /^\d+$/.test(steps[n + 1]!) ? [] : {}) as Record<string, unknown>; });
  return into;
};

/**
 * Stands in for the latest model's service in tests and rehearsals. It answers in the shape that the private settings describe, so
 * the whole path is exercised with no request sent. The sound is a placeholder tone: it is never served, kept in a study or played to anyone.
 */
export function fakeLatest(c: LatestTtsConfig, o: { status?: number } = {}): typeof globalThis.fetch {
  return (async (url: string, init: RequestInit) => {
    const said = JSON.parse(String(init.body)) as Record<string, unknown>, text = said[c.fields.text], known = new Set([...Object.values(c.fields), ...Object.keys(c.fixed), ...c.controls.map((x) => x.field)]);
    const no = (status: number) => Response.json({ error: { message: "refused by the stand-in" } }, { status });
    if (o.status) return no(o.status);
    if (url !== c.url || said[c.fields.model] !== c.model) return no(404);
    if (typeof text !== "string" || !text || text.length > c.maxChars || !Object.values(c.voices).some((v) => v?.includes(String(said[c.fields.voice])))) return no(400);
    if (c.controls.some((x) => said[x.field] !== undefined && !(Number(said[x.field]) >= x.min && Number(said[x.field]) <= x.max))) return no(400);
    const rate = 24000, length = Math.round(rate * Math.max(0.4, text.length / 90)), pitch = 180 + (hash(text) % 120);
    const audio = Buffer.from(encodeWav(Float32Array.from({ length }, (_, n) => 0.2 * Math.sin((2 * Math.PI * pitch * n) / rate)), rate)).toString("base64");
    const out = put(c.audioPath, audio);
    if (c.requestIdPath) put(c.requestIdPath, `fake-${hash(text).toString(36)}`, out);
    if (c.warningsPath) put(c.warningsPath, Object.keys(said).filter((k) => !known.has(k)).map((k) => `ignored ${k}`), out);
    return Response.json(out);
  }) as unknown as typeof globalThis.fetch;
}
