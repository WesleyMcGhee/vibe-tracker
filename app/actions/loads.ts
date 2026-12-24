"use server";

import type { CompanyType } from "@/app/actions/companies";
import { duplicateError } from "@/lib/companies";
import { parseDate, text } from "@/lib/form-data";
import { parseLoadStatus } from "@/lib/loads";
import { parseCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { US_STATES } from "@/lib/us-states";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

type CompanyRef = { connect: { id: string } } | { create: { name: string; type: CompanyType } };

interface CurrentLoad {
  lumberCompanyId: string;
  haulingCompanyId: string | null;
  lumberPayPeriodId: string | null;
}

/**
 * Reads one role's company: an existing id, or the name of one to create with the load.
 * `ref` is null when the form names neither.
 */
async function readCompany(
  formData: FormData,
  type: CompanyType,
  currentId: string | null | undefined
): Promise<{ error: string } | { ref: CompanyRef | null }> {
  const newNameKey = type === "lumber" ? "newLumberCompanyName" : "newHaulingCompanyName";
  if (formData.has(newNameKey)) {
    const name = text(formData, newNameKey);
    if (!name) return { error: `Enter a name for the new ${type} company.` };
    const duplicate = await duplicateError(type, name);
    if (duplicate) return { error: duplicate };
    return { ref: { create: { name, type } } };
  }

  const id = text(formData, `${type}CompanyId`);
  if (!id) return { ref: null };

  const [company, error] = await tryCatch(prisma.company.findUnique({ where: { id } }));
  if (error) return { error: `Could not check the ${type} company.` };
  if (!company || company.type !== type) {
    return { error: `That ${type} company was not found. Choose another one.` };
  }
  if (company.archivedAt && id !== currentId) {
    return { error: `"${company.name}" is archived. Unarchive it or choose another company.` };
  }
  return { ref: { connect: { id } } };
}

/** Validates the load form for both create and update; `current` is the load being edited. */
async function readLoad(formData: FormData, current?: CurrentLoad) {
  const loadReference = text(formData, "loadReference");
  const originCity = text(formData, "originCity");
  const originState = text(formData, "originState");
  const destinationCity = text(formData, "destinationCity");
  const destinationState = text(formData, "destinationState");
  const shipDate = parseDate(text(formData, "shipDate"));
  const status = parseLoadStatus(text(formData, "status"));
  const payCents = parseCents(text(formData, "pay"));

  if (!loadReference) return { error: "Enter a load reference." };
  if (!originCity) return { error: "Enter the origin city." };
  if (!US_STATES.includes(originState)) return { error: "Choose the origin state." };
  if (!destinationCity) return { error: "Enter the destination city." };
  if (!US_STATES.includes(destinationState)) return { error: "Choose the destination state." };
  if (!shipDate) return { error: "Enter a valid ship date." };
  if (!status) return { error: "Choose a status." };
  if (payCents === null) {
    return { error: "Enter the pay as an amount up to $1,000,000.00, such as 1,250.50." };
  }

  const lumber = await readCompany(formData, "lumber", current?.lumberCompanyId);
  if ("error" in lumber) return lumber;
  if (!lumber.ref) return { error: "Choose a lumber company." };

  const hauling = await readCompany(formData, "hauling", current?.haulingCompanyId);
  if ("error" in hauling) return hauling;
  if ((status === "assigned" || status === "completed") && !hauling.ref) {
    return { error: "Choose a hauling company, or change the status to Open." };
  }
  if (status === "open" && hauling.ref) {
    return { error: "An open load has no hauling company. Remove it or change the status." };
  }

  const payPeriodId = text(formData, "lumberPayPeriodId") || null;
  if (payPeriodId) {
    const [period, error] = await tryCatch(
      prisma.lumberPayPeriod.findUnique({ where: { id: payPeriodId } })
    );
    if (error) return { error: "Could not check the pay period." };
    if (!period) return { error: "That pay period was not found. Choose another one." };
    if (period.status === "closed" && payPeriodId !== current?.lumberPayPeriodId) {
      return { error: `"${period.label}" is closed. Reopen it or choose another pay period.` };
    }
  }

  return {
    fields: {
      loadReference,
      originCity,
      originState,
      destinationCity,
      destinationState,
      shipDate,
      status,
      payCents,
      notes: text(formData, "notes") || null,
    },
    lumberCompany: lumber.ref,
    haulingCompany: hauling.ref,
    payPeriodId,
  };
}

function revalidate() {
  revalidatePath("/loads");
  revalidatePath("/companies");
}

export async function createLoad(formData: FormData): Promise<string | undefined> {
  const load = await readLoad(formData);
  if ("error" in load) return load.error;

  // One nested write: if it fails, no new company is left behind.
  const [_, error] = await tryCatch(
    prisma.lumberLoad.create({
      data: {
        ...load.fields,
        lumberCompany: load.lumberCompany,
        haulingCompany: load.haulingCompany ?? undefined,
        lumberPayPeriod: load.payPeriodId ? { connect: { id: load.payPeriodId } } : undefined,
      },
    })
  );
  if (error) return "Could not create the load.";

  revalidate();
}

export async function updateLoad(id: string, formData: FormData): Promise<string | undefined> {
  const [current, findError] = await tryCatch(prisma.lumberLoad.findUnique({ where: { id } }));
  if (findError || !current) return "Load not found.";

  const load = await readLoad(formData, current);
  if ("error" in load) return load.error;

  const [_, error] = await tryCatch(
    prisma.lumberLoad.update({
      where: { id },
      data: {
        ...load.fields,
        lumberCompany: load.lumberCompany,
        haulingCompany: load.haulingCompany ?? { disconnect: true },
        lumberPayPeriod: load.payPeriodId
          ? { connect: { id: load.payPeriodId } }
          : { disconnect: true },
      },
    })
  );
  if (error) return "Could not update the load.";

  revalidate();
}

export async function deleteLoad(id: string): Promise<string | undefined> {
  const [_, error] = await tryCatch(prisma.lumberLoad.delete({ where: { id } }));
  if (error) return "Could not delete the load.";

  revalidate();
}
