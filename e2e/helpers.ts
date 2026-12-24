import { readFileSync } from "node:fs";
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

/** Creates a client through the UI, at the default $5 rate unless given another, and returns its id. */
export async function createClient(page: Page, name: string, rate?: string) {
  await page.goto("/clients");
  await page.getByRole("button", { name: "New Client" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Client Name").fill(name);
  if (rate) {
    await pickOption(page, dialog.getByRole("combobox"), "Custom...");
    await dialog.getByPlaceholder("Enter custom rate").fill(rate);
  }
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

/** Opens the three-dot menu of a client or a pay period. */
export async function openMenu(scope: ReturnType<Page["locator"]>) {
  await scope.getByRole("button", { name: /^(Actions for|Pay period actions)/ }).click();
}

export function row(page: Page, text: string) {
  return page.getByRole("row").filter({ hasText: text });
}

/** Creates a lumber pay period. Each needs its own dates, because two cannot share them. */
export async function createLumberPeriod(page: Page, start: string, end: string, label = "") {
  await page.goto("/companies");
  await page.getByRole("button", { name: "New Pay Period" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Start Date").fill(start);
  await dialog.getByLabel("End Date").fill(end);
  if (label) await dialog.getByLabel("Label").fill(label);
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
}

interface LoadInput {
  reference: string;
  pay: string;
  /** Created along with the load, unless `lumberExists`. */
  lumber: string;
  lumberExists?: boolean;
  hauler?: string;
  status?: string;
  period?: string;
  shipDate?: string;
  origin?: [city: string, state: string];
  destination?: string;
}

/** Opens the Add Load dialog and fills it in, without saving. */
export async function fillLoad(page: Page, load: LoadInput) {
  await page.getByRole("button", { name: "Add Load" }).click();
  const dialog = page.getByRole("dialog");
  const select = (name: string, option: string) =>
    pickOption(page, dialog.getByRole("combobox", { name, exact: true }), option);
  const [city, state] = load.origin ?? ["Bloomfield", "MO"];

  await dialog.getByLabel("Load Reference").fill(load.reference);
  if (load.lumberExists) {
    await select("Lumber Company", load.lumber);
  } else {
    await select("Lumber Company", "Add new company");
    await dialog.getByLabel("New Lumber Company Name").fill(load.lumber);
  }
  await dialog.getByLabel("Origin City").fill(city);
  await select("Origin State", state);
  await dialog.getByLabel("Destination City").fill(load.destination ?? "Neosho");
  await select("Destination State", "MO");
  if (load.shipDate) await dialog.getByLabel("Ship Date").fill(load.shipDate);
  await dialog.getByLabel("Pay", { exact: true }).fill(load.pay);
  if (load.status) await select("Status", load.status);
  if (load.hauler) {
    await select("Hauling Company", "Add new company");
    await dialog.getByLabel("New Hauling Company Name").fill(load.hauler);
  }
  if (load.period) await select("Pay Period", load.period);
  return dialog;
}

export async function addLoad(page: Page, load: LoadInput) {
  const dialog = await fillLoad(page, load);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, load.reference)).toBeVisible();
}

/** Clicks Export PDF. jsPDF writes text as uncompressed WinAnsi strings, so the file can be searched. */
export async function exportPdf(page: Page) {
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF" }).click();
  const download = await downloading;
  return { fileName: download.suggestedFilename(), text: readFileSync(await download.path(), "latin1") };
}

/** Every body row has one cell per header. */
export async function expectAlignedTable(page: Page) {
  const headers = await page.locator("thead th").count();
  for (const tableRow of await page.locator("tbody tr").all()) {
    await expect(tableRow.locator("td")).toHaveCount(headers);
  }
}

/** Turns off the browser's own form checks, so the server's are the ones tested. */
export async function skipBrowserChecks(dialog: ReturnType<Page["locator"]>) {
  await dialog.locator("form").evaluate((form: HTMLFormElement) => {
    form.noValidate = true;
  });
}
