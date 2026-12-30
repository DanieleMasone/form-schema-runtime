import { evaluateCondition } from "../conditions/evaluateCondition.js";
import { createElement } from "../dom/createElement.js";
import { createFormIds } from "../dom/ids.js";
import { createEventRegistry } from "../dom/events.js";
import type { EventRegistry } from "../dom/events.js";
import type {
  FieldValue,
  FormStateSnapshot,
  NormalizedFormSchema,
  NormalizedSchemaNode,
  NormalizedSection
} from "../schema/types.js";
import { builtInRenderers, createDefaultFieldContext, updateNativeField } from "./renderField.js";
import type { RendererRegistry } from "./rendererRegistry.js";

export interface RenderFormOptions {
  schema: NormalizedFormSchema;
  classPrefix: string;
  registry: RendererRegistry;
  onSubmit(): void;
  onReset(): void;
  onValueChange(fieldName: string, value: FieldValue): void;
  onTouched(fieldName: string): void;
}

function isSection(node: NormalizedSchemaNode): node is NormalizedSection {
  return node.type === "section";
}

export function collectVisibleFields(
  nodes: NormalizedSchemaNode[],
  values: FormStateSnapshot["values"],
  parentVisible = true
): string[] {
  return nodes.flatMap((node) => {
    const visible = parentVisible && evaluateCondition(node.visibleWhen, values);

    if (!visible) {
      return [];
    }

    if (isSection(node)) {
      return collectVisibleFields(node.fields, values, visible);
    }

    return [node.name];
  });
}

function renderErrorSummary(
  options: RenderFormOptions,
  state: FormStateSnapshot,
  id: string,
  targets: Map<string, HTMLElement>,
  events: EventRegistry,
  announce: boolean
): HTMLElement | null {
  const entries = state.visibleFields.filter((name) => Object.hasOwn(state.errors, name));
  if (entries.length === 0) {
    return null;
  }

  const summary = createElement("div", {
    className: `${options.classPrefix}-error-summary`,
    attributes: {
      id,
      role: announce ? "alert" : "group",
      "aria-label": "There is a problem with this form",
      tabindex: "-1"
    }
  });
  const title = createElement("h2", {
    className: `${options.classPrefix}-error-summary-title`,
    text: "There is a problem with this form"
  });
  const list = createElement("ul", { className: `${options.classPrefix}-error-summary-list` });

  entries.forEach((name) => {
    const field = options.schema.fieldMap.get(name)!;
    const target = targets.get(name)!;
    const item = createElement("li");
    const link = createElement("a", {
      text: `${field.label}: ${state.errors[name][0]}`,
      attributes: { href: `#${target.id}` }
    });

    events.listen(link, "click", (event) => {
      event.preventDefault();
      targets.get(name)?.focus();
    });

    item.append(link);
    list.append(item);
  });

  summary.append(title, list);
  return summary;
}

function focusTarget(root: HTMLElement, id: string): HTMLElement {
  if (root.id === id) return root;
  const control = Array.from(root.querySelectorAll<HTMLElement>("[id]")).find((child) => child.id === id);
  return control ?? root.querySelector<HTMLElement>("input:checked")
    ?? root.querySelector<HTMLElement>("input, select, textarea, button, [tabindex]") ?? root;
}

type Refresh = (state: FormStateSnapshot, visible: Set<string>, writeValues: boolean) => void;

