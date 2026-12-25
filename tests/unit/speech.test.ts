import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { lineAudio, speak } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import type { ConversationNode, SpeechVariant, VoiceKey } from "@/schemas";
import { encodeWav } from "@/lib/wav";

afterEach(() => vi.unstubAllGlobals());
const line = (text: string) => ({ text, language: "te-IN", voice: "stable", delivery: "neutral", settings: {} }) as const;
const live = { source: "live", conversation: "c1" } as const;

it("asks for one live voice at a time, so a quick reply never loses its line, and a failure does not block the next", async () => {
  let open = 0, most = 0, n = 0;
  vi.stubGlobal("fetch", async () => {
    most = Math.max(most, ++open); await new Promise((r) => setTimeout(r, 15)); open--;
    if (++n === 2) return Response.json({ error: { code: "provider_down", message: "x", retryable: true, requestId: "r" } }, { status: 502 });
    return new Response(encodeWav(new Float32Array(1600), 16000), { headers: { "content-type": "audio/wav", "x-ananta-source": "live", "x-ananta-voice": "stable", "x-ananta-cost": "10" } });
  });
  const got = await Promise.allSettled(["one", "two", "three"].map((t) => speak("s1", line(t), live)));
  expect(got.map((g) => g.status)).toEqual(["fulfilled", "rejected", "fulfilled"]); expect(most).toBe(1);
});

/** Each made clip has its own length, so a test can tell which one came back. */
const turn = (id: string, text: string, speech: SpeechVariant[] = []) => ({ id, character: { text, delivery: "neutral" }, speech }) as unknown as ConversationNode;
function voices() {
  const asked: { text: string; voice: VoiceKey }[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => { const b = JSON.parse(init.body as string); asked.push(b); return new Response(encodeWav(new Float32Array(1600 * asked.length).fill(0.2), 16000), { headers: { "content-type": "audio/wav", "x-ananta-source": "live", "x-ananta-voice": b.voice, "x-ananta-cost": "10" } }); });
  const hear = async (n: ConversationNode, voice: VoiceKey) => { const bytes = await lineAudio("s2", n, "en-IN", voice, "one", live, async (v) => { n.speech.push(v); }); return bytes.byteLength; };
  return { asked, hear };
}

it("replays the same clip without asking again, and never an old one after the voice changes", async () => {
  const { asked, hear } = voices(), a = turn("a", "What did you do?");
  const first = await hear(a, "stable"); expect(await hear(a, "stable")).toBe(first); expect(asked).toHaveLength(1);
  const other = await hear(a, "latest"); expect(other).not.toBe(first); expect(asked.map((x) => x.voice)).toEqual(["stable", "latest"]);
  expect(await hear(a, "stable")).toBe(first); expect(asked).toHaveLength(2);
});

it("gives another branch its own clip", async () => {
  const { asked, hear } = voices(), a = turn("b1", "Tell me about the result."), b = turn("b2", "Then what changed?");
  const first = await hear(a, "stable"), second = await hear(b, "stable");
  expect(second).not.toBe(first); expect([await hear(a, "stable"), await hear(b, "stable")]).toEqual([first, second]); expect(asked.map((x) => x.text)).toEqual(["Tell me about the result.", "Then what changed?"]);
});

it("never plays a placeholder tone that an older version saved", async () => {
  const { asked, hear } = voices(), old = turn("c", "An older line.", [{ id: "v", voice: "stable", delivery: "neutral", settings: {}, audioKey: "s2:old", chars: 14, audioSec: 1, latencyMs: 1, source: "fixture" }]);
  await (await getStore()).putAudio("s2:old", "s2", encodeWav(new Float32Array(99_999), 16000));
  expect(await hear(old, "stable")).toBeLessThan(99_999); expect(asked).toHaveLength(1);
});
