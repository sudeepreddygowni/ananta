/** What exists today. `research.test.ts` checks every count against the study's plan and, where the clips are kept, against the real list. */
export const FIGURES = {
  /** Eight clips: four lines, once in each system. */
  pilot: { made: 8 },
  /** The study that was written first. Six pilot clips have the same words and settings, so they count. */
  study: { planned: 36, made: 6, waiting: 30 },
  /** Everything recorded with the latest checkpoint of Sarvam's TTS model: four pilot clips and one test line. */
  latest: { made: 5 },
  listeners: 0, findings: 0,
  /** The app's own ledger, at a planning price. The exact price is not confirmed. */
  credits: { counted: 2.52, approved: 75 },
  date: "26 December 2026",
} as const;
