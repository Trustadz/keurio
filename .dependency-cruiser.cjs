const fs = require("node:fs");
const path = require("node:path");

const modulesDir = path.join(__dirname, "src", "modules");
const moduleNames = fs.existsSync(modulesDir)
  ? fs
      .readdirSync(modulesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  : [];

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    ...moduleNames.map((name) => ({
      name: `module-${name}-no-cross-module-imports`,
      comment:
        `Module ${name} may not import another module. Compose cross-module behaviour in src/application or src/composition.`,
      severity: "error",
      from: { path: `^src/modules/${name}/` },
      to: {
        path: "^src/modules/",
        pathNot: `^src/modules/${name}/`,
      },
    })),
    {
      name: "modules-no-upward-imports",
      comment: "Domain modules may not import application, app, composition or entrypoints.",
      severity: "error",
      from: { path: "^src/modules/" },
      to: { path: "^src/(application|app|composition|entrypoints)/" },
    },
    {
      name: "modules-only-public-module-surface",
      comment: "Application code may import only public module entry points.",
      severity: "error",
      from: { path: "^src/application/" },
      to: {
        path: "^src/modules/",
        pathNot: "^src/modules/[^/]+/public\\.ts$",
      },
    },
    {
      name: "app-does-not-import-module-private",
      comment: "Web entry points use application use cases or public module surfaces.",
      severity: "error",
      from: { path: "^src/app/" },
      to: {
        path: "^src/modules/",
        pathNot: "^src/modules/[^/]+/public\\.ts$",
      },
    },
    {
      name: "platform-has-no-domain-dependencies",
      comment: "Platform adapters stay generic and do not import domain modules.",
      severity: "error",
      from: { path: "^src/platform/" },
      to: { path: "^src/(modules|application|app|composition|entrypoints)/" },
    },
    {
      name: "shared-has-no-dependencies-on-outer-layers",
      comment: "Shared primitives know only shared primitives and third-party libraries.",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/(modules|application|platform|app|composition|entrypoints)/" },
    },
    {
      name: "components-stay-client-safe",
      comment:
        "Reusable UI components receive server data as props and do not import server/domain infrastructure.",
      severity: "error",
      from: { path: "^src/components/" },
      to: { path: "^src/(modules|application|platform|composition|entrypoints|app)/" },
    },
    {
      name: "composition-does-not-import-entrypoints",
      severity: "error",
      from: { path: "^src/composition/" },
      to: { path: "^src/entrypoints/" },
    },
    {
      name: "no-dev-dependencies-in-source",
      comment: "Runtime source must not import dev-only packages.",
      severity: "error",
      from: { path: "^src/" },
      to: { dependencyTypes: ["npm-dev"] },
    },
    {
      name: "no-circular",
      comment: "Circular dependencies are difficult to reason about and usually indicate a boundary leak.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-unresolvable",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(node_modules|\\.next|\\.npm-cache|coverage)/" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
    },
    reporterOptions: {
      dot: { collapsePattern: "node_modules/[^/]+" },
      text: { highlightFocused: true },
    },
  },
};
