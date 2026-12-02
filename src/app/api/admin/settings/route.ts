import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  getAllSettings,
  upsertSettingSection,
} from "@/lib/settings-service";
import { computeScheduledCleanupAt } from "@/lib/cleanup";
import { z } from "zod";
import { sanitizeText } from "@/lib/validation";

export const dynamic = "force-dynamic";

const websiteSchema = z.object({
  announcementBanner: z.string().max(300).transform(sanitizeText),
  heroEyebrow: z.string().max(140).transform(sanitizeText),
  heroTitle: z.string().min(3).max(220).transform(sanitizeText),
  heroSubtitle: z.string().max(500).transform(sanitizeText),
  heroVideoUrl: z.string().trim().max(1000),
  heroPosterUrl: z.string().trim().max(1000),
  specialOfferBadge: z.string().max(100).transform(sanitizeText),
  specialOfferTitle: z.string().max(220).transform(sanitizeText),
  specialOfferDescription: z.string().max(600).transform(sanitizeText),
  specialOfferCodeNote: z.string().max(300).transform(sanitizeText),
  contactPhone: z.string().min(6).max(60).transform(sanitizeText),
  contactEmail: z.string().max(160).transform(sanitizeText),
  instagramUrl: z.string().trim().max(500),
  openingHoursWeek: z.string().max(160).transform(sanitizeText),
  openingHoursFriday: z.string().max(160).transform(sanitizeText),
  deliveryCoverageNotice: z.string().max(500).transform(sanitizeText),
});

const paymentSchema = z.object({
  baridimobEnabled: z.boolean(),
  cashEnabled: z.boolean(),
  ripNumber: z.string().trim().min(6).max(80).transform(sanitizeText),
  accountHolder: z.string().trim().min(2).max(140).transform(sanitizeText),
  baridimobPhone: z.string().trim().max(60).transform(sanitizeText),
  paymentInstructions: z.string().max(1000).transform(sanitizeText),
});

const deliveryGlobalSchema = z.object({
  defaultDeliveryFeeDzd: z.coerce.number().int().min(0).max(20000),
  freeDeliveryThresholdDzd: z.coerce.number().int().min(0).max(500000),
  globalMinOrderDzd: z.coerce.number().int().min(0).max(200000),
  deliveryBannerText: z.string().max(400).transform(sanitizeText),
  preparationTimeNote: z.string().max(300).transform(sanitizeText),
});

const retentionSchema = z.object({
  autoCleanupEnabled: z.boolean(),
  deliveredPaidRetentionHours: z.coerce.number().min(0).max(87600),
  cancelledRetentionHours: z.coerce.number().min(0).max(87600),
});

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const all = await getAllSettings();
  return NextResponse.json({ settings: all });
}

export async function PUT(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const current = await getAllSettings();

    if (body.website) {
      const parsed = websiteSchema.safeParse({
        ...current.website,
        ...body.website,
      });
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Paramètres du site invalides.",
          },
          { status: 400 }
        );
      }
      await upsertSettingSection("website", parsed.data);
    }

    if (body.payment) {
      const parsed = paymentSchema.safeParse({
        ...current.payment,
        ...body.payment,
      });
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Paramètres de paiement invalides.",
          },
          { status: 400 }
        );
      }
      if (!parsed.data.baridimobEnabled && !parsed.data.cashEnabled) {
        return NextResponse.json(
          { error: "Au moins un mode de paiement doit rester actif." },
          { status: 400 }
        );
      }
      await upsertSettingSection("payment", parsed.data);
    }

    if (body.delivery) {
      const parsed = deliveryGlobalSchema.safeParse({
        ...current.delivery,
        ...body.delivery,
      });
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Paramètres de livraison invalides.",
          },
          { status: 400 }
        );
      }
      await upsertSettingSection("delivery", parsed.data);
    }

    if (body.retention) {
      const parsed = retentionSchema.safeParse({
        ...current.retention,
        ...body.retention,
      });
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Paramètres de rétention invalides.",
          },
          { status: 400 }
        );
      }
      await upsertSettingSection("retention", parsed.data);

      // Update scheduledCleanupAt on existing closed orders to match updated retention
      const closedOrders = await db
        .select()
        .from(orders)
        .where(
          or(
            eq(orders.orderStatus, "Livrée"),
            eq(orders.orderStatus, "Annulée")
          )
        );

      for (const ord of closedOrders) {
        const refDate =
          ord.orderStatus === "Livrée"
            ? ord.deliveredAt ?? ord.updatedAt
            : ord.cancelledAt ?? ord.updatedAt;
        const nextCleanup = computeScheduledCleanupAt(
          ord.orderStatus,
          ord.paymentStatus,
          parsed.data,
          refDate
        );
        await db
          .update(orders)
          .set({ scheduledCleanupAt: nextCleanup })
          .where(eq(orders.id, ord.id));
      }
    }

    const updated = await getAllSettings();
    return NextResponse.json({ settings: updated });
  } catch (error) {
    console.error("[PUT /api/admin/settings] Error:", error);
    return NextResponse.json(
      { error: "Impossible d’enregistrer les paramètres." },
      { status: 500 }
    );
  }
}