/** Keep the form, actions and native fields mounted across edits and validation. */
export function renderForm(options: RenderFormOptions) {
  const { schema, classPrefix, registry } = options;
  const ids = createFormIds(schema, classPrefix);
  const events = createEventRegistry();
  const summaryEvents = createEventRegistry();
  const targets = new Map<string, HTMLElement>();
  const updates: Refresh[] = [];
  const listeners: EventRegistry[] = [events, summaryEvents];
  const summarySlot = document.createComment("errors");
  let summary: HTMLElement | null = null;

  function mount(parent: HTMLElement, node: NormalizedSchemaNode): void {
    // A fixed insertion point preserves schema order without moving adjacent controls.
    const slot = document.createComment("field");
    parent.append(slot);
    if (isSection(node)) {
      const section = createElement("fieldset", { className: `${classPrefix}-section` });
      section.append(createElement("legend", { className: `${classPrefix}-section-title`, text: node.title }));
      if (node.description) {
        section.append(createElement("p", { className: `${classPrefix}-section-description`, text: node.description }));
      }
      updates.push(({ values }) => {
        if (!evaluateCondition(node.visibleWhen, values)) section.remove();
        else if (!section.parentNode) slot.after(section);
      });
      node.fields.forEach((child) => mount(section, child));
      return;
    }

    const custom = registry.get(node.type);
    const fieldEvents = createEventRegistry();
    listeners.push(fieldEvents);
    let root: HTMLElement | undefined;
    let message: string | undefined;
    updates.push((state, visible, writeValues) => {
      if (!visible.has(node.name)) {
        fieldEvents.cleanup();
        root?.remove();
        root = undefined;
        targets.delete(node.name);
        return;
      }

      const nextMessage = Object.hasOwn(state.errors, node.name) ? state.errors[node.name][0] : undefined;
      if (root && !custom && !writeValues && message === nextMessage) return;

      const context = createDefaultFieldContext(
        node, schema, state, classPrefix, ids.field(node.name), fieldEvents, options.onValueChange, options.onTouched
      );
      if (custom) {
        fieldEvents.cleanup();
        const next = custom(context);
        if (root !== next) root?.remove();
        root = next;
      } else {
        const first = !root;
        if (!Object.hasOwn(builtInRenderers, node.type)) {
          throw new Error(`No renderer registered for field type "${node.type}".`);
        }
        root ??= builtInRenderers[node.type](context);
        updateNativeField(root, context, first || writeValues);
        message = nextMessage;
      }
      if (root.parentNode !== parent) slot.after(root);
      targets.set(node.name, focusTarget(root, context.inputId));
    });
  }

  const form = createElement("form", {
    className: `${options.classPrefix}-form`,
    attributes: { novalidate: true }
  });

  events.listen(form, "submit", (event) => {
    event.preventDefault();
    options.onSubmit();
  });
  events.listen(form, "reset", (event) => {
    event.preventDefault();
    options.onReset();
  });

  if (options.schema.title) {
    form.append(createElement("h1", { className: `${options.classPrefix}-title`, text: options.schema.title }));
  }

  if (options.schema.description) {
    form.append(
      createElement("p", { className: `${options.classPrefix}-description`, text: options.schema.description })
    );
  }

  form.append(summarySlot);
  schema.fields.forEach((node) => mount(form, node));

  const actions = createElement("div", { className: `${options.classPrefix}-actions` });
  actions.append(
    createElement("button", {
      className: `${options.classPrefix}-button ${options.classPrefix}-button--primary`,
      text: options.schema.submitLabel ?? "Submit",
      attributes: { type: "submit" }
    }),
    createElement("button", {
      className: `${options.classPrefix}-button`,
      text: options.schema.resetLabel ?? "Reset",
      attributes: { type: "reset" }
    })
  );
  form.append(actions);

  return {
    form,
    update(state: FormStateSnapshot, writeValues = false, announce = false) {
      const active = document.activeElement;
      const ownedFocus = active instanceof HTMLElement && form.contains(active);
      const selection = ownedFocus && (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)
        && active.selectionStart !== null
        ? [active.selectionStart, active.selectionEnd, active.selectionDirection] as const
        : null;
      const visible = new Set(state.visibleFields);
      updates.forEach((refresh) => refresh(state, visible, writeValues));
      summaryEvents.cleanup();
      summary?.remove();
      summary = renderErrorSummary(options, state, ids.summary, targets, summaryEvents, announce);
      if (summary) summarySlot.after(summary);

      // Custom controls can be replaced. If a condition removed the field,
      // return to a stable action instead of dropping focus onto the document.
      if (ownedFocus && !form.contains(active) && !announce) {
        const replacement = Array.from(form.querySelectorAll<HTMLElement>("[id]")).find((el) => el.id === active.id);
        const field = targets.get(active.getAttribute("name") ?? "");
        (replacement ?? field ?? actions.querySelector("button")!).focus();
        if (selection && (replacement instanceof HTMLInputElement || replacement instanceof HTMLTextAreaElement)
          && replacement.selectionStart !== null) {
          replacement.setSelectionRange(selection[0], selection[1], selection[2] ?? "none");
        }
      }
    },
    focusSummary() {
      summary?.focus();
    },
    destroy() {
      listeners.forEach((listener) => listener.cleanup());
      ids.release();
    }
  };
}
