import { NextResponse } from "next/server";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { categoryInputSchema } from "@/lib/validation";
import { slugify } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const [cats, prods] = await Promise.all([
    db
      .select()
      .from(categories)
      .orderBy(asc(categories.displayOrder), asc(categories.id)),
    db.select({ id: products.id, categoryId: products.categoryId }).from(products),
  ]);

  const countMap = new Map<number, number>();
  for (const p of prods) {
    if (p.categoryId != null) {
      countMap.set(p.categoryId, (countMap.get(p.categoryId) ?? 0) + 1);
    }
  }

  return NextResponse.json({
    categories: cats.map((c) => ({
      ...c,
      productCount: countMap.get(c.id) ?? 0,
    })),
  });
}

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = categoryInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Données de catégorie invalides.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    let baseSlug = slugify(input.name) || "categorie";
    const existingSlug = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, baseSlug))
      .limit(1);

    if (existingSlug.length > 0) {
      baseSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const [created] = await db
      .insert(categories)
      .values({
        name: input.name,
        slug: baseSlug,
        description: input.description,
        imageUrl: input.imageUrl,
        displayOrder: input.displayOrder,
        isActive: input.isActive,
      })
      .returning();

    return NextResponse.json({ category: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/categories] Error:", error);
    return NextResponse.json(
      { error: "Impossible de créer la catégorie." },
      { status: 500 }
    );
  }
}
