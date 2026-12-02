import { db } from "@/db";
import {
  archivedOrders,
  cleanupLogs,
  orderItems,
  orders,
  paymentProofs,
} from "@/db/schema";
import { and, eq, isNotNull, lte } from "drizzle-orm";
import { OrderStatus, PaymentStatus, RetentionSettings } from "./constants";
import { getAllSettings } from "./settings-service";

/**
 * Computes `scheduledCleanupAt` strictly according to Section 7 rules:
 * 1. ONLY when orderStatus === 'Livrée' AND paymentStatus === 'Payée'
 *    -> archive & delete operational record after deliveredPaidRetentionHours.
 * 2. ONLY when orderStatus === 'Annulée'
 *    -> delete operational record after cancelledRetentionHours.
 * 3. Pending, awaiting verification, paid-but-not-delivered, preparing, or in-delivery
 *    orders NEVER receive a scheduledCleanupAt (always null).
 */
export function computeScheduledCleanupAt(
  orderStatus: OrderStatus | string,
  paymentStatus: PaymentStatus | string,
  retention: RetentionSettings,
  referenceDate: Date = new Date()
): Date | null {
  if (orderStatus === "Livrée" && paymentStatus === "Payée") {
    const ms = Math.max(0, retention.deliveredPaidRetentionHours) * 3600 * 1000;
    return new Date(referenceDate.getTime() + ms);
  }

  if (orderStatus === "Annulée") {
    const ms = Math.max(0, retention.cancelledRetentionHours) * 3600 * 1000;
    return new Date(referenceDate.getTime() + ms);
  }

  return null;
}

export interface CleanupResult {
  executed: boolean;
  archivedDeliveredCount: number;
  deletedCancelledCount: number;
  details: string;
}

/**
 * Runs server-side retention cleanup inside safe database transactions.
 * - Never touches pending orders, orders awaiting payment verification,
 *   orders in preparation/delivery, or paid-only orders not yet delivered.
 * - Archives completed & paid orders into `archived_orders` for legal/accounting
 *   preservation BEFORE deleting active operational rows.
 * - Never touches products, categories, settings, admins, or delivery areas.
 */
