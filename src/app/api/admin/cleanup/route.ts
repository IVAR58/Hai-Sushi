import { NextResponse } from "next/server";
import { db } from "@/db";
import { cleanupLogs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { runOrderRetentionCleanup } from "@/lib/cleanup";

export const dynamic = "force-dynamic";

function hasValidCronSecret(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || cronSecret.length < 12) return false;
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${cronSecret}`;
}

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const logs = await db
    .select()
    .from(cleanupLogs)
    .orderBy(desc(cleanupLogs.executedAt))
    .limit(20);

  return NextResponse.json({ logs });
}

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  const isCron = hasValidCronSecret(request);

  if (!admin && !isCron) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const result = await runOrderRetentionCleanup(
      admin ? `admin:${admin.username}` : "cron",
      Boolean(admin) // Admin manual run executes even if auto-toggle was paused
    );

    return NextResponse.json({ result });
  } catch (error) {
    console.error("[POST /api/admin/cleanup] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors du nettoyage des commandes." },
      { status: 500 }
    );
  }
}
