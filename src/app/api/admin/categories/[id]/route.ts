import { NextResponse } from "next/server";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { categoryInputSchema } from "@/lib/validation";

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
    const categoryId = Number(id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return NextResponse.json({ error: "ID invalide." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, categoryId))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Catégorie introuvable." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const merged = {
      name: body.name ?? existing.name,
      description:
        body.description !== undefined
          ? body.description
          : existing.description,
      imageUrl:
        body.imageUrl !== undefined ? body.imageUrl : existing.imageUrl,
      displayOrder:
        body.displayOrder !== undefined
          ? body.displayOrder
          : existing.displayOrder,
      isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
    };

    const parsed = categoryInputSchema.safeParse(merged);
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

    const [updated] = await db
      .update(categories)
      .set({
        name: parsed.data.name,
        description: parsed.data.description,
        imageUrl: parsed.data.imageUrl,
        displayOrder: parsed.data.displayOrder,
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, categoryId))
      .returning();

    return NextResponse.json({ category: updated });
  } catch (error) {
    console.error("[PATCH /api/admin/categories/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la modification de la catégorie." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const categoryId = Number(id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return NextResponse.json({ error: "ID invalide." }, { status: 400 });
    }

    const url = new URL(request.url);
    const reassignParam = url.searchParams.get("reassignTo");
    const reassignId =
      reassignParam && Number(reassignParam) > 0
        ? Number(reassignParam)
        : null;

    const result = await db.transaction(async (tx) => {
      const affected = await tx
        .update(products)
        .set({ categoryId: reassignId, updatedAt: new Date() })
        .where(eq(products.categoryId, categoryId))
        .returning({ id: products.id });

      const [deleted] = await tx
        .delete(categories)
        .where(eq(categories.id, categoryId))
        .returning({ id: categories.id });

      return {
        deleted: Boolean(deleted),
        preservedProductsCount: affected.length,
      };
    });

    if (!result.deleted) {
      return NextResponse.json(
        { error: "Catégorie introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      preservedProductsCount: result.preservedProductsCount,
    });
  } catch (error) {
    console.error("[DELETE /api/admin/categories/[id]] Error:", error);
    return NextResponse.json(
      { error: "Impossible de supprimer la catégorie." },
      { status: 500 }
    );
  }
}
