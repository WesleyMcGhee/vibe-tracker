import { expect, test } from "@playwright/test";
import { createClient, openMenu, pickOption, uniqueName } from "./helpers";

test("creates a client at the default rate", async ({ page }) => {
  const name = uniqueName("Default");
  await createClient(page, name);
  await expect(page.getByText("$5/rider")).toBeVisible();

  await page.goto("/clients");
  await expect(page.getByText(name)).toBeVisible();
});

test("creates a client at a preset rate", async ({ page }) => {
  const name = uniqueName("Preset");
  await page.goto("/clients");
  await page.getByRole("button", { name: "New Client" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Client Name").fill(name);
  await pickOption(page, dialog.getByRole("combobox"), "$12.50 / rider");
  await expect(dialog.getByPlaceholder("Enter custom rate")).toBeHidden();
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("$12.50/rider")).toBeVisible();
});

test("creates a client at a custom rate", async ({ page }) => {
  const name = uniqueName("Custom");
  await page.goto("/clients");
  await page.getByRole("button", { name: "New Client" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Client Name").fill(name);
  await pickOption(page, dialog.getByRole("combobox"), "Custom...");
  const customRate = dialog.getByPlaceholder("Enter custom rate");
  await expect(customRate).toHaveValue("5");
  await customRate.fill("7.25");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("$7.25/rider")).toBeVisible();
});

test("switching from custom back to a preset hides the custom field", async ({ page }) => {
  await page.goto("/clients");
  await page.getByRole("button", { name: "New Client" }).click();
  const dialog = page.getByRole("dialog");
  await pickOption(page, dialog.getByRole("combobox"), "Custom...");
  await dialog.getByPlaceholder("Enter custom rate").fill("7.25");
  await pickOption(page, dialog.getByRole("combobox"), "$10 / rider");
  await expect(dialog.getByPlaceholder("Enter custom rate")).toBeHidden();
  await expect(dialog.getByRole("combobox")).toContainText("10");
});

test("the custom rate field stays open while typing through a preset value", async ({ page }) => {
  await page.goto("/clients");
  await page.getByRole("button", { name: "New Client" }).click();
  const dialog = page.getByRole("dialog");
  await pickOption(page, dialog.getByRole("combobox"), "Custom...");
  const customRate = dialog.getByPlaceholder("Enter custom rate");
  await customRate.fill("");
  await customRate.pressSequentially("5.25", { timeout: 3_000 });
  await expect(customRate).toHaveValue("5.25");
});

test("settings loads the saved client and saves changes", async ({ page }) => {
  const name = uniqueName("Before");
  const renamed = uniqueName("After");
  const id = await createClient(page, name);

  await page.getByRole("button", { name: "Settings" }).or(page.locator("main").getByRole("link", { name: "Settings" })).click();
  await expect(page.getByRole("heading", { name: "Client Settings" })).toBeVisible();
  await expect(page.getByLabel("Client Name")).toHaveValue(name);
  await expect(page.getByRole("combobox")).toContainText("5");
  await expect(page.getByPlaceholder("Enter custom rate")).toBeHidden();
  const breadcrumb = page.locator("main").locator(`a[href="/clients/${id}"]`);
  await expect(breadcrumb).toHaveText(name);

  await page.getByLabel("Client Name").fill(renamed);
  await pickOption(page, page.getByRole("combobox"), "$20 / rider");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Client updated")).toBeVisible();
  await expect(breadcrumb).toHaveText(renamed);
  await expect(page.getByLabel("Client Name")).toHaveValue(renamed);

  await page.goto(`/clients/${id}`);
  await expect(page.getByRole("heading", { level: 1, name: renamed })).toBeVisible();
  await expect(page.getByText("$20/rider")).toBeVisible();
});

test("settings shows and keeps a custom rate", async ({ page }) => {
  const id = await createClient(page, uniqueName("Custom settings"));
  await page.goto(`/clients/${id}/settings`);
  await expect(page.getByLabel("Client Name")).not.toHaveValue("");
  await pickOption(page, page.getByRole("combobox"), "Custom...");
  await page.getByPlaceholder("Enter custom rate").fill("8.75");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Client updated")).toBeVisible();

  await page.reload();
  await expect(page.getByPlaceholder("Enter custom rate")).toHaveValue("8.75");
});

test("settings returns a 404 for an unknown client", async ({ page }) => {
  await page.goto("/clients/does-not-exist/settings");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
});

test("deletes a client from settings, after confirming", async ({ page }) => {
  const name = uniqueName("Delete");
  const id = await createClient(page, name);
  await page.goto(`/clients/${id}/settings`);

  page.once("dialog", (dialog) => void dialog.dismiss());
  await page.getByRole("button", { name: "Delete Client" }).click();
  await expect(page).toHaveURL(/\/settings$/);

  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Delete Client" }).click();
  await page.waitForURL("**/clients");
  await expect(page.getByRole("heading", { name: "Clients" })).toBeVisible();
  await expect(page.getByText(name)).toBeHidden();
});

test("deletes a client from the list menu", async ({ page }) => {
  const name = uniqueName("Kebab");
  await createClient(page, name);
  await page.goto("/clients");
  const card = page.locator('[data-slot="card"]').filter({ hasText: name });
  await openMenu(card);
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("menuitem", { name: "Delete Client" }).click();
  await expect(card).toBeHidden();
});

test("refuses a blank rate and keeps what was typed", async ({ page }) => {
  const name = uniqueName("Blank rate");
  await page.goto("/clients");
  await page.getByRole("button", { name: "New Client" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Client Name").fill(name);
  await pickOption(page, dialog.getByRole("combobox"), "Custom...");
  await dialog.getByPlaceholder("Enter custom rate").fill("");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();

  await expect(page.getByText("Enter the rate per rider as an amount")).toBeVisible();
  await expect(dialog.getByLabel("Client Name")).toHaveValue(name);
});
