import { prisma } from "@/lib/prisma";

export const SETTING_KEYS = ["businessName", "businessAddress", "businessPhone", "businessEmail"] as const;

export type Settings = Partial<Record<(typeof SETTING_KEYS)[number], string>>;

/** Throws when the read fails, so a form never shows blanks that a save would then store. */
export async function getSettings(): Promise<Settings> {
  const settings = await prisma.setting.findMany();
  return Object.fromEntries(settings.map(({ key, value }) => [key, value]));
}
