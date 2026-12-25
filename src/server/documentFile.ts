import { inflateSync } from "node:zlib";
import { ProviderError } from "@/lib/http";

/** Pages are paid for one by one, and the reader has no page limit of its own, so they are counted here before anything is sent. */
export const MAX_PAGES = 2, MAX_FILE_BYTES = 4_000_000;
export type CheckedFile = { type: "application/pdf" | "image/png" | "image/jpeg"; pages: number };
const damaged = () => new ProviderError("file_damaged", "no");
const MAX_SIDE = 12_000, MAX_UNPACKED = 24_000_000;

/** Goes by what the bytes are, never by the name or the type the browser gave. */
export function inspectFile(bytes: ArrayBuffer): CheckedFile {
  const b = Buffer.from(bytes);
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") {
    const pages = countPages(b);
    if (pages > MAX_PAGES) throw new ProviderError("file_pages", "no");
    return { type: "application/pdf", pages };
  }
  const size = b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ? pngSize(b) : b.subarray(0, 3).toString("hex") === "ffd8ff" ? jpegSize(b) : null;
  if (size === null) throw new ProviderError("file_type", "no");
  if (!size.w || !size.h || size.w > MAX_SIDE || size.h > MAX_SIDE) throw damaged();
  return { type: size.type, pages: 1 };
}

function pngSize(b: Buffer) {
  if (b.length < 45 || b.toString("latin1", 12, 16) !== "IHDR" || b.lastIndexOf("IEND") < 0) throw damaged();
  return { type: "image/png" as const, w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function jpegSize(b: Buffer) {
  for (let at = 2; at + 9 < b.length && b[at] === 0xff; ) {
    const marker = b[at + 1]!;
    if (marker === 0xff) { at++; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { type: "image/jpeg" as const, h: b.readUInt16BE(at + 5), w: b.readUInt16BE(at + 7) };
    at += 2 + Math.max(2, b.readUInt16BE(at + 2));
  }
  throw damaged();
}

const type = (dict: string, name: string) => new RegExp(`/Type\\s{0,20}/${name}(?![A-Za-z])`).test(dict);
const ref = (dict: string, key: string) => { const m = new RegExp(`/${key}\\s{0,20}(\\d{1,10})\\s{1,20}\\d{1,5}\\s{1,20}R(?![A-Za-z])`).exec(dict); return m ? Number(m[1]) : null; };
/** A PDF name may spell its letters as numbers. */
const named = (dict: string) => dict.replace(/#([0-9a-f]{2})/gi, (_, h: string) => String.fromCharCode(Number.parseInt(h, 16)));

/**
 * Counts pages by walking the page tree, so it needs no PDF library and never runs or draws anything in the file. Unpacking is
 * limited, so a small file cannot fill the memory. Anything it cannot follow is refused rather than guessed.
 */
function countPages(b: Buffer): number {
  const raw = b.toString("latin1"), objects = new Map<number, string>(), find = /(\d{1,10})\s{1,20}\d{1,5}\s{1,20}obj(?![A-Za-z])|\btrailer\b/g, end = /endobj|stream\r?\n/g;
  let root: number | null = null, left = MAX_UNPACKED;
  const heading = (dict: string) => { if (/\/Encrypt(?![A-Za-z])/.test(dict)) throw new ProviderError("file_locked", "no"); root = ref(dict, "Root") ?? root; };
  for (let m = find.exec(raw); m; m = find.exec(raw)) {
    const from = find.lastIndex;
    if (m[1] === undefined) { const stop = raw.indexOf("startxref", from); heading(named(raw.slice(from, stop < 0 ? from + 5000 : Math.min(stop, from + 5000)))); continue; }
    end.lastIndex = from;
    const stop = end.exec(raw);
    if (!stop) break; // cut short: what is missing decides below whether it can still be read
    const dict = named(raw.slice(from, Math.min(stop.index, from + 200_000)));
    find.lastIndex = end.lastIndex;
    objects.set(Number(m[1]), dict);
    if (stop[0] === "endobj") continue;
    const close = raw.indexOf("endstream", end.lastIndex);
    if (close < 0) break;
    find.lastIndex = close + 9;
    if (type(dict, "XRef")) heading(dict);
    if (!type(dict, "ObjStm")) continue;
    const data = b.subarray(end.lastIndex, close);
    let body: string;
    try {
      const filter = /\/Filter\s{0,20}\[?\s{0,20}\/(\w{1,30})/.exec(dict)?.[1];
      if ((filter && filter !== "FlateDecode") || /\/Predictor/.test(dict)) throw damaged();
      const open = filter ? inflateSync(data, { maxOutputLength: left, finishFlush: 2 }) : data;
      left -= open.length; body = open.toString("latin1");
    } catch { throw damaged(); }
    const first = Number(/\/First\s{0,20}(\d{1,9})/.exec(dict)?.[1]), many = Number(/\/N\s{0,20}(\d{1,7})/.exec(dict)?.[1]);
    const heads = body.slice(0, first).trim().split(/\s+/).map(Number);
    if (!first || !(heads.length >= many * 2)) throw damaged();
    for (let i = 0; i < many; i++) objects.set(heads[i * 2]!, named(body.slice(first + heads[i * 2 + 1]!, i + 1 < many ? first + heads[i * 2 + 3]! : undefined)));
  }
  const top = root === null ? null : ref(objects.get(root) ?? "", "Pages");
  if (top === null) throw damaged();
  const seen = new Set<number>(), open = [top];
  let pages = 0;
  while (open.length && pages <= MAX_PAGES) {
    const n = open.pop()!, dict = objects.get(n);
    if (dict === undefined || seen.has(n) || seen.size > 5000) throw damaged();
    seen.add(n);
    if (!/\/Kids(?![A-Za-z])/.test(dict)) { if (!type(dict, "Page")) throw damaged(); pages++; continue; }
    const far = ref(dict, "Kids"), list = far === null ? /\/Kids\s{0,20}\[([^\]]*)\]/.exec(dict)?.[1] : objects.get(far);
    if (list === undefined) throw damaged();
    for (const k of list.matchAll(/(\d{1,10})\s{1,20}\d{1,5}\s{1,20}R/g)) open.push(Number(k[1]));
  }
  // The file's own total counts too when it is higher, because the reader may go by it.
  if (!pages) throw damaged();
  return Math.max(pages, Number(/\/Count\s{0,20}(\d{1,9})/.exec(objects.get(top)!)?.[1] ?? 0));
}
