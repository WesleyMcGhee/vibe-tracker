"use server";

import { parseDate, text } from "@/lib/form-data";
import { periodEnd } from "@/lib/pay-periods";
import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createPayPeriod(clientId: string, formData: FormData): Promise<string | undefined> {
  const startDate = parseDate(text(formData, "startDate"));
  if (!startDate) return "Enter a valid start date.";
  const endDate = periodEnd(startDate, text(formData, "duration"));
  if (!endDate) return "Choose a duration.";

  const [period, error] = await tryCatch(
    prisma.payPeriod.create({ data: { clientId, startDate, endDate, status: "active" } })
  );
  if (error) return "Could not create the pay period.";

  revalidatePath(`/clients/${clientId}`);
  redirect(`/clients/${clientId}/pay-periods/${period.id}`);
}

export async function setPayPeriodArchived(
  id: string,
  clientId: string,
  archived: boolean
): Promise<string | undefined> {
  const [_, error] = await tryCatch(
    prisma.payPeriod.update({ where: { id }, data: { status: archived ? "archived" : "active" } })
  );
  if (error) return archived ? "Could not archive the pay period." : "Could not restore the pay period.";

  revalidatePath(`/clients/${clientId}`);
}

export async function deletePayPeriod(id: string, clientId: string): Promise<string | undefined> {
  const [_, error] = await tryCatch(prisma.payPeriod.delete({ where: { id } }));
  if (error) return "Could not delete the pay period.";

  revalidatePath(`/clients/${clientId}`);
  redirect(`/clients/${clientId}`);
}
