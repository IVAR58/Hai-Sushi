import { NextResponse } from "next/server";
import { db } from "@/db";
import { deliveryAreas } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { deliveryAreaInputSchema } from "@/lib/validation";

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
    const areaId = Number(id);
    if (!Number.isInteger(areaId) || areaId <= 0) {
      return NextResponse.json({ error: "ID invalide." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(deliveryAreas)
      .where(eq(deliveryAreas.id, areaId))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Commune introuvable." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const merged = {
      commune: body.commune ?? existing.commune,
      deliveryFeeDzd:
        body.deliveryFeeDzd !== undefined
          ? body.deliveryFeeDzd
          : existing.deliveryFeeDzd,
      estimatedMinutes: body.estimatedMinutes ?? existing.estimatedMinutes,
      minOrderDzd:
        body.minOrderDzd !== undefined
          ? body.minOrderDzd
          : existing.minOrderDzd,
      isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
    };

    const parsed = deliveryAreaInputSchema.safeParse(merged);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(deliveryAreas)
      .set({
        commune: parsed.data.commune,
        deliveryFeeDzd: parsed.data.deliveryFeeDzd,
        estimatedMinutes: parsed.data.estimatedMinutes,
        minOrderDzd: parsed.data.minOrderDzd,
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
      })
      .where(eq(deliveryAreas.id, areaId))
      .returning();

    return NextResponse.json({ deliveryArea: updated });
  } catch (error) {
    console.error("[PATCH /api/admin/delivery-areas/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de la commune." },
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

  const { id } = await context.params;
  const areaId = Number(id);
  if (!Number.isInteger(areaId) || areaId <= 0) {
    return NextResponse.json({ error: "ID invalide." }, { status: 400 });
  }

  await db.delete(deliveryAreas).where(eq(deliveryAreas.id, areaId));
  return NextResponse.json({ success: true });
}
