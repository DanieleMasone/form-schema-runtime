import { useEffect, useMemo, useRef, useState } from "react";
import { accessSchema, companyEmail, departmentBadgeRenderer, formatState, identifyRequester } from "../../access";
import {
  createForm,
  type FormInstance,
  type FormValues
} from "form-schema-runtime";
import "form-schema-runtime/styles.css";
import "./app.css";

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const formRef = useRef<FormInstance | null>(null);
  const [status, setStatus] = useState("");
  const [submitResult, setSubmitResult] = useState<FormValues | null>(null);
  const [stateSummary, setStateSummary] = useState("Make a change to see runtime state.");

  const schema = useMemo(() => accessSchema("React"), []);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    // React owns this host element and surrounding UI. The runtime owns only
    // the form DOM inside the container, so React should not render children
    // into the same node or try to mirror every field value.
    const container = containerRef.current;
    const form = createForm({
      container,
      schema,
      validators: { companyEmail },
      renderers: {
        departmentBadge: departmentBadgeRenderer
      },
      onChange(_values, state) {
        identifyRequester(container);
        setStatus("");
        setStateSummary(formatState(state));
      },
      onSubmit(values, state) {
        identifyRequester(container);
        setStatus("Request submitted.");
        setSubmitResult(values);
        setStateSummary(formatState(state));
      },
      onValidationError(_errors, state) {
        identifyRequester(container);
        setStatus("");
        setSubmitResult(null);
        setStateSummary(formatState(state));
      },
      onReset(state) {
        identifyRequester(container);
        setStatus("Form cleared.");
        setSubmitResult(null);
        setStateSummary(formatState(state));
      }
    });

    identifyRequester(container);
    formRef.current = form;

    return () => {
      // Cleanup is required because React StrictMode, route changes, or
      // conditional screens can mount and unmount this host component.
      form.destroy();
      formRef.current = null;
    };
  }, [schema]);

  return (
    <>
      <a className="example-skip-link" href="#example-content">
        Skip to example
      </a>
      <header className="example-header">
        <div className="example-header-inner">
          <p className="eyebrow">React consumer app</p>
          <h1>Form Schema Runtime in React</h1>
          <p>
            React owns the page and lifecycle. The runtime owns the generated form, validation, conditions,
            custom renderer, and field state.
          </p>
        </div>
        <nav className="example-nav" aria-label="Project and framework examples">
          <a href="../../">Demo</a>
          <a href="../../docs/">Docs</a>
          <a href="../../api/">API</a>
          <a href="../react/" aria-current="page">React</a>
          <a href="../vue/">Vue</a>
          <a href="../angular/">Angular</a>
        </nav>
      </header>

      <main id="example-content" tabIndex={-1} className="example-shell">
        <p className="integration-note">
          <strong>Integration pattern:</strong> mount once in an effect, keep React state at the page boundary,
          and destroy the runtime during effect cleanup.
        </p>

        <section className="runtime-theme" aria-label="Runtime-owned form">
          <div ref={containerRef} />
        </section>

        <p role="status">{status}</p>
        <section className="output-grid" aria-label="Example output">
          <article className="result-panel">
            <h2>Submit result</h2>
            <pre tabIndex={0}>{submitResult ? JSON.stringify(submitResult, null, 2) : "Submit a valid form."}</pre>
          </article>

          <article className="result-panel">
            <h2>Runtime state</h2>
            <pre tabIndex={0}>{stateSummary}</pre>
          </article>
        </section>
      </main>
    </>
  );
}
