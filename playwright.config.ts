import { defineConfig, devices } from "@playwright/test";

// Production build on its own port: closer to the deployed app, and never reuses a dev server
// started with other env (e.g. a real API key).
const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    timeout: 180_000,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    // Rules-only, so results are deterministic even if .env.local holds a model key.
    env: { RATE_LIMIT_PER_MIN: "1000", LLM_API_KEY: "", LLM_MODEL: "" },
  },
});
