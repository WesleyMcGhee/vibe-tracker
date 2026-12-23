"use server";

import { formatDateRange } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

export type LumberPayPeriodStatus = "active" | "closed";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Parses `YYYY-MM-DD` as UTC midnight; rejects impossible days such as Feb 31
 * and years before 2000, which catch mistyped years such as 0026.
 */
function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) return null;
  if (date.getUTCFullYear() < 2000) return null;
  return date;
}

function revalidate() {
  revalidatePath("/companies");
  revalidatePath("/loads");
}

export async function createLumberPayPeriod(formData: FormData): Promise<string | undefined> {
  const startDate = parseDate(text(formData, "startDate"));
  const endDate = parseDate(text(formData, "endDate"));

  if (!startDate || !endDate) return "Enter a valid start and end date.";
  if (endDate < startDate) return "The end date cannot be before the start date.";

  const [existing, lookupError] = await tryCatch(
    prisma.lumberPayPeriod.findFirst({ where: { startDate, endDate } })
  );
  if (lookupError) return "Could not check existing pay periods.";
  if (existing) return `A pay period for these dates already exists: "${existing.label}".`;

  const label = text(formData, "label") || formatDateRange(startDate, endDate);

  const [_, error] = await tryCatch(
    prisma.lumberPayPeriod.create({ data: { label, startDate, endDate } })
  );
  if (error) return "Could not create the pay period.";

  revalidate();
}

export async function setLumberPayPeriodStatus(
  id: string,
  status: LumberPayPeriodStatus
): Promise<string | undefined> {
  if (status !== "active" && status !== "closed") return "Unknown pay period status.";

  const [_, error] = await tryCatch(prisma.lumberPayPeriod.update({ where: { id }, data: { status } }));
  if (error) return "Could not update the pay period.";

  revalidate();
}
