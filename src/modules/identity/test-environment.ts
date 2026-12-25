import { db } from "@/platform/db";
import { env } from "@/platform/env";
import { AppError } from "@/shared/errors";
import {
  createUser,
  getUserByEmail,
  setUserAppRole,
  setUserDisabled,
  type UserDto,
} from "./users";

export const TEST_ADMIN_EMAIL = "test-admin@keurio.local";
export const TEST_MEMBER_EMAIL = "test-member@keurio.local";

const TEST_USERS = [
  { name: "Test Admin", email: TEST_ADMIN_EMAIL, role: "admin" as const },
  { name: "Test Member", email: TEST_MEMBER_EMAIL, role: "user" as const },
];

async function ensureTestUser(input: (typeof TEST_USERS)[number]): Promise<UserDto> {
  const existing = await getUserByEmail(db, input.email);
  if (!existing) {
    return createUser(db, {
      name: input.name,
      email: input.email,
      role: input.role,
    });
  }

  let current = existing;
  if (current.disabledAt) {
    current = await setUserDisabled(db, current.id, false);
  }
  if (current.role !== input.role) {
    current = await setUserAppRole(db, current.id, input.role);
  }
  return current;
}

/**
 * Only callable when TEST_ENVIRONMENT=true. Creates the two deterministic
 * demo accounts used by the test-only auto-login and user switcher.
 */
export async function ensureTestEnvironmentUsers(): Promise<{
  admin: UserDto;
  member: UserDto;
}> {
  if (!env.testEnvironment) {
    throw new AppError("forbidden", "The test environment is not enabled");
  }

  // Admin first: promoting/demoting the member must never leave Keurio without
  // an enabled administrator.
  const admin = await ensureTestUser(TEST_USERS[0]);
  const member = await ensureTestUser(TEST_USERS[1]);
  return { admin, member };
}
