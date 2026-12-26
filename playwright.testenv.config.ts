import "dotenv/config";
import { defineConfig } from "@playwright/test";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL is required for E2E tests");
if (testDatabaseUrl === process.env.DATABASE_URL) {
  throw new Error("Refusing to run E2E tests against the main DATABASE_URL");
}

export default defineConfig({
  testDir: "./tests/e2e-testenv",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  use: {
    baseURL: "http://localhost:3300",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run e2e:prepare && npm run start -- -p 3300",
    url: "http://localhost:3300/api/health",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl,
      TEST_DATABASE_URL: testDatabaseUrl,
      APP_URL: "http://localhost:3300",
      NODE_ENV: "production",
      PORT: "3300",
      UPLOAD_DIR: "tests/.tmp/uploads",
      TEST_ENVIRONMENT: "true",
    },
  },
});
