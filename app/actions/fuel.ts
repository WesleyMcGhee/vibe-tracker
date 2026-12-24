"use server";

import { parseDate, parseNumber, text } from "@/lib/form-data";
import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

export async function createFuelEntry(formData: FormData): Promise<string | undefined> {
  const date = parseDate(text(formData, "date"));
  const gallons = parseNumber(text(formData, "gallons"));
  const cost = parseNumber(text(formData, "cost"));
  const notes = text(formData, "notes") || null;

  if (!date) return "Enter a valid date.";
  if (gallons === null || gallons <= 0) return "Enter more than 0 gallons.";
  if (cost === null || cost < 0) return "Enter the total cost as an amount, such as 45.00.";

  const [_, error] = await tryCatch(prisma.fuelEntry.create({ data: { date, gallons, cost, notes } }));
  if (error) return "Could not add the fuel entry.";

  revalidatePath("/fuel");
}

export async function deleteFuelEntry(id: string): Promise<string | undefined> {
  const [_, error] = await tryCatch(prisma.fuelEntry.delete({ where: { id } }));
  if (error) return "Could not delete the fuel entry.";

  revalidatePath("/fuel");
}
