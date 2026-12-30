# AGENTS.md

## Project Overview

`form-schema-runtime` is a lightweight, framework-agnostic TypeScript library that renders accessible HTML forms from declarative JSON schemas. It targets enterprise and legacy-friendly frontend surfaces where React, Angular, Vue, or Svelte cannot always be introduced.

## Architecture Boundaries

- Public API lives in `src/index.ts`.
- Schema types live in `src/schema/`.
- Validation must stay independent from DOM rendering.
- State must stay testable without depending on browser rendering.
- Conditions must remain intentionally small: equality, inequality, includes, exists, and simple AND arrays.
- DOM helpers and renderers must use explicit element creation.

## Public API Rules

- Do not widen the public API casually.
- Prefer stable types and small hooks over new lifecycle abstractions.
- Keep `createForm`, `CreateFormOptions`, `FormInstance`, schema types, custom validators, and custom renderers as the core surface.
- Do not expose internal normalization, validation, state, or renderer implementation details unless there is a clear consumer need.

## Testing Expectations

- Update tests when behavior changes.
- Use Vitest for schema, validation, state, condition, renderer, DOM, and accessibility-oriented behavior.
- Use Playwright for the built demo and GitHub Pages-style preview.
- Keep tests deterministic and avoid testing implementation details when behavior is enough.
- Run the unit suite once with coverage in CI. Keep the global coverage floors and existing reporters, and use `npm test` for fast local feedback.
- Keep automated accessibility scans in the existing Playwright suite and retain keyboard and focus assertions.

## Accessibility Rules

- Labels must be associated with native controls.
- Invalid fields must use `aria-invalid`.
- Help and error text must be referenced by `aria-describedby` only when present.
- Error summary links must focus invalid controls.
- Prefer native controls over custom widgets.
- Required fields must be communicated through visible text and native attributes.
- Preserve native input identity during editing, including composition, selection and incomplete numeric values. Test multiple mounted schemas and conditional focus changes.
- Keep error targets instance-scoped and diagnostic JSON outside live regions. Check contrast, keyboard use and 320 CSS pixel reflow on the generated site. Automated scans alone cannot certify WCAG conformance.
- Keep shared example logic in `examples/access.ts` and consumer type declarations inside each app. Verify candidate tarballs separately from the published example lockfiles.

## Security and DOM Safety

- Do not use `innerHTML` for schema-provided content.
- Treat labels, help text, placeholders, option labels, validation messages, and summary text as untrusted.
- Do not execute schema-provided code.
- Do not support arbitrary JavaScript expressions, `eval`, or `Function` constructors.
- Do not blindly spread schema attributes onto DOM nodes.

## CI and Build Expectations

