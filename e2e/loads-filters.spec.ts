import { expect, test, type Page } from "@playwright/test";
import { pickOption, uniqueName } from "./helpers";

interface LoadInput {
  reference: string;
  pay: string;
  lumber: string;
  /** Set when an earlier load already created the lumber company. */
  lumberExists?: boolean;
  hauler?: string;
  status?: string;
  period?: string;
  destination?: string;
}

function choose(page: Page, name: string, option: string) {
  return pickOption(page, page.getByRole("combobox", { name, exact: true }), option);
}

async function addLoad(page: Page, load: LoadInput) {
  await page.getByRole("button", { name: "Add Load" }).click();
  const dialog = page.getByRole("dialog");
  const select = (name: string, option: string) =>
    pickOption(page, dialog.getByRole("combobox", { name, exact: true }), option);
  await dialog.getByLabel("Load Reference").fill(load.reference);
  if (load.lumberExists) {
    await select("Lumber Company", load.lumber);
  } else {
    await select("Lumber Company", "Add new company");
    await dialog.getByLabel("New Lumber Company Name").fill(load.lumber);
  }
  await dialog.getByLabel("Origin City").fill("Bloomfield");
  await select("Origin State", "MO");
  await dialog.getByLabel("Destination City").fill(load.destination ?? "Neosho");
  await select("Destination State", "MO");
  await dialog.getByLabel("Pay", { exact: true }).fill(load.pay);
  if (load.status) await select("Status", load.status);
  if (load.hauler) {
    await select("Hauling Company", "Add new company");
    await dialog.getByLabel("New Hauling Company Name").fill(load.hauler);
  }
  if (load.period) await select("Pay Period", load.period);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, load.reference)).toBeVisible();
}

