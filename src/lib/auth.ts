import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { db } from "@/db";
import { admins, adminSessions } from "@/db/schema";
import { and, eq, gt, lt, ne } from "drizzle-orm";

export const ADMIN_SESSION_COOKIE = "hai_admin_session";
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 hours

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, 12);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export async function createAdminSession(
  adminId: number,
  ipAddress?: string,
  userAgent?: string
): Promise<{ rawToken: string; expiresAt: Date }> {
  // Opportunistically clean expired sessions
  await db
    .delete(adminSessions)
    .where(lt(adminSessions.expiresAt, new Date()))
    .catch(() => undefined);

  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedId = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await db.insert(adminSessions).values({
    id: hashedId,
    adminId,
    expiresAt,
    ipAddress: ipAddress?.slice(0, 80) ?? null,
    userAgent: userAgent?.slice(0, 500) ?? null,
  });

  await db
    .update(admins)
    .set({ lastLoginAt: new Date() })
    .where(eq(admins.id, adminId));

  return { rawToken, expiresAt };
}

export async function setAdminSessionCookie(
  rawToken: string,
  expiresAt: Date
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    path: "/",
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (rawToken) {
    const hashedId = hashSessionToken(rawToken);
    await db
      .delete(adminSessions)
      .where(eq(adminSessions.id, hashedId))
      .catch(() => undefined);
  }
  cookieStore.delete(ADMIN_SESSION_COOKIE);
}

export async function revokeOtherSessions(
  adminId: number,
  currentRawToken?: string
): Promise<void> {
  if (currentRawToken) {
    const currentHash = hashSessionToken(currentRawToken);
    await db
      .delete(adminSessions)
      .where(
        and(
          eq(adminSessions.adminId, adminId),
          ne(adminSessions.id, currentHash)
        )
      );
  } else {
    await db.delete(adminSessions).where(eq(adminSessions.adminId, adminId));
  }
}

export interface AuthenticatedAdmin {
  id: number;
  username: string;
  email: string;
  role: string;
  sessionExpiresAt: Date;
  rawToken: string;
}

export async function getAuthenticatedAdmin(): Promise<AuthenticatedAdmin | null> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (!rawToken || rawToken.length < 32) {
      return null;
    }

    const hashedId = hashSessionToken(rawToken);
    const now = new Date();

    const rows = await db
      .select({
        sessionId: adminSessions.id,
        expiresAt: adminSessions.expiresAt,
        adminId: admins.id,
        username: admins.username,
        email: admins.email,
        role: admins.role,
      })
      .from(adminSessions)
      .innerJoin(admins, eq(adminSessions.adminId, admins.id))
      .where(
        and(eq(adminSessions.id, hashedId), gt(adminSessions.expiresAt, now))
      )
      .limit(1);

    const record = rows[0];
    if (!record) {
      return null;
    }

    return {
      id: record.adminId,
      username: record.username,
      email: record.email,
      role: record.role,
      sessionExpiresAt: record.expiresAt,
      rawToken,
    };
  } catch {
    return null;
  }
}
