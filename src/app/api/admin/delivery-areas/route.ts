import { NextResponse } from "next/server";
import { db } from "@/db";
import { deliveryAreas } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { deliveryAreaInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const areas = await db
    .select()
    .from(deliveryAreas)
    .orderBy(asc(deliveryAreas.commune));

  return NextResponse.json({ deliveryAreas: areas });
}

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = deliveryAreaInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Données de zone de livraison invalides.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const existing = await db
      .select({ id: deliveryAreas.id })
      .from(deliveryAreas)
      .where(eq(deliveryAreas.commune, input.commune))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Cette commune d’Alger est déjà enregistrée." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(deliveryAreas)
      .values({
        wilaya: "Alger",
        commune: input.commune,
        deliveryFeeDzd: input.deliveryFeeDzd,
        estimatedMinutes: input.estimatedMinutes,
        minOrderDzd: input.minOrderDzd,
        isActive: input.isActive,
      })
      .returning();

    return NextResponse.json({ deliveryArea: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/delivery-areas] Error:", error);
    return NextResponse.json(
      { error: "Impossible d’ajouter la commune." },
      { status: 500 }
    );
  }
}
