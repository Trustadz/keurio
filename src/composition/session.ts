import "server-only";
import { db } from "@/platform/db";
import { getUserById, type UserDto } from "@/modules/identity/public";
import { AppError } from "@/shared/errors";
import { auth } from "./auth";

export async function getSessionUser(headers: Headers): Promise<UserDto | null> {
  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  const user = await getUserById(db, session.user.id);
  if (!user || user.disabledAt) return null;
  return user;
}

export async function requireSessionUser(headers: Headers): Promise<UserDto> {
  const user = await getSessionUser(headers);
  if (!user) throw new AppError("unauthenticated", "Sign in to continue");
  return user;
}
