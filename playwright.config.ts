import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.tmp/results",
  globalSetup: "./e2e/global-setup.ts",
  // Tests share one database and one server.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://localhost:${PORT}`,
    locale: "en-US",
    timezoneId: "UTC",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node e2e/setup-db.mjs && npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/settings`,
    // Never attach to a running server: it could be using the live database.
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      // Real environment variables take priority over .env in Next.js.
      DATABASE_URL: `file:${path.join(__dirname, "e2e/.tmp/test.db")}`,
      DATABASE_AUTH_TOKEN: "",
      TZ: "UTC",
      LC_ALL: "en_US.UTF-8",
    },
  },
});
