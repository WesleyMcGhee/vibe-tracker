import { expect, test, type Page } from "@playwright/test";
import { pickOption, uniqueName } from "./helpers";
import { searchCities } from "../lib/cities";

const names = (query: string) => searchCities(query).map(({ city, state }) => `${city}, ${state}`);

test("finds cities however they are typed", () => {
  expect(names("Bloomf")).toContain("Bloomfield, MO");
  expect(names("Neosho")[0]).toBe("Neosho, MO");
  expect(names("neosho, mo")).toEqual(["Neosho, MO"]);
  expect(names("  NEOSHO   mo ")).toEqual(["Neosho, MO"]);
  expect(names("canon city")).toContain("Cañon City, CO");
  expect(names("st louis")[0]).toBe("St. Louis, MI");
  expect(names("st louis")).toContain("St. Louis, MO");
  expect(names("nashville tn")).toEqual(["Nashville, TN"]);
  expect(names("boise")[0]).toBe("Boise, ID");
  expect(names("boise")).toContain("Boise City, OK");
  expect(names("bath wv")).toContain("Bath, WV");
  for (const result of names("bath wv")) expect(result).not.toMatch(/[()]/);
  expect(names("fond du la")).toContain("Fond du Lac, WI");
  expect(names("honolulu")).toContain("Honolulu, HI");
  expect(names("joseph")).toContain("St. Joseph, MO");
  expect(names("n")).toEqual([]);
  expect(names("n, mo")).toEqual([]);
  for (const query of ["indianapolis", "milford", "butte", "augusta", "sitka", "abanda"]) {
    for (const result of names(query)) expect(result).not.toMatch(/ (city \(balance\)|CDP),/);
  }
});

const suggestion = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

async function startLoad(page: Page) {
  const reference = uniqueName("City");
  await page.goto("/loads");
  await page.getByRole("button", { name: "Add Load" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Load Reference").fill(reference);
  await pickOption(page, dialog.getByRole("combobox", { name: "Lumber Company" }), "Add new company");
  await dialog.getByLabel("New Lumber Company Name").fill(uniqueName("Mill"));
  await dialog.getByLabel("Pay", { exact: true }).fill("10");
  return {
    dialog,
    origin: dialog.getByLabel("Origin City"),
    destination: dialog.getByLabel("Destination City"),
    originState: dialog.getByRole("combobox", { name: "Origin State" }),
    destinationState: dialog.getByRole("combobox", { name: "Destination State" }),
    async save(route: string) {
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole("row").filter({ hasText: reference })).toContainText(route);
    },
    reference,
  };
}

test("picking a suggestion fills the city and state, by mouse or keyboard", async ({ page }) => {
  const form = await startLoad(page);
  await form.origin.pressSequentially("Bloomf");
  await suggestion(page, "Bloomfield, MO").click();
  await expect(form.origin).toHaveValue("Bloomfield");
  await expect(form.originState).toContainText("MO");
  await expect(page.getByRole("listbox")).toBeHidden();

  await form.destination.pressSequentially("neosho mo");
  await expect(suggestion(page, "Neosho, MO")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(form.destination).toHaveValue("Neosho");
  await expect(form.destinationState).toContainText("MO");
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(form.dialog).toBeVisible();
  await form.save("Bloomfield, MO → Neosho, MO");

  // Editing shows the saved cities without opening suggestions.
  await page.getByRole("button", { name: `Edit load ${form.reference}` }).click();
  await expect(form.origin).toHaveValue("Bloomfield");
  await expect(page.getByRole("listbox")).toBeHidden();
});

test("an unlisted town saves as typed, and Escape and Enter keep their meaning", async ({ page }) => {
  const form = await startLoad(page);
  await pickOption(page, form.originState, "MO");
  await pickOption(page, form.destinationState, "MO");

  await form.origin.pressSequentially("Bloomf");
  await expect(suggestion(page, "Bloomfield, MO")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(form.dialog).toBeVisible();
  await expect(form.origin).toHaveValue("Bloomf");
  await form.origin.fill("Zzyzx Siding");

  // With suggestions open and none highlighted, Enter submits the form.
  await form.destination.pressSequentially("Neosho");
  await expect(suggestion(page, "Neosho, MO")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(form.dialog).toBeHidden();
  await expect(page.getByRole("row").filter({ hasText: form.reference })).toContainText(
    "Zzyzx Siding, MO → Neosho, MO"
  );
});

test("the rest of the form stays usable while suggestions are open", async ({ page }) => {
  const form = await startLoad(page);
  await form.origin.pressSequentially("Bloomf");
  await expect(suggestion(page, "Bloomfield, MO")).toBeVisible();
  await pickOption(page, form.originState, "MO");
  await form.destination.pressSequentially("Neosho");
  await expect(suggestion(page, "Neosho, MO")).toBeVisible();
  await pickOption(page, form.destinationState, "MO");
  await form.save("Bloomf, MO → Neosho, MO");
});

test("a load still saves when suggestions fail", async ({ page }) => {
  await page.route("**/api/cities?*", (route) => route.abort());
  const form = await startLoad(page);
  const failed = page.waitForEvent("requestfailed");
  await form.origin.pressSequentially("Bloomfield");
  await failed;
  await pickOption(page, form.originState, "MO");
  await form.destination.fill("Neosho");
  await pickOption(page, form.destinationState, "MO");
  await form.save("Bloomfield, MO → Neosho, MO");
});
