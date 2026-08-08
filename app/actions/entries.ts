"use server";

import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

export async function createEntry(payPeriodId: string, clientId: string, formData: FormData) {
  const dateStr = formData.get("date") as string;
  const riders = parseInt(formData.get("riders") as string);
  const shift = formData.get("shift") as string;
  const extras = parseFloat(formData.get("extras") as string) || 0;
  const notes = (formData.get("notes") as string) || null;

  if (!dateStr || isNaN(riders) || !shift) throw new Error("Invalid entry data");

  const [_, error] = await tryCatch(prisma.entry.create({
    data: {
      payPeriodId,
      date: new Date(dateStr),
      riders,
      shift,
      extras,
      notes,
    },
  }));

  if (error) return "error creating entry";

  revalidatePath(`/clients/${clientId}/pay-periods/${payPeriodId}`);
}

export async function updateEntry(
  id: string,
  payPeriodId: string,
  clientId: string,
  formData: FormData
) {
  const dateStr = formData.get("date") as string;
  const riders = parseInt(formData.get("riders") as string);
  const shift = formData.get("shift") as string;
  const extras = parseFloat(formData.get("extras") as string) || 0;
  const notes = (formData.get("notes") as string) || null;

  const [_, error] = await tryCatch(prisma.entry.update({
    where: { id },
    data: {
      date: new Date(dateStr),
      riders,
      shift,
      extras,
      notes,
    },
  }));

  if (error) return "error updating entry";

  revalidatePath(`/clients/${clientId}/pay-periods/${payPeriodId}`);
}

export async function deleteEntry(id: string, payPeriodId: string, clientId: string) {
  const [_, error] = await tryCatch(prisma.entry.delete({ where: { id } }));
  if (error) return "error deleting entry";
  revalidatePath(`/clients/${clientId}/pay-periods/${payPeriodId}`);
}
