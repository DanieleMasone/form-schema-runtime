import type * as Runtime from "../src";
import { tabForward } from "./keyboard";
import { test, expect } from "@playwright/test";

test("arrows retain the selected native radio and toggle conditional fields", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Example schema").selectOption("enterprise-access-request");
  await page.getByLabel("Read only", { exact: true }).focus();
  for (const [key, name] of [["ArrowRight", "Standard contributor"], ["ArrowDown", "Administrator"], ["ArrowUp", "Standard contributor"]]) {
    await page.keyboard.press(key);
    const radio = page.getByRole("radio", { name, exact: true });
    await expect(radio).toBeChecked();
    await expect(radio).toBeFocused();
    await expect(page.getByLabel("Administrator access justification")).toHaveCount(name === "Administrator" ? 1 : 0);
  }
  await tabForward(page);
  await page.keyboard.press("Space");
  await expect(page.getByLabel("Manager approval")).toBeChecked();
  await expect(page.getByLabel("Manager approval")).toBeFocused();
});

test("editing, composition, numeric drafts and validation keep the live input", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create customer" }).click();
  const first = page.getByLabel("First name");
  await first.fill("abcdef");
  await first.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 2));
  await page.keyboard.type("XY");
  await expect(first).toHaveValue("abXYcdef");
  await expect(first).toBeFocused();
  expect(await first.evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(1, 4, "backward");
    input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    input.dispatchEvent(new InputEvent("input", { isComposing: true, bubbles: true, data: "漢" }));
    input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    return [document.activeElement === input, input.selectionStart, input.selectionEnd, input.selectionDirection];
  })).toEqual([true, 1, 4, "backward"]);
  await page.keyboard.insertText("東京");
  await expect(first).toHaveValue("a東京cdef");
  await expect(page.getByRole("alert")).toHaveCount(0);
  const spend = page.getByLabel("Estimated annual spend");
  await spend.fill("");
  await page.keyboard.type("-12.50");
  expect(Number(await spend.inputValue())).toBe(-12.5);
  await page.getByLabel("Example schema").selectOption("payment-details");
  const amount = page.getByLabel("Amount");
  await amount.fill("");
  await page.keyboard.type("12.34");
  await expect(amount).toHaveValue("12.34");
  await expect(amount).toBeFocused();
});

test("keyboard-only completion, reset, skip destinations and visible mobile focus", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 560 });
  await page.goto("/");
  await tabForward(page);
  await page.keyboard.press("Enter");
  await tabForward(page);
  await expect(page.getByLabel("Example schema")).toBeFocused();
  await tabForward(page);
  for (const value of ["Ada", "Lovelace", "ada@example.com", "", "", "", ""]) {
    await tabForward(page);
    if (value) await page.keyboard.type(value);
    await expect(page.locator(":focus")).toBeInViewport();
  }
  await tabForward(page);
  await expect(page.locator('[type="submit"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("output")).toHaveText("Submitted");
  await expect(page.locator('[type="submit"]')).toBeFocused();
  await tabForward(page);
  await page.keyboard.press("Enter");
  await expect(page.locator('[type="reset"]')).toBeFocused();
  await expect(page.locator("output")).toHaveText("Reset");
  await page.goto("docs/usage-guide/");
  await tabForward(page);
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
});

test("same-schema instances have independent radio summaries and no duplicate IDs", async ({ page }) => {
  await page.setContent("<main></main>");
  await page.addScriptTag({ path: "dist/form-schema-runtime.iife.js" });
  await page.addStyleTag({ path: "dist/form-schema-runtime.css" });
  await page.evaluate(() => {
    const { createForm } = (window as Window & typeof globalThis & { FormSchemaRuntime: typeof Runtime }).FormSchemaRuntime;
    for (let i = 0; i < 2; i++) {
      const container = document.createElement("section");
      document.querySelector("main")!.append(container);
      const form = createForm({ container, classPrefix: "1:x", schema: { id: "same", fields: [
        { type: "radio", name: "a.b", label: "Choose", required: true, options: [{ label: "One", value: 1 }] },
        { type: "text", name: "a-b", label: "Other" },
        { type: "text", name: "a-b-0", label: "Suffix" }
      ] } });
      form.validate();
    }
  });
  const ids = await page.locator("[id]").evaluateAll((els) => els.map((el) => el.id));
  expect(new Set(ids).size).toBe(ids.length);
  await expect(page.getByRole("alert").last()).toBeFocused();
  await tabForward(page);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio").last()).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio").first()).not.toBeChecked();
  await expect(page.getByRole("alert")).toHaveCount(1);
});

test("forced colors and enlarged text keep a visible focus indicator", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await page.goto("/");
  await page.addStyleTag({ content: "html {font-size:200%} * {line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} p{margin-bottom:2em!important}" });
  const input = page.getByLabel("First name");
  await input.focus();
  await expect(input).toBeInViewport();
  await expect(input).toHaveCSS("outline-style", "solid");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("programmatic changes keep selection and move focus safely when a field disappears", async ({ page }) => {
  await page.setContent("<main></main>");
  await page.addScriptTag({ path: "dist/form-schema-runtime.iife.js" });
  const result = await page.evaluate(() => {
    const { createForm } = (window as Window & typeof globalThis & { FormSchemaRuntime: typeof Runtime }).FormSchemaRuntime;
    const container = document.querySelector("main")!;
    const form = createForm({ container, schema: { id: "visibility", fields: [
      { type: "checkbox", name: "extra", label: "More", defaultValue: true },
      { type: "text", name: "note", label: "Note", defaultValue: "abcdef", visibleWhen: { field: "extra", equals: true } }
    ] } });
    const input = container.querySelector<HTMLInputElement>('[name="note"]')!;
    input.focus();
    input.setSelectionRange(1, 3, "backward");
    form.setValues({ extra: true });
    const preserved = form.validate() && document.activeElement === input && input.selectionStart === 1
      && input.selectionEnd === 3 && input.selectionDirection === "backward";
    form.setValues({ extra: false });
    return { preserved, removed: !input.isConnected, focused: document.activeElement === container.querySelector("button") };
  });
  expect(result).toEqual({ preserved: true, removed: true, focused: true });
});
