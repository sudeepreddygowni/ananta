import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { speak } from "@/lib/speech";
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
