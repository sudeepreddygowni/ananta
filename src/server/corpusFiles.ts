import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BlindCorpus } from "@/schemas/study";
import { gone, onThisMachine } from "./onThisMachine";

const NAME = /^[a-z0-9-]{1,40}$/, CLIP = /^s[a-z0-9]{1,40}$/;

/**
 * Serves an experimental set of clips from the researcher's own machine. It calls no provider and costs nothing.
 * It answers only on this machine, never on a deployed site, and it never serves the answer key.
 */
export async function corpusFile(req: Request, id: string, clip: string, o: { root?: string; deployed?: boolean } = {}): Promise<Response> {
  if (!onThisMachine(req, o.deployed) || !NAME.test(id)) return gone();
  const folder = join(/* turbopackIgnore: true */ o.root ?? process.cwd(), "private", "corpora", id), headers = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
  try {
    const blind = BlindCorpus.parse(JSON.parse(await readFile(join(folder, "blind.json"), "utf8")));
    if (clip === "list") return Response.json(blind, { headers });
    if (!CLIP.test(clip) || !blind.stimuli.some((s) => s.id === clip)) return gone();
    return new Response(new Uint8Array(await readFile(join(folder, `${clip}.wav`))), { headers: { ...headers, "content-type": "audio/wav" } });
  } catch { return gone(); }
}
