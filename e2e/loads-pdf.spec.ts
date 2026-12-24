import { expect, test, type Page } from "@playwright/test";
import { addLoad, createLumberPeriod, exportPdf, pickOption, uniqueName } from "./helpers";

function filterBy(page: Page, name: string, option: string) {
  return pickOption(page, page.getByRole("combobox", { name, exact: true }), option);
}

const exportButton = (page: Page) => page.getByRole("button", { name: "Export PDF" });

/** Short, so no table cell wraps and splits the text being searched for. */
const shortTag = () => Date.now().toString(36);

test("offers the PDF only when a real pay period is chosen", async ({ page }) => {
  const period = uniqueName("Empty period");
  await createLumberPeriod(page, "2041-01-01", "2041-01-14", period);
  const other = uniqueName("Other period");
  await createLumberPeriod(page, "2041-02-01", "2041-02-14", other);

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
  await createLumberPeriod(page, "2041-03-01", "2041-03-14");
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
  await createLumberPeriod(page, "2041-04-01", "2041-04-14", period);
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
