import "dotenv/config";

if (!process.env.TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL is required for integration tests");
}
if (process.env.TEST_DATABASE_URL === process.env.DATABASE_URL) {
  throw new Error("Refusing to run integration tests against the main DATABASE_URL");
}

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = process.env.APP_URL ?? "http://localhost:3000";
process.env.BETTER_AUTH_SECRET =
  process.env.BETTER_AUTH_SECRET ?? "integration-test-secret-integration-test-secret";
process.env.UPLOAD_DIR = "tests/.tmp/integration-uploads";
