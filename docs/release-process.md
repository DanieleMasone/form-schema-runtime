# Release Process

This project publishes npm packages from GitHub Releases. Publishing is intentional only when a GitHub Release is published for a tag that exactly matches `package.json`.

## Published Versions And Stable Release

The published npm history is:

- npm package: `form-schema-runtime`
- `0.1.0` was published manually.
- `0.1.1` was published through the GitHub Release workflow with npm Trusted Publishing/OIDC.
- `1.0.0` is the first stable npm release.
- `1.0.1` and `1.0.2` are published. The three example lockfiles target `1.0.2`. Check `npm view form-schema-runtime dist-tags` for the current registry state.

npm package versions are immutable. Re-running an existing release workflow cannot overwrite an already published version such as `form-schema-runtime@0.1.0` or `form-schema-runtime@0.1.1`; npm will reject the publish with an error that the version was previously published.

Do not rerun an existing release expecting npm to overwrite the package. Do not unpublish published versions, delete GitHub Releases, force-push tags, or create replacement tags unless explicitly requested by the repository owner.

The first stable release used the package version and matching GitHub Release tag:

- package version: `1.0.0`
- GitHub Release tag: `v1.0.0`

Every release must keep `package.json` and the GitHub Release tag aligned: package version `<version>` requires tag `v<version>`. Future versions must be published through GitHub Release + npm Trusted Publishing/OIDC. The release workflow checks npm before publishing and fails early if the package version already exists.

## npm README Lifecycle

npm renders the root `README.md` contained in the published package. The package page README changes only when a new package version is published; changing `README.md` on GitHub does not update an existing npm version.

Treat npm-facing README corrections as package changes. If a correction must appear on npmjs.com, prepare a new semantic version, keep the new version and GitHub Release tag aligned, and publish it through the normal release workflow. Use absolute public URLs in the root README because repository docs and framework example sources are intentionally excluded from the npm tarball.

## Release Philosophy

- Keep CI and release publishing separate.
- Use GitHub Releases as the human approval gate.
- Publish only package files needed by consumers.
- Verify package consumption before publishing.
- Prefer npm Trusted Publishing/OIDC over long-lived npm publish tokens.
- Do not commit generated build output, coverage reports, TypeDoc output, Playwright reports, temporary consumer projects, or npm package tarballs.

## Why GitHub Release Driven

The release workflow runs on:

```yaml
release:
  types: [published]
```

This means publishing a GitHub Release is the explicit release action. Pull requests and normal pushes verify the project through CI, but they do not publish to npm.

The GitHub Release is the approval trigger and source tag; the package itself is published to the public npm registry at npmjs.com, not to GitHub Packages.

GitHub can generate release notes from merged pull requests and contributors. The repository also includes `.github/release.yml` to keep generated notes grouped into Features, Fixes, Documentation, Maintenance, Dependencies, Tests, and Other Changes.

Expected PR labels:

- `feature` or `enhancement`
- `bug` or `fix`
- `documentation` or `docs`
- `maintenance` or `chore`
- `dependencies`
- `tests` or `test`
- `ignore-for-release` to omit a PR from generated notes

## One-Time npm Setup

The first manual publication is complete. Keep this setup accurate for future automated releases:

1. Create or log in to the npm account that will own the package.
2. Enable 2FA as appropriate for the account and organization.
3. Verify that `form-schema-runtime` is available or owned by the intended maintainer.
4. Configure npm Trusted Publisher for the package.
5. Configure provider: GitHub Actions.
6. Configure GitHub owner/repository: `DanieleMasone/form-schema-runtime`.
7. Configure workflow filename: `release.yml`.
8. Configure package name: `form-schema-runtime`.
9. Leave environment blank unless the workflow later adds an npm release environment.
10. Allow action: `npm publish`.

All npm Trusted Publisher fields are case-sensitive. The package `repository.url` in `package.json` must exactly match the GitHub repository:

```json
"repository": {
  "type": "git",
  "url": "git+https://github.com/DanieleMasone/form-schema-runtime.git"
}
```

## GitHub Setup

Before publishing:

- Confirm GitHub Actions are enabled for the repository.
- Confirm the release workflow has `contents: read` and `id-token: write` permissions.
- Confirm repository Pages deployment is handled by CI.
- Confirm the release creator has permission to create GitHub Releases and tags.
- Confirm `main` is green before drafting the release.

Use GitHub-managed CodeQL Default Setup for JavaScript/TypeScript and GitHub Actions when configuring code scanning. Verify the languages and first scan in GitHub. Review dependency security alerts and action or dependency changes manually.

## Why npm Trusted Publishing/OIDC

