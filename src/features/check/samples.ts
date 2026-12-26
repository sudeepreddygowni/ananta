import type { Check, CheckLanguage } from "@/schemas/check";
import { clean, numbersIn } from "./numbers";

/**
 * Two made-up instructions, with three prepared answers each, in three languages. Hindi and Telugu are drafts that no fluent reader has checked.
 * They are ordinary text. The rules that check them are the same ones that check anybody's own words.
 */
export type SampleId = NonNullable<Check["sample"]>["id"];
export type Path = NonNullable<Check["sample"]>["path"];
type Said = Record<CheckLanguage, string>;
type Sample = { name: Said; where: Said; /** The same slots, by number, in every language. */ say: Said; base: number[]; replies: Record<Path, Said[]> };
const say = (en: string, hi: string, te: string): Said => ({ "en-IN": en, "hi-IN": hi, "te-IN": te });

export const SAMPLES: Record<SampleId, Sample> = {
  garment: {
    name: say("Cutting shirts", "कमीज़ें काटना", "చొక్కాలు కత్తిరించడం"), where: say("Garment unit", "कपड़ा कारख़ाना", "గార్మెంట్ యూనిట్"), base: [40, 38, 4],
    say: say("Cut {0} shirts from the blue cloth in size {1}. Finish before {2} in the afternoon. Don't use the red roll.", "नीले कपड़े से साइज़ {1} की {0} कमीज़ें काटिए। शाम {2} बजे से पहले पूरा कीजिए। लाल रोल इस्तेमाल मत कीजिए।", "నీలం గుడ్డతో సైజు {1} చొక్కాలు {0} కత్తిరించండి. సాయంత్రం {2} గంటల లోపు పూర్తి చేయండి. ఎర్ర రోల్ వాడకండి."),
    replies: {
      match: [say("I'll cut {0} shirts in size {1}, using the blue cloth. I'll be done before {2} in the afternoon, and I won't touch the red roll.", "मुझे शाम {2} बजे से पहले नीले कपड़े से {0} कमीज़ें काटनी हैं, साइज़ {1}। लाल रोल नहीं लेना है।", "సాయంత్రం {2} గంటల లోపు నీలం గుడ్డతో {0} చొక్కాలు కత్తిరిస్తాను, సైజు {1}. ఎర్ర రోల్ వాడను.")],
      number: [say("I'll cut {0} shirts in size {-1}, using the blue cloth. I'll be done before {2} in the afternoon, and I won't touch the red roll.", "मुझे शाम {2} बजे से पहले नीले कपड़े से {0} कमीज़ें काटनी हैं, साइज़ {-1}। लाल रोल नहीं लेना है।", "సాయంత్రం {2} గంటల లోపు నీలం గుడ్డతో {0} చొక్కాలు కత్తిరిస్తాను, సైజు {-1}. ఎర్ర రోల్ వాడను."), say("I'll cut them in size {1}.", "साइज़ {1} में काटनी हैं।", "సైజు {1} లో కత్తిరిస్తాను.")],
      open: [say("I'll cut shirts from the blue cloth in size {1}, and finish before {2}.", "मुझे नीले कपड़े से साइज़ {1} की कमीज़ें काटनी हैं, {2} बजे से पहले।", "నీలం గుడ్డతో సైజు {1} చొక్కాలు కత్తిరిస్తాను, {2} గంటల లోపు."), say("Around {0} shirts, before {2} in the afternoon. I won't use the red roll.", "करीब {0} कमीज़ें, शाम {2} बजे से पहले। लाल रोल नहीं लेना है।", "సుమారు {0} చొక్కాలు, సాయంత్రం {2} గంటల లోపు. ఎర్ర రోల్ వాడను.")],
    },
  },
  kitchen: {
    name: say("Moving supplies", "सामान ले जाना", "సరుకులు తీసుకెళ్లడం"), where: say("Canteen kitchen", "कैंटीन की रसोई", "క్యాంటీన్ వంటగది"), base: [12, 6, 2, 11],
    say: say("Take {0} kilos of rice and {1} kilos of dal to kitchen {2} before {3} in the morning. Don't wash the rice.", "{0} किलो चावल और {1} किलो दाल सुबह {3} बजे से पहले रसोई {2} में ले जाइए। चावल मत धोइए।", "{0} కిలోల బియ్యం, {1} కిలోల పప్పు ఉదయం {3} గంటల లోపు వంటగది {2}కి తీసుకెళ్లండి. బియ్యం కడగకండి."),
    replies: {
      match: [say("{0} kilos of rice and {1} kilos of dal go to kitchen {2}, before {3} in the morning. I won't wash the rice.", "मुझे सुबह {3} बजे से पहले रसोई {2} में {0} किलो चावल और {1} किलो दाल ले जानी है। चावल नहीं धोना है।", "ఉదయం {3} గంటల లోపు వంటగది {2}కి {0} కిలోల బియ్యం, {1} కిలోల పప్పు తీసుకెళ్తాను. బియ్యం కడగను.")],
      number: [say("{1} kilos of rice and {0} kilos of dal go to kitchen {2}, before {3} in the morning. I won't wash the rice.", "मुझे सुबह {3} बजे से पहले रसोई {2} में {1} किलो चावल और {0} किलो दाल ले जानी है। चावल नहीं धोना है।", "ఉదయం {3} గంటల లోపు వంటగది {2}కి {1} కిలోల బియ్యం, {0} కిలోల పప్పు తీసుకెళ్తాను. బియ్యం కడగను."), say("{0} kilos of rice and {1} kilos of dal.", "{0} किलो चावल और {1} किलो दाल।", "{0} కిలోల బియ్యం, {1} కిలోల పప్పు.")],
      open: [say("I'll take the rice and {1} packets of dal to the kitchen before {3} in the morning. Then I'll wash the rice.", "मुझे चावल और {1} पैकेट दाल सुबह {3} बजे से पहले रसोई में ले जानी है। फिर चावल धोना है।", "బియ్యం, {1} ప్యాకెట్ల పప్పు ఉదయం {3} గంటల లోపు వంటగదికి తీసుకెళ్తాను. తర్వాత బియ్యం కడుగుతాను."), say("{0} kilos of rice and {1} packets of dal, to kitchen {2}. I won't wash the rice.", "{0} किलो चावल और {1} पैकेट दाल, रसोई {2} में। चावल नहीं धोना है।", "{0} కిలోల బియ్యం, {1} ప్యాకెట్ల పప్పు, వంటగది {2}కి. బియ్యం కడగను.")],
    },
  },
};
const fill = (line: string, v: number[]) => line.replace(/\{(-?)(\d)\}/g, (_, less, i) => String(v[Number(i)]! - (less ? 2 : 0)));
export const instruction = (id: SampleId, l: CheckLanguage, v = SAMPLES[id].base) => fill(SAMPLES[id].say[l], v);

