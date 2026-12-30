# Accessibility Guide

`form-schema-runtime` is built around native HTML controls and practical accessibility behavior. The runtime handles common wiring, but schema authors and custom renderer authors still have responsibilities.

## Label and Input Association

Every built-in field renders a visible label associated with its native control.

```ts
{
  type: "text",
  name: "fullName",
  label: "Full name"
}
```

Labels come from schema text and are rendered safely. Do not rely on placeholders as labels.

## Generated IDs

The runtime generates stable IDs from:

- `classPrefix`
- schema `id`
- field `name`

Custom renderers receive these IDs through `FieldRenderContext`:

```ts
input.id = context.inputId;
label.htmlFor = context.inputId;
```

The runtime reserves the summary, controls, help, errors, option IDs and legends for the life of each form, including hidden fields. When a normalized ID is already in use, the runtime adds a numeric suffix. Read the actual ID from the render context. Avoid looking up controls by constructing CSS selectors from names. Call `destroy()` when unmounting.

A section uses a fieldset and legend. A radio group uses a named radiogroup with a separate native label for each choice. Summary links target a radio inside the same instance. Give a custom group a focusable entry point with `context.inputId` and unique option labels.

## aria-invalid

Invalid built-in controls receive:

```html
aria-invalid="true"
```

Custom renderers should do the same:

```ts
input.setAttribute("aria-invalid", context.errors.length > 0 ? "true" : "false");
```

## aria-describedby

Help text and error text are referenced only when present.

```ts
if (context.describedBy) {
  input.setAttribute("aria-describedby", context.describedBy);
}
```

Do not reference missing elements. The runtime's `describedBy` value already handles this.

## Help Text

```ts
{
  type: "email",
  name: "email",
  label: "Email",
  helpText: "Use a work or account recovery email address."
}
```

Help text renders near the control and is referenced by `aria-describedby`.

## Error Text

When validation fails, field-level error text renders near the field and is referenced by `aria-describedby`.

```ts
{
  type: "text",
  name: "employeeId",
  label: "Employee ID",
  pattern: "^[A-Z]{2}-[0-9]{5}$",
  validationMessages: {
    pattern: "Employee ID must look like IT-12345."
  }
}
```

Keep validation messages clear and specific.

## Error Summary

When the form is invalid, the runtime renders a form-level error summary with links to invalid fields. The summary receives focus after submit or manual validation fails.

This helps keyboard and screen reader users understand all current problems without scanning the entire form.

## Focusing Invalid Fields

Error summary links focus the invalid control:

```txt
First name: First name is required.
```

Clicking or activating the link moves focus to the field.

## Required Fields

Required fields are communicated through:

- visible label text using `*`
- native `required` attributes where appropriate
- validation messages

```ts
{
  type: "text",
  name: "firstName",
  label: "First name",
  required: true
}
```

Do not rely on color alone to communicate required state.

## Keyboard Support

Built-in renderers use native controls:

- `input`
- `textarea`
- `select`
- checkbox input
- radio input
- button

Native controls preserve expected keyboard behavior. Prefer native controls over custom widgets.

## Placeholder Is Not a Label

This is good:

```ts
{
  type: "text",
  name: "firstName",
  label: "First name",
  placeholder: "Ada"
}
```

This is not supported because the label is missing:

```ts
{
  type: "text",
  name: "firstName",
  placeholder: "First name"
}
```

Every field needs a visible `label`.

## Custom Renderer Responsibilities

Custom renderers must preserve the accessibility contract:

```ts
const renderer: FieldRenderer = (context) => {
  const shell = document.createElement("div");
  shell.className = `${context.classPrefix}-field`;

  const label = document.createElement("label");
  label.className = `${context.classPrefix}-label`;
  label.htmlFor = context.inputId;
  label.textContent = context.field.required ? `${context.field.label} *` : context.field.label;

  const input = document.createElement("input");
  input.className = `${context.classPrefix}-control`;
  input.id = context.inputId;
  input.name = context.field.name;
  input.value = context.value == null ? "" : String(context.value);
  input.required = context.field.required ?? false;
  input.disabled = context.field.disabled ?? false;
  input.setAttribute("aria-invalid", context.errors.length > 0 ? "true" : "false");

  if (context.describedBy) {
    input.setAttribute("aria-describedby", context.describedBy);
  }

  context.events.listen(input, "input", () => context.setValue(input.value));
  context.events.listen(input, "blur", () => context.markTouched());

  shell.append(label, input);

  if (context.field.helpText) {
    const help = document.createElement("p");
    help.id = context.helpId;
    help.className = `${context.classPrefix}-help`;
    help.textContent = context.field.helpText;
    shell.append(help);
  }

  if (context.errors.length > 0) {
    const error = document.createElement("p");
    error.id = context.errorId;
    error.className = `${context.classPrefix}-error`;
    error.textContent = context.errors[0];
    shell.append(error);
  }

  return shell;
};
```

