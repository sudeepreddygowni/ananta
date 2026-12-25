import { expect, it } from "vitest";
import { problemOf, PROBLEMS } from "@/lib/recorder";

const e = (name: string, message = "") => new DOMException(message, name);
it("tells a blocked page, a closed question and a blocked browser apart, because each has a different fix", () => {
  expect([e("NotAllowedError", "Permission denied"), e("NotAllowedError", "Permission dismissed"), e("NotAllowedError", "Permission denied by system"), e("NotFoundError"), e("NotReadableError"), new Error("x")].map(problemOf))
    .toEqual(["denied", "dismissed", "system", "no-device", "in-use", "failed"]);
  expect(PROBLEMS.system).toMatch(/Privacy/); for (const text of Object.values(PROBLEMS)) expect(text).toMatch(/type|again/i);
});