/** The numbers in a text whose other words are exactly those of a sample. Null for any other text. */
function slots(text: string, line: string, l: CheckLanguage): number[] | null {
  const shape = (s: string) => { const c = clean(s), n = numbersIn(c, l); let at = 0, out = ""; for (const x of n) { out += `${c.slice(at, x.start)}#`; at = x.end; } return { shape: (out + c.slice(at)).toLowerCase().replace(/[\s.।,]+/g, " ").trim(), nums: n.map((x) => x.value) }; };
  const order = [...line.matchAll(/\{(\d)\}/g)].map((m) => Number(m[1])), a = shape(text), b = shape(fill(line, order.map(() => 7)));
  if (a.shape !== b.shape || a.nums.length !== order.length) return null;
  const out: number[] = []; order.forEach((slot, i) => { out[slot] = a.nums[i]!; }); return out;
}
/** Which sample a text is, when only its numbers were changed. */
export function sampleOf(text: string, l: CheckLanguage): { id: SampleId; v: number[] } | null {
  for (const id of Object.keys(SAMPLES) as SampleId[]) { const v = slots(text, SAMPLES[id].say[l], l); if (v) return { id, v }; }
  return null;
}
/** The sample version's only translations: these two lines, with any numbers. Null for everything else. */
export const translateSample = (text: string, from: CheckLanguage, to: CheckLanguage) => { const s = sampleOf(text, from); return s && instruction(s.id, to, s.v); };
export const reply = (sample: NonNullable<Check["sample"]>, message: string, l: CheckLanguage, round: number) => { const list = SAMPLES[sample.id].replies[sample.path]; return fill(list[Math.min(round, list.length) - 1]![l], sampleOf(message, l)?.v ?? SAMPLES[sample.id].base); };
