import { NextResponse } from "next/server";
import { db } from "@/db";
import { categories, deliveryAreas, products } from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getAllSettings } from "@/lib/settings-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();

    const [activeCategories, activeProducts, activeAreas, allSettings] =
      await Promise.all([
        db
          .select()
          .from(categories)
          .where(eq(categories.isActive, true))
          .orderBy(asc(categories.displayOrder), asc(categories.id)),
        db
          .select()
          .from(products)
          .where(eq(products.isActive, true))
          .orderBy(
            desc(products.isBestseller),
            desc(products.isFeatured),
            asc(products.id)
          ),
        db
          .select()
          .from(deliveryAreas)
          .where(eq(deliveryAreas.isActive, true))
          .orderBy(asc(deliveryAreas.commune)),
        getAllSettings(),
      ]);

    return NextResponse.json({
      categories: activeCategories,
      products: activeProducts,
      deliveryAreas: activeAreas,
      settings: {
        website: allSettings.website,
        payment: allSettings.payment,
        delivery: allSettings.delivery,
      },
    });
  } catch (error) {
    console.error("[GET /api/storefront] Error:", error);
    return NextResponse.json(
      { error: "Impossible de charger les données du menu." },
      { status: 500 }
    );
  }
}
