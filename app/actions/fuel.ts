"use server";

import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

export async function createFuelEntry(formData: FormData) {
  const dateStr = formData.get("date") as string;
  const gallons = parseFloat(formData.get("gallons") as string);
  const cost = parseFloat(formData.get("cost") as string);
  const notes = (formData.get("notes") as string) || null;

  if (!dateStr || isNaN(gallons) || isNaN(cost)) throw new Error("Invalid fuel entry data");

  const [_, error] = await tryCatch(prisma.fuelEntry.create({
    data: {
      date: new Date(dateStr),
      gallons,
      cost,
      notes,
    },
  }));

  if (error) return "error creating fuel entry";

  revalidatePath("/fuel");
}

export async function deleteFuelEntry(id: string) {
  const [_, error] = await tryCatch(prisma.fuelEntry.delete({ where: { id } }));
  if (error) return "error deleting fuel entry";
  revalidatePath("/fuel");
}
