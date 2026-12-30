import type { FieldRenderer, FieldRenderContext } from "../../src";
import { el } from "../ui";

function createMoneyControl(context: FieldRenderContext) {
  const shell = el("div", { className: `${context.classPrefix}-field` });
  const label = el("label", {
    className: `${context.classPrefix}-label`,
    text: `${context.field.label} (EUR)${context.field.required ? " *" : ""}`,
    attributes: { for: context.inputId }
  });
  const control = el("div", { className: "demo-money-control" });
  const prefix = el("span", { className: "demo-money-prefix", text: "EUR", attributes: { "aria-hidden": "true" } });
  const input = el("input", {
    className: `${context.classPrefix}-control`,
    attributes: {
      id: context.inputId,
      name: context.field.name,
      type: "number",
      min: context.field.min ?? 0,
      max: context.field.max,
      step: "0.01",
      required: context.field.required ?? false,
      disabled: context.field.disabled,
      readonly: context.field.readonly
    }
  });

  shell.append(label);

  if (context.field.helpText) {
    shell.append(el("p", { className: `${context.classPrefix}-help`, text: context.field.helpText, attributes: { id: context.helpId } }));
  }

  control.append(prefix, input);
  shell.append(control);

  return { shell, input };
}

// Keep the browser's draft (for example "1.") while state holds its numeric value.
const controls = new WeakMap<FieldRenderContext["field"], ReturnType<typeof createMoneyControl>>();

export const moneyRenderer: FieldRenderer = (context) => {
  const control = controls.get(context.field) ?? createMoneyControl(context);
  controls.set(context.field, control);
  const { shell, input } = control;
  const read = () => input.value === "" ? null : Number(input.value);
  if (read() !== context.value) input.value = String(context.value ?? "");
  context.events.listen(input, "input", () => context.setValue(read()));
  context.events.listen(input, "blur", context.markTouched);
  input.setAttribute("aria-invalid", String(context.errors.length > 0));
  if (context.describedBy) input.setAttribute("aria-describedby", context.describedBy);
  else input.removeAttribute("aria-describedby");
  shell.querySelector(".fsr-error")?.remove();
  if (context.errors.length > 0) {
    shell.append(
      el("p", {
        className: `${context.classPrefix}-error`,
        text: context.errors[0],
        attributes: { id: context.errorId }
      })
    );
  }

  return shell;
};
