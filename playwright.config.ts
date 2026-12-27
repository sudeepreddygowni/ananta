import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const live = process.env.ANANTA_E2E_URL; // set to check a deployed site instead of a local build
export default defineConfig({
  testDir: "tests/e2e", fullyParallel: true, workers: process.env.CI ? 2 : 4, retries: 0, timeout: 30_000, expect: { timeout: 7_000 },
  reporter: process.env.CI ? [["list"], ["github"]] : "line",
  use: { headless: true, baseURL: live ?? `http://localhost:${port}`, trace: "retain-on-failure", actionTimeout: 7_000 },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, permissions: ["microphone"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "--mute-audio"] } } },
    { name: "webkit-phone", testMatch: /possibilities|journeys|check|prepare|study|profile|lab/, grep: /@phone/, use: { ...devices["iPhone 14"] } },
  ],
  ...(!live && { webServer: { command: `npx next start --port ${port}`, url: `http://localhost:${port}`, reuseExistingServer: !process.env.CI, env: { ANANTA_PROVIDER_MODE: "mock", ANANTA_MOCK_DELAY_MS: "60" } } }),
});
