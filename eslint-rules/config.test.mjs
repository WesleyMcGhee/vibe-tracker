// Feeds the real ESLint config the mistakes this repo has made, so a rule that stops firing fails here.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";

const eslint = new ESLint();

// Each `file` must exist, because the typed rules look it up in the TypeScript project.
const PAGE = "app/page.tsx";
const COMPONENT = "components/add-fuel-dialog.tsx";
const ACTION = "app/actions/fuel.ts";

const mistakes = [
  {
    name: "a date formatted in the local timezone",
    file: PAGE,
    bad: "export const show = (date: Date) => date.toLocaleDateString();",
    message: /formatDate/,
  },
  {
    name: "a date formatted by hand, even in UTC",
    file: PAGE,
    bad: 'export const show = (date: Date) => date.toLocaleDateString("en-US", { timeZone: "UTC" });',
    message: /formatDate/,
  },
  {
    name: "a Date wrapped in new Date",
    file: PAGE,
    bad: "export const copy = (period: { startDate: Date }) => new Date(period.startDate);",
    message: /already a Date/,
  },
  {
    name: "today's date taken from UTC with split",
    file: COMPONENT,
    bad: 'export const today = () => new Date().toISOString().split("T")[0];',
    message: /localToday/,
  },
  {
    name: "today's date taken from UTC with slice",
    file: COMPONENT,
    bad: "export const today = () => new Date().toISOString().slice(0, 10);",
    message: /localToday/,
  },
  {
    name: "a raw dollar amount in JSX",
    file: PAGE,
    bad: "export const Total = ({ total }: { total: number }) => <p>${total} total</p>;",
    message: /formatMoney/,
  },
  {
    name: "a raw dollar amount in a template",
    file: PAGE,
    bad: "export const fmt = (n: number) => `Rate: $${n}/rider`;",
    message: /formatMoney/,
  },
  {
    name: "a raw dollar amount joined with +",
    file: PAGE,
    bad: 'export const fmt = (n: number) => "$" + n.toFixed(2);',
    message: /formatMoney/,
  },
  {
    name: "a dollar amount formatted with toLocaleString",
    file: PAGE,
    bad: "export const fmt = (n: number) => n.toLocaleString();",
    message: /formatMoney/,
  },
  {
    name: "an invoice total worked out by hand",
    file: PAGE,
    bad: "export const total = (e: { riders: number; extras: number }, rate: number) => e.riders * rate + e.extras;",
    message: /entryTotal/,
  },
  {
    name: "a form value read without validation",
    file: ACTION,
    bad: 'export const read = (formData: FormData) => formData.get("date") as string;',
    message: /text\(formData, key\)/,
  },
  {
    name: "a number read with parseFloat",
    file: ACTION,
    bad: "export const read = (value: string) => parseFloat(value);",
    message: /parseNumber/,
  },
  {
    name: "a date read with new Date in an action",
    file: ACTION,
    bad: "export const read = (value: string) => new Date(value);",
    message: /parseDate/,
  },
  {
    name: "an action that throws",
    file: ACTION,
    bad: 'export async function save(): Promise<string | undefined> { throw new Error("Invalid"); }',
    message: /Return an error string/,
  },
  {
    name: "an action that swallows its error",
    file: ACTION,
    bad: "export async function save(error: unknown): Promise<string | undefined> { if (error) return; }",
    message: /swallows the failure/,
  },
  {
    name: "an action that hides whether it can fail",
    file: ACTION,
    bad: 'export async function save() { return "Could not save."; }',
    message: /Declare the return type/,
  },
  {
    name: "an action result nobody checks",
    file: COMPONENT,
    bad: 'import { deleteFuelEntry } from "@/app/actions/fuel";\nexport async function remove() { await deleteFuelEntry("1"); }',
    message: /returns an error string on failure/,
  },
  {
    name: "a form that uses action",
    file: COMPONENT,
    bad: 'import { createFuelEntry } from "@/app/actions/fuel";\nexport const Form = () => <form action={(data) => void createFuelEntry(data)} />;',
    message: /Use onSubmit/,
  },
  {
    name: "a catch that drops the error",
    file: COMPONENT,
    bad: "export function run(work: () => void) { try { work(); } catch { return null; } }",
    message: /hides the failure/,
  },
  {
    name: "an icon button without a label",
    file: COMPONENT,
    bad: 'import { Button } from "@/components/ui/button";\nexport const Icon = () => <Button size="icon" />;',
    message: /aria-label/,
  },
  {
    name: "a component defined inside another",
    file: COMPONENT,
    bad: "export function Nav() { function Links() { return <nav />; } return <Links />; }",
    message: /Do not define components during render|unstable nested/i,
  },
  {
    name: "a form value read from a FormData with another name",
    file: ACTION,
    bad: 'export const read = (data: FormData) => data.get("date");',
    message: /text\(formData, key\)/,
  },
  {
    name: "a number read with Number.parseFloat",
    file: ACTION,
    bad: "export const read = (value: string) => Number.parseFloat(value);",
    message: /parseNumber/,
  },
  {
    name: "money formatted with Intl",
    file: PAGE,
    bad: 'export const fmt = (n: number) => new Intl.NumberFormat("en-US").format(n);',
    message: /formatMoney/,
  },
  {
    name: "a date formatted with Intl",
    file: PAGE,
    bad: 'export const fmt = (d: Date) => new Intl.DateTimeFormat("en-US").format(d);',
    message: /formatDate/,
  },
  {
    name: "an action that swallows its error inside braces",
    file: ACTION,
    bad: "export async function save(error: unknown): Promise<string | undefined> { if (error) { return; } }",
    message: /swallows the failure/,
  },
  {
    name: "a read that turns its error into an empty object",
    file: ACTION,
    bad: "export async function load(error: unknown): Promise<object> { if (error) return {}; return { a: 1 }; }",
    message: /swallows the failure/,
  },
  {
    name: "an arrow-function action that hides whether it can fail",
    file: ACTION,
    bad: 'export const save = async () => "Could not save.";',
    message: /Declare the return type/,
  },
  {
    name: "an action result dropped with void",
    file: COMPONENT,
    bad: 'import { deleteFuelEntry } from "@/app/actions/fuel";\nexport const run = () => void deleteFuelEntry("1");',
    message: /returns an error string on failure/,
  },
  {
    name: "an action result dropped by then",
    file: COMPONENT,
    bad: 'import { deleteFuelEntry } from "@/app/actions/fuel";\nexport function run(close: () => void) { deleteFuelEntry("1").then(() => close(), console.error); }',
    message: /returns an error string on failure/,
  },
  {
    name: "an action result dropped by startTransition",
    file: COMPONENT,
    bad: 'import { deleteFuelEntry } from "@/app/actions/fuel";\nexport const run = (startTransition: (work: () => unknown) => void) => startTransition(() => deleteFuelEntry("1"));',
    message: /returns an error string on failure/,
  },
  {
    name: "an ignored action imported by relative path",
    file: COMPONENT,
    bad: 'import { deleteFuelEntry } from "../app/actions/fuel";\nexport async function run() { await deleteFuelEntry("1"); }',
    message: /returns an error string on failure/,
  },
  {
    name: "a promise catch that drops the error",
    file: COMPONENT,
    bad: "export const run = (work: Promise<void>) => work.catch(() => undefined);",
    message: /hides the failure/,
  },
];

async function lint(code, filePath) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((message) => message.message);
}

for (const { name, file, bad, message } of mistakes) {
  test(`reports ${name}`, async () => {
    const messages = await lint(bad, file);
    assert.ok(messages.some((text) => message.test(text)), `Expected ${message}, got: ${JSON.stringify(messages)}`);
  });
}

test("accepts the shared helpers", async () => {
  const code = `import { formatDate } from "@/lib/format";
import { entryTotal } from "@/lib/invoice";
import { formatMoney } from "@/lib/money";
export const Row = ({ entry, rate }: { entry: { date: Date; riders: number; extras: number }; rate: number }) => (
  <p>{formatDate(entry.date)}: {formatMoney(entryTotal(entry, rate))}</p>
);`;
  assert.deepEqual(await lint(code, PAGE), []);
});

test("accepts an action result that is shown", async () => {
  const code = `import { toast } from "sonner";
import { setCompanyArchived } from "@/app/actions/companies";
export async function run() {
  const error = await setCompanyArchived("1", true);
  if (error) toast.error(error);
}
export const chained = () => setCompanyArchived("1", true).then((error) => error && toast.error(error));`;
  assert.deepEqual(await lint(code, COMPONENT), []);
});
