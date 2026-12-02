import { NextResponse } from "next/server";
import { db } from "@/db";
import { uploadedMedia } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const mediaId = Number(id);
  if (!Number.isInteger(mediaId) || mediaId <= 0) {
    return new NextResponse("Identifiant invalide", { status: 400 });
  }

  const [record] = await db
    .select()
    .from(uploadedMedia)
    .where(eq(uploadedMedia.id, mediaId))
    .limit(1);

  if (!record) {
    return new NextResponse("Média introuvable", { status: 404 });
  }

  const buffer = Buffer.from(record.fileDataBase64, "base64");
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": record.mimeType,
      "Content-Length": String(buffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
