import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/platform/env";

function uploadDir(): string {
  return path.resolve(env.uploadDir);
}

export function imagePath(storageKey: string): string {
  const directory = uploadDir();
  const resolved = path.resolve(directory, storageKey);
  if (!resolved.startsWith(`${directory}${path.sep}`)) {
    throw new Error("Invalid media storage key");
  }
  return resolved;
}

export async function writeImageFile(storageKey: string, bytes: Uint8Array): Promise<void> {
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(imagePath(storageKey), bytes);
}

export async function readImageFile(storageKey: string): Promise<Buffer> {
  return readFile(imagePath(storageKey));
}

export async function removeImageFile(storageKey: string): Promise<void> {
  try {
    await unlink(imagePath(storageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