- Keep CI to meaningful steps: install, typecheck, lint, unit tests, coverage, the full Pages build, generated HTML docs checks, framework examples, consumer smoke testing, Playwright, and Pages deployment.
- Framework examples are allowed only under `examples/`; they must remain consumer apps rather than core runtime code.
- Framework examples must use published package imports such as `form-schema-runtime` and `form-schema-runtime/styles.css`, not local `src` imports.
- Framework examples must not become adapters or new framework-specific packages.
- Framework examples must not be included in npm package contents.
- Framework examples must not add React, Vue, Angular, Svelte, or other framework dependencies to the core runtime package.
- Use `npm run build:examples` to build framework examples into `dist-demo/examples/react/`, `dist-demo/examples/vue/`, and `dist-demo/examples/angular/` for Pages; never commit those generated outputs.
- Keep Pages presentation assets in `demo/styles.css`, `site-docs/`, and `examples/shared.css`; do not move site navigation or portfolio styling into the distributed runtime stylesheet.
- Generated Pages documentation must preserve page-specific metadata, current-page navigation, keyboard-scrollable code and tables, and compact disclosure navigation on mobile.
- Prefer the latest Active LTS Node for CI. Use Current Node only when there is a concrete compatibility reason.
- Keep the lockfile aligned with the `packageManager` version declared in `package.json`.
- Keep a committed lockfile for each framework example; `build:examples` must install with `npm ci`.
- Keep the existing local `.npmrc` and use only the public npm registry with strict SSL. Check all four lockfiles with `node scripts/npm-registry.mjs` before installing. See the Release Process for npm configuration isolation and lockfile maintenance.
- Review dependency updates manually; do not add dependency bots or scheduled update workflows.
- Keep npm, `packageManager`, and `package-lock.json` in sync; verify with `npm ci` before treating dependency work as complete.
- Keep Pages verification and deployment separate: deployment must depend on the successful verification job, run only for pushes to the default branch, and use least-privilege Pages permissions.
- Pin GitHub Actions to verified upstream commit SHAs with release comments. Review action changes manually, set job timeouts, and disable checkout credential persistence unless needed.
- Run the consumer smoke test before any public release: `npm run test:consumer`.
- Keep CSS extraction in the Vite library entry and the public TypeScript declaration entry free of private stylesheet imports. Verify the installed tarball with strict Bundler, Node16 ESM, and NodeNext ESM resolution.
- Keep TypeScript and TypeDoc on an officially supported pairing. Do not rely on a passing build when TypeDoc's declared peer range excludes the TypeScript version.
- Do not add matrix builds unless there is a demonstrated compatibility reason.
- Do not commit generated build outputs.
- Do not commit generated coverage reports.
- Do not commit generated TypeDoc output; it belongs in the Pages artifact.
- Keep `npm run build` producing the library, demo, TypeDoc API docs, generated HTML docs from the Markdown sources, and coverage page when coverage has been generated.
- Validate generated HTML documentation with `npm run test:site-docs`; Markdown under `docs/` remains the canonical source.
- Pages artifact structure should remain root demo, `/docs/` generated HTML docs from Markdown sources, `/api/` TypeDoc, `/coverage/` Vitest coverage, `/badges/coverage.json` generated from Vitest Lines coverage, and `/examples/` framework consumer builds.
- Keep release publishing in a dedicated GitHub Release-triggered workflow. Use npm Trusted Publishing/OIDC rather than long-lived npm publish tokens unless trusted publishing is demonstrably unavailable.
- Keep npm release builds package-focused: use `npm run build:lib` and do not generate demo, docs, coverage, or framework example Pages assets in the release workflow.
- Release workflows must verify tag/version alignment, package metadata, exports, package contents, and `npm pack --dry-run` before publishing.
- Release tags must exactly match `package.json` versions, for example `1.0.0` requires `v1.0.0`.
- Never try to republish an existing npm version; npm package versions are immutable.
- Check npm version existence before publishing.
- Bump `package.json` before creating a new release, and make the GitHub Release tag match that version.
- Do not unpublish a package version unless explicitly requested.
- Do not force-push release tags.
- Do not add generated npm package tarballs, generated build output, generated coverage, generated TypeDoc output, or Playwright reports to commits.
- Do not commit temporary package consumer projects.
- Avoid dependency bloat; do not keep direct dependencies, scripts, or generated artifacts that are only transitive toolchain details.

## Documentation Expectations

- Keep README aligned with actual implementation.
- Keep README badges limited to authoritative dynamic data. Never hardcode package versions, coverage percentages, build states, or decorative technology and positioning claims in badge URLs.
- Add meaningful English JSDoc for public and semi-public runtime types, hooks, render contexts, validators, state snapshots, and errors.
- Comment complex internal flows only where the comment explains an invariant, lifecycle edge, accessibility behavior, or cleanup responsibility.
- Document extension points that exist today.
- Keep usage documentation aligned with the public API, schema model, validation behavior, customization hooks, accessibility behavior, and lifecycle semantics.
- Update usage docs when schema, validation, customization, accessibility, integration, or lifecycle behavior changes.
- Do not document unsupported features or imply that non-goals are available.
- Do not turn README into a full manual; link to focused docs under `docs/`.
- Keep demo documentation links working in the GitHub Pages artifact.
- Keep examples executable or close to executable.
- Keep release documentation aligned with `.github/workflows/release.yml`, `.github/release.yml`, npm Trusted Publisher configuration, and package metadata.
- Keep `docs/market-positioning.md` aligned with the library's framework-agnostic position and explicit non-goals.
- Avoid speculative Roadmap sections unless explicitly requested.
- Keep generated API docs focused on public exports from `src/index.ts`.
- Keep GitHub Pages useful and deployable: root demo plus `/api/` docs and `/coverage/` report.
- Keep the demo useful on desktop and mobile: no horizontal overflow, readable inspector panels, usable native controls, and visible links to API docs and coverage.
- Keep demo UI helpers, schema metadata, and repeated rendering helpers centralized when it improves readability.

## What Not To Do

- Do not introduce framework dependencies into the core runtime.
- Do not implement a generic rules engine.
- Do not add async validation unless explicitly requested.
- Do not add drag-and-drop builder features.
- Do not add backend code.
- Do not add more built-in field types unless the request is explicit and low risk.
- Do not use decorators, observables, dependency injection containers, or state machines without a concrete need.
