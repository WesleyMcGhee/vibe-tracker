import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";

/** SQLite's unique constraint is case-sensitive, so compare names here first. */
export async function duplicateError(type: string, name: string, ownId?: string) {
  const [companies, error] = await tryCatch(
    prisma.company.findMany({ where: { type }, select: { id: true, name: true } })
  );
  if (error) return "Could not check existing company names.";

  const match = companies.find(
    (c) => c.id !== ownId && c.name.toLowerCase() === name.toLowerCase()
  );
  if (match) return `A ${type} company named "${match.name}" already exists.`;
}
