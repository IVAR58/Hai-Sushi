import { NextResponse } from "next/server";
import { db } from "@/db";
import { paymentProofs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 401 });
  }

  const { id } = await context.params;
  const proofId = Number(id);
  if (!Number.isInteger(proofId) || proofId <= 0) {
    return new NextResponse("ID invalide", { status: 400 });
  }

  const [proof] = await db
    .select()
    .from(paymentProofs)
    .where(eq(paymentProofs.id, proofId))
    .limit(1);

  if (!proof) {
    return new NextResponse("Justificatif introuvable", { status: 404 });
  }

  const buffer = Buffer.from(proof.fileDataBase64, "base64");
  const safeName = proof.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": proof.mimeType,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
