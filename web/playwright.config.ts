
import { defineConfig, devices } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";

export default defineConfig({
  testDir: "./tests",

  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,

  expect: {
    timeout: 10000,
  },

  reporter: [
    ["list"],
    ["html", { open: "never" }],
  ],

  use: {
    baseURL: BASE_URL,
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],

  webServer: {
    command:
      "npm run build && npm run start -- --hostname 127.0.0.1 --port 3010",

    url: `${BASE_URL}/api/health`,

    reuseExistingServer: false,
    timeout: 180000,

    stdout: "pipe",
    stderr: "pipe",

    env: {
      PGHOST: "127.0.0.1",
      PGPORT: "5432",
      PGDATABASE: "stadiumhub_install_test",
      PGUSER: "stadiumhub_app",
    },
  },
});
