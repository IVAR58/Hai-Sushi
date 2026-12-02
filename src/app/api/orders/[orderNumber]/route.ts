import { NextResponse } from "next/server";
import { db } from "@/db";
import { archivedOrders, orderItems, orders, paymentProofs } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await context.params;
    const code = orderNumber.trim().toUpperCase();
    const url = new URL(request.url);
    const phoneParam = (url.searchParams.get("phone") || "").replace(
      /[\s.-]/g,
      ""
    );

    const [active] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, code))
      .limit(1);

    if (active) {
      if (phoneParam && active.customerPhone !== phoneParam) {
        return NextResponse.json(
          {
            error:
              "Le numéro de téléphone ne correspond pas à cette référence de commande.",
          },
          { status: 403 }
        );
      }

      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, active.id));

      const proofs = await db
        .select({
          id: paymentProofs.id,
          verificationStatus: paymentProofs.verificationStatus,
          rejectionReason: paymentProofs.rejectionReason,
          uploadedAt: paymentProofs.uploadedAt,
        })
        .from(paymentProofs)
        .where(eq(paymentProofs.orderId, active.id))
        .orderBy(desc(paymentProofs.uploadedAt));

      return NextResponse.json({
        order: {
          orderNumber: active.orderNumber,
          customerName: active.customerName,
          wilaya: active.wilaya,
          commune: active.commune,
          subtotalDzd: active.subtotalDzd,
          deliveryFeeDzd: active.deliveryFeeDzd,
          totalDzd: active.totalDzd,
          paymentMethod: active.paymentMethod,
          paymentStatus: active.paymentStatus,
          orderStatus: active.orderStatus,
          createdAt: active.createdAt,
          items,
          latestProof: proofs[0] ?? null,
        },
      });
    }

    // Check archived orders so customers looking up completed past orders still get accurate status
    const [archived] = await db
      .select()
      .from(archivedOrders)
      .where(eq(archivedOrders.orderNumber, code))
      .limit(1);

    if (archived) {
      if (phoneParam && archived.customerPhone !== phoneParam) {
        return NextResponse.json(
          {
            error:
              "Le numéro de téléphone ne correspond pas à cette référence de commande.",
          },
          { status: 403 }
        );
      }

      return NextResponse.json({
        order: {
          orderNumber: archived.orderNumber,
          customerName: archived.customerName,
          wilaya: archived.wilaya,
          commune: archived.commune,
          subtotalDzd: archived.subtotalDzd,
          deliveryFeeDzd: archived.deliveryFeeDzd,
          totalDzd: archived.totalDzd,
          paymentMethod: archived.paymentMethod,
          paymentStatus: archived.paymentStatus,
          orderStatus: archived.finalOrderStatus,
          createdAt: archived.orderCreatedAt,
          items: archived.itemsSnapshot,
          latestProof: null,
          isArchived: true,
        },
      });
    }

    return NextResponse.json(
      { error: "Aucune commande trouvée avec cette référence." },
      { status: 404 }
    );
  } catch (error) {
    console.error("[GET /api/orders/[orderNumber]] Error:", error);
    return NextResponse.json(
      { error: "Impossible de consulter la commande." },
      { status: 500 }
    );
  }
}
