import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assemble, clipsOf, experimental } from "@/features/lab/corpus";
import { corpusFile } from "@/server/corpusFiles";

const root = mkdtempSync(join(tmpdir(), "ananta-files-")), folder = join(root, "private/corpora/exp-1"), spec = experimental("exp-1");
const { blind, key } = await assemble(spec, new Map(clipsOf(spec).map((w) => [w.id, { file: `/api/corpus/exp-1/${w.id}`, sha256: "a".repeat(64), bytes: 4, durationSec: 1, generationMs: 9 }])), "2026-12-25T10:00:00.000Z"), first = blind.stimuli[0]!.id;
mkdirSync(folder, { recursive: true }); writeFileSync(join(folder, "blind.json"), JSON.stringify(blind)); writeFileSync(join(folder, "key.json"), JSON.stringify(key)); writeFileSync(join(folder, `${first}.wav`), "RIFF"); writeFileSync(join(folder, "journal.jsonl"), "{}"); writeFileSync(join(folder, "sother.wav"), "RIFF");
const get = (id: string, clip: string, o: { host?: string; deployed?: boolean } = {}) => corpusFile(new Request("http://localhost/x", { headers: { host: o.host ?? "localhost:3200" } }), id, clip, { root, deployed: o.deployed ?? false });

describe("the experimental clips", () => {
  it("are served on the researcher's own machine, and nothing in the list says which voice is which", async () => {
    const list = await get("exp-1", "list"); expect(list.status).toBe(200); expect(await list.text()).not.toMatch(/latest|stable|condition|delivery|intended/);
    const clip = await get("exp-1", first); expect(clip.status).toBe(200); expect(clip.headers.get("content-type")).toBe("audio/wav");
  });
  it("are never served from a deployed site or to another host", async () => { expect((await get("exp-1", "list", { deployed: true })).status).toBe(404); for (const host of ["ananta-two.vercel.app", "192.168.1.4:3200", "localhost.evil.example", ""]) expect((await get("exp-1", "list", { host })).status).toBe(404); });
  it("never hand over the answer key, the record of requests, an unlisted file or a path outside the folder", async () => {
    for (const [id, clip] of [["exp-1", "key"], ["exp-1", "key.json"], ["exp-1", "journal"], ["exp-1", "sother"], ["exp-1", "../exp-1/key.json"], ["..", "list"], ["../..", "list"], ["exp-9", "list"]] as const) expect((await get(id, clip)).status, `${id}/${clip}`).toBe(404);
  });
});
