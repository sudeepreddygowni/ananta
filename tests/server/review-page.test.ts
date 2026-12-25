import { afterEach, describe, expect, it, vi } from "vitest";
import Page from "@/app/lab/review/page";

afterEach(() => vi.unstubAllEnvs());
describe("the private review page", () => {
  it("does not exist on a deployed site", () => { vi.stubEnv("VERCEL", "1"); expect(() => Page()).toThrow(/404|NOT_FOUND/); });
  it("exists on the owner's machine", () => { vi.stubEnv("VERCEL", ""); expect(Page()).toBeTruthy(); });
});
