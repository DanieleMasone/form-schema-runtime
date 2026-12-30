# React Vite Example

This is a small React consumer app for the published `form-schema-runtime` package.

It demonstrates an enterprise access request form with required fields, email validation, conditional privileged-access justification, a synchronous company email validator, a custom department renderer, scoped CSS variable overrides, submit output, and a compact runtime state snapshot.

For your own React app, install the runtime from npm:

```bash
npm install form-schema-runtime
```

```bash
npm ci
npm run dev
npm run build
npm run preview
```

React owns the host container and lifecycle through `useRef` and `useEffect`. The form runtime owns only the DOM inside the referenced container and is destroyed in the effect cleanup, which prevents leaked listeners during route changes or React StrictMode remounts.

The Pages build is produced from the repository root with `npm run build:examples`, which sets the base path to `/form-schema-runtime/examples/react/`. No React adapter is needed because React only provides the host element and lifecycle. The default runtime CSS is imported once, and local styles scope the theme with CSS variables under `.runtime-theme`.

## Shared access scenario

The examples use the published `form-schema-runtime@1.0.2`. Keep `examples/access.ts` and `examples/shared.css` beside the three projects. Each app resolves the shared module's types through its own `src/example-types.d.ts` and npm installation. The shared code provides the schema, validator, department radio group, requester autocomplete tokens and state formatting. The host manages mounting, teardown and a concise status message. JSON remains available for inspection outside live regions.

Version 1.0.2 replaces native inputs on change. Test the next runtime separately from a packed tarball for caret and native radio behavior. The department renderer gives the selected or first option the summary target ID.
