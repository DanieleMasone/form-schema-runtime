import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { publicNpmEnvironment, verifyLockfileRegistries } from "./npm-registry.mjs";

const require = createRequire(import.meta.url);
const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const npmExecPath = process.env.npm_execpath;
const tempRoot = mkdtempSync(path.join(tmpdir(), "form-schema-runtime-consumer-"));
const shouldBuild = !process.argv.includes("--skip-build");

function run(command, args, cwd = repositoryRoot) {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      env: publicNpmEnvironment(),
      stdio: ["ignore", "pipe", "inherit"]
    });
  } catch (error) {
    const renderedCommand = [command, ...args].join(" ");
    throw new Error(`Command failed in ${cwd}: ${renderedCommand}`, { cause: error });
  }
}

function runNpm(args, cwd = repositoryRoot) {
  if (npmExecPath) {
    return run(process.execPath, [npmExecPath, ...args], cwd);
  }

  return run(npmCommand, args, cwd);
}

function writeJson(filePath, value) {
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function packLibrary() {
  const output = runNpm(["pack", "--json", "--pack-destination", tempRoot]);
  const [pack] = JSON.parse(output);

  if (!pack?.filename) {
    throw new Error("npm pack did not return a tarball filename.");
  }

  const tarballPath = path.join(tempRoot, pack.filename);

  if (!existsSync(tarballPath)) {
    throw new Error(`Expected npm pack tarball at ${tarballPath}.`);
  }

  return tarballPath;
}

function createConsumerProject(tarballPath) {
  runNpm(["init", "-y"], tempRoot);
  runNpm(["install", tarballPath], tempRoot);

  const sourceDirectory = path.join(tempRoot, "src");
  mkdirSync(sourceDirectory, { recursive: true });

  writeFileSync(
    path.join(sourceDirectory, "consumer.mts"),
    `import { createForm, type FormInstance, type FormSchema } from "form-schema-runtime";

const schema: FormSchema = {
  id: "consumer-smoke",
  title: "Consumer smoke",
  fields: [
    {
      type: "text",
      name: "fullName",
      label: "Full name",
      required: true
    }
  ]
};

export function mount(container: HTMLElement): FormInstance {
  return createForm({ container, schema });
}
`
  );

  writeFileSync(path.join(sourceDirectory, "styles.ts"), 'import "form-schema-runtime/styles.css";\n');
}

function typecheckConsumer() {
  const tscPath = require.resolve("typescript/bin/tsc");
  const configPath = path.join(tempRoot, "tsconfig.json");
  const profiles = [
    { module: "ESNext", moduleResolution: "Bundler", include: ["src"] },
    { module: "Node16", moduleResolution: "Node16", include: ["src/consumer.mts"] },
    { module: "NodeNext", moduleResolution: "NodeNext", include: ["src/consumer.mts"] }
  ];

  for (const { module, moduleResolution, include } of profiles) {
    writeJson(configPath, {
      compilerOptions: {
        target: "ES2022",
        module,
        moduleResolution,
        strict: true,
        skipLibCheck: false,
        noEmit: true,
        types: [],
        noUncheckedSideEffectImports: true
      },
      include
    });

    run(process.execPath, [tscPath, "-p", configPath], tempRoot);
    console.log(`Consumer TypeScript check passed (${moduleResolution}).`);
  }
}

function verifyInstalledPackage() {
  const verifierPath = path.join(tempRoot, "verify-package.mjs");

  writeFileSync(
    verifierPath,
    `import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const packageRoot = path.join(process.cwd(), "node_modules", "form-schema-runtime");
const packageJsonPath = path.join(packageRoot, "package.json");
const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const runtime = await import("form-schema-runtime");
assert(typeof runtime.createForm === "function", "ESM import did not expose createForm.");

const esmEntry = fileURLToPath(import.meta.resolve("form-schema-runtime"));
const cssEntry = fileURLToPath(import.meta.resolve("form-schema-runtime/styles.css"));

assert(existsSync(esmEntry), "Resolved ESM entry does not exist.");
assert(existsSync(cssEntry), "Resolved CSS export does not exist.");
assert(existsSync(path.join(packageRoot, packageJson.types)), "Package types entry does not exist.");
assert(existsSync(path.join(packageRoot, packageJson.exports["."].types)), "Root export types do not exist.");
const iifeEntry = path.join(packageRoot, packageJson.unpkg);
assert(existsSync(iifeEntry), "IIFE bundle does not exist.");
const iifeGlobal = {};
runInNewContext(readFileSync(iifeEntry, "utf8"), iifeGlobal);
assert(typeof iifeGlobal.FormSchemaRuntime?.createForm === "function", "IIFE global did not expose createForm.");
assert(packageJson.exports["./styles.css"].types === "./dist/types/styles.css.d.ts", "CSS export types are incorrect.");
assert(existsSync(path.join(packageRoot, packageJson.exports["./styles.css"].types)), "CSS declaration entry does not exist.");
assert(packageJson.exports["./styles.css"].default === "./dist/form-schema-runtime.css", "CSS export is incorrect.");
`
  );

  run(process.execPath, [verifierPath], tempRoot);
}

try {
  verifyLockfileRegistries();
  if (shouldBuild) {
    runNpm(["run", "build:lib"]);
  }

  createConsumerProject(packLibrary());
  typecheckConsumer();
  verifyInstalledPackage();
  console.log("Consumer smoke test passed.");
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
