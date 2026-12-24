import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { pickOption, uniqueName } from "./helpers";

interface LoadInput {
  reference: string;
  pay: string;
  lumber: string;
  period: string;
  shipDate: string;
  /** Set when an earlier load already created the company. */
  lumberExists?: boolean;
  hauler?: string;
  haulerExists?: boolean;
  status?: string;
  origin?: [city: string, state: string];
}

async function addLoad(page: Page, load: LoadInput) {
  await page.getByRole("button", { name: "Add Load" }).click();
  const dialog = page.getByRole("dialog");
  const select = (name: string, option: string) =>
    pickOption(page, dialog.getByRole("combobox", { name, exact: true }), option);
  const company = async (name: "Lumber" | "Hauling", value: string, exists?: boolean) => {
    if (exists) return select(`${name} Company`, value);
    await select(`${name} Company`, "Add new company");
    await dialog.getByLabel(`New ${name} Company Name`).fill(value);
  };
  const [city, state] = load.origin ?? ["Bloomfield", "MO"];

  await dialog.getByLabel("Load Reference").fill(load.reference);
  await company("Lumber", load.lumber, load.lumberExists);
  await dialog.getByLabel("Origin City").fill(city);
  await select("Origin State", state);
  await dialog.getByLabel("Destination City").fill("Neosho");
  await select("Destination State", "MO");
  await dialog.getByLabel("Ship Date").fill(load.shipDate);
  await dialog.getByLabel("Pay", { exact: true }).fill(load.pay);
  if (load.status) await select("Status", load.status);
  if (load.hauler) await company("Hauling", load.hauler, load.haulerExists);
  await select("Pay Period", load.period);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("row").filter({ hasText: load.reference })).toBeVisible();
}

/** Each test needs its own dates, because two periods cannot share them. */
async function createPeriod(page: Page, start: string, end: string, label = "") {
  await page.goto("/companies");
  await page.getByRole("button", { name: "New Pay Period" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Start Date").fill(start);
  await dialog.getByLabel("End Date").fill(end);
  if (label) await dialog.getByLabel("Label").fill(label);
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
}

function filterBy(page: Page, name: string, option: string) {
  return pickOption(page, page.getByRole("combobox", { name, exact: true }), option);
}

const exportButton = (page: Page) => page.getByRole("button", { name: "Export PDF" });

/** jsPDF writes text as uncompressed WinAnsi strings, so the file can be searched. */
async function exportPdf(page: Page) {
  const downloading = page.waitForEvent("download");
  await exportButton(page).click();
  const download = await downloading;
  return { fileName: download.suggestedFilename(), text: readFileSync(await download.path(), "latin1") };
}

/** Short, so no table cell wraps and splits the text being searched for. */
const shortTag = () => Date.now().toString(36);

test("offers the PDF only when a real pay period is chosen", async ({ page }) => {
  const period = uniqueName("Empty period");
  await createPeriod(page, "2041-01-01", "2041-01-14", period);
  const other = uniqueName("Other period");
  await createPeriod(page, "2041-02-01", "2041-02-14", other);

  // The filter bar only shows once there is a load.
  await page.goto("/loads");
  await addLoad(page, {
    reference: `V${shortTag()}`,
    pay: "1",
    lumber: uniqueName("Mill"),
    period: other,
    shipDate: "2041-02-02",
  });
  await expect(exportButton(page)).toHaveCount(0);

  await filterBy(page, "Pay Period", period);
  await expect(exportButton(page)).toBeDisabled();
  await filterBy(page, "Pay Period", other);
  await expect(exportButton(page)).toBeEnabled();
  await filterBy(page, "Pay Period", "Variable pay");
  await expect(page).toHaveURL(/period=variable/);
  await expect(exportButton(page)).toHaveCount(0);

  await page.goto("/loads?period=unknown");
  await expect(page.getByText("No loads match these filters.")).toBeVisible();
  await expect(exportButton(page)).toHaveCount(0);
});

test("exports a period's loads and total, leaving out canceled ones", async ({ page }) => {
  await page.goto("/settings");
  const businessName = await page.getByLabel("Business Name").inputValue();
  // No label, so it defaults to the date range and its en dash.
  await createPeriod(page, "2041-03-01", "2041-03-14");
  const period = "Mar 1, 2041 – Mar 14, 2041";
  const tag = shortTag();
  const [later, earlier, canceled] = [`L${tag}`, `E${tag}`, `X${tag}`];
  const lumber = uniqueName("Mill");

  await page.goto("/loads");
  await addLoad(page, { reference: later, pay: "1234.10", lumber, period, shipDate: "2041-03-09" });
  await addLoad(page, {
    reference: earlier,
    pay: "0.20",
    lumber,
    lumberExists: true,
    period,
    shipDate: "2041-03-02",
    origin: ["Cañon City", "CO"],
  });
  await addLoad(page, {
    reference: canceled,
    pay: "500",
    lumber,
    lumberExists: true,
    period,
    shipDate: "2041-03-05",
    status: "Canceled",
  });
  await filterBy(page, "Pay Period", period);

  const pdf = await exportPdf(page);
  expect(pdf.fileName).toBe("lumber-loads_2041-03-01_2041-03-14.pdf");
  for (const text of [
    businessName,
    "Lumber Loads",
    "Mar 1, 2041 \x96 Mar 14, 2041", // \x96 is the en dash in WinAnsi
    later,
    earlier,
    "Bloomfield, MO to Neosho, MO",
    "Cañon City, CO to Neosho, MO",
    "1 canceled load not included.",
    "Total \\(2 loads\\)", // PDF strings escape parentheses
    "$1,234.30",
  ]) {
    expect(pdf.text).toContain(text);
  }
  expect(pdf.text).not.toContain(canceled);
  expect(pdf.text.indexOf(earlier)).toBeLessThan(pdf.text.indexOf(later));
  // The label is the date range, so the range is not printed twice.
  expect(pdf.text.split("Mar 1, 2041 \x96")).toHaveLength(2);
});

test("names the filters that are on and totals only the matching loads", async ({ page }) => {
  const period = uniqueName("Haul period");
  await createPeriod(page, "2041-04-01", "2041-04-14", period);
  const tag = shortTag();
  const [mine, theirs] = [`M${tag}`, `T${tag}`];
  const lumber = uniqueName("Mill");
  const hauler = uniqueName("Hauler");

  await page.goto("/loads");
  await addLoad(page, { reference: mine, pay: "10.25", lumber, hauler, status: "Assigned", period, shipDate: "2041-04-02" });
  await addLoad(page, {
    reference: theirs,
    pay: "20",
    lumber,
    lumberExists: true,
    hauler: uniqueName("Hauler"),
    status: "Assigned",
    period,
    shipDate: "2041-04-03",
  });
  await filterBy(page, "Pay Period", period);
  await filterBy(page, "Hauling Company", hauler);
  await expect(page.locator("tbody tr")).toHaveCount(1);

  const pdf = await exportPdf(page);
  for (const text of [
    period,
    "Apr 1, 2041 \x96 Apr 14, 2041",
    `Hauling company: ${hauler}`,
    mine,
    "Total \\(1 load\\)",
    "$10.25",
  ]) {
    expect(pdf.text).toContain(text);
  }
  for (const text of [theirs, "$30.25", "not included"]) expect(pdf.text).not.toContain(text);
});
