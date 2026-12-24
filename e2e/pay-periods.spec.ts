import { expect, test } from "@playwright/test";
import {
  addEntry,
  createClient,
  createPayPeriod,
  expectAlignedTable,
  exportPdf,
  openMenu,
  row,
  skipBrowserChecks,
  uniqueName,
} from "./helpers";
import { formatMoney } from "../lib/money";
import { periodEnd } from "../lib/pay-periods";

for (const [duration, range] of [
  ["1 Week", "Jun 15, 2026 – Jun 21, 2026"],
  ["2 Weeks", "Jun 15, 2026 – Jun 28, 2026"],
  ["1 Month", "Jun 15, 2026 – Jul 14, 2026"],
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

  const first = row(page, "Jun 15, 2026");
  const second = row(page, "Jun 16, 2026");
  await expect(first).toContainText("PM4$20$2.50Airport$22.50");
  await expect(second).toContainText("AM2$10$1.75—$11.75");
  const total = page.getByText("Total Due").locator("..");
  await expect(total).toContainText("$34.25");

  await expectAlignedTable(page);

  await second.getByRole("button", { name: "Edit entry for Jun 16, 2026" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Date")).toHaveValue("2026-06-16");
  await expect(dialog.getByPlaceholder("Enter amount")).toHaveValue("1.75");
  await dialog.getByRole("button", { name: "10", exact: true }).click();
  await dialog.getByRole("button", { name: "N/A" }).click();
  await dialog.getByLabel("Notes").fill("Edited");
  await dialog.getByRole("button", { name: "Save Changes" }).click();
  await expect(second).toContainText("N/A10$50$1.75Edited$51.75");
  await expect(total).toContainText("$74.25");

  await first.getByRole("button", { name: "Delete entry for Jun 15, 2026" }).click();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(first).toBeHidden();
  await expect(total).toContainText("$51.75");
});

test("exports a PDF invoice", async ({ page }) => {
  const name = uniqueName("Invoice");
  const id = await createClient(page, name);
  await createPayPeriod(page, id);
  await addEntry(page, { date: "2026-06-15", riders: 4, extras: "$2.50", notes: "Airport" });

  const pdf = await exportPdf(page);
  expect(pdf.fileName).toBe(`${name.replaceAll(" ", "_")}_Jun 15-Jun 28, 2026.pdf`);
  for (const text of [`Bill To: ${name}`, "Rate: $5/rider", "Jun 15, 2026", "Airport", "Total Due: $22.50"]) {
    expect(pdf.text).toContain(text);
  }
  // A header too long for its column is split, and "Riders" used to be.
  for (const header of ["Date", "Shift", "Riders", "Rider Total", "Extras", "Notes", "Day Total"]) {
    expect(pdf.text).toContain(`(${header})`);
  }
  // PDF heights count up from the bottom of the page, so the total is below the last row.
  const height = (text: string) => Number(new RegExp(`([\\d.]+) Td\\s*\\(${text}`).exec(pdf.text)?.[1]);
  expect(height("Total Due")).toBeLessThan(height("Airport") - 10);
});

test("editing an entry checks it the way adding one does", async ({ page }) => {
  const id = await createClient(page, uniqueName("Edit check"));
  await createPayPeriod(page, id);
  await addEntry(page, { date: "2026-06-15", riders: 1 });
  await page.getByRole("button", { name: "Edit entry for Jun 15, 2026" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Date").fill("");
  await skipBrowserChecks(dialog);
  await dialog.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Enter a valid date.")).toBeVisible();
  await expect(dialog).toBeVisible();
});

test("money is rounded to cents on the page and the invoice", async ({ page }) => {
  const id = await createClient(page, uniqueName("Cents"), "4.10");
  await createPayPeriod(page, id);
  await addEntry(page, { date: "2026-06-15", riders: 3 }); // 3 * 4.1 is 12.299999999999999

  const pdf = await exportPdf(page);
  expect(pdf.text).toContain("Total Due: $12.30");
  expect(pdf.text).not.toContain("12.29");
  await page.goto(`/clients/${id}`);
  await expect(page.getByText("1 entry · $12.30 total")).toBeVisible();
});

test("a save that fails says so and keeps the dialog open", async ({ page, context }) => {
  const id = await createClient(page, uniqueName("Gone"));
  await createPayPeriod(page, id);
  await page.getByRole("button", { name: "Add Entry" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Notes").fill("Still here");

  const other = await context.newPage();
  await other.goto(`/clients/${id}/settings`);
  other.once("dialog", (confirmation) => void confirmation.accept());
  await other.getByRole("button", { name: "Delete Client" }).click();
  await other.waitForURL("**/clients");

  await dialog.getByRole("button", { name: "Add Entry" }).click();
  await expect(page.getByText("Could not add the entry.")).toBeVisible();
  await expect(dialog.getByLabel("Notes")).toHaveValue("Still here");
});

test.describe("in a US timezone", () => {
  test.use({ timezoneId: "America/Chicago" });

  test("the invoice shows the dates that were entered", async ({ page }) => {
    const id = await createClient(page, uniqueName("Chicago"));
    await createPayPeriod(page, id);
    await addEntry(page, { date: "2026-06-15", riders: 1 });

    const pdf = await exportPdf(page);
    expect(pdf.fileName).toContain("Jun 15-Jun 28, 2026");
    expect(pdf.text).toContain("Period: Jun 15, 2026 \x96 Jun 28, 2026"); // \x96 is the en dash in WinAnsi
    expect(pdf.text).not.toContain("Jun 14");
  });

  test("new dates default to today, not tomorrow, in the evening", async ({ page }) => {
    const id = await createClient(page, uniqueName("Evening"));
    await page.clock.setFixedTime("2026-06-16T00:30:00Z"); // 7:30 PM on June 15 in Chicago
    await page.goto(`/clients/${id}/pay-periods/new`);
    await expect(page.getByLabel("Start Date")).toHaveValue("2026-06-15");
    await page.getByRole("button", { name: "Create Pay Period" }).click();
    await page.getByRole("button", { name: "Add Entry" }).click();
    await expect(page.getByRole("dialog").getByLabel("Date")).toHaveValue("2026-06-15");
  });
});

test("a one-month period never runs past the next month", () => {
  const end = (start: string) => periodEnd(new Date(start), "1_month")?.toISOString().slice(0, 10);
  expect(end("2026-01-01")).toBe("2026-01-31");
  expect(end("2026-01-28")).toBe("2026-02-27");
  expect(end("2026-01-31")).toBe("2026-02-28");
  expect(end("2028-01-31")).toBe("2028-02-29");
  expect(end("2026-12-15")).toBe("2027-01-14");
  expect(periodEnd(new Date("2026-01-01"), "1_year")).toBeNull();
});

test("formats money to the cent and drops empty cents", () => {
  expect(formatMoney(3 * 4.1)).toBe("$12.30");
  expect(formatMoney(20)).toBe("$20");
  expect(formatMoney(19.999999999999996)).toBe("$20");
  expect(formatMoney(1250.5)).toBe("$1,250.50");
});
