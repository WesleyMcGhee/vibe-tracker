import { expect, test } from "@playwright/test";
import { addEntry, createClient, createPayPeriod, uniqueName } from "./helpers";

test("the sidebar links to every section", async ({ page }) => {
  await page.goto("/");
  for (const [link, heading] of [
    ["Clients", "Clients"],
    ["Fuel", "Fuel Tracking"],
    ["Loads", "Lumber Loads"],
    ["Companies", "Companies & Pay Periods"],
    ["Settings", "Settings"],
    ["Dashboard", "Dashboard"],
  ]) {
    await page.locator("aside").getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }
});

test("the mobile menu opens, navigates and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Fuel" }).click();
  await expect(page.getByRole("heading", { name: "Fuel Tracking" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close menu" })).toBeHidden();
});

// Known bug: `/` is prerendered at build time and no action revalidates it.
// Playwright fails this test once the bug is fixed; change it to a plain `test` then.
test.fail("the dashboard includes new pay periods and revenue", async ({ page }) => {
  const name = uniqueName("Dashboard");
  const id = await createClient(page, name);
  await createPayPeriod(page, id);
  await addEntry(page, { date: "2026-06-15", riders: 3 });
  await page.goto("/");
  await expect(page.getByRole("link").filter({ hasText: name }).first()).toContainText("$15", {
    timeout: 3_000,
  });
});

test("adds and deletes fuel entries", async ({ page }) => {
  await page.goto("/fuel");
  await page.getByRole("button", { name: "Add Fuel Entry" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Date").fill("2026-06-15");
  await dialog.getByLabel("Gallons").fill("10");
  await dialog.getByLabel("Total Cost").fill("35.50");
  await dialog.getByLabel("Notes").fill("Shell");
  await dialog.getByRole("button", { name: "Add Entry" }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole("row").filter({ hasText: "Shell" });
  await expect(row).toContainText("6/15/202610.00$3.55$35.50Shell");
  await row.getByRole("button").click();
  await expect(page.getByText("No fuel entries yet.")).toBeVisible();
});

test("saves business settings", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Phone").fill("555-0100");
  await page.getByLabel("Email").fill("owner@example.com");
  await page.getByRole("button", { name: "Save Settings" }).click();
  await expect(page.getByRole("button", { name: "Save Settings" })).toBeEnabled();
  await expect(async () => {
    await page.reload();
    await expect(page.getByLabel("Phone")).toHaveValue("555-0100", { timeout: 1_000 });
  }).toPass();
  await expect(page.getByLabel("Email")).toHaveValue("owner@example.com");
});
