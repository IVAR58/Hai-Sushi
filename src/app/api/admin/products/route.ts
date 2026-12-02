import { NextResponse } from "next/server";
import { db } from "@/db";
import { products } from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { productInputSchema } from "@/lib/validation";
import { slugify } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const allProducts = await db
    .select()
    .from(products)
    .orderBy(desc(products.createdAt), asc(products.id));

  return NextResponse.json({ products: allProducts });
}

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = productInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Données du produit invalides.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    let baseSlug = slugify(input.name) || "produit";
    const existingSlug = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, baseSlug))
      .limit(1);

    if (existingSlug.length > 0) {
      baseSlug = `${baseSlug}-${Date.now().toString().slice(-5)}`;
    }

    const [created] = await db
      .insert(products)
      .values({
        name: input.name,
        slug: baseSlug,
        categoryId: input.categoryId ?? null,
        description: input.description,
        ingredients: input.ingredients ?? null,
        pieceCount: input.pieceCount ?? null,
        priceDzd: input.priceDzd,
        promoPriceDzd: input.promoPriceDzd ?? null,
        imageUrl: input.imageUrl,
        isAvailable: input.isAvailable,
        isActive: input.isActive,
        isFeatured: input.isFeatured,
        isBestseller: input.isBestseller,
      })
      .returning();

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/products] Error:", error);
    return NextResponse.json(
      { error: "Impossible de créer le produit." },
      { status: 500 }
    );
  }
}
