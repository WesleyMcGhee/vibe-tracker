"use server";

import { text } from "@/lib/form-data";
import { prisma } from "@/lib/prisma";
import { SETTING_KEYS } from "@/lib/settings";
import tryCatch from "@/lib/utils/tryCatch";
import { revalidatePath } from "next/cache";

export async function saveSettings(formData: FormData): Promise<string | undefined> {
  const saves = SETTING_KEYS.map((key) => {
    const value = text(formData, key);
    return prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  });
  const [_, error] = await tryCatch(prisma.$transaction(saves));
  if (error) return "Could not save the settings.";

  revalidatePath("/settings");
}
