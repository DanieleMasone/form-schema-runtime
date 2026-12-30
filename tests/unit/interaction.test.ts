import { afterEach, expect, it, vi } from "vitest";
import { createForm, type FormInstance, type FormSchema } from "../../src";

const forms: FormInstance[] = [];
function mount(schema: FormSchema, options: Partial<Parameters<typeof createForm>[0]> = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const form = createForm({ container, schema, ...options });
  forms.push(form);
  return { container, form };
}

afterEach(() => {
  forms.splice(0).forEach((form) => form.destroy());
  document.body.replaceChildren();
});

it("reserves IDs for hidden fields, suffixes, other instances and existing page content", () => {
  const existing = document.createElement("span");
  existing.id = "9-a-b";
  document.body.append(existing);
  const schema: FormSchema = {
    id: "A", fields: [
      { name: "show", type: "checkbox", label: "Show" },
      { name: "b", type: "radio", label: "B", required: true, helpText: "Choose",
        options: [{ label: "Yes", value: 1 }] },
      ...["b-2-help", "b-2-error", "b-2-legend", "b-2-0", "error-summary", "a.b", "a b", "?", "漢字",
        "__proto__", "constructor", "toString"].map((name) => ({
          name, label: name, type: "text", required: true, visibleWhen: { field: "show", equals: true }
        }))
    ]
  };
  const first = mount(schema, { classPrefix: "9:!" });
  const second = mount(schema, { classPrefix: "9:!" });
  for (const { container, form } of [first, second]) {
    form.setValues({ show: true });
    expect(form.validate()).toBe(false);
    expect(Object.hasOwn(form.getValues(), "__proto__")).toBe(true);
    for (const link of container.querySelectorAll("a")) {
      link.click();
      expect(container.contains(document.activeElement)).toBe(true);
      expect(document.activeElement?.id).toBe(link.hash.slice(1));
    }
    for (const label of container.querySelectorAll("label")) expect(container.contains(label.control)).toBe(true);
    for (const el of container.querySelectorAll("[aria-describedby], [aria-labelledby]")) {
      for (const attr of ["aria-describedby", "aria-labelledby"]) {
        for (const id of el.getAttribute(attr)?.split(" ") ?? []) expect(container.contains(document.getElementById(id))).toBe(true);
      }
    }
  }
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
  const id = second.container.querySelector("input")!.id;
  first.form.destroy();
  second.form.reset();
  expect(second.container.querySelector("input")!.id).toBe(id);
});

it("preserves native selection, tracks actual blurs and cleans hidden section listeners", () => {
  const onChange = vi.fn();
  const { container, form } = mount({ id: "x", fields: [
    { type: "select", name: "mode", label: "Mode", options: [{ label: "More", value: "extra" }] },
    { type: "section", title: "Optional", description: "More fields", visibleWhen: { field: "mode", equals: "extra" },
      fields: [
        { type: "textarea", label: "Notes", name: "note", required: true },
        { type: "number", label: "Cost", name: "cost" },
        { type: "radio", name: "opt", label: "Choice", options: [{ label: "Yes", value: "yes" }] }
      ] }
  ] }, { onChange });
  const select = container.querySelector("select")!;
  select.focus();
  select.value = "extra";
  select.dispatchEvent(new Event("change"));
  expect(document.activeElement).toBe(select);
  const notes = container.querySelector("textarea")!;
  notes.focus();
  notes.value = "東京abc";
  notes.setSelectionRange(1, 4, "backward");
  notes.dispatchEvent(new InputEvent("input", { isComposing: true }));
  expect(onChange.mock.lastCall?.[1].touchedFields).toEqual(["mode"]);
  expect(onChange.mock.lastCall?.[1].dirtyFields).toEqual(["mode", "note"]);
  expect(form.validate()).toBe(true);
  form.setValues({ cost: 5 });
  expect(document.activeElement).toBe(notes);
  expect([notes.selectionStart, notes.selectionEnd, notes.selectionDirection]).toEqual([1, 4, "backward"]);
  const cost = container.querySelector<HTMLInputElement>('[type="number"]')!;
  cost.focus();
  cost.value = "";
  cost.dispatchEvent(new Event("input"));
  expect(form.getValues().cost).toBeNull();
  cost.value = "1.25";
  cost.dispatchEvent(new Event("input"));
  const radio = container.querySelector<HTMLInputElement>('[type="radio"]')!;
  radio.focus();
  radio.checked = true;
  radio.dispatchEvent(new Event("change"));
  expect(form.getValues()).toMatchObject({ cost: 1.25, opt: "yes" });
  notes.focus();
  form.setValues({ mode: "" });
  expect(document.activeElement).toBe(container.querySelector("button"));
  expect(container.querySelector("fieldset")).toBeNull();
  notes.value = "stale";
  notes.dispatchEvent(new Event("input"));
  expect(form.getValues().note).toBe("東京abc");
});

it("restores selection on replaced custom controls and unregisters document listeners", () => {
  const observe = vi.fn();
  const { container, form } = mount({ id: "custom", fields: [
    { type: "editor", name: "note", label: "Note", required: true }
  ] }, { renderers: { editor(context) {
    const input = document.createElement("input");
    input.id = context.inputId;
    input.value = String(context.value);
    context.events.listen(document, "click", observe);
    context.events.listen(input, "input", () => context.setValue(input.value));
    return input;
  } } });
  const input = container.querySelector("input")!;
  input.focus();
  input.value = "edited";
  input.setSelectionRange(1, 3, "backward");
  input.dispatchEvent(new Event("input"));
  const next = container.querySelector("input")!;
  expect(document.activeElement).toBe(next);
  expect(next).not.toBe(input);
  expect([next.selectionStart, next.selectionEnd, next.selectionDirection]).toEqual([1, 3, "backward"]);
  document.body.click();
  form.destroy();
  document.body.click();
  expect(observe).toHaveBeenCalledTimes(1);
});
