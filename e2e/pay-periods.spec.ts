import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { addEntry, createClient, createPayPeriod, openMenu, uniqueName } from "./helpers";

for (const [duration, range] of [
  ["1 Week", "6/15/2026 – 6/21/2026"],
  ["2 Weeks", "6/15/2026 – 6/28/2026"],
  ["1 Month", "6/15/2026 – 7/14/2026"],
]) {
  test(`creates a ${duration} pay period`, async ({ page }) => {
    const id = await createClient(page, uniqueName("Period"));
    await createPayPeriod(page, id, duration);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(range);
    await expect(page.getByText("No entries yet.")).toBeVisible();
  });
}

test("archives, restores and deletes a pay period", async ({ page }) => {
  const id = await createClient(page, uniqueName("Archive"));
  await createPayPeriod(page, id);
  await page.goto(`/clients/${id}`);
  const main = page.locator("main");

  await openMenu(main);
  await page.getByRole("menuitem", { name: "Archive" }).click();
  await expect(page.getByRole("heading", { name: "Archived Periods" })).toBeVisible();
  await expect(page.getByText("No active pay periods.")).toBeVisible();

  await openMenu(main);
  await page.getByRole("menuitem", { name: "Restore" }).click();
  await expect(page.getByRole("heading", { name: "Archived Periods" })).toBeHidden();

  await openMenu(main);
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByText("No active pay periods.")).toBeVisible();
});

test("adds, edits and deletes entries, and totals them", async ({ page }) => {
  const id = await createClient(page, uniqueName("Entries"));
  await createPayPeriod(page, id);
  await addEntry(page, { date: "2026-06-15", riders: 4, shift: "PM", extras: "$2.50", notes: "Airport" });
  await addEntry(page, { date: "2026-06-16", riders: 2, customExtras: "1.75" });

  const first = page.getByRole("row").filter({ hasText: "6/15/2026" });
  const second = page.getByRole("row").filter({ hasText: "6/16/2026" });
  await expect(first).toContainText("PM4$20$2.50Airport$22.50");
  await expect(second).toContainText("AM2$10$1.75—$11.75");
  const total = page.getByText("Total Due").locator("..");
  await expect(total).toContainText("$34.25");

  // The row's icon buttons have no accessible names: edit is first, delete is second.
  await second.getByRole("button").nth(0).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Date")).toHaveValue("2026-06-16");
  await expect(dialog.getByPlaceholder("Enter amount")).toHaveValue("1.75");
  await dialog.getByRole("button", { name: "10", exact: true }).click();
  await dialog.getByRole("button", { name: "N/A" }).click();
  await dialog.getByLabel("Notes").fill("Edited");
  await dialog.getByRole("button", { name: "Save Changes" }).click();
  await expect(second).toContainText("N/A10$50$1.75Edited$51.75");
  await expect(total).toContainText("$74.25");

  await first.getByRole("button").nth(1).click();
  await expect(first).toBeHidden();
  await expect(total).toContainText("$51.75");
});

test("exports a PDF invoice", async ({ page }) => {
  const name = uniqueName("Invoice");
  const id = await createClient(page, name);
  await createPayPeriod(page, id);
  await addEntry(page, { date: "2026-06-15", riders: 4, extras: "$2.50", notes: "Airport" });

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe(
    `${name.replaceAll(" ", "_")}_Jun 15-Jun 28, 2026.pdf`
  );
  const pdf = readFileSync(await download.path(), "latin1");
  for (const text of [`Bill To: ${name}`, "Rate: $5/rider", "6/15/2026", "Airport", "Total Due: $22.50"]) {
    expect(pdf).toContain(text);
  }
});
