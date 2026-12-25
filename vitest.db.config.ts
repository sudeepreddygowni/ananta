import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

if (!process.env.ANANTA_TEST_DATABASE_URL) throw new Error("Set ANANTA_TEST_DATABASE_URL to an empty test database.");

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/db/**/*.test.ts"] },
});
