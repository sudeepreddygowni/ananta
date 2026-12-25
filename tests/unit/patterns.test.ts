import { describe, expect, it } from "vitest";
import { inventsFigures } from "@/features/assist/placeholders";
import { writtenIn } from "@/features/languages/registry";
import { quoteFor } from "@/providers/mock/analyse";

/** Time for the text and for one eight times as long. A pattern that rereads what it has read takes about 64 times as long; a fair one, about 8. */
const growth = (run: (n: number) => void) => { const time = (n: number) => { let best = Infinity; for (let i = 0; i < 3; i++) { const t = performance.now(); run(n); best = Math.min(best, performance.now() - t); } return best; }; time(2000); return time(64_000) / Math.max(time(8000), 0.2); };

describe("patterns that read what people type", () => {
  it("stay fast on long, awkward text", () => {
    expect(growth((n) => writtenIn("[".repeat(n), "en-IN"))).toBeLessThan(30);
    expect(growth((n) => quoteFor("9".repeat(n), "money"))).toBeLessThan(30);
    expect(growth((n) => inventsFigures(`1${",".repeat(n)}x`, ""))).toBeLessThan(30);
  });
  it("still read ordinary text as before", () => {
    expect(writtenIn("[your result] आपने क्या किया", "hi-IN")).toBe(true); expect(writtenIn("[aaaaaaaaaaaaaaaaaaaa] हाँ", "hi-IN")).toBe(true);
    for (const t of ["₹9,40,000", "9.4 lakh", "12 LPA", "₹ 50,000", "नौ 9 लाख"]) expect(quoteFor(`Yes. I want ${t} now. Fine.`, "money")).toContain(t);
    expect(inventsFigures("It fell by 1,200.5, then 30.", "1200.5 and 30")).toBe(false); expect(inventsFigures("About 31.", "30")).toBe(true); expect(inventsFigures("१२ लोग", "१२")).toBe(false);
  });
});
