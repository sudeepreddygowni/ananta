import { deflateSync } from "node:zlib";

const latin = (s: string) => new Uint8Array(Buffer.from(s, "latin1")).buffer;
/** A small PDF with this many pages. Nothing in it is about a real person. */
export function pdf(pages: number, o: { packed?: boolean; encrypted?: boolean; count?: number; tail?: string; extra?: string } = {}): ArrayBuffer {
  const kids = Array.from({ length: pages }, (_, i) => i + 3), objects: [number, string][] = [[1, "<< /Type /Catalog /Pages 2 0 R >>"], [2, `<< /Type /Pages /Count ${o.count ?? pages} /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] >>`], ...kids.map((k): [number, string] => [k, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>"])];
  const lock = o.encrypted ? " /Encrypt 99 0 R" : "", plain = ([n, body]: [number, string]) => `${n} 0 obj\n${body}\nendobj\n`;
  let out = "%PDF-1.7\n" + (o.extra ?? "");
  if (o.packed) {
    let at = 0; const heads = objects.map(([n, b]) => { const h = `${n} ${at}`; at += b.length + 1; return h; }).join(" ") + " ", data = deflateSync(Buffer.from(heads + objects.map(([, b]) => b).join(" "), "latin1")).toString("latin1");
    out += `50 0 obj\n<< /Type /ObjStm /N ${objects.length} /First ${heads.length} /Filter /FlateDecode /Length ${data.length} >>\nstream\n${data}\nendstream\nendobj\n51 0 obj\n<< /Type /XRef /Root 1 0 R${lock} /Length 3 >>\nstream\nabc\nendstream\nendobj\n`;
  } else out += objects.map(plain).join("") + `trailer\n<< /Root 1 0 R${lock} >>\n`;
  return latin(`${out}startxref\n0\n%%EOF\n${o.tail ?? ""}`);
}
export const png = (w = 800, h = 1000): ArrayBuffer => { const b = Buffer.alloc(45); Buffer.from("89504e470d0a1a0a0000000d49484452", "hex").copy(b); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); b.write("IEND", 37, "latin1"); return new Uint8Array(b).buffer; };
export const jpeg = (w = 800, h = 1000): ArrayBuffer => { const b = Buffer.from("ffd8ffe00004000affc0000b08000000000101110000ffda0002ffd9", "hex"); b.writeUInt16BE(h, 13); b.writeUInt16BE(w, 15); return new Uint8Array(b).buffer; };
export const text = latin;
