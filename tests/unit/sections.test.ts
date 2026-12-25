import { describe, expect, it } from "vitest";
import { LAB_SECTIONS, sectionOf } from "@/features/lab/sections";

describe("the sections of the Voice Lab", () => {
  it("opens the Studio at the plain address and for a tab it doesn't know", () => { expect(sectionOf("/lab", null)?.label).toBe("Speech Studio"); expect(sectionOf("/lab", "nonsense")?.label).toBe("Speech Studio"); });
  it("keeps every address that was shared before", () => { expect([sectionOf("/lab", "listen")?.label, sectionOf("/lab", "results")?.label]).toEqual(["Blind Listening", "Results"]); });
  it("gives every section its own address that leads back to it", () => { for (const x of LAB_SECTIONS.filter((y) => y.tab !== "study")) { const u = new URL(x.href, "http://x"); expect(sectionOf(u.pathname, u.searchParams.get("tab"))).toBe(x); } expect(new Set(LAB_SECTIONS.map((x) => x.href)).size).toBe(5); });
  it("keeps the study on a page of its own, with nothing around it", () => { expect(LAB_SECTIONS.find((x) => x.tab === "study")?.href).toBe("/lab/study"); expect(sectionOf("/lab/study", null)).toBeNull(); });
  it("never lists the owner's private review", () => { expect(sectionOf("/lab/review", null)).toBeFalsy(); expect(JSON.stringify(LAB_SECTIONS)).not.toMatch(/review/i); });
});
