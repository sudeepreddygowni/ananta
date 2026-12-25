import { beforeEach, vi } from "vitest";

// No automated test may open a network connection. Credits depend on it.
beforeEach(() => {
  vi.stubGlobal("fetch", (input: unknown) => {
    throw new Error(`Network access is blocked in tests: ${String(input)}`);
  });
});