async function createPeriod(page: Page) {
  const label = uniqueName("Period");
  await page.goto("/companies");
  await page.getByRole("button", { name: "New Pay Period" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Start Date").fill("2032-01-01");
  await dialog.getByLabel("End Date").fill("2032-01-14");
  await dialog.getByLabel("Label").fill(label);
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
  return label;
}

function row(page: Page, reference: string) {
  return page.getByRole("row").filter({ hasText: reference });
}

function search(page: Page) {
  return page.getByRole("searchbox", { name: "Search" });
}

/** Waits for exactly these loads and these card amounts. */
async function expectList(
  page: Page,
  references: string[],
  [period, variable, combined]: [string, string, string],
  count: number
) {
  await expect(page.locator("tbody tr")).toHaveCount(references.length);
  for (const reference of references) await expect(row(page, reference)).toBeVisible();
  const card = (name: string) => page.getByRole("region", { name });
  await expect(card("Pay Period Total")).toContainText(period);
  await expect(card("Variable Pay Total")).toContainText(variable);
  await expect(card("Combined Total")).toContainText(combined);
  await expect(card("Combined Total")).toContainText(`${count} ${count === 1 ? "load" : "loads"}`);
}

test("each filter narrows the rows and totals, combines, survives a reload and clears", async ({ page }) => {
  const period = await createPeriod(page);
  const tag = uniqueName("Filter");
  const mill = uniqueName("Mill");
  const otherMill = uniqueName("Mill");
  const hauler = uniqueName("Hauler");
  const [a, b, c, d] = ["A", "B", "C", "D"].map((letter) => `${tag} ${letter}`);

  await page.goto("/loads");
  await addLoad(page, { reference: a, pay: "1", lumber: mill, hauler, status: "Assigned", period });
  await addLoad(page, { reference: b, pay: "2", lumber: mill, lumberExists: true });
  await addLoad(page, { reference: c, pay: "4", lumber: mill, lumberExists: true, status: "Canceled" });
  await addLoad(page, { reference: d, pay: "8", lumber: otherMill });

  await search(page).fill(tag);
  const everything = () => expectList(page, [a, b, c, d], ["$1.00", "$10.00", "$11.00"], 3);
  await everything();

  await choose(page, "Lumber Company", mill);
  await expectList(page, [a, b, c], ["$1.00", "$2.00", "$3.00"], 2);
  await choose(page, "Lumber Company", "All lumber companies");
  await everything();

  await choose(page, "Hauling Company", hauler);
  await expectList(page, [a], ["$1.00", "$0.00", "$1.00"], 1);
  await choose(page, "Hauling Company", "All haulers");

  await choose(page, "Pay Period", period);
  await expectList(page, [a], ["$1.00", "$0.00", "$1.00"], 1);
  await choose(page, "Pay Period", "Variable pay");
  await expectList(page, [b, c, d], ["$0.00", "$10.00", "$10.00"], 2);
  await choose(page, "Pay Period", "All pay periods");

  await choose(page, "Status", "Canceled");
  await expectList(page, [c], ["$0.00", "$0.00", "$0.00"], 0);
  await choose(page, "Status", "All statuses");
  await everything();

  await choose(page, "Lumber Company", mill);
  await choose(page, "Status", "Open");
  const combined = () => expectList(page, [b], ["$0.00", "$2.00", "$2.00"], 1);
  await combined();
  await page.reload();
  await combined();
  await expect(search(page)).toHaveValue(tag);
  await expect(page.getByRole("combobox", { name: "Lumber Company" })).toContainText(mill);
  await expect(page.getByRole("combobox", { name: "Status" })).toContainText("Open");

  await choose(page, "Hauling Company", hauler);
  await expect(page.getByText("No loads match these filters.")).toBeVisible();
  await expect(search(page)).toBeVisible();

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/loads$/);
  await expect(search(page)).toHaveValue("");
  for (const reference of [a, b, c, d]) await expect(row(page, reference)).toBeVisible();
  await expect(page.getByRole("button", { name: "Clear filters" })).toHaveCount(0);

  // A link from outside the filter bar resets the search box too.
  await search(page).fill(tag);
  await expect(page).toHaveURL(/\?q=/);
  await page.getByRole("link", { name: "Loads", exact: true }).click();
  await expect(page).toHaveURL(/\/loads$/);
  await expect(search(page)).toHaveValue("");
});

test("searches references and cities literally, ignoring case", async ({ page }) => {
  const tag = uniqueName("Search");
  const mill = uniqueName("Mill");
  const percent = `${tag} 50% a_b`;
  const plain = `${tag} 500 axb`;
  const city = `Town ${tag}`;

  await page.goto("/loads");
  await addLoad(page, { reference: percent, pay: "1", lumber: mill, destination: city });
  await addLoad(page, { reference: plain, pay: "2", lumber: mill, lumberExists: true });

  const only = async (q: string, reference: string, pay: string) => {
    await search(page).fill(q);
    await search(page).press("Enter");
    await expectList(page, [reference], ["$0.00", pay, pay], 1);
  };
  await only(`  ${tag.toUpperCase()} 50%  `, percent, "$1.00");
  await only(`${tag} 500`, plain, "$2.00");
  await only(`${tag} 50% a_`, percent, "$1.00");
  await only(city.toLowerCase(), percent, "$1.00");
  await only(`${city.toUpperCase()}, mo`, percent, "$1.00");

  await search(page).fill(`${city}, AR`);
  await expect(page.getByText("No loads match these filters.")).toBeVisible();
});

test("a search and a select changed while the page is loading keep each other", async ({ page }) => {
  const tag = uniqueName("Race");
  const mill = uniqueName("Mill");
  const reference = `${tag} A`;

  await page.goto("/loads");
  await addLoad(page, { reference, pay: "1", lumber: mill });
  await page.route(/\/loads\?/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });

  // The select changes before the search has fired, then again while both load.
  await search(page).pressSequentially(tag);
  await choose(page, "Lumber Company", mill);
  await choose(page, "Status", "Open");
  await search(page).fill(reference);

  await expect(page).toHaveURL((url) => {
    const params = url.searchParams;
    return params.get("q") === reference && params.has("lumber") && params.get("status") === "open";
  });
  await expectList(page, [reference], ["$0.00", "$1.00", "$1.00"], 1);
  await expect(search(page)).toHaveValue(reference);
  await expect(search(page)).toBeFocused();

  // Typing goes on where it left off after the results arrive.
  await search(page).pressSequentially("zz");
  await expect(page.getByText("No loads match these filters.")).toBeVisible();
  await expect(search(page)).toHaveValue(`${reference}zz`);
  await expect(search(page)).toBeFocused();
});

test("leaving the page while a search is waiting does not pull you back", async ({ page }) => {
  await page.route(/\/companies/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/loads");
  // The filter bar only shows once there is a load.
  await addLoad(page, { reference: uniqueName("Leave"), pay: "1", lumber: uniqueName("Mill") });

  await search(page).fill("BOL");
  await page.getByRole("link", { name: "Companies", exact: true }).click();
  await expect(page).toHaveURL(/\/companies$/);
  // Give a late search time to fire and navigate.
  await page.waitForTimeout(2000);
  await expect(page).toHaveURL(/\/companies$/);
});
