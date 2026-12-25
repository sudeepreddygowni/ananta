import { afterEach, describe, expect, it, vi } from "vitest";
import { askSpeech } from "@/lib/api";

const ask = { text: "Hello", language: "en-IN", voice: "latest", delivery: "neutral", settings: {} } as const;
const answer = (voice: string | null) => vi.stubGlobal("fetch", async () => new Response(new ArrayBuffer(8), { headers: { "x-ananta-source": "fixture", ...(voice && { "x-ananta-voice": voice }) } }));
afterEach(() => vi.unstubAllGlobals());

describe("which voice spoke", () => {
  it("accepts the voice that was asked for", async () => { answer("latest"); expect((await askSpeech(ask)).source).toBe("fixture"); });
  it.each(["stable", null])("refuses audio from another voice (%s), so a comparison is never mislabelled", async (voice) => { answer(voice); await expect(askSpeech(ask)).rejects.toMatchObject({ code: "model_invalid" }); });
});
