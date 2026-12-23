import { expect, type Page } from "@playwright/test";

let counter = 0;

/** Tests share a database, so each one works on its own uniquely named client. */
export function uniqueName(label: string) {
  counter += 1;
  return `${label} ${Date.now()}-${counter}`;
}

export async function pickOption(page: Page, trigger: ReturnType<Page["locator"]>, name: string) {
  await trigger.click();
  await page.getByRole("option", { name, exact: true }).click();
  await expect(page.getByRole("listbox")).toBeHidden();
}

/** Creates a client through the UI at the default $5 rate and returns its id. */
export async function createClient(page: Page, name: string) {
  await page.goto("/clients");
  await page.getByRole("button", { name: "New Client" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Client Name").fill(name);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return new URL(page.url()).pathname.split("/")[2];
}

/** Creates a pay period starting 2026-06-15 and leaves the page on it. */
export async function createPayPeriod(page: Page, clientId: string, duration = "2 Weeks") {
  await page.goto(`/clients/${clientId}/pay-periods/new`);
  await page.getByLabel("Start Date").fill("2026-06-15");
  if (duration !== "2 Weeks") await pickOption(page, page.getByRole("combobox"), duration);
  await page.getByRole("button", { name: "Create Pay Period" }).click();
  await page.waitForURL(/\/pay-periods\/(?!new)[^/]+$/);
}

interface EntryInput {
  date: string;
  riders: number;
  shift?: "AM" | "PM" | "N/A";
  extras?: string;
  customExtras?: string;
  notes?: string;
}

export async function addEntry(page: Page, entry: EntryInput) {
  await page.getByRole("button", { name: "Add Entry" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Date").fill(entry.date);
  await dialog.getByRole("button", { name: String(entry.riders), exact: true }).click();
  if (entry.shift) await dialog.getByRole("button", { name: entry.shift, exact: true }).click();
  if (entry.extras) await pickOption(page, dialog.getByRole("combobox"), entry.extras);
  if (entry.customExtras) {
    await pickOption(page, dialog.getByRole("combobox"), "Custom...");
    await dialog.getByPlaceholder("Enter amount").fill(entry.customExtras);
  }
  if (entry.notes) await dialog.getByLabel("Notes").fill(entry.notes);
  await dialog.getByRole("button", { name: "Add Entry" }).click();
  await expect(dialog).toBeHidden();
}

/** Opens the three-dot menu, which has no accessible name to select by. */
export async function openMenu(scope: ReturnType<Page["locator"]>) {
  await scope.locator('[data-slot="dropdown-menu-trigger"]').click();
}