Checklist for custom renderers:

- Use `context.inputId`.
- Associate labels with controls.
- Render help text with `context.helpId` when present.
- Render error text with `context.errorId` when present.
- Apply `aria-invalid`.
- Apply `aria-describedby` only when non-empty.
- Use native controls where possible.
- Use `context.events.listen()` for cleanup.
- Use `textContent` for schema-provided text.

## Practical Checks

The Playwright suite runs full-page axe scans on all demo scenarios in both themes, including conditional, invalid and submitted states. It also checks the three published-package consumers and representative guide, API and coverage routes. The explicit axe tags are `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` and `wcag22aa`. Keep the broader default-rule form scans as well.

After the registry checks and clean install, run `npm run test:coverage`, `npm run build`, `npm run build:examples` and `npm run test:e2e`. CI uses Chromium. With all three matching Playwright engines installed, set `FSR_CROSS_BROWSER=1` for the optional Firefox and WebKit projects. On macOS WebKit, Option+Tab includes links and checkable controls.

### WCAG 2.2 review scope

Use the [W3C WCAG 2.2 recommendation](https://www.w3.org/TR/WCAG22/) for the full criteria and exceptions. These checks are evidence for the tested states only. They do not establish conformance for a host application.

| Criteria | Review and owner |
| --- | --- |
| 1.1.1, 1.3.1–1.3.4 | Review text alternatives, native labels, fieldsets, reading order, textual cues and unrestricted orientation. Check heading levels when embedding a form. |
| 1.3.5 | The host knows whether fields describe the user. Apply appropriate autocomplete tokens for personal data. A field for a manager's address is a different purpose. |
| 1.4.1, 1.4.3–1.4.5, 1.4.10–1.4.13 | Check text, error cues, control outlines, resizing, 320 CSS pixel reflow and spacing. Review hover content and theme overrides. Code and wide tables need local keyboard scrolling. |
| 2.1.1, 2.1.2, 2.1.4, 2.4.1–2.4.7, 2.4.11 | Exercise keyboard completion, arrows, skip links, titles, navigation, focus, error links, reset and sticky content. Coverage shortcuts require opt-in. |
| 2.5.1–2.5.4, 2.5.7, 2.5.8 | Use native activation, matching visible names and adequate target size or spacing. No drag, motion or multi-point gesture is required. |
| 3.1.1–3.1.2, 3.2.1–3.2.4, 3.2.6 | The host supplies the page language, changes of language, predictable navigation, consistent help and context. Field changes can reveal controls without moving the editor. |
| 3.3.1–3.3.4, 3.3.7–3.3.8 | Provide clear labels, format hints and actionable errors. Hosts handling transactions, repeated entry or authentication must supply their own review, correction, reuse and accessible sign-in flows. |
| 4.1.2–4.1.3 | Check names, roles, state and concise announcements. Explicit failed validation focuses one summary. Subsequent edits update descriptions without creating new assertive alerts. Keep diagnostic JSON outside live regions. |

The examples have no time-based media, audio playback, flashing, time limits or auto-updating moving content requiring controls (1.2.1–1.2.5, 1.4.2, 2.2.1–2.2.2, 2.3.1). Reassess these when integrating new content. The payment and token scenarios are simulations.

Automated browser tests include synthetic composition events. Also test real input methods, screen readers, text zoom, high-contrast settings and touch hardware manually. Custom renderers that replace a control can interrupt native editing. Keep its element mounted during composition or numeric entry, as in the demo money renderer.

Before shipping a form:

- Tab through all controls.
- Submit an empty required form and confirm the summary appears.
- Activate a summary link and confirm focus moves to the field.
- Confirm help and error text are announced by assistive technology.
- Confirm conditional fields appear and disappear without trapping focus.
- Confirm custom renderers work without a mouse.
