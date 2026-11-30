import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    pool: "threads",
    isolate: false,
    fileParallelism: false,
    maxWorkers: 1,
    globals: true,
    include: ["tests/unit/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "coverage",
      include: ["src/**/*.ts"],
      exclude: ["src/styles/**"],
      thresholds: {
        statements: 94,
        branches: 89,
        functions: 93,
        lines: 95
      }
    },
    restoreMocks: true
  }
});
