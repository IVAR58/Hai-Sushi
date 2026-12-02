import { NextResponse } from "next/server";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  getAuthenticatedAdmin,
  hashPassword,
  revokeOtherSessions,
  verifyPassword,
} from "@/lib/auth";
import { changePasswordSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  return NextResponse.json({
    admin: {
      id: admin.id,
      username: admin.username,
      email: admin.email,
      role: admin.role,
      sessionExpiresAt: admin.sessionExpiresAt,
    },
  });
}

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Données de changement de mot de passe invalides.",
        },
        { status: 400 }
      );
    }

    const [dbAdmin] = await db
      .select()
      .from(admins)
      .where(eq(admins.id, admin.id))
      .limit(1);

    if (!dbAdmin) {
      return NextResponse.json(
        { error: "Compte administrateur introuvable." },
        { status: 404 }
      );
    }

    const currentMatches = await verifyPassword(
      parsed.data.currentPassword,
      dbAdmin.passwordHash
    );
    if (!currentMatches) {
      return NextResponse.json(
        { error: "Le mot de passe actuel est incorrect." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await db
      .update(admins)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(admins.id, admin.id));

    await revokeOtherSessions(admin.id, admin.rawToken);

    return NextResponse.json({
      success: true,
      message: "Mot de passe mis à jour avec succès.",
    });
  } catch (error) {
    console.error("[POST /api/admin/auth/password] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du mot de passe." },
      { status: 500 }
    );
  }
}
