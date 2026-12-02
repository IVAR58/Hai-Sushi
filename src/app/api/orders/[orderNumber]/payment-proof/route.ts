import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, paymentProofs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeText, validateUploadedFileBuffer } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`upload-proof:${ip}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Trop de tentatives. Réessayez dans ${rl.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    const { orderNumber } = await context.params;
    const code = orderNumber.trim().toUpperCase();

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, code))
      .limit(1);

    if (!order) {
      return NextResponse.json(
        { error: "Commande introuvable." },
        { status: 404 }
      );
    }

    if (order.paymentMethod !== "baridimob") {
      return NextResponse.json(
        { error: "Cette commande n’utilise pas le paiement BaridiMob." },
        { status: 400 }
      );
    }

    if (order.orderStatus === "Annulée") {
      return NextResponse.json(
        { error: "Impossible d’envoyer un reçu pour une commande annulée." },
        { status: 400 }
      );
    }

    if (order.paymentStatus === "Payée") {
      return NextResponse.json(
        { error: "Le paiement de cette commande a déjà été vérifié." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const customerPhone = String(formData.get("phone") || "").replace(
      /[\s.-]/g,
      ""
    );
    if (customerPhone && customerPhone !== order.customerPhone) {
      return NextResponse.json(
        { error: "Numéro de téléphone non correspondant." },
        { status: 403 }
      );
    }

    const file = formData.get("receipt");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Veuillez sélectionner une image ou un reçu PDF." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateUploadedFileBuffer(buffer, file.type, {
      allowPdf: true,
      maxBytes: 5 * 1024 * 1024,
    });

    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error || "Fichier invalide." },
        { status: 400 }
      );
    }

    const transactionReference = sanitizeText(
      String(formData.get("transactionReference") || "")
    ).slice(0, 120);
    const senderInfo = sanitizeText(
      String(formData.get("senderInfo") || "")
    ).slice(0, 120);
    const safeFileName =
      sanitizeText(file.name).replace(/[^a-zA-Z0-9._-]/g, "_") ||
      "recu_baridimob";

    await db.transaction(async (tx) => {
      await tx.insert(paymentProofs).values({
        orderId: order.id,
        fileName: safeFileName.slice(0, 200),
        mimeType: file.type,
        fileSizeBytes: buffer.length,
        fileDataBase64: buffer.toString("base64"),
        transactionReference: transactionReference || null,
        senderInfo: senderInfo || null,
        verificationStatus: "pending",
      });

      // Never mark as paid automatically — always set to awaiting verification
      await tx
        .update(orders)
        .set({
          paymentStatus: "En attente de vérification",
          orderStatus:
            order.orderStatus === "En attente de paiement" ||
            order.orderStatus === "Nouvelle commande"
              ? "Paiement à vérifier"
              : order.orderStatus,
          scheduledCleanupAt: null,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));
    });

    return NextResponse.json({
      success: true,
      paymentStatus: "En attente de vérification",
      orderStatus: "Paiement à vérifier",
    });
  } catch (error) {
    console.error("[POST /api/orders/[orderNumber]/payment-proof] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l’envoi du justificatif." },
      { status: 500 }
    );
  }
}
