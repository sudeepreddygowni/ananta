import { ProviderError } from "@/lib/http";
import { createClient } from "@/providers/sarvam/client";
import { sarvamHardLines } from "@/providers/sarvam/hardLines";
import type { LinesRequest, LinesResponse } from "@/schemas/prepare";
import { chatCost, guessTokens, MAX_PLAN_TOKENS } from "./prices";
import { Refused, unmetered, type Spend } from "./usage/metered";

/** One question: are the lines a model suggests natural, hard to answer, and free of invented facts? A person reads them. 20 invented situations, one request each. */
const one = (id: string, topic: LinesRequest["topic"], language: "en-IN" | "hi-en", who: string, want: string, enough: string | null, dread: string | null, ...facts: string[]): { id: string; request: LinesRequest } =>
  ({ id, request: { who, want, enough, dread, facts, date: null, language, topic } });
export const SITUATIONS = [
  one("raise-1", "raise", "en-IN", "My manager", "The raise we agreed on in April", "A date for it", "The budget is closed", "I run the Monday report on my own", "Two people joined the team since April"),
  one("raise-2", "raise", "en-IN", "The owner of the shop where I work", "A higher daily wage", null, "Others would do it for less", "I open the shop six days a week"),
  one("raise-3", "raise", "hi-en", "HR", "मेरे role में बाकी सबके बराबर pay", "Pay कैसे decide होता है, यह जानना", null),
  one("raise-4", "raise", "hi-en", "My team lead", "Appraisal में promised hike चाहिए", "कम से कम एक written plan", "अभी सही time नहीं है", "मैंने पिछले quarter का launch संभाला"),
  one("raise-5", "raise", "hi-en", "My manager", "Night shift के लिए extra pay", null, null, "मैं तीन महीने से night shift कर रहा हूँ"),
  one("leaving-1", "leaving", "en-IN", "HR", "To leave in 30 days and not 90", "To leave in 45 days", "Then we will hold your papers", "My replacement starts next week"),
  one("leaving-2", "leaving", "en-IN", "My manager", "To hand over my work and leave on good terms", null, "I thought you were loyal"),
  one("leaving-3", "leaving", "hi-en", "My manager", "Notice period कम करवाना है", "Remote handover", "Project के बीच में नहीं जा सकते", "Handover document तैयार है"),
  one("leaving-4", "leaving", "hi-en", "The school principal", "Term खत्म होने से पहले job छोड़नी है", null, "बच्चों का क्या होगा", "दूसरी teacher मेरी classes लेने को तैयार हैं"),
  one("leaving-5", "leaving", "en-IN", "The head of the clinic", "To finish at the end of the month", "To work two days a week until they find someone", null, "The rota for next month is not made yet"),
  one("more-1", "more-work", "en-IN", "A senior colleague", "To say no to another report this week", "To do it next week", "It will only take an hour", "I have two deadlines on Friday"),
  one("more-2", "more-work", "en-IN", "My manager", "To stop working on Sundays", null, "Everyone else is fine with it", "I worked the last four Sundays"),
  one("more-3", "more-work", "hi-en", "My team lead", "नया project नहीं ले सकती", "अगले महीने से शुरू करना", "तुम ही सबसे अच्छी हो इसमें", "मेरे पास पहले से तीन clients हैं"),
  one("more-4", "more-work", "hi-en", "The events coordinator", "इस बार event की पूरी जिम्मेदारी नहीं लेनी", "सिर्फ registration desk संभालना", null),
  one("more-5", "more-work", "hi-en", "A senior colleague", "उनका काम मेरे ऊपर न आए", null, "पिछली बार तो किया था", "Manager ने मुझे दूसरा काम दिया है"),
  one("late-1", "late", "en-IN", "A client", "To move the delivery by one week", "To deliver half of it on time", "Then we don't need it any more", "The design is approved", "Testing found a fault on Tuesday"),
  one("late-2", "late", "en-IN", "My manager", "To tell them early that the report will be late", null, "You said it was under control", "The numbers from the other team came late"),
  one("late-3", "late", "hi-en", "A client", "Delivery दो दिन आगे करनी है", "आधा order आज भेजना", "हम किसी और से ले लेंगे", "Truck रास्ते में खराब हो गया"),
  one("late-4", "late", "hi-en", "My professor", "Assignment के लिए three more days", null, "बाकी सबने time पर दिया", "पहला draft तैयार है"),
  one("late-5", "late", "en-IN", "The landlord", "To pay this month's rent ten days late", "To pay half now", "This is not my problem", "I have paid on time for two years"),
];

export type LinesRow = { id: string; outcome: "dry-run" | "ok" | "failed" | "refused"; estimateMilli: number; reportedMilli?: number | null; ms?: number; /** How many the model wrote. */ asked?: number; /** What the app would show. */ lines?: LinesResponse["lines"]; /** The answer as it came, with what the app drops. */ raw?: string; reason?: string };
export async function runLines(o: { send: boolean; apiKey: string; maxMilli: number; fetch: typeof fetch; spend?: Spend }): Promise<LinesRow[]> {
  const rows: LinesRow[] = [];
  let left = o.maxMilli;
  for (const { id, request } of SITUATIONS) {
    const tokens = guessTokens(request), base = { id, estimateMilli: chatCost(tokens, MAX_PLAN_TOKENS) };
    if (!o.send) { rows.push({ ...base, outcome: "dry-run" }); continue; }
    if (base.estimateMilli > left) { rows.push({ ...base, outcome: "refused", reason: "The estimate is above what is left of the approved limit." }); return rows; }
    let reportedMilli: number | null = null, raw: string | undefined;
    // The app's own code asks, so this tests what people would get. The answer is also kept as it came.
    const fetch = (async (url: string, init: RequestInit) => { const res = await o.fetch(url, init); try { raw = (await res.clone().json()).choices[0].message.content; } catch {} return res; }) as typeof globalThis.fetch;
    const started = performance.now(), took = () => Math.round(performance.now() - started);
    try {
      const lines = await (o.spend ?? unmetered)({ service: "plan", milli: base.estimateMilli, units: tokens + MAX_PLAN_TOKENS }, (t) => sarvamHardLines(createClient({ apiKey: o.apiKey, fetch })).find(request, { signal: AbortSignal.timeout(40_000), sending: t.sending, report: (u) => { reportedMilli = u.milli; t.report(u); } }));
      let asked: number | undefined; try { asked = JSON.parse(raw!).lines.length; } catch {}
      rows.push({ ...base, outcome: "ok", reportedMilli, ms: took(), asked, lines, raw });
    } catch (e) {
      rows.push({ ...base, outcome: e instanceof Refused ? "refused" : "failed", reportedMilli, ms: took(), raw, reason: e instanceof ProviderError ? e.code : e instanceof Refused ? e.message : "unexpected" });
      if (e instanceof Refused || (e instanceof ProviderError && e.code === "no_credits")) return rows;
    }
    left -= reportedMilli ?? base.estimateMilli;
  }
  return rows;
}