export async function runOrderRetentionCleanup(
  triggeredBy: string = "scheduler",
  forceRunEvenIfAutoDisabled: boolean = false
): Promise<CleanupResult> {
  const allSettings = await getAllSettings();
  const retention = allSettings.retention;

  if (!retention.autoCleanupEnabled && !forceRunEvenIfAutoDisabled) {
    return {
      executed: false,
      archivedDeliveredCount: 0,
      deletedCancelledCount: 0,
      details: "Nettoyage automatique désactivé dans les paramètres.",
    };
  }

  const now = new Date();
  let archivedDeliveredCount = 0;
  let deletedCancelledCount = 0;

  // 1. Archive & remove active operational records for Livrée + Payée past retention
  const eligibleDelivered = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.orderStatus, "Livrée"),
        eq(orders.paymentStatus, "Payée"),
        isNotNull(orders.scheduledCleanupAt),
        lte(orders.scheduledCleanupAt, now)
      )
    );

  for (const order of eligibleDelivered) {
    await db.transaction(async (tx) => {
      // Double-check state inside transaction so concurrent updates are respected
      const [fresh] = await tx
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.id, order.id),
            eq(orders.orderStatus, "Livrée"),
            eq(orders.paymentStatus, "Payée"),
            isNotNull(orders.scheduledCleanupAt),
            lte(orders.scheduledCleanupAt, now)
          )
        )
        .limit(1);

      if (!fresh) return;

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, fresh.id));

      const proofs = await tx
        .select({
          id: paymentProofs.id,
          transactionReference: paymentProofs.transactionReference,
          verifiedByAdminId: paymentProofs.verifiedByAdminId,
          verifiedAt: paymentProofs.verifiedAt,
        })
        .from(paymentProofs)
        .where(eq(paymentProofs.orderId, fresh.id))
        .limit(1);

      const proof = proofs[0];

      // Preserve immutable accounting & legal archive record
      await tx
        .insert(archivedOrders)
        .values({
          originalOrderId: fresh.id,
          orderNumber: fresh.orderNumber,
          customerName: fresh.customerName,
          customerPhone: fresh.customerPhone,
          wilaya: fresh.wilaya,
          commune: fresh.commune,
          subtotalDzd: fresh.subtotalDzd,
          deliveryFeeDzd: fresh.deliveryFeeDzd,
          totalDzd: fresh.totalDzd,
          paymentMethod: fresh.paymentMethod,
          paymentStatus: fresh.paymentStatus,
          finalOrderStatus: "Livrée",
          itemsSnapshot: items.map((it) => ({
            productId: it.productId,
            productName: it.productName,
            unitPriceDzd: it.unitPriceDzd,
            quantity: it.quantity,
            lineTotalDzd: it.lineTotalDzd,
            pieceCount: it.pieceCount,
          })),
          paymentMeta: proof
            ? {
                proofId: proof.id,
                transactionReference: proof.transactionReference,
                verifiedByAdminId: proof.verifiedByAdminId,
                verifiedAt: proof.verifiedAt
                  ? proof.verifiedAt.toISOString()
                  : null,
              }
            : null,
          orderCreatedAt: fresh.createdAt,
          closedAt: fresh.deliveredAt ?? fresh.updatedAt,
          archivedAt: now,
        })
        .onConflictDoNothing({ target: archivedOrders.orderNumber });

      // Remove active operational record (cascades strictly to order_items & payment_proofs)
      await tx.delete(orders).where(eq(orders.id, fresh.id));
      archivedDeliveredCount += 1;
    });
  }

  // 2. Remove Cancelled orders past retention (preserving lightweight audit record in archived_orders)
  const eligibleCancelled = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.orderStatus, "Annulée"),
        isNotNull(orders.scheduledCleanupAt),
        lte(orders.scheduledCleanupAt, now)
      )
    );

  for (const order of eligibleCancelled) {
    await db.transaction(async (tx) => {
      const [fresh] = await tx
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.id, order.id),
            eq(orders.orderStatus, "Annulée"),
            isNotNull(orders.scheduledCleanupAt),
            lte(orders.scheduledCleanupAt, now)
          )
        )
        .limit(1);

      if (!fresh) return;

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, fresh.id));

      await tx
        .insert(archivedOrders)
        .values({
          originalOrderId: fresh.id,
          orderNumber: fresh.orderNumber,
          customerName: fresh.customerName,
          customerPhone: fresh.customerPhone,
          wilaya: fresh.wilaya,
          commune: fresh.commune,
          subtotalDzd: fresh.subtotalDzd,
          deliveryFeeDzd: fresh.deliveryFeeDzd,
          totalDzd: fresh.totalDzd,
          paymentMethod: fresh.paymentMethod,
          paymentStatus: fresh.paymentStatus,
          finalOrderStatus: "Annulée",
          itemsSnapshot: items.map((it) => ({
            productId: it.productId,
            productName: it.productName,
            unitPriceDzd: it.unitPriceDzd,
            quantity: it.quantity,
            lineTotalDzd: it.lineTotalDzd,
            pieceCount: it.pieceCount,
          })),
          paymentMeta: null,
          orderCreatedAt: fresh.createdAt,
          closedAt: fresh.cancelledAt ?? fresh.updatedAt,
          archivedAt: now,
        })
        .onConflictDoNothing({ target: archivedOrders.orderNumber });

      await tx.delete(orders).where(eq(orders.id, fresh.id));
      deletedCancelledCount += 1;
    });
  }

  const details = `Archivées (Livrée+Payée): ${archivedDeliveredCount} • Purgées (Annulée): ${deletedCancelledCount}`;

  if (
    archivedDeliveredCount > 0 ||
    deletedCancelledCount > 0 ||
    triggeredBy !== "scheduler"
  ) {
    await db.insert(cleanupLogs).values({
      archivedDeliveredCount,
      deletedCancelledCount,
      triggeredBy,
      details,
      executedAt: now,
    });
  }

  return {
    executed: true,
    archivedDeliveredCount,
    deletedCancelledCount,
    details,
  };
}
