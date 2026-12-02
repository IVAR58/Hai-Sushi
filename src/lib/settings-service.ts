import { db } from "@/db";
import { settings } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  AllSettings,
  DEFAULT_SETTINGS,
  DeliveryGlobalSettings,
  PaymentSettings,
  RetentionSettings,
  WebsiteSettings,
} from "./constants";

export async function getAllSettings(): Promise<AllSettings> {
  const rows = await db.select().from(settings);
  const map = new Map<string, unknown>();
  for (const row of rows) {
    map.set(row.key, row.value);
  }

  return {
    website: {
      ...DEFAULT_SETTINGS.website,
      ...((map.get("website") as Partial<WebsiteSettings>) ?? {}),
    },
    payment: {
      ...DEFAULT_SETTINGS.payment,
      ...((map.get("payment") as Partial<PaymentSettings>) ?? {}),
    },
    delivery: {
      ...DEFAULT_SETTINGS.delivery,
      ...((map.get("delivery") as Partial<DeliveryGlobalSettings>) ?? {}),
    },
    retention: {
      ...DEFAULT_SETTINGS.retention,
      ...((map.get("retention") as Partial<RetentionSettings>) ?? {}),
    },
  };
}

export async function upsertSettingSection<K extends keyof AllSettings>(
  section: K,
  value: AllSettings[K]
): Promise<AllSettings[K]> {
  const existing = await db
    .select()
    .from(settings)
    .where(eq(settings.key, section))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(settings)
      .set({ value, updatedAt: new Date() })
      .where(eq(settings.key, section));
  } else {
    await db.insert(settings).values({
      key: section,
      value,
      updatedAt: new Date(),
    });
  }

  return value;
}
