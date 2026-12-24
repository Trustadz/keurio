import { parseArgs } from "node:util";
import { closeDb } from "../../platform/db";
import { AppError, errorMessage } from "../../shared/errors";
import {
  bootstrapFirstAdmin,
  clearUserPasskeys,
  createUser,
  findUserByEmail,
  getInstanceInfo,
  issueEnrollment,
  listUsers,
  revokeUserSessionsForAdmin,
  setUserDisabled,
  setUserRole,
  updateUserEmail,
  updateUserName,
} from "../../application/identity";
import { systemActor } from "../../application/actor";

const HELP = `Keurio operator commands

Usage:
  npm run keurio -- bootstrap --name "Tristan" --email you@example.com
  npm run keurio -- users list
  npm run keurio -- users create --name "Name" --email user@example.com --role user
  npm run keurio -- users enroll --email user@example.com [--purpose invite|recovery]
  npm run keurio -- users promote --email user@example.com
  npm run keurio -- users demote --email user@example.com
  npm run keurio -- users enable --email user@example.com
  npm run keurio -- users disable --email user@example.com
  npm run keurio -- users rename --email user@example.com --name "New name"
  npm run keurio -- users set-email --email user@example.com --new-email new@example.com
  npm run keurio -- users revoke-sessions --email user@example.com
  npm run keurio -- users clear-passkeys --email user@example.com
  npm run keurio -- instance info

The bootstrap command creates the first admin and prints a single-use enrollment
link. Open that link in a browser to create a passkey. Later sign-ins use
passkeys or PocketID; Keurio does not use email/password login.
`;

const OPTIONS = {
  name: { type: "string" as const },
  email: { type: "string" as const },
  role: { type: "string" as const },
  purpose: { type: "string" as const },
  "new-email": { type: "string" as const },
  help: { type: "boolean" as const, short: "h" },
};

function required(value: string | undefined, field: string): string {
  if (!value?.trim()) throw new AppError("validation", `${field} is required`);
  return value.trim();
}

async function resolveUserByEmail(email: string) {
  const target = await findUserByEmail(systemActor(), email);
  if (!target) throw new AppError("not_found", `No account found for ${email}`);
  return target;
}

function printEnrollmentLink(link: { url: string; expiresAt: Date; purpose: string }) {
  console.log("");
  console.log(`Single-use ${link.purpose} link (expires ${link.expiresAt.toISOString()}):`);
  console.log(link.url);
  console.log("");
  console.log("Open it in a browser on the device that should hold the passkey.");
}

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({
    args: process.argv.slice(2),
    options: OPTIONS,
    allowPositionals: true,
    strict: true,
  });

  if (values.help || positionals.length === 0) {
    console.log(HELP);
    return;
  }

  const actor = systemActor();
  const command = positionals[0];

  if (command === "bootstrap") {
    const result = await bootstrapFirstAdmin({
      name: required(values.name, "--name"),
      email: required(values.email, "--email"),
    });
    console.log(`Created admin account ${result.user.email} (${result.user.id}).`);
    printEnrollmentLink(result.enrollment);
    return;
  }

  if (command === "instance" && positionals[1] === "info") {
    console.log(JSON.stringify(getInstanceInfo(), null, 2));
    return;
  }

  if (command === "users") {
    const subcommand = positionals[1];
    if (!subcommand) {
      console.log(HELP);
      return;
    }

    if (subcommand === "list") {
      const users = await listUsers(actor);
      if (users.length === 0) {
        console.log("No accounts yet.");
        return;
      }
      for (const user of users) {
        const status = user.disabledAt ? "disabled" : "enabled";
        console.log(
          `${user.id}\t${user.role}\t${status}\t${user.name}\t${user.email}`,
        );
      }
      return;
    }

    if (subcommand === "create") {
      const email = required(values.email, "--email");
      const created = await createUser(actor, {
        name: required(values.name, "--name"),
        email,
        role: (values.role ?? "user") as "user" | "admin",
      });
      const link = await issueEnrollment(actor, created.id, "invite");
      console.log(`Created ${created.email} (${created.role}).`);
      printEnrollmentLink(link);
      return;
    }

    const email = required(values.email, "--email");
    const target = await resolveUserByEmail(email);

    if (subcommand === "enroll") {
      const purpose = values.purpose ?? "recovery";
      if (purpose !== "invite" && purpose !== "recovery") {
        throw new AppError("validation", "--purpose must be invite or recovery");
      }
      const link = await issueEnrollment(actor, target.id, purpose);
      printEnrollmentLink(link);
      return;
    }
    if (subcommand === "promote") {
      await setUserRole(actor, target.id, "admin");
      console.log(`Promoted ${target.email} to admin.`);
      return;
    }
    if (subcommand === "demote") {
      await setUserRole(actor, target.id, "user");
      console.log(`Set ${target.email} to user.`);
      return;
    }
    if (subcommand === "enable") {
      await setUserDisabled(actor, target.id, false);
      console.log(`Enabled ${target.email}.`);
      return;
    }
    if (subcommand === "disable") {
      await setUserDisabled(actor, target.id, true);
      console.log(`Disabled ${target.email}.`);
      return;
    }
    if (subcommand === "rename") {
      const updated = await updateUserName(actor, target.id, required(values.name, "--name"));
      console.log(`Renamed account to ${updated.name}.`);
      return;
    }
    if (subcommand === "set-email") {
      const updated = await updateUserEmail(
        actor,
        target.id,
        required(values["new-email"], "--new-email"),
      );
      console.log(`Updated email to ${updated.email}.`);
      return;
    }
    if (subcommand === "revoke-sessions") {
      await revokeUserSessionsForAdmin(actor, target.id);
      console.log(`Revoked sessions for ${target.email}.`);
      return;
    }
    if (subcommand === "clear-passkeys") {
      await clearUserPasskeys(actor, target.id);
      console.log(`Removed all passkeys for ${target.email}.`);
      return;
    }


    throw new AppError("validation", `Unknown users subcommand: ${subcommand}`);
  }

  throw new AppError("validation", `Unknown command: ${command}`);
}

main()
  .catch((error: unknown) => {
    console.error(errorMessage(error));
    if (error instanceof AppError) {
      process.exitCode = 1;
    } else {
      process.exitCode = 1;
    }
  })
  .finally(async () => {
    await closeDb().catch(() => undefined);
  });
