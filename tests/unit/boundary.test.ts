import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("module boundary contract", () => {
  it("fails when one module imports another module's private code", () => {
    const root = resolve("tests/.tmp");
    mkdirSync(root, { recursive: true });
    const fixture = mkdtempSync(join(root, "boundary-"));
    temporaryDirectories.push(fixture);

    mkdirSync(join(fixture, "src/modules/alpha"), { recursive: true });
    mkdirSync(join(fixture, "src/modules/beta"), { recursive: true });
    writeFileSync(
      join(fixture, "src/modules/alpha/public.ts"),
      'import { secret } from "../beta/private";\nexport const value = secret;\n',
    );
    writeFileSync(join(fixture, "src/modules/beta/private.ts"), "export const secret = 1;\n");
    writeFileSync(
      join(fixture, ".dependency-cruiser.cjs"),
      `module.exports = {
  forbidden: [{
    name: "fixture-cross-module-import",
    severity: "error",
    from: { path: "^src/modules/alpha/" },
    to: { path: "^src/modules/beta/" },
  }],
  options: { doNotFollow: { path: "node_modules" }, tsPreCompilationDeps: true },
};
`,
    );

    const result = spawnSync(
      process.execPath,
      [
        resolve("node_modules/dependency-cruiser/bin/dependency-cruiser.mjs"),
        "src",
        "--config",
        ".dependency-cruiser.cjs",
      ],
      { cwd: fixture, encoding: "utf8" },
    );

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toContain("fixture-cross-module-import");
  });
});
