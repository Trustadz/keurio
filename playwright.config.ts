import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL is required for E2E tests");
if (testDatabaseUrl === process.env.DATABASE_URL) {
  throw new Error("Refusing to run E2E tests against the main DATABASE_URL");
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run e2e:mock-oidc",
      url: "http://localhost:3200/.well-known/openid-configuration",
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npm run e2e:prepare && npm run start -- -p 3100",
      url: "http://localhost:3100/api/health",
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...process.env,
        DATABASE_URL: testDatabaseUrl,
        TEST_DATABASE_URL: testDatabaseUrl,
        APP_URL: "http://localhost:3100",
        NODE_ENV: "production",
        PORT: "3100",
        UPLOAD_DIR: "tests/.tmp/uploads",
        POCKETID_ISSUER: "http://localhost:3200",
        POCKETID_CLIENT_ID: "keari-test",
        POCKETID_CLIENT_SECRET: "keari-test-secret",
      },
    },
  ],
});
