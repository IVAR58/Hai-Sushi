import { NextResponse } from "next/server";
import { db } from "@/db";
import { orderItems, orders, paymentProofs } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { orderAdminUpdateSchema } from "@/lib/validation";
import { getAllSettings } from "@/lib/settings-service";
import { computeScheduledCleanupAt } from "@/lib/cleanup";
import { OrderStatus, PaymentStatus } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: "ID invalide." }, { status: 400 });
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) {
    return NextResponse.json(
      { error: "Commande introuvable." },
      { status: 404 }
    );
  }

  const [items, proofs] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)),
    db
      .select({
        id: paymentProofs.id,
        orderId: paymentProofs.orderId,
        fileName: paymentProofs.fileName,
        mimeType: paymentProofs.mimeType,
        fileSizeBytes: paymentProofs.fileSizeBytes,
        transactionReference: paymentProofs.transactionReference,
        senderInfo: paymentProofs.senderInfo,
        verificationStatus: paymentProofs.verificationStatus,
        rejectionReason: paymentProofs.rejectionReason,
        verifiedAt: paymentProofs.verifiedAt,
        uploadedAt: paymentProofs.uploadedAt,
      })
      .from(paymentProofs)
      .where(eq(paymentProofs.orderId, orderId))
      .orderBy(desc(paymentProofs.uploadedAt)),
  ]);

  return NextResponse.json({
    order: {
      ...order,
      items,
      paymentProofs: proofs,
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "ID invalide." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = orderAdminUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Paramètres de mise à jour invalides.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const allSettings = await getAllSettings();
    const now = new Date();

    const updatedOrder = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      if (!existing) {
        return null;
      }

      let nextOrderStatus: OrderStatus =
        (input.orderStatus as OrderStatus | undefined) ??
        (existing.orderStatus as OrderStatus);
      let nextPaymentStatus: PaymentStatus =
        (input.paymentStatus as PaymentStatus | undefined) ??
        (existing.paymentStatus as PaymentStatus);

      let paidConfirmedAt = existing.paidConfirmedAt;
      let deliveredAt = existing.deliveredAt;
      let cancelledAt = existing.cancelledAt;

      if (input.proofAction === "verify") {
        const proofs = await tx
          .select({ id: paymentProofs.id })
          .from(paymentProofs)
          .where(eq(paymentProofs.orderId, orderId))
          .orderBy(desc(paymentProofs.uploadedAt))
          .limit(1);

        if (proofs[0]) {
          await tx
            .update(paymentProofs)
            .set({
              verificationStatus: "verified",
              verifiedByAdminId: admin.id,
              verifiedAt: now,
              rejectionReason: null,
            })
            .where(eq(paymentProofs.id, proofs[0].id));
        }

        nextPaymentStatus = "Payée";
        paidConfirmedAt = now;

        if (
          !input.orderStatus &&
          (existing.orderStatus === "Paiement à vérifier" ||
            existing.orderStatus === "En attente de paiement" ||
            existing.orderStatus === "Nouvelle commande")
        ) {
          nextOrderStatus = "Confirmée";
        }
      } else if (input.proofAction === "reject") {
        const proofs = await tx
          .select({ id: paymentProofs.id })
          .from(paymentProofs)
          .where(eq(paymentProofs.orderId, orderId))
          .orderBy(desc(paymentProofs.uploadedAt))
          .limit(1);

        if (proofs[0]) {
          await tx
            .update(paymentProofs)
            .set({
              verificationStatus: "rejected",
              verifiedByAdminId: admin.id,
              verifiedAt: now,
              rejectionReason:
                input.rejectionReason || "Reçu illisible ou montant non conforme.",
            })
            .where(eq(paymentProofs.id, proofs[0].id));
        }

        nextPaymentStatus = "Paiement rejeté";
        paidConfirmedAt = null;
        if (!input.orderStatus && existing.orderStatus !== "Annulée") {
          nextOrderStatus = "En attente de paiement";
        }
      }

      if (nextPaymentStatus === "Payée" && !paidConfirmedAt) {
        paidConfirmedAt = now;
      } else if (nextPaymentStatus !== "Payée") {
        paidConfirmedAt = null;
      }

      if (nextOrderStatus === "Livrée" && !deliveredAt) {
        deliveredAt = now;
        // If cash on delivery is marked Livrée and admin hasn't explicitly kept unpaid, allow explicit paymentStatus or auto-confirm cash collected if requested
      } else if (nextOrderStatus !== "Livrée") {
        deliveredAt = null;
      }

      if (nextOrderStatus === "Annulée" && !cancelledAt) {
        cancelledAt = now;
      } else if (nextOrderStatus !== "Annulée") {
        cancelledAt = null;
      }

      const scheduledCleanupAt = computeScheduledCleanupAt(
        nextOrderStatus,
        nextPaymentStatus,
        allSettings.retention,
        now
      );

      const [saved] = await tx
        .update(orders)
        .set({
          orderStatus: nextOrderStatus,
          paymentStatus: nextPaymentStatus,
          paidConfirmedAt,
          deliveredAt,
          cancelledAt,
          scheduledCleanupAt,
          adminNotes:
            input.adminNotes !== undefined
              ? input.adminNotes
              : existing.adminNotes,
          updatedAt: now,
        })
        .where(eq(orders.id, orderId))
        .returning();

      return saved;
    });

    if (!updatedOrder) {
      return NextResponse.json(
        { error: "Commande introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json({ order: updatedOrder });
  } catch (error) {
    console.error("[PATCH /api/admin/orders/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de la commande." },
      { status: 500 }
    );
  }
}
