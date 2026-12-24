"use server";

import { parseDate, parseNumber, text } from "@/lib/form-data";
import { SHIFTS } from "@/lib/invoice";
import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

function readEntry(formData: FormData) {
  const date = parseDate(text(formData, "date"));
  const riders = parseNumber(text(formData, "riders"));
  const shift = SHIFTS.find((option) => option === text(formData, "shift"));
  const extras = parseNumber(text(formData, "extras") || "0");

  if (!date) return { error: "Enter a valid date." };
  if (riders === null || !Number.isInteger(riders) || riders < 1) return { error: "Choose the number of riders." };
  if (!shift) return { error: "Choose a shift." };
  if (extras === null || extras < 0) return { error: "Enter the extras as an amount, such as 2.50." };
  return { fields: { date, riders, shift, extras, notes: text(formData, "notes") || null } };
}

function revalidate(clientId: string, payPeriodId: string) {
  revalidatePath(`/clients/${clientId}/pay-periods/${payPeriodId}`);
}

export async function createEntry(
  payPeriodId: string,
  clientId: string,
  formData: FormData
): Promise<string | undefined> {
  const input = readEntry(formData);
  if ("error" in input) return input.error;

  const [_, error] = await tryCatch(prisma.entry.create({ data: { payPeriodId, ...input.fields } }));
  if (error) return "Could not add the entry.";

  revalidate(clientId, payPeriodId);
}

export async function updateEntry(
  id: string,
  payPeriodId: string,
  clientId: string,
  formData: FormData
): Promise<string | undefined> {
  const input = readEntry(formData);
  if ("error" in input) return input.error;

  const [_, error] = await tryCatch(prisma.entry.update({ where: { id }, data: input.fields }));
  if (error) return "Could not update the entry.";

  revalidate(clientId, payPeriodId);
}

export async function deleteEntry(
  id: string,
  payPeriodId: string,
  clientId: string
): Promise<string | undefined> {
  const [_, error] = await tryCatch(prisma.entry.delete({ where: { id } }));
  if (error) return "Could not delete the entry.";

  revalidate(clientId, payPeriodId);
}
