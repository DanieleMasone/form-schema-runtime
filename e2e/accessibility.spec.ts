import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function scan(page: Page, state: string) {
  // axe-core 4.14 provides a WCAG 2.2 AA tag but no separate 2.2 A tag.
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations.map(({ id, nodes }) => ({
    id, count: nodes.length, sample: nodes.slice(0, 3).map(({ target, failureSummary }) => ({ target, failureSummary }))
  })), state).toEqual([]);
}

async function checkContrast(control: Locator, border = true) {
  await control.focus();
  const ratios = await control.evaluate((element) => {
    function luminance(color: string) {
      // These opaque sRGB colors sit on solid surfaces. Reject translucent regressions.
      if (!color.startsWith("rgb(")) throw new Error(`Expected solid sRGB color, got ${color}`);
      const [r, g, b] = color.match(/\d+/g)!.map((n) => {
        const c = Number(n) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    function contrast(a: string, b: string) {
      const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
      return (high + 0.05) / (low + 0.05);
    }
    let surface = element.parentElement;
    while (surface && getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)") surface = surface.parentElement;
    const background = surface ? getComputedStyle(surface).backgroundColor : "rgb(255, 255, 255)";
    const style = getComputedStyle(element);
    return {
      width: parseFloat(style.outlineWidth),
      outline: contrast(style.outlineColor, background),
      border: contrast(style.borderColor, background)
    };
  });
  expect(ratios.width).toBeGreaterThanOrEqual(2);
  expect(ratios.outline).toBeGreaterThanOrEqual(3);
  if (border) expect(ratios.border).toBeGreaterThanOrEqual(3);
}

const scenarios = [
  { id: "customer-onboarding", values: { firstName: "Ada", lastName: "Lovelace", email: "ada@example.com", companyName: "Example" } },
  { id: "enterprise-access-request", values: { employeeId: "IT-12345", managerEmail: "ada@example.com",
    adminJustification: "Temporary production access for a scheduled review." } },
  { id: "payment-details", values: { billingName: "Ada", billingEmail: "ada@example.com", amount: "20", cardLast4: "1234" } }
] as const;

for (const { id, values } of scenarios) {
  for (const dark of [false, true]) {
    test(`WCAG demo ${id} in ${dark ? "dark" : "light"} theme`, async ({ page }) => {
      test.setTimeout(60000);
      await page.goto("/");
      const select = page.getByLabel("Example schema");
      await select.selectOption(id);
      await page.getByLabel("Dark mode").setChecked(dark);
      await checkContrast(select);
      await checkContrast(page.locator("form input").first());
      await scan(page, "initial");
      if (id === "customer-onboarding") await page.getByLabel("Account type").selectOption("enterprise");
      if (id === "enterprise-access-request") {
        await page.getByLabel("Administrator", { exact: true }).check();
        await checkContrast(page.getByLabel("Source system"));
      }
      if (id === "payment-details") {
        await page.getByLabel("Corporate card").check();
        await page.getByLabel("Amount").fill("0");
        await checkContrast(page.getByLabel("Amount"));
      }
      const submit = page.locator('[type="submit"]');
      await submit.click();
      await expect(page.getByRole("alert")).toBeFocused();
      await checkContrast(page.locator('input[aria-invalid="true"]').first());
      await scan(page, "invalid and conditional");
      for (const [name, value] of Object.entries(values)) await page.locator(`[name="${name}"]`).fill(value);
      if (id === "enterprise-access-request") await page.getByLabel("Manager approval").check();
      await submit.click();
      await expect(page.locator("output")).toHaveText("Submitted");
      await scan(page, "submitted");
    });
  }
}

for (const framework of ["react", "vue", "angular"]) {
  test(`WCAG ${framework} consumer and department keyboard`, async ({ page }) => {
    test.setTimeout(60000);
    await page.goto(`examples/${framework}/`);
    await expect(page.getByLabel("Requester name")).toHaveAttribute("autocomplete", "name");
    await checkContrast(page.getByLabel("Work email"));
    await checkContrast(page.getByRole("radio", { name: "Security" }), false);
    await scan(page, "initial");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByLabel("Finance")).toBeFocused();
    await expect(page.getByLabel("Finance")).toBeChecked();
    await page.getByLabel("Access type").selectOption("privileged");
    await page.getByRole("button", { name: "Submit request" }).click();
    await expect(page.locator(".fsr-error-summary")).toBeFocused();
    await expect(page.locator('[aria-live] pre')).toHaveCount(0);
    await scan(page, "invalid and privileged");
    await page.getByLabel("Requester name").fill("Ada");
    await page.getByLabel("Work email").fill("ada@example.com");
    await page.getByLabel("Privileged access justification").fill("Review requested for the production environment.");
    await page.getByRole("button", { name: "Submit request" }).click();
    await expect(page.getByRole("status")).toHaveText("Request submitted.");
    await scan(page, "submitted");
  });
}

for (const route of ["docs/", "docs/usage-guide/", "docs/accessibility-guide/", "docs/feature-matrix/",
  "api/", "api/interfaces/FieldSchema.html", "api/interfaces/CustomValidatorContext.html", "coverage/", "coverage/src/index.ts.html"]) {
  test(`WCAG generated page ${route}`, async ({ page }) => {
    await page.goto(route);
    await scan(page, route);
    if (route === "coverage/") {
      const sort = page.getByRole("button", { name: "File", exact: true });
      await sort.press("Enter");
      await expect(page.locator("th[aria-sort]")).toHaveAttribute("aria-sort", "descending");
      await page.getByLabel("Filter:").fill("renderer");
      await expect(page.locator("tbody tr:visible")).toHaveCount(1);
    }
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  });
}

test("distributed defaults identify controls and keyboard focus on white", async ({ page }) => {
  await page.setContent('<main style="background:white"><input class="fsr-control" aria-label="Name"><button class="fsr-button">Reset</button></main>');
  await page.addStyleTag({ path: "dist/form-schema-runtime.css" });
  await checkContrast(page.getByRole("textbox"));
  await checkContrast(page.getByRole("button"));
});
