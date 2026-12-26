import { pathToFileURL } from "node:url";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { closeDb, db } from "../../platform/db";

export async function runMigrations(): Promise<void> {
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS "platform"`);
  await migrate(db, {
    migrationsFolder: "drizzle",
    migrationsSchema: "platform",
    migrationsTable: "keari_migrations",
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runMigrations()
    .then(async () => {
      console.log("Keari migrations applied.");
      await closeDb();
    })
    .catch(async (error: unknown) => {
      console.error("Keari migrations failed.");
      console.error(error instanceof Error ? error.message : error);
      await closeDb().catch(() => undefined);
      process.exitCode = 1;
    });
}
