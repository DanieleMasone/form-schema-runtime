import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const publicTarball = "https://registry.npmjs.org/example/-/example-1.0.0.tgz";
const checkedExample = "examples/angular/package-lock.json";

function checkRegistry(exampleSource?: string) {
  const root = mkdtempSync(join(tmpdir(), "form-schema-runtime-registry-"));
  try {
    const scriptPath = join(root, "scripts", "npm-registry.mjs");
    mkdirSync(dirname(scriptPath));
    copyFileSync(join(process.cwd(), "scripts", "npm-registry.mjs"), scriptPath);

    for (const file of [
      "package-lock.json",
      "examples/react-vite/package-lock.json",
      "examples/vue-vite/package-lock.json",
      checkedExample
    ]) {
      const path = join(root, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, JSON.stringify({
        lockfileVersion: 3,
        packages: {
          "": {},
          "node_modules/example": {
            version: "1.0.0",
            resolved: file === checkedExample ? exampleSource : publicTarball
          }
        }
      }));
    }

    return spawnSync(process.execPath, [scriptPath], { encoding: "utf8" });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("lockfile registry validation", () => {
  it("accepts public npm HTTPS tarballs in all four lockfiles", () => {
    expect(checkRegistry(publicTarball).status).toBe(0);
  });

  it.each([
    ["private host", "https://registry.example.invalid/example.tgz"],
    ["hostname lookalike", "https://registry.npmjs.org.example.invalid/example.tgz"],
    ["embedded credentials", "https://user:fixture@registry.npmjs.org/example.tgz"],
    ["HTTP", "http://registry.npmjs.org/example.tgz"],
    ["local tarball", "file:./example.tgz"],
    ["missing resolution", undefined]
  ])("rejects %s without logging the rejected value", (_name, source) => {
    const { status, stderr } = checkRegistry(source);
    expect(status).toBe(1);
    expect(stderr).toContain(checkedExample);
    if (source) expect(stderr).not.toContain(source);
  });
});
