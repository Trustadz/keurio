import { PgBoss } from "pg-boss";
import { env } from "@/platform/env";

export const PGBOSS_SCHEMA = "pgboss";

export function createQueue() {
  return new PgBoss({
    connectionString: env.databaseUrl,
    schema: PGBOSS_SCHEMA,
    migrate: true,
    createSchema: true,
    supervise: true,
    schedule: true,
  });
}
