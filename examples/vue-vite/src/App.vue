<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { accessSchema, companyEmail, departmentBadgeRenderer, formatState, identifyRequester } from "../../access";
import {
  createForm,
  type FormInstance,
  type FormValues
} from "form-schema-runtime";
import "form-schema-runtime/styles.css";
import "./app.css";

const containerRef = ref<HTMLElement | null>(null);
const submitResult = ref<FormValues | null>(null);
const stateSummary = ref("Make a change to see runtime state.");
let form: FormInstance | null = null;

const schema = accessSchema("Vue");
const status = ref("");

onMounted(() => {
  if (!containerRef.value) {
    return;
  }

  // Vue owns this host element and surrounding UI. The runtime owns only the
  // generated form DOM inside the container, which avoids double-rendering the
  // same controls in Vue templates.
  const container = containerRef.value;
  form = createForm({
    container,
    schema,
    validators: { companyEmail },
    renderers: {
      departmentBadge: departmentBadgeRenderer
    },
    onChange(_values, state) {
      identifyRequester(container);
      status.value = "";
      stateSummary.value = formatState(state);
    },
    onSubmit(values, state) {
      identifyRequester(container);
      status.value = "Request submitted.";
      submitResult.value = values;
      stateSummary.value = formatState(state);
    },
    onValidationError(_errors, state) {
      identifyRequester(container);
      status.value = "";
      submitResult.value = null;
      stateSummary.value = formatState(state);
    },
    onReset(state) {
      identifyRequester(container);
      status.value = "Form cleared.";
      submitResult.value = null;
      stateSummary.value = formatState(state);
    }
  });
  identifyRequester(container);
});

onUnmounted(() => {
  // Cleanup removes runtime listeners and DOM when Vue tears down this view.
  form?.destroy();
  form = null;
});
</script>

<template>
  <a class="example-skip-link" href="#example-content">Skip to example</a>
  <header class="example-header">
    <div class="example-header-inner">
      <p class="eyebrow">Vue consumer app</p>
      <h1>Form Schema Runtime in Vue</h1>
      <p>
        Vue owns the page and lifecycle. The runtime owns the generated form, validation, conditions, custom
        renderer, and field state.
      </p>
    </div>
    <nav class="example-nav" aria-label="Project and framework examples">
      <a href="../../">Demo</a>
      <a href="../../docs/">Docs</a>
      <a href="../../api/">API</a>
      <a href="../react/">React</a>
      <a href="../vue/" aria-current="page">Vue</a>
      <a href="../angular/">Angular</a>
    </nav>
  </header>

  <main id="example-content" tabindex="-1" class="example-shell">
    <p class="integration-note">
      <strong>Integration pattern:</strong> mount in <code>onMounted</code>, keep Vue state at the page boundary,
      and destroy the runtime in <code>onUnmounted</code>.
    </p>

    <section class="runtime-theme" aria-label="Runtime-owned form">
      <div ref="containerRef"></div>
    </section>

    <p role="status">{{ status }}</p>
    <section class="output-grid" aria-label="Example output">
      <article class="result-panel">
        <h2>Submit result</h2>
        <pre tabindex="0">{{ submitResult ? JSON.stringify(submitResult, null, 2) : "Submit a valid form." }}</pre>
      </article>

      <article class="result-panel">
        <h2>Runtime state</h2>
        <pre tabindex="0">{{ stateSummary }}</pre>
      </article>
    </section>
  </main>
</template>
