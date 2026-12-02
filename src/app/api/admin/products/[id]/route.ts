import { NextResponse } from "next/server";
import { db } from "@/db";
import { products } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { productInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const productId = Number(id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json({ error: "ID invalide." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Produit introuvable." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const merged = {
      name: body.name ?? existing.name,
      categoryId:
        body.categoryId !== undefined ? body.categoryId : existing.categoryId,
      description: body.description ?? existing.description,
      ingredients:
        body.ingredients !== undefined
          ? body.ingredients
          : existing.ingredients,
      pieceCount:
        body.pieceCount !== undefined ? body.pieceCount : existing.pieceCount,
      priceDzd: body.priceDzd !== undefined ? body.priceDzd : existing.priceDzd,
      promoPriceDzd:
        body.promoPriceDzd !== undefined
          ? body.promoPriceDzd
          : existing.promoPriceDzd,
      imageUrl: body.imageUrl ?? existing.imageUrl,
      isAvailable:
        body.isAvailable !== undefined
          ? body.isAvailable
          : existing.isAvailable,
      isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
      isFeatured:
        body.isFeatured !== undefined ? body.isFeatured : existing.isFeatured,
      isBestseller:
        body.isBestseller !== undefined
          ? body.isBestseller
          : existing.isBestseller,
    };

    const parsed = productInputSchema.safeParse(merged);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Données du produit invalides.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const [updated] = await db
      .update(products)
      .set({
        name: data.name,
        categoryId: data.categoryId ?? null,
        description: data.description,
        ingredients: data.ingredients ?? null,
        pieceCount: data.pieceCount ?? null,
        priceDzd: data.priceDzd,
        promoPriceDzd: data.promoPriceDzd ?? null,
        imageUrl: data.imageUrl,
        isAvailable: data.isAvailable,
        isActive: data.isActive,
        isFeatured: data.isFeatured,
        isBestseller: data.isBestseller,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId))
      .returning();

    return NextResponse.json({ product: updated });
  } catch (error) {
    console.error("[PATCH /api/admin/products/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la modification du produit." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const productId = Number(id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json({ error: "ID invalide." }, { status: 400 });
    }

    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, productId))
      .returning({ id: products.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Produit introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/products/[id]] Error:", error);
    return NextResponse.json(
      { error: "Impossible de supprimer le produit." },
      { status: 500 }
    );
  }
}
