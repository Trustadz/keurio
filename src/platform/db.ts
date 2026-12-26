import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "./env";

declare global {
  var __keariPool: Pool | undefined;
}

const pool =
  globalThis.__keariPool ??
  new Pool({
    connectionString: env.databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__keariPool = pool;
}

export const db = drizzle(pool);

export type Database = typeof db;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type DatabaseExecutor = Database | Transaction;

export async function closeDb(): Promise<void> {
  await pool.end();
}
