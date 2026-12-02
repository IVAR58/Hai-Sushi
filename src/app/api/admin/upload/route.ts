import { NextResponse } from "next/server";
import { db } from "@/db";
import { uploadedMedia } from "@/db/schema";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { sanitizeText, validateUploadedFileBuffer } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Veuillez sélectionner une image." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const check = validateUploadedFileBuffer(buffer, file.type, {
      allowPdf: false,
      maxBytes: 4 * 1024 * 1024,
    });

    if (!check.valid) {
      return NextResponse.json(
        { error: check.error || "Image invalide." },
        { status: 400 }
      );
    }

    const safeName =
      sanitizeText(file.name).replace(/[^a-zA-Z0-9._-]/g, "_") || "image.jpg";

    const [inserted] = await db
      .insert(uploadedMedia)
      .values({
        fileName: safeName.slice(0, 200),
        mimeType: file.type,
        fileSizeBytes: buffer.length,
        fileDataBase64: buffer.toString("base64"),
      })
      .returning({ id: uploadedMedia.id });

    return NextResponse.json({
      url: `/api/media/${inserted.id}`,
      mediaId: inserted.id,
    });
  } catch (error) {
    console.error("[POST /api/admin/upload] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors du téléversement de l’image." },
      { status: 500 }
    );
  }
}
