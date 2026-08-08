"use server";

import { prisma } from "@/lib/prisma";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

export async function upsertSetting(key: string, value: string) {
  const [_, error] = await tryCatch(prisma.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  }));

  if (error) return "error saving setting";

  revalidatePath("/settings");
}

export async function saveSettings(formData: FormData) {
  const keys = ["businessName", "businessAddress", "businessPhone", "businessEmail"];
  for (const key of keys) {
    const value = (formData.get(key) as string) ?? "";
    const [_, error] = await tryCatch(prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    }));
    if (error) return;
  }
  revalidatePath("/settings");
}

export async function getSettings(): Promise<Record<string, string>> {
  const [settings, error] = await tryCatch(prisma.setting.findMany());
  if (error) return {};
  return Object.fromEntries(settings.map((s: { key: string; value: string }) => [s.key, s.value]));
}
