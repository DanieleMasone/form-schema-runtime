import type { Page } from "@playwright/test";

// macOS WebKit uses Option+Tab to include links, buttons and checkable inputs.
export async function tabForward(page: Page) {
  const webkit = page.context().browser()?.browserType().name() === "webkit";
  await page.keyboard.press(webkit && process.platform === "darwin" ? "Alt+Tab" : "Tab");
}
