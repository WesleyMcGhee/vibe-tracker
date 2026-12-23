"use server";

import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

export type CompanyType = "lumber" | "hauling";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** SQLite's unique constraint is case-sensitive, so compare names here first. */
async function duplicateError(type: string, name: string, ownId?: string) {
  const [companies, error] = await tryCatch(
    prisma.company.findMany({ where: { type }, select: { id: true, name: true } })
  );
  if (error) return "Could not check existing company names.";

  const match = companies.find(
    (c) => c.id !== ownId && c.name.toLowerCase() === name.toLowerCase()
  );
  if (match) return `A ${type} company named "${match.name}" already exists.`;
}

function revalidate() {
  revalidatePath("/companies");
  revalidatePath("/loads");
}

export async function createCompany(formData: FormData): Promise<string | undefined> {
  const name = text(formData, "name");
  const type = text(formData, "type");
  const notes = text(formData, "notes") || null;

  if (!name) return "Enter a company name.";
  if (type !== "lumber" && type !== "hauling") return "Unknown company type.";

  const duplicate = await duplicateError(type, name);
  if (duplicate) return duplicate;

  const [_, error] = await tryCatch(prisma.company.create({ data: { name, type, notes } }));
  if (error) return `Could not create the company "${name}".`;

  revalidate();
}

export async function updateCompany(id: string, formData: FormData): Promise<string | undefined> {
  const name = text(formData, "name");
  const notes = text(formData, "notes") || null;

  if (!name) return "Enter a company name.";

  const [company, findError] = await tryCatch(prisma.company.findUnique({ where: { id } }));
  if (findError || !company) return "Company not found.";

  const duplicate = await duplicateError(company.type, name, id);
  if (duplicate) return duplicate;

  // `type` is deliberately not updated: it cannot change after creation.
  const [_, error] = await tryCatch(prisma.company.update({ where: { id }, data: { name, notes } }));
  if (error) return `Could not update the company "${name}".`;

  revalidate();
}

export async function setCompanyArchived(id: string, archived: boolean): Promise<string | undefined> {
  const [_, error] = await tryCatch(
    prisma.company.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } })
  );
  if (error) return archived ? "Could not archive the company." : "Could not unarchive the company.";

  revalidate();
}
