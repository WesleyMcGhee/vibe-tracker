import path from "node:path";
import { createClient as openDatabase } from "@libsql/client";
import { expect, test } from "@playwright/test";
import { addEntry, createClient, createPayPeriod, expectAlignedTable, skipBrowserChecks, uniqueName } from "./helpers";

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

test("the dashboard includes new pay periods and revenue", async ({ page }) => {
  const name = uniqueName("Dashboard");
  const id = await createClient(page, name);
  await createPayPeriod(page, id);
  await addEntry(page, { date: "2026-06-15", riders: 3 });
  await page.goto("/");
  await expect(page.getByRole("link").filter({ hasText: name }).first()).toContainText("$15");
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
  await expect(row).toContainText("Jun 15, 202610.00$3.55$35.50Shell");
  await expectAlignedTable(page);
  await row.getByRole("button", { name: "Delete fuel entry for Jun 15, 2026" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Delete fuel entry for Jun 15, 2026" }).click();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No fuel entries yet.")).toBeVisible();
});

test("saves business settings", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Phone").fill("555-0100");
  await page.getByLabel("Email").fill("owner@example.com");
  await page.getByRole("button", { name: "Save Settings" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Phone")).toHaveValue("555-0100");
  await expect(page.getByLabel("Email")).toHaveValue("owner@example.com");
});

test("a settings save that fails says so and changes nothing", async ({ page }) => {
  await page.goto("/settings");
  const saved = await page.getByLabel("Address").inputValue();
  await page.getByLabel("Address").fill("1 Unsaved St");

  // Holding the write lock makes the app's save fail.
  const db = openDatabase({ url: `file:${path.join(__dirname, ".tmp/test.db")}` });
  const lock = await db.transaction("write");
  try {
    await page.getByRole("button", { name: "Save Settings" }).click();
    await expect(page.getByText("Could not save the settings.")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByLabel("Address")).toHaveValue("1 Unsaved St");
  } finally {
    await lock.rollback();
    db.close();
  }
  await page.reload();
  await expect(page.getByLabel("Address")).toHaveValue(saved);
});

test("text uses the Geist font", async ({ page }) => {
  await page.goto("/");
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toMatch(/Geist/);
});

test("refuses a fuel entry with no gallons", async ({ page }) => {
  await page.goto("/fuel");
  await page.getByRole("button", { name: "Add Fuel Entry" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Gallons").fill("0");
  await dialog.getByLabel("Total Cost").fill("10");
  await skipBrowserChecks(dialog);
  await dialog.getByRole("button", { name: "Add Entry" }).click();
  await expect(page.getByText("Enter more than 0 gallons.")).toBeVisible();
  await expect(dialog.getByLabel("Total Cost")).toHaveValue("10");
});
