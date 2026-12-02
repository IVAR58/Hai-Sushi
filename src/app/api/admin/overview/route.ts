import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  archivedOrders,
  categories,
  cleanupLogs,
  orders,
  products,
} from "@/db/schema";
import { desc } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const [activeOrders, archived, allProducts, allCategories, logs] =
      await Promise.all([
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(archivedOrders).orderBy(desc(archivedOrders.archivedAt)),
        db.select({ id: products.id, isActive: products.isActive }).from(products),
        db
          .select({ id: categories.id, isActive: categories.isActive })
          .from(categories),
        db
          .select()
          .from(cleanupLogs)
          .orderBy(desc(cleanupLogs.executedAt))
          .limit(10),
      ]);

    const newOrdersCount = activeOrders.filter(
      (o) => o.orderStatus === "Nouvelle commande"
    ).length;

    const awaitingPaymentVerificationCount = activeOrders.filter(
      (o) =>
        o.orderStatus === "Paiement à vérifier" ||
        (o.paymentMethod === "baridimob" &&
          o.paymentStatus === "En attente de vérification" &&
          o.orderStatus !== "Annulée")
    ).length;

    const confirmedActiveCount = activeOrders.filter((o) =>
      ["Confirmée", "En préparation", "En livraison"].includes(o.orderStatus)
    ).length;

    const activeDeliveredCount = activeOrders.filter(
      (o) => o.orderStatus === "Livrée"
    ).length;

    const archivedDeliveredCount = archived.filter(
      (a) => a.finalOrderStatus === "Livrée"
    ).length;

    const completedOrdersCount = activeDeliveredCount + archivedDeliveredCount;
    const totalOrdersCount = activeOrders.length + archived.length;

    const activePaidRevenue = activeOrders
      .filter((o) => o.paymentStatus === "Payée" && o.orderStatus !== "Annulée")
      .reduce((acc, o) => acc + o.totalDzd, 0);

    const archivedPaidRevenue = archived
      .filter(
        (a) => a.finalOrderStatus === "Livrée" && a.paymentStatus === "Payée"
      )
      .reduce((acc, a) => acc + a.totalDzd, 0);

    const totalRevenueDzd = activePaidRevenue + archivedPaidRevenue;

    return NextResponse.json({
      stats: {
        totalOrders: totalOrdersCount,
        activeOrdersCount: activeOrders.length,
        archivedOrdersCount: archived.length,
        newOrders: newOrdersCount,
        awaitingVerification: awaitingPaymentVerificationCount,
        confirmedOrders: confirmedActiveCount,
        completedOrders: completedOrdersCount,
        totalRevenueDzd,
        activeProductsCount: allProducts.filter((p) => p.isActive).length,
        totalProductsCount: allProducts.length,
        totalCategoriesCount: allCategories.length,
      },
      recentOrders: activeOrders.slice(0, 8),
      recentCleanupLogs: logs,
    });
  } catch (error) {
    console.error("[GET /api/admin/overview] Error:", error);
    return NextResponse.json(
      { error: "Impossible de charger les statistiques." },
      { status: 500 }
    );
  }
}
