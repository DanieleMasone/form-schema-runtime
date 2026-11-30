import { readFileSync } from "node:fs";
import { devNull } from "node:os";
import { fileURLToPath } from "node:url";

const registry = new URL("https://registry.npmjs.org/");
const lockfiles = [
  "package-lock.json",
  "examples/react-vite/package-lock.json",
  "examples/vue-vite/package-lock.json",
  "examples/angular/package-lock.json"
];

export const npmCache = process.env.npm_config_cache
  ?? process.env.NPM_CONFIG_CACHE
  ?? fileURLToPath(new URL("../.cache/npm", import.meta.url));

export function publicNpmEnvironment() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^npm_config_(registry|strict[-_]ssl|userconfig|replace[-_]registry[-_]host|cache|@[^:]+:registry)$/i.test(key)) {
      delete env[key];
    }
  }
  return {
    ...env,
    npm_config_registry: registry.href,
    npm_config_strict_ssl: "true",
    npm_config_userconfig: devNull,
    npm_config_replace_registry_host: "never",
    npm_config_cache: npmCache
  };
}

export function verifyLockfileRegistries() {
  for (const lockfile of lockfiles) {
    const lock = JSON.parse(readFileSync(new URL(`../${lockfile}`, import.meta.url), "utf8"));
    if (lock.lockfileVersion !== 3 || !lock.packages?.[""]) {
      throw new Error(`${lockfile} must use npm lockfile version 3.`);
    }

    let index = 0;
    for (const [location, entry] of Object.entries(lock.packages)) {
      if (location === "") continue;
      index += 1;
      const resolved = typeof entry?.resolved === "string" ? entry.resolved : "";
      const url = URL.parse(resolved);
      if (!location.startsWith("node_modules/") || entry?.link || !url
          || url.hostname !== registry.hostname || url.protocol !== "https:"
          || !resolved.startsWith(registry.href) || url.username || url.password
          || url.search || url.hash || !url.pathname.endsWith(".tgz")) {
        // Keep rejected source values out of logs.
        throw new Error(`${lockfile}: dependency entry ${index} must resolve to a public npm HTTPS tarball.`);
      }
    }
  }
}

if (import.meta.main) {
  verifyLockfileRegistries();
  console.log("Public npm registry checks passed for all four lockfiles.");
}
