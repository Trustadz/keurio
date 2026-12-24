import { closeDb } from "../../platform/db";
import { createQueue } from "../../modules/automation/public";

const boss = createQueue();

boss.on("error", (error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      service: "worker",
      message: "Queue error",
      error: error instanceof Error ? error.message : String(error),
    }),
  );
});

let stopping = false;

async function stop(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  console.log(JSON.stringify({ level: "info", service: "worker", message: `Stopping on ${signal}` }));
  await boss.stop({ graceful: true, timeout: 30_000 }).catch(() => undefined);
  await closeDb().catch(() => undefined);
}

process.on("SIGINT", () => void stop("SIGINT"));
process.on("SIGTERM", () => void stop("SIGTERM"));

boss
  .start()
  .then(() => {
    console.log(
      JSON.stringify({
        level: "info",
        service: "worker",
        message:
          "Worker started. This version has no scheduled product jobs; price monitoring arrives in the monitoring milestone.",
      }),
    );
  })
  .catch(async (error: unknown) => {
    console.error(
      JSON.stringify({
        level: "error",
        service: "worker",
        message: "Worker failed to start",
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    await closeDb().catch(() => undefined);
    process.exitCode = 1;
  });
