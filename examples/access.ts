import type { CustomValidator, FieldRenderer, FormSchema, FormStateSnapshot } from "example-types";

export function formatState(state: FormStateSnapshot): string {
  return JSON.stringify(
    {
      isValid: state.isValid,
      dirtyFields: state.dirtyFields,
      touchedFields: state.touchedFields,
      visibleFields: state.visibleFields
    },
    null,
    2
  );
}

export const departmentBadgeRenderer: FieldRenderer = (context) => {
  const shell = document.createElement("div");
  shell.className = `${context.classPrefix}-field department-field`;

  const label = document.createElement("span");
  label.id = `${context.inputId}-label`;
  label.className = `${context.classPrefix}-label`;
  label.textContent = context.field.required ? `${context.field.label} *` : context.field.label;
  shell.append(label);

  if (context.field.helpText) {
    const help = document.createElement("p");
    help.id = context.helpId;
    help.className = `${context.classPrefix}-help`;
    help.textContent = context.field.helpText;
    shell.append(help);
  }

  const group = document.createElement("div");
  group.className = "department-picker";
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-labelledby", label.id);
  group.setAttribute("aria-required", String(Boolean(context.field.required)));
  group.setAttribute("aria-invalid", String(context.errors.length > 0));

  if (context.describedBy) {
    group.setAttribute("aria-describedby", context.describedBy);
  }

  const options = context.field.options ?? [];
  const selectedIndex = options.findIndex((option) => String(option.value) === String(context.value ?? ""));
  options.forEach((option, index) => {
    // The published runtime focuses inputId after change. Give it to the
    // selected radio, or to the entry point when the group has no selection.
    const selected = index === selectedIndex;
    const optionId = index === Math.max(0, selectedIndex) ? context.inputId : `${context.inputId}-${index}`;
    const optionShell = document.createElement("div");
    optionShell.className = "department-choice";
    const input = document.createElement("input");
    input.id = optionId;
    input.className = "department-input";
    input.type = "radio";
    input.name = context.field.name;
    input.value = String(option.value);
    input.required = context.field.required ?? false;
    input.checked = selected;
    input.disabled = Boolean(context.field.disabled);
    input.setAttribute("aria-invalid", context.errors.length > 0 ? "true" : "false");

    const optionLabel = document.createElement("label");
    optionLabel.className = "department-option";
    optionLabel.htmlFor = optionId;
    optionLabel.textContent = option.label;

    context.events.listen(input, "change", () => context.setValue(String(option.value)));
    context.events.listen(input, "blur", () => context.markTouched());

    optionShell.append(input, optionLabel);
    group.append(optionShell);
  });

  shell.append(group);

  if (context.errors.length > 0) {
    const error = document.createElement("p");
    error.id = context.errorId;
    error.className = `${context.classPrefix}-error`;
    error.textContent = context.errors[0];
    shell.append(error);
  }

  return shell;
};

export const companyEmail: CustomValidator = (value) =>
  !value || String(value).toLowerCase().endsWith("@example.com") ? null : "Use your @example.com work email.";

// The published runtime recreates inputs on every render.
export function identifyRequester(container: HTMLElement): void {
  container.querySelector(".fsr-title")?.setAttribute("aria-level", "2");
  container.querySelector('[name="requesterName"]')?.setAttribute("autocomplete", "name");
  container.querySelector('[name="requesterEmail"]')?.setAttribute("autocomplete", "email");
}

export function accessSchema(host: "React" | "Vue" | "Angular"): FormSchema {
  const article = host === "Angular" ? "an" : "a";
  return {
    id: `${host.toLowerCase()}-enterprise-access`,
    title: "Enterprise access request",
    description: `A compact schema-driven access workflow rendered inside ${article} ${host}-owned page shell.`,
    submitLabel: "Submit request",
    resetLabel: "Clear",
    fields: [
      {
        type: "text",
        name: "sourceSystem",
        label: "Source system",
        readonly: true,
        defaultValue: "Identity Portal"
      },
      {
        type: "text",
        name: "requesterName",
        label: "Requester name",
        required: true,
        minLength: 2
      },
      {
        type: "email",
        name: "requesterEmail",
        label: "Work email",
        required: true,
        validators: ["companyEmail"],
        helpText: "Use an @example.com address for this demo."
      },
      {
        type: "select",
        name: "accessType",
        label: "Access type",
        required: true,
        defaultValue: "standard",
        options: [
          { label: "Standard application access", value: "standard" },
          { label: "Privileged production access", value: "privileged" }
        ]
      },
      {
        type: "radio",
        name: "role",
        label: "Requested role",
        required: true,
        defaultValue: "auditor",
        options: [
          { label: "Auditor", value: "auditor" },
          { label: "Operator", value: "operator" },
          { label: "Administrator", value: "administrator" }
        ]
      },
      {
        type: "departmentBadge",
        name: "department",
        label: "Department",
        required: true,
        defaultValue: "security",
        helpText: `Rendered by a custom field renderer registered by the ${host} host.`,
        options: [
          { label: "Security", value: "security" },
          { label: "Finance", value: "finance" },
          { label: "Operations", value: "operations" }
        ]
      },
      {
        type: "checkbox",
        name: "requiresAdminApproval",
        label: "I understand privileged access requires administrator approval"
      },
      {
        type: "textarea",
        name: "businessJustification",
        label: "Privileged access justification",
        required: true,
        minLength: 20,
        visibleWhen: { field: "accessType", equals: "privileged" },
        helpText: "Visible only when privileged access is selected."
      }
    ]
  };
}
