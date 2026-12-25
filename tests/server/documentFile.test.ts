import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { inspectFile } from "@/server/documentFile";
import { jpeg, pdf, png, text } from "./files";

const why = (bytes: ArrayBuffer) => { try { return inspectFile(bytes); } catch (e) { return (e as { code: string }).code; } };

describe("what a file really is", () => {
  it.each([["one page", pdf(1), 1], ["two pages", pdf(2), 2], ["two pages in packed objects", pdf(2, { packed: true }), 2]])("counts %s", (_, f, pages) => { expect(why(f)).toEqual({ type: "application/pdf", pages }); });
  it("reads pictures as one page", () => { expect([why(png()), why(jpeg())]).toEqual([{ type: "image/png", pages: 1 }, { type: "image/jpeg", pages: 1 }]); });
  it.each([
    ["three pages", pdf(3), "file_pages"], ["three packed pages", pdf(3, { packed: true }), "file_pages"], ["a page count that says less than it holds", pdf(4, { count: 1 }), "file_pages"], ["a page count that says more", pdf(1, { count: 9 }), "file_pages"],
    ["no pages", pdf(0), "file_damaged"], ["a locked file", pdf(1, { encrypted: true }), "file_locked"], ["a locked, packed file", pdf(1, { encrypted: true, packed: true }), "file_locked"],
    ["a cut file", pdf(2).slice(0, 90), "file_damaged"], ["nothing", new ArrayBuffer(0), "file_type"], ["a Word file", text("PK\x03\x04word/document.xml"), "file_type"], ["a TIFF", text("II*\0aaaaaaaaaaaaaaaa"), "file_type"], ["plain text", text("My CV"), "file_type"], ["a web page", text("<html>%PDF-1.7</html>"), "file_type"],
    ["a huge picture", png(20_000, 20_000), "file_damaged"], ["an empty picture", png(0, 10), "file_damaged"], ["half a picture", png().slice(0, 20), "file_damaged"],
  ])("refuses %s", (_, f, code) => { expect(why(f)).toBe(code); });
  it("uses the newest version of a page list that was edited", () => { expect(why(pdf(2, { tail: "2 0 obj\n<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF" }))).toEqual({ type: "application/pdf", pages: 1 }); });
  it("is not fooled by page lists inside other data, by loops, or by names in disguise", () => {
    expect(why(pdf(3, { extra: "40 0 obj\n<< /Length 60 >>\nstream\n2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj    \nendstream\nendobj\n" }))).toBe("file_pages");
    expect(why(text("%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [2 0 R] >>\nendobj\ntrailer\n<< /Root 1 0 R >>"))).toBe("file_damaged");
    expect(why(text(Buffer.from(pdf(3)).toString("latin1").replace("/Kids", "/#4bids")))).toBe("file_pages");
  });
  it("stops at a file that grows without end when opened", () => {
    const bomb = deflateSync(Buffer.alloc(80_000_000)).toString("latin1");
    const started = performance.now();
    expect(why(text(`%PDF-1.7\n1 0 obj\n<< /Type /ObjStm /N 1 /First 4 /Filter /FlateDecode /Length ${bomb.length} >>\nstream\n${bomb}\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>`))).toBe("file_damaged");
    expect(performance.now() - started).toBeLessThan(1500);
  });
  it("stays quick on four megabytes of nonsense", () => {
    for (const bit of ["1 ", "1 0 obj ", "[<<", "stream\n", "/Kids "]) { const started = performance.now(); why(text(`%PDF-1.7\n${bit.repeat(Math.floor(4e6 / bit.length))}`)); expect(performance.now() - started).toBeLessThan(1500); }
  });
});
