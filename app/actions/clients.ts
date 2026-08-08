"use server";

import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createClient(formData: FormData) {
  const name = formData.get("name") as string;
  const rate = parseFloat(formData.get("rate") as string);

  if (!name || isNaN(rate)) throw new Error("Invalid client data");

  const [client, error] = await tryCatch(prisma.client.create({ data: { name, rate } }));
  
  if (error) return "error creating client"

  revalidatePath("/clients");
  redirect(`/clients/${client.id}`);
}

export async function updateClient(id: string, formData: FormData) {
  const name = formData.get("name") as string;
  const rate = parseFloat(formData.get("rate") as string);

  if (!name || isNaN(rate)) throw new Error("Invalid client data");

  const [_, error] = await tryCatch(prisma.client.update({ where: { id }, data: { name, rate } }));
  if (error) return "error updating client"

  revalidatePath(`/clients/${id}`);
  revalidatePath("/clients");
}

export async function deleteClient(id: string) {
  const [_, error] = await tryCatch(prisma.client.delete({ where: { id } }))
  if (error) return "error deleting client"
  revalidatePath("/clients");
  redirect("/clients");
}