The release workflow uses npm Trusted Publishing through GitHub Actions OIDC.

Benefits:

- no persistent `NPM_TOKEN` stored in GitHub secrets
- short-lived publish credentials minted for the matching workflow
- automatic provenance for public packages from public repositories
- fewer token rotation and exposure risks

The workflow intentionally runs:

```bash
npm publish --access public
```

It does not pass `--provenance` because npm Trusted Publishing from GitHub Actions automatically generates provenance attestations when the package and repository are public.

## Version and Tag Convention

Use semantic versions in `package.json` and matching Git tags:

```txt
package.json version: 1.0.0
GitHub Release tag: v1.0.0
```

The release workflow rejects tags that do not match `v<semver>` or do not match the package version. It also queries npm and rejects versions that are already published.

Examples:

- `package.json` version `1.0.0` requires GitHub tag `v1.0.0`.
- `package.json` version `1.0.1` requires GitHub tag `v1.0.1`.

## Preparing a Release

1. Make sure `main` is green in CI.
2. Confirm `package.json` version is the intended release version.
3. Update docs if public behavior changed.
4. Run local verification:

```bash
node scripts/npm-registry.mjs
npm ci
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run build
npm run test:site-docs
npm run build:examples
npm run test:examples
npm run test:consumer
npm run test:e2e
npm run verify:release -- --tag v<package-version> --pack
npm run verify:release -- --tag v<package-version> --check-published
npm pack --dry-run
```

5. Commit the source changes.
6. Do not commit `dist/`, `dist-demo/`, `coverage/`, `playwright-report/`, `test-results/`, temporary consumer projects, or `*.tgz`.
7. Push to `main`.

### Public npm Registry

Keep the existing local `.npmrc` with `registry=https://registry.npmjs.org/`, `strict-ssl=true`, and `userconfig=/dev/null` on POSIX. Use the Windows null device (`NUL`) for `userconfig` on Windows. For direct npm commands from an example or temporary directory, pass the same settings explicitly with `--registry=https://registry.npmjs.org/ --strict-ssl=true --userconfig=/dev/null --replace-registry-host=never`, using the Windows null device where applicable. Environment variables can override project settings. Check the effective values in the directory where npm will run with `npm config get registry strict-ssl userconfig replace-registry-host`. Keep scoped registry overrides out of the effective configuration.

CI and release verification check all four lockfiles before `npm ci`. The example builder and tarball consumer repeat the check and pass the public registry settings to child processes. If validation fails, inspect the indicated lockfile locally. Compare the locked package version, tarball URL, and integrity against public npm metadata. Preserve versions and dependency relationships while correcting the resolution, then verify with `npm ci`. A registry setting alone cannot repair an existing non-public URL in a lockfile.

## Creating a GitHub Release

1. Open GitHub Releases.
2. Draft a new release.
3. Create or select tag `v<package-version>`, for example `v1.0.0`.
4. Set the release title to the tag or a concise release title.
5. Use GitHub's generated release notes.
6. Review the generated notes.
7. Publish the release.

Publishing the release starts `.github/workflows/release.yml`.

## What the Release Workflow Does

The workflow:

1. checks out the repository
2. sets up Node 24 and the npm registry
3. checks all four lockfiles and verifies tag/version/package metadata using the release tag supplied as a quoted environment value
4. installs with `npm ci`
5. runs typecheck
6. runs lint
7. runs unit tests
8. builds only the npm package with `npm run build:lib`
9. installs the already-built package in a temporary consumer project
10. verifies ESM import, CSS export, TypeScript declarations, and IIFE availability
11. verifies package contents with `npm pack --dry-run --json`
12. runs `npm pack --dry-run`
13. checks that the package version is not already published on npm
14. publishes to npm with Trusted Publishing/OIDC

The release workflow deliberately does not build the demo, generated HTML docs, TypeDoc site, coverage site, framework examples, or run Playwright. CI verifies and deploys those Pages assets; they are not part of the npm tarball.

## Package Contents

The npm package intentionally includes only:

- `dist/`
- `README.md`
- `LICENSE`
- `package.json` because npm always includes it

It must not include source files, tests, demo, generated Pages output, coverage, Playwright reports, temporary consumer projects, or package tarballs.

Run `npm run test:consumer` to build and install the tarball in a temporary project. It checks the published declarations in strict TypeScript Bundler, Node16 ESM, and NodeNext ESM modes, with unresolved side-effect imports treated as errors. The browser fixture imports the public CSS subpath, the Node check imports the ESM entry, and the bundle check verifies the IIFE global. Vite extracts the stylesheet through its own entry so declaration emission needs only the TypeScript sources.

