import { expect, test, type Locator, type Page } from "@playwright/test";
import { pickOption, uniqueName } from "./helpers";
import { formatCents, parseCents } from "../lib/money";

interface LoadInput {
  reference: string;
  pay: string;
  /** Name of a company to create along with the load. */
  lumber: string;
  hauler?: string;
  status?: string;
  period?: string;
}

function select(page: Page, scope: Locator, name: string, option: string) {
  return pickOption(page, scope.getByRole("combobox", { name, exact: true }), option);
}

async function fillLoad(page: Page, load: LoadInput) {
  await page.getByRole("button", { name: "Add Load" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Load Reference").fill(load.reference);
  await select(page, dialog, "Lumber Company", "Add new company");
  await dialog.getByLabel("New Lumber Company Name").fill(load.lumber);
  await dialog.getByLabel("Origin City").fill("Bloomfield");
  await select(page, dialog, "Origin State", "MO");
  await dialog.getByLabel("Destination City").fill("Neosho");
  await select(page, dialog, "Destination State", "MO");
  await dialog.getByLabel("Pay", { exact: true }).fill(load.pay);
  if (load.status) await select(page, dialog, "Status", load.status);
  if (load.hauler) {
    await select(page, dialog, "Hauling Company", "Add new company");
    await dialog.getByLabel("New Hauling Company Name").fill(load.hauler);
  }
  if (load.period) await select(page, dialog, "Pay Period", load.period);
  return dialog;
}

async function save(dialog: Locator) {
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

async function addLoad(page: Page, load: LoadInput) {
  await save(await fillLoad(page, load));
  await expect(row(page, load.reference)).toBeVisible();
}

function row(page: Page, reference: string) {
  return page.getByRole("row").filter({ hasText: reference });
}

async function createPeriod(page: Page, start: string, end: string) {
  const label = uniqueName("Period");
  await page.goto("/companies");
  await page.getByRole("button", { name: "New Pay Period" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Start Date").fill(start);
  await dialog.getByLabel("End Date").fill(end);
  await dialog.getByLabel("Label").fill(label);
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
  return label;
}

async function cardText(page: Page, name: string) {
  return page.getByRole("region", { name }).innerText();
}

async function totals(page: Page) {
  const cents = async (name: string) => {
    const amount = /\$[\d,]+\.\d{2}/.exec(await cardText(page, name));
    return Number(amount?.[0].replace(/\D/g, ""));
  };
  const count = /(\d+) loads?/.exec(await cardText(page, "Combined Total"));
  return {
    period: await cents("Pay Period Total"),
    variable: await cents("Variable Pay Total"),
    combined: await cents("Combined Total"),
    count: Number(count?.[1]),
  };
}

async function expectChange(
  page: Page,
  before: Awaited<ReturnType<typeof totals>>,
  change: Awaited<ReturnType<typeof totals>>
) {
  await expect
    .poll(() => totals(page))
    .toEqual({
      period: before.period + change.period,
      variable: before.variable + change.variable,
      combined: before.combined + change.combined,
      count: before.count + change.count,
    });
}

test("totals stay exact through add, edit, cancel and delete", async ({ page }) => {
  const period = await createPeriod(page, "2031-01-01", "2031-01-14");
  const inPeriod = uniqueName("Ten");
  const variable = uniqueName("Twenty");
  await page.goto("/loads");
  const start = await totals(page);

  await addLoad(page, { reference: inPeriod, pay: "0.10", lumber: uniqueName("Mill"), period });
  await addLoad(page, { reference: variable, pay: "0.20", lumber: uniqueName("Mill") });
  await expectChange(page, start, { period: 10, variable: 20, combined: 30, count: 2 });
  await expect(row(page, inPeriod)).toContainText("Bloomfield, MO → Neosho, MO");
  await expect(row(page, inPeriod)).toContainText(period);
  await expect(row(page, variable)).toContainText("Variable");

  await page.getByRole("button", { name: `Edit load ${variable}` }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Pay", { exact: true }).fill("$1,250.50");
  await save(dialog);
  await expectChange(page, start, { period: 10, variable: 125050, combined: 125060, count: 2 });

  await page.getByRole("button", { name: `Edit load ${variable}` }).click();
  await select(page, dialog, "Status", "Canceled");
  await save(dialog);
  await expectChange(page, start, { period: 10, variable: 0, combined: 10, count: 1 });
  await expect(row(page, variable).locator("p", { hasText: "$1,250.50" })).toHaveClass(/line-through/);

  await page.getByRole("button", { name: `Delete load ${inPeriod}` }).click();
  await expect(dialog).toContainText(inPeriod);
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(row(page, inPeriod)).toHaveCount(0);
  await expectChange(page, start, { period: 0, variable: 0, combined: 0, count: 0 });
});

test("refuses a bad load and keeps what was typed", async ({ page }) => {
  const lumber = uniqueName("Mill");
  const reference = uniqueName("Refused");
  await page.goto("/loads");
  const dialog = await fillLoad(page, { reference, pay: "12.345", lumber, status: "Assigned" });

  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter the pay as an amount up to")).toBeVisible();

  await dialog.getByLabel("Pay", { exact: true }).fill("12.34");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText("Choose a hauling company, or change the status to Open.")
  ).toBeVisible();
  await expect(dialog.getByLabel("Load Reference")).toHaveValue(reference);
  await expect(dialog.getByLabel("New Lumber Company Name")).toHaveValue(lumber);
  await expect(dialog.getByLabel("Pay", { exact: true })).toHaveValue("12.34");

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Add Load" }).click();
  await expect(dialog.getByLabel("Load Reference")).toHaveValue("");

  await page.goto("/companies");
  await expect(page.getByRole("listitem").filter({ hasText: lumber })).toHaveCount(0);
});

test("creates both companies with the load and totals them", async ({ page }) => {
  const lumber = uniqueName("Mill");
  const hauler = uniqueName("Hauler");
  await page.goto("/loads");
  await addLoad(page, {
    reference: uniqueName("Inline"),
    pay: "1250.5",
    lumber,
    hauler,
    status: "Assigned",
  });

  const duplicate = await fillLoad(page, { reference: uniqueName("Dup"), pay: "1", lumber });
  await duplicate.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(`A lumber company named "${lumber}" already exists.`)).toBeVisible();

  await page.goto("/companies");
  for (const [region, name] of [
    ["Lumber Companies", lumber],
    ["Hauling Companies", hauler],
  ]) {
    await expect(
      page.getByRole("region", { name: region }).getByRole("listitem").filter({ hasText: name })
    ).toContainText("1 load · $1,250.50");
  }
});

test("keeps an archived company only on the loads that use it", async ({ page }) => {
  const lumber = uniqueName("Mill");
  const reference = uniqueName("Archived");
  await page.goto("/loads");
  await addLoad(page, { reference, pay: "5", lumber });

  await page.goto("/companies");
  const company = page.getByRole("listitem").filter({ hasText: lumber });
  await company.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(company.getByText("Archived", { exact: true })).toBeVisible();

  await page.goto("/loads");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Add Load" }).click();
  await dialog.getByRole("combobox", { name: "Lumber Company" }).click();
  await expect(page.getByRole("option", { name: "Add new company" })).toBeVisible();
  await expect(page.getByRole("option", { name: lumber })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: `Edit load ${reference}` }).click();
  const selected = dialog.getByRole("combobox", { name: "Lumber Company" }).locator("[data-slot=select-value]");
  await expect(selected).toHaveText(lumber);
  await save(dialog);
});

test("reads pay amounts exactly", () => {
  const cases: [string, number | null][] = [
    ["0", 0],
    ["0.50", 50],
    ["007", 700],
    ["100", 10000],
    ["1250.5", 125050],
    ["1,250.50", 125050],
    ["$1,250.50", 125050],
    ["1,000,000.00", 100000000],
    ["", null],
    [".5", null],
    ["5.", null],
    ["-1", null],
    ["1e3", null],
    ["1,25", null],
    ["0,100", null],
    ["12.345", null],
    ["1,000,000.01", null],
  ];
  for (const [input, expected] of cases) {
    expect(parseCents(input), `parseCents(${JSON.stringify(input)})`).toBe(expected);
  }
  expect(formatCents(125050)).toBe("$1,250.50");
  expect(formatCents(5)).toBe("$0.05");
});
