import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:8000", trace: "on-first-retry", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    { command: "node e2e/mock-api.mjs", url: "http://127.0.0.1:9010/health", reuseExistingServer: false, timeout: 20_000 },
    { command: "MEDUSA_BACKEND_URL=http://127.0.0.1:9010 NEXT_PUBLIC_API_URL=http://127.0.0.1:9010 bun run dev", url: "http://localhost:8000", reuseExistingServer: false, timeout: 60_000 },
  ],
})
