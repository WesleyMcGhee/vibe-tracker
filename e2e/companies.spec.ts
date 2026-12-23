import { expect, test, type Page } from "@playwright/test";
import { uniqueName } from "./helpers";

function section(page: Page, name: string) {
  return page.getByRole("region", { name });
}

function item(page: Page, sectionName: string, text: string) {
  return section(page, sectionName).getByRole("listitem").filter({ hasText: text });
}

async function submitCompany(page: Page, button: string, name: string) {
  await page.getByRole("button", { name: button }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Company Name").fill(name);
  await dialog.getByRole("button", { name: "Save" }).click();
  return dialog;
}

test("creates companies and rejects a duplicate name of the same type", async ({ page }) => {
  const name = uniqueName("Acme");
  await page.goto("/companies");

  await expect(await submitCompany(page, "Add Lumber Company", name)).toBeHidden();
  await expect(item(page, "Lumber Companies", name)).toBeVisible();

  const dialog = await submitCompany(page, "Add Lumber Company", name.toUpperCase());
  await expect(page.getByText(`A lumber company named "${name}" already exists.`)).toBeVisible();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Company Name")).toHaveValue(name.toUpperCase());
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(item(page, "Lumber Companies", name)).toHaveCount(1);

  await expect(await submitCompany(page, "Add Hauling Company", name)).toBeHidden();
  await expect(item(page, "Hauling Companies", name)).toBeVisible();
});

test("edits, archives and unarchives a company", async ({ page }) => {
  const name = uniqueName("Haul");
  const renamed = `${name} Renamed`;
  await page.goto("/companies");
  await submitCompany(page, "Add Hauling Company", name);

  await item(page, "Hauling Companies", name).getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Company Name").fill(renamed);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  const row = item(page, "Hauling Companies", renamed);
  await row.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(row.getByText("Archived", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Unarchive" }).click();
  await expect(row.getByText("Archived", { exact: true })).toBeHidden();
  await expect(row.getByRole("button", { name: "Archive", exact: true })).toBeVisible();
});

test("creates, closes and reopens a pay period", async ({ page }) => {
  await page.goto("/companies");
  await page.getByRole("button", { name: "New Pay Period" }).click();
  const dialog = page.getByRole("dialog");

  await dialog.getByLabel("Start Date").fill("2026-06-15");
  await dialog.getByLabel("End Date").fill("2026-06-14");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText("The end date cannot be before the start date.")).toBeVisible();
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Start Date").fill("0026-06-15");
  await dialog.getByLabel("End Date").fill("2026-06-28");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText("Enter a valid start and end date.")).toBeVisible();
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Start Date").fill("2026-06-15");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();

  const row = item(page, "Lumber Pay Periods", "Jun 15, 2026 – Jun 28, 2026");
  await row.getByRole("button", { name: "Close" }).click();
  await expect(row.getByText("Closed", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Reopen" }).click();
  await expect(row.getByText("Closed", { exact: true })).toBeHidden();

  await page.getByRole("button", { name: "New Pay Period" }).click();
  const duplicate = page.getByRole("dialog");
  await duplicate.getByLabel("Start Date").fill("2026-06-15");
  await duplicate.getByLabel("End Date").fill("2026-06-28");
  await duplicate.getByRole("button", { name: "Create" }).click();
  await expect(
    page.getByText('A pay period for these dates already exists: "Jun 15, 2026 – Jun 28, 2026".')
  ).toBeVisible();
  await duplicate.getByRole("button", { name: "Cancel" }).click();
  await expect(item(page, "Lumber Pay Periods", "Jun 15, 2026 – Jun 28, 2026")).toHaveCount(1);
});
