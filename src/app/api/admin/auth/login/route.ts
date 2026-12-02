import { NextResponse } from "next/server";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { adminLoginSchema } from "@/lib/validation";
import {
  createAdminSession,
  setAdminSessionCookie,
  verifyPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`admin-login:${ip}`, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Trop de tentatives de connexion. Réessayez dans ${rl.retryAfterSeconds} secondes.`,
        },
        { status: 429 }
      );
    }

    await ensureSeeded();

    const body = await request.json();
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Identifiant ou mot de passe invalide." },
        { status: 400 }
      );
    }

    const identifier = parsed.data.identifier.trim();
    const [admin] = await db
      .select()
      .from(admins)
      .where(or(eq(admins.username, identifier), eq(admins.email, identifier)))
      .limit(1);

    if (!admin) {
      return NextResponse.json(
        { error: "Identifiants incorrects." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, admin.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Identifiants incorrects." },
        { status: 401 }
      );
    }

    const userAgent = request.headers.get("user-agent") || undefined;
    const { rawToken, expiresAt } = await createAdminSession(
      admin.id,
      ip,
      userAgent
    );
    await setAdminSessionCookie(rawToken, expiresAt);

    return NextResponse.json({
      admin: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        role: admin.role,
        expiresAt: expiresAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("[POST /api/admin/auth/login] Error:", error);
    return NextResponse.json(
      { error: "Erreur interne lors de l’authentification." },
      { status: 500 }
    );
  }
}
