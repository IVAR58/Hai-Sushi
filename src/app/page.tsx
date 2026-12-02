import React from "react";
import { db } from "@/db";
import { categories, deliveryAreas, products } from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getAllSettings } from "@/lib/settings-service";
import { StorefrontClient } from "@/components/storefront/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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

  return (
    <StorefrontClient
      initialCategories={activeCategories}
      initialProducts={activeProducts}
      initialDeliveryAreas={activeAreas}
      initialSettings={{
        website: allSettings.website,
        payment: allSettings.payment,
        delivery: allSettings.delivery,
      }}
    />
  );
}
