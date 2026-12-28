import { describe, expect, it } from "vitest";
import { clean, numbersIn } from "@/features/check/numbers";
import type { CheckLanguage } from "@/schemas/check";

const read = (text: string, l: CheckLanguage = "en-IN") => numbersIn(clean(text), l).map((n) => n.value);
const clocks = (text: string, l: CheckLanguage = "en-IN") => numbersIn(clean(text), l).map((n) => n.clock && `${n.clock.h}:${String(n.clock.m).padStart(2, "0")}`);

describe("numbers in a sentence", () => {
  it.each<[string, CheckLanguage, number[]]>([
    ["Cut 40 shirts in size 38", "en-IN", [40, 38]], ["forty shirts, size thirty-eight", "en-IN", [40, 38]], ["thirty eight", "en-IN", [38]], ["one hundred and twenty boxes", "en-IN", [120]], ["two dozen plates", "en-IN", [24]], ["a dozen", "en-IN", [12]], ["2 dozen", "en-IN", [24]],
    ["1,200 bricks", "en-IN", [1200]], ["2.5 kilos", "en-IN", [2.5]], ["30 8", "en-IN", [30, 8]], ["one box", "en-IN", [1]], ["use the red one", "en-IN", []], ["no one is there", "en-IN", []], ["fourteen", "en-IN", [14]],
    ["साइज़ ३८ की चालीस कमीज़ें", "hi-IN", [38, 40]], ["छत्तीस", "hi-IN", [36]], ["अड़तीस", "hi-IN", [38]], ["दो कमीज़ें काट दो", "hi-IN", [2]], ["रसोई दो", "hi-IN", [2]], ["सब धो दो।", "hi-IN", []], ["एक सौ बीस", "hi-IN", [120]], ["दो दर्जन", "hi-IN", [24]], ["सत्तावन", "hi-IN", [57]],
    ["సైజు ముప్పై ఎనిమిది", "te-IN", [38]], ["వంటగది 2కి", "te-IN", [2]], ["౩౮", "te-IN", [38]], ["నూట ఇరవై", "te-IN", [120]], ["పన్నెండు కిలోల", "te-IN", [12]], ["రెండు డజన్ల", "te-IN", [24]], ["నలభై చొక్కాలు", "te-IN", [40]],
  ])("%s", (text, l, want) => expect(read(text, l)).toEqual(want));
  it.each<[string, CheckLanguage, string[]]>([["before 4:30", "en-IN", ["4:30"]], ["at 4.30", "en-IN", ["4:30"]], ["half past four", "en-IN", ["4:30"]], ["four thirty", "en-IN", ["4:30"]], ["quarter to five", "en-IN", ["4:45"]], ["साढ़े चार बजे", "hi-IN", ["4:30"]], ["सवा पाँच बजे", "hi-IN", ["5:15"]], ["पौने पाँच बजे", "hi-IN", ["4:45"]], ["నాలుగున్నర గంటలకు", "te-IN", ["4:30"]]])("time %s", (text, l, want) => expect(clocks(text, l)).toEqual(want));
  it("says where each number stands", () => { const text = clean("Cut forty-two shirts"), [n] = numbersIn(text, "en-IN"); expect(text.slice(n!.start, n!.end)).toBe("forty-two"); });
  it("reads every number from 1 to 99 back from its Hindi and Telugu words", async () => {
    const { HINDI, telugu } = await import("@/features/check/numbers");
    for (let n = 1; n <= 99; n++) { expect(new Set(HINDI).size).toBe(100); expect(read(`साइज़ ${HINDI[n]} है`, "hi-IN"), HINDI[n]).toEqual([n]); expect(read(`సైజు ${telugu(n)}`, "te-IN"), telugu(n)).toEqual([n]); }
  });
});
