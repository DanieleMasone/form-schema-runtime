import { collectVisibleFields, renderForm } from "./renderer/renderForm.js";
import { createRendererRegistry } from "./renderer/rendererRegistry.js";
import type { RendererMap } from "./renderer/rendererRegistry.js";
import { createFormState } from "./state/formState.js";
import { normalizeSchema } from "./schema/normalizeSchema.js";
import type {
  CustomValidatorMap,
  FieldErrors,
  FieldValue,
  FormSchema,
  FormStateSnapshot,
  FormValues
} from "./publicTypes.js";
import { validateForm } from "./validation/validateForm.js";

export type {
  BuiltInFieldType,
  CustomValidator,
  CustomValidatorContext,
  FieldError,
  FieldErrors,
  FieldOption,
  FieldRenderer,
  FieldRenderContext,
  FieldSchema,
  FieldType,
  FieldValue,
  FormSchema,
  FormStateSnapshot,
  FormValues,
  CustomValidatorMap,
  EventRegistry,
  RenderedFieldSchema,
  RendererMap,
  SchemaNode,
  SectionSchema,
  ValidationMessageKey,
  VisibilityCondition,
  VisibilityRule
} from "./publicTypes.js";

/** Options used to create and mount a form instance. */
export interface CreateFormOptions {
  /** Container element whose children are owned by this form instance. */
  container: HTMLElement;
  /** Declarative form schema to render. */
  schema: FormSchema;
  /** Optional values merged over field defaults during initialization and reset. */
  initialValues?: FormValues;
  /** CSS class prefix. Defaults to `fsr`. Colliding DOM IDs receive stable suffixes. */
  classPrefix?: string;
  /** Custom synchronous validators keyed by the names used in field schemas. */
  validators?: CustomValidatorMap;
  /** Custom renderers keyed by field type. */
  renderers?: RendererMap;
  /** Called after values change through UI input or `setValues`. */
  onChange?: (values: FormValues, state: FormStateSnapshot) => void;
  /** Called after a valid submit. */
  onSubmit?: (values: FormValues, state: FormStateSnapshot) => void;
  /** Called when validation fails through submit or `validate`. */
  onValidationError?: (errors: FieldErrors, state: FormStateSnapshot) => void;
  /** Called after reset restores the initial state. */
  onReset?: (state: FormStateSnapshot) => void;
}

/** Public controller returned by `createForm`. */
export interface FormInstance {
  /** Return a defensive copy of current values. */
  getValues(): FormValues;
  /** Merge known fields and update visible controls without submitting. */
  setValues(values: FormValues): void;
  /** Validate visible fields. Failure focuses the linked summary. */
  validate(): boolean;
  /** Restore initial values and clear touched, dirty, and error state. */
  reset(): void;
  /** Remove event listeners and DOM owned by the form. */
  destroy(): void;
}

/**
 * Render an accessible form into a container from a declarative schema.
 *
 * The runtime owns the container children until `destroy()` is called. Schema
 * text is rendered with DOM APIs and `textContent`; schema strings are never
 * executed as code.
 */
export function createForm(options: CreateFormOptions): FormInstance {
  const schema = normalizeSchema(options.schema);
  const classPrefix = options.classPrefix ?? "fsr";
  const state = createFormState(schema, options.initialValues);
  const registry = createRendererRegistry(options.renderers);
  const view = renderForm({
    schema,
    classPrefix,
    registry,
    onSubmit: submit,
    onReset: reset,
    onValueChange,
    onTouched: (fieldName) => state.markTouched(fieldName)
  });
  let destroyed = false;

  const getVisibleFields = () => collectVisibleFields(schema.fields, state.getValues());
  const getSnapshot = () => state.getSnapshot(getVisibleFields());

  function ensureActive(): void {
    if (destroyed) {
      throw new Error("Cannot use a form instance after destroy() has been called.");
    }
  }

  function validateInternal(shouldNotify: boolean): boolean {
    // Validate the same visibility snapshot used for the rendered errors.
    const result = validateForm(schema, state.getValues(), options.validators, getVisibleFields());
    state.setErrors(result.errors);
    view.update(getSnapshot(), false, shouldNotify && !result.valid);

    if (!result.valid && shouldNotify) {
      options.onValidationError?.(result.errors, getSnapshot());
      view.focusSummary();
    }

    return result.valid;
  }

  function onValueChange(fieldName: string, value: FieldValue): void {
    state.setValue(fieldName, value);
    const currentErrors = getSnapshot().errors;

    if (Object.keys(currentErrors).length > 0) {
      validateInternal(false);
    } else {
      view.update(getSnapshot());
    }

    options.onChange?.(state.getValues(), getSnapshot());
  }

  function submit(): void {
    const valid = validateInternal(true);

    if (valid) {
      options.onSubmit?.(state.getValues(), getSnapshot());
    }
  }

  function reset(): void {
    state.reset();
    view.update(getSnapshot(), true);
    options.onReset?.(getSnapshot());
  }

  try {
    view.update(getSnapshot());
    options.container.replaceChildren(view.form);
  } catch (error) {
    view.destroy();
    throw error;
  }

  return {
    getValues() {
      ensureActive();
      return state.getValues();
    },

    setValues(values) {
      ensureActive();
      state.setValues(values);
      view.update(getSnapshot(), true);
      options.onChange?.(state.getValues(), getSnapshot());
    },

    validate() {
      ensureActive();
      return validateInternal(true);
    },

    reset() {
      ensureActive();
      reset();
    },

    destroy() {
      if (destroyed) {
        return;
      }

      // Destroy is idempotent so callers can safely clean up during route or
      // widget teardown without coordinating ownership state.
      view.destroy();
      options.container.replaceChildren();
      destroyed = true;
    }
  };
}
