import "dotenv/config";
import { rm } from "node:fs/promises";

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) throw new Error("TEST_DATABASE_URL is required");
const databaseName = new URL(testUrl).pathname.replace(/^\//, "");
if (!databaseName.endsWith("_test")) {
  throw new Error(`Refusing to reset non-test database: ${databaseName}`);
}

process.env.DATABASE_URL = testUrl;

const [{ sql }, { db, closeDb }, { runMigrations }] = await Promise.all([
  import("drizzle-orm"),
  import("../src/platform/db"),
  import("../src/entrypoints/cli/migrate"),
]);

try {
  await db.execute(
    sql.raw(
      `DROP SCHEMA IF EXISTS "identity", "projects", "products", "purchases", "activity", "media", "research", "platform" CASCADE`,
    ),
  );
  await rm("tests/.tmp/uploads", { recursive: true, force: true });
  await runMigrations();
  console.log("Prepared disposable E2E database.");
} finally {
  await closeDb();
}
