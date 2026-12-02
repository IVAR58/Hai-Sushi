import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  deliveryAreas,
  orderItems,
  orders,
  paymentProofs,
  products,
} from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getAllSettings } from "@/lib/settings-service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  checkoutOrderSchema,
  sanitizeText,
  validateUploadedFileBuffer,
} from "@/lib/validation";
import {
  formatDzd,
  generateOrderNumber,
  OrderStatus,
  PaymentStatus,
} from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`create-order:${ip}`, 15, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Trop de tentatives. Veuillez patienter ${rl.retryAfterSeconds} secondes.`,
        },
        { status: 429 }
      );
    }

    await ensureSeeded();

    const contentType = request.headers.get("content-type") || "";
    let rawPayload: unknown;
    let receiptFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const orderJson = formData.get("order");
      if (typeof orderJson !== "string") {
        return NextResponse.json(
          { error: "Données de commande manquantes." },
          { status: 400 }
        );
      }
      rawPayload = JSON.parse(orderJson);
      const uploaded = formData.get("receipt");
      if (uploaded instanceof File && uploaded.size > 0) {
        receiptFile = uploaded;
      }
    } else {
      rawPayload = await request.json();
    }

    const parsed = checkoutOrderSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message || "Données de commande invalides.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const allSettings = await getAllSettings();

    // Verify payment method availability
    if (
      input.paymentMethod === "baridimob" &&
      !allSettings.payment.baridimobEnabled
    ) {
      return NextResponse.json(
        { error: "Le paiement BaridiMob est momentanément indisponible." },
        { status: 400 }
      );
    }
    if (
      input.paymentMethod === "cash_on_delivery" &&
      !allSettings.payment.cashEnabled
    ) {
      return NextResponse.json(
        { error: "Le paiement à la livraison est momentanément indisponible." },
        { status: 400 }
      );
    }

    // Verify delivery area strictly in Wilaya d'Alger and active
    const [area] = await db
      .select()
      .from(deliveryAreas)
      .where(
        and(
          eq(deliveryAreas.commune, input.commune),
          eq(deliveryAreas.isActive, true)
        )
      )
      .limit(1);

    if (!area || area.wilaya.toLowerCase() !== "alger") {
      return NextResponse.json(
        {
          error:
            "Désolé, la livraison n’est pas disponible pour cette commune. Nous livrons uniquement dans les communes éligibles de la wilaya d’Alger.",
        },
        { status: 400 }
      );
    }

    // Consolidate duplicate product IDs safely
    const consolidatedMap = new Map<number, number>();
    for (const item of input.items) {
      consolidatedMap.set(
        item.productId,
        (consolidatedMap.get(item.productId) ?? 0) + item.quantity
      );
    }
    const productIds = Array.from(consolidatedMap.keys());

    const dbProducts = await db
      .select()
      .from(products)
      .where(inArray(products.id, productIds));

    if (dbProducts.length !== productIds.length) {
      return NextResponse.json(
        {
          error:
            "Certains produits de votre panier n’existent plus. Veuillez actualiser le menu.",
        },
        { status: 400 }
      );
    }

    let subtotalDzd = 0;
    const computedItems: Array<{
      productId: number;
      productName: string;
      unitPriceDzd: number;
      quantity: number;
      lineTotalDzd: number;
      pieceCount: number | null;
    }> = [];

    for (const prod of dbProducts) {
      if (!prod.isActive || !prod.isAvailable) {
        return NextResponse.json(
          {
            error: `Le produit « ${prod.name} » est actuellement indisponible.`,
          },
          { status: 400 }
        );
      }

      const quantity = consolidatedMap.get(prod.id) ?? 0;
      if (quantity < 1 || quantity > 50) {
        return NextResponse.json(
          { error: `Quantité invalide pour « ${prod.name} ».` },
          { status: 400 }
        );
      }

      const effectivePrice =
        prod.promoPriceDzd != null && prod.promoPriceDzd < prod.priceDzd
          ? prod.promoPriceDzd
          : prod.priceDzd;

      const lineTotal = effectivePrice * quantity;
      subtotalDzd += lineTotal;

      computedItems.push({
        productId: prod.id,
        productName: prod.name,
        unitPriceDzd: effectivePrice,
        quantity,
        lineTotalDzd: lineTotal,
        pieceCount: prod.pieceCount,
      });
    }

    const requiredMinimum = Math.max(
      allSettings.delivery.globalMinOrderDzd,
      area.minOrderDzd
    );

    if (subtotalDzd < requiredMinimum) {
      return NextResponse.json(
        {
          error: `Le montant minimum de commande pour ${area.commune} est de ${formatDzd(
            requiredMinimum
          )} (hors livraison).`,
        },
        { status: 400 }
      );
    }

    const freeThreshold = allSettings.delivery.freeDeliveryThresholdDzd;
    const deliveryFeeDzd =
      freeThreshold > 0 && subtotalDzd >= freeThreshold
        ? 0
        : area.deliveryFeeDzd;

    const totalDzd = subtotalDzd + deliveryFeeDzd;

    // Validate BaridiMob receipt if supplied during checkout
    let validatedReceipt: {
      fileName: string;
      mimeType: string;
      fileSizeBytes: number;
      fileDataBase64: string;
    } | null = null;

    if (input.paymentMethod === "baridimob") {
      if (!receiptFile) {
        return NextResponse.json(
          {
            error:
              "Veuillez téléverser la capture d’écran ou le reçu de votre paiement BaridiMob avant de confirmer la commande.",
          },
          { status: 400 }
        );
      }

      const arrayBuf = await receiptFile.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const fileCheck = validateUploadedFileBuffer(buffer, receiptFile.type, {
        allowPdf: true,
        maxBytes: 5 * 1024 * 1024,
      });

      if (!fileCheck.valid) {
        return NextResponse.json(
          { error: fileCheck.error || "Justificatif de paiement invalide." },
          { status: 400 }
        );
      }

      const safeFileName =
        sanitizeText(receiptFile.name).replace(/[^a-zA-Z0-9._-]/g, "_") ||
        "recu_baridimob";

      validatedReceipt = {
        fileName: safeFileName.slice(0, 200),
        mimeType: receiptFile.type,
        fileSizeBytes: buffer.length,
        fileDataBase64: buffer.toString("base64"),
      };
    }

    // Never automatically mark an uploaded receipt as paid!
    const paymentStatus: PaymentStatus =
      input.paymentMethod === "baridimob"
        ? "En attente de vérification"
        : "Paiement à la livraison";

    const orderStatus: OrderStatus =
      input.paymentMethod === "baridimob"
        ? validatedReceipt
          ? "Paiement à vérifier"
          : "En attente de paiement"
        : "Nouvelle commande";

    const orderNumber = generateOrderNumber();

    const createdOrder = await db.transaction(async (tx) => {
      const [insertedOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          wilaya: "Alger",
          commune: area.commune,
          addressDetail: input.addressDetail,
          deliveryInstructions: input.deliveryInstructions || null,
          subtotalDzd,
          deliveryFeeDzd,
          totalDzd,
          paymentMethod: input.paymentMethod,
          paymentStatus,
          orderStatus,
          scheduledCleanupAt: null,
        })
        .returning();

      await tx.insert(orderItems).values(
        computedItems.map((it) => ({
          orderId: insertedOrder.id,
          productId: it.productId,
          productName: it.productName,
          unitPriceDzd: it.unitPriceDzd,
          quantity: it.quantity,
          lineTotalDzd: it.lineTotalDzd,
          pieceCount: it.pieceCount,
        }))
      );

      if (validatedReceipt) {
        await tx.insert(paymentProofs).values({
          orderId: insertedOrder.id,
          fileName: validatedReceipt.fileName,
          mimeType: validatedReceipt.mimeType,
          fileSizeBytes: validatedReceipt.fileSizeBytes,
          fileDataBase64: validatedReceipt.fileDataBase64,
          transactionReference: input.transactionReference || null,
          senderInfo: input.senderInfo || null,
          verificationStatus: "pending",
        });
      }

      return insertedOrder;
    });

    return NextResponse.json(
      {
        order: {
          orderNumber: createdOrder.orderNumber,
          customerName: createdOrder.customerName,
          customerPhone: createdOrder.customerPhone,
          wilaya: createdOrder.wilaya,
          commune: createdOrder.commune,
          addressDetail: createdOrder.addressDetail,
          subtotalDzd: createdOrder.subtotalDzd,
          deliveryFeeDzd: createdOrder.deliveryFeeDzd,
          totalDzd: createdOrder.totalDzd,
          paymentMethod: createdOrder.paymentMethod,
          paymentStatus: createdOrder.paymentStatus,
          orderStatus: createdOrder.orderStatus,
          createdAt: createdOrder.createdAt,
          items: computedItems,
          estimatedMinutes: area.estimatedMinutes,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/orders] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l’enregistrement de votre commande." },
      { status: 500 }
    );
  }
}
