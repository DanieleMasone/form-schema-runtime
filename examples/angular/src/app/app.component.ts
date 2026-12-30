import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ViewChild,
  inject,
  type AfterViewInit,
  type ElementRef,
  type OnDestroy
} from "@angular/core";
import { accessSchema, companyEmail, departmentBadgeRenderer, formatState, identifyRequester } from "../../../access";
import {
  createForm,
  type FormInstance,
  type FormStateSnapshot,
  type FormValues
} from "form-schema-runtime";

@Component({
  selector: "app-root",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <a class="example-skip-link" href="#example-content">Skip to example</a>
    <header class="example-header">
      <div class="example-header-inner">
        <p class="eyebrow">Angular consumer app</p>
        <h1>Form Schema Runtime in Angular</h1>
        <p>
          Angular owns the standalone component and lifecycle. The runtime owns the generated form,
          validation, conditions, custom renderer, and field state.
        </p>
      </div>
      <nav class="example-nav" aria-label="Project and framework examples">
        <a href="../../">Demo</a>
        <a href="../../docs/">Docs</a>
        <a href="../../api/">API</a>
        <a href="../react/">React</a>
        <a href="../vue/">Vue</a>
        <a href="../angular/" aria-current="page">Angular</a>
      </nav>
    </header>

    <main id="example-content" tabindex="-1" class="example-shell">
      <p class="integration-note">
        <strong>Integration pattern:</strong> mount after the view exists, keep Angular state at the page
        boundary, and destroy the runtime in <code>ngOnDestroy</code>.
      </p>

      <section class="runtime-theme" aria-label="Runtime-owned form">
        <div #formHost></div>
      </section>

      <p role="status">{{ status }}</p>
      <section class="output-grid" aria-label="Example output">
        <article class="result-panel">
          <h2>Submit result</h2>
          <pre tabindex="0">{{ submitResultText }}</pre>
        </article>

        <article class="result-panel">
          <h2>Runtime state</h2>
          <pre tabindex="0">{{ stateSummaryText }}</pre>
        </article>
      </section>
    </main>
  `
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChild("formHost", { static: true })
  private formHost!: ElementRef<HTMLElement>;

  protected submitResultText = "Submit a valid form.";
  protected stateSummaryText = "Make a change to see runtime state.";
  private form: FormInstance | null = null;
  private readonly changeDetector = inject(ChangeDetectorRef);

  private readonly schema = accessSchema("Angular");
  protected status = "";

  ngAfterViewInit(): void {
    // Angular owns this host element and surrounding UI. The runtime owns only
    // the DOM inside #formHost, so this component should not wrap each runtime
    // field in Angular Reactive Forms controls.
    const container = this.formHost.nativeElement;
    this.form = createForm({
      container,
      schema: this.schema,
      validators: { companyEmail },
      renderers: {
        departmentBadge: departmentBadgeRenderer
      },
      onChange: (_values, state) => {
        identifyRequester(container);
        this.status = "";
        this.updateStateSummary(state);
      },
      onSubmit: (values, state) => {
        identifyRequester(container);
        this.status = "Request submitted.";
        this.updateSubmitResult(values, state);
      },
      onValidationError: (_errors, state) => {
        identifyRequester(container);
        this.status = "";
        this.submitResultText = "Submit a valid form.";
        this.updateStateSummary(state);
      },
      onReset: (state) => {
        identifyRequester(container);
        this.status = "Form cleared.";
        this.submitResultText = "Submit a valid form.";
        this.updateStateSummary(state);
      }
    });
    identifyRequester(container);
  }

  ngOnDestroy(): void {
    // Cleanup removes runtime listeners and DOM when Angular destroys this view.
    this.form?.destroy();
    this.form = null;
  }

  private updateSubmitResult(values: FormValues, state: FormStateSnapshot): void {
    this.submitResultText = JSON.stringify(values, null, 2);
    this.updateStateSummary(state);
  }

  private updateStateSummary(state: FormStateSnapshot): void {
    this.stateSummaryText = formatState(state);
    this.changeDetector.detectChanges();
  }
}
