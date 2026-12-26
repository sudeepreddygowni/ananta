import type { Page, Route } from "@playwright/test";
import { encodeWav } from "../../src/lib/wav";

/**
 * How the pages behave in a live conversation. The server in these tests can never go live, so its answers are written here.
 * This checks the screens only. It says nothing about any Sarvam model.
 */
export const open = { available: true, active: true, expiresAt: "2030-01-01T10:00:00.000Z", kind: "demo", creditsLeft: 30 };
export const closed = { available: true, active: false, expiresAt: null, kind: null, creditsLeft: null };
const wav = Buffer.from(encodeWav(Float32Array.from({ length: 8000 }, (_, i) => Math.sin(i / 9) * 0.3), 16000));
export const refuse = (r: Route, status: number, code: string, message: string) => r.fulfill({ status, json: { error: { code, message, retryable: false, requestId: "x" } } });

export async function pretend(page: Page) {
  const seen: { path: string; headers: Record<string, string>; body: string | null }[] = [], state = { access: closed as object, ended: false };
  const live = (path: string, answer: (r: Route) => Promise<void>) => page.route(`**/api/${path}*`, async (r) => {
    seen.push({ path, headers: r.request().headers(), body: path === "transcribe" ? null : r.request().postData() });
    if (r.request().headers()["x-ananta-mode"] !== "live") return r.fallback();
    if (state.ended) return refuse(r, 401, "unauthorised", "Your access has ended.");
    return answer(r);
  });
  await page.route("**/api/access", async (r) => { const m = r.request().method(); if (m === "POST") { if (JSON.parse(r.request().postData()!).code !== "the-right-code") return refuse(r, 401, "unauthorised", "No."); state.access = open; state.ended = false; } if (m === "DELETE") state.access = closed; return r.fulfill({ json: state.access }); });
  await live("capabilities", (r) => r.fulfill({ json: { source: "live", voices: [{ key: "stable", label: "Bulbul", note: "n", controls: [] }, { key: "latest", label: "The latest checkpoint of Sarvam's TTS model", note: "n", controls: [], languages: ["en-IN", "te-IN"] }] } }));
  await live("speech", (r) => r.fulfill({ body: wav, contentType: "audio/wav", headers: { "x-ananta-source": "live", "x-ananta-voice": JSON.parse(r.request().postData()!).voice, "x-ananta-cost": "100" } }));
  await live("turn", (r) => { const b = JSON.parse(r.request().postData()!); return r.fulfill({ headers: { "x-ananta-cost": "40" }, json: { source: "live", character: { text: "சரி. நீங்கள் என்ன செய்தீர்கள்?", delivery: "warm" }, state: { ...b.state, turn: b.state.turn + 1, phase: "probe" } } }); });
  await live("assess", (r) => r.fulfill({ json: { source: "live", judgements: [] } }));
  return { seen, state };
}
