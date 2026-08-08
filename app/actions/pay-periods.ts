"use server";

import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createPayPeriod(clientId: string, formData: FormData) {
  const startDateStr = formData.get("startDate") as string;
  const duration = formData.get("duration") as string;

  if (!startDateStr || !duration) throw new Error("Invalid pay period data");

  const startDate = new Date(startDateStr);
  const endDate = new Date(startDate);

  switch (duration) {
    case "1_week":
      endDate.setDate(startDate.getDate() + 6);
      break;
    case "2_weeks":
      endDate.setDate(startDate.getDate() + 13);
      break;
    case "1_month":
      endDate.setMonth(startDate.getMonth() + 1);
      endDate.setDate(endDate.getDate() - 1);
      break;
  }

  const [period, error] = await tryCatch(prisma.payPeriod.create({
    data: { clientId, startDate, endDate, status: "active" },
  }));

  if (error) return "error creating pay period";

  revalidatePath(`/clients/${clientId}`);
  redirect(`/clients/${clientId}/pay-periods/${period.id}`);
}

export async function archivePayPeriod(id: string, clientId: string) {
  const [_, error] = await tryCatch(prisma.payPeriod.update({
    where: { id },
    data: { status: "archived" },
  }));

  if (error) return "error archiving pay period";

  revalidatePath(`/clients/${clientId}`);
}

export async function activatePayPeriod(id: string, clientId: string) {
  const [_, error] = await tryCatch(prisma.payPeriod.update({
    where: { id },
    data: { status: "active" },
  }));

  if (error) return "error activating pay period";

  revalidatePath(`/clients/${clientId}`);
}

export async function deletePayPeriod(id: string, clientId: string) {
  const [_, error] = await tryCatch(prisma.payPeriod.delete({ where: { id } }));
  if (error) return "error deleting pay period";
  revalidatePath(`/clients/${clientId}`);
  redirect(`/clients/${clientId}`);
}