After building, run `npm run verify:release -- --pack` to check package metadata and contents locally. The command fails if a required entry is missing, a forbidden path ships or the manifest declares runtime, optional, peer or bundled dependencies.

## Verifying a Published Package

After a successful release:

```bash
npm view form-schema-runtime version
npm view form-schema-runtime dist-tags
npm view form-schema-runtime readme
npm view form-schema-runtime repository homepage bugs
npm view form-schema-runtime --json
```

After the intended version is available on npm, update each published-package consumer and its lockfile. For `1.0.2`, use these commands from the repository root.

```bash
npm view form-schema-runtime@1.0.2 version
npm --prefix examples/react-vite install --save-exact form-schema-runtime@1.0.2
npm --prefix examples/vue-vite install --save-exact form-schema-runtime@1.0.2
npm --prefix examples/angular install --save-exact form-schema-runtime@1.0.2
npm run test:coverage
npm run build
npm run build:examples
npm run test:examples
npm run test:e2e
```

For runtime changes, also install a freshly packed tarball in temporary consumer copies, run the three builds and verify keyboard behavior separately. Keep tarball paths out of committed manifests and lockfiles. Review the [accessibility checks](accessibility-guide.md) and manual assistive technology gaps before release.

Check that each example lockfile resolves `form-schema-runtime` to `1.0.2` from the registry. Before publication, keep the examples on their last published lockfile versions.

Install it in a throwaway project and verify:

```ts
import { createForm, type FormSchema } from "form-schema-runtime";
import "form-schema-runtime/styles.css";
```

Also verify:

- TypeScript resolves `FormSchema`.
- The package can be imported as ESM.
- The CSS export resolves.
- The IIFE build exists for direct browser usage.
- npm provenance is present when available.

For direct browser usage, the IIFE build exposes:

```txt
FormSchemaRuntime
```

## If Publishing Fails

- If the workflow fails before `npm publish` because of a transient service or runner problem, it can be rerun while that version remains unpublished.
- If source changes are required after the release tag was created, prepare a new version and matching tag instead of moving or force-pushing the existing tag.
- If the workflow fails because the version is already published, bump `package.json` to a new version and create a new matching GitHub Release tag.
- Do not rerun the same release expecting npm to overwrite an existing version.
- If npm authentication fails, verify the npm Trusted Publisher package name, owner/repository, workflow filename, allowed action, and optional environment.
- If publish succeeds with a bad package, deprecate the bad version and publish a corrected patch version.
- Do not overwrite or reuse published npm versions. npm versions are immutable after publication.

## What Not To Commit

Never commit:

- generated npm package tarballs
- `dist/`
- `dist-demo/`
- `coverage/`
- generated TypeDoc output
- Playwright reports
- temporary consumer projects
- local npm caches

## CI vs Release

CI verifies pushes to `main` and pull requests. It checks install, typecheck, lint, the complete Pages build, generated HTML docs, framework examples, the packed library and Playwright. Pages deployment uses the artifact from the successful verification job on pushes to `main`.

The unit suite runs once in CI via `npm run test:coverage`. The global floors in `vitest.config.ts` are 94% statements, 89% branches, 93% functions and 95% lines. Coverage fails if any floor is missed. Use the HTML report to identify lost coverage. Review coverage changes against the behavior under test before adjusting a floor. `npm test` remains available for quick local runs.

The Pages build publishes the coverage summary with repository-relative source paths. The documentation check compares its metrics with the local Vitest report and verifies the Lines badge.

Both workflows use pinned action commits, bounded jobs and checkout without persisted Git credentials. The maintainer reviews action updates manually. npm publishing requires the existing npm Trusted Publisher for `release.yml`, and GitHub Pages must use GitHub Actions as its deployment source.

Release runs only when a GitHub Release is published. It repeats package-focused quality checks, builds only the distributable library, runs the consumer smoke test, verifies package contents, and publishes to npm. Pages generation remains in CI.

## Official References

- [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)
- [GitHub generated release notes](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes)
- [GitHub Actions Node.js package publishing](https://docs.github.com/en/actions/tutorials/publish-packages/publish-nodejs-packages)
- [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use)
- [GitHub CodeQL Default Setup](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/configure-code-scanning/configure-code-scanning)
- [npm package README files](https://docs.npmjs.com/about-package-readme-files/)
- [npm package.json and package files](https://docs.npmjs.com/files/package.json/)
- [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)
- [npm provenance](https://docs.npmjs.com/generating-provenance-statements/)
- [npm publish](https://docs.npmjs.com/cli/v11/commands/npm-publish/)
