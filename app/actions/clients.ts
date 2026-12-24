"use server";

import { parseNumber, text } from "@/lib/form-data";
import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

function readClient(formData: FormData) {
  const name = text(formData, "name");
  const rate = parseNumber(text(formData, "rate"));

  if (!name) return { error: "Enter a client name." };
  if (rate === null || rate < 0) return { error: "Enter the rate per rider as an amount, such as 7.25." };
  return { fields: { name, rate } };
}

export async function createClient(formData: FormData): Promise<string | undefined> {
  const input = readClient(formData);
  if ("error" in input) return input.error;

  const [client, error] = await tryCatch(prisma.client.create({ data: input.fields }));
  if (error) return "Could not create the client.";

  revalidatePath("/clients");
  redirect(`/clients/${client.id}`);
}

export async function updateClient(id: string, formData: FormData): Promise<string | undefined> {
  const input = readClient(formData);
  if ("error" in input) return input.error;

  const [_, error] = await tryCatch(prisma.client.update({ where: { id }, data: input.fields }));
  if (error) return "Could not update the client.";

  revalidatePath(`/clients/${id}`);
  revalidatePath("/clients");
}

export async function deleteClient(id: string): Promise<string | undefined> {
  const [_, error] = await tryCatch(prisma.client.delete({ where: { id } }));
  if (error) return "Could not delete the client.";

  revalidatePath("/clients");
  redirect("/clients");
}
