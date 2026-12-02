import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  archivedOrders,
  orderItems,
  orders,
  paymentProofs,
} from "@/db/schema";
import { desc, inArray } from "drizzle-orm";
import { getAuthenticatedAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const tab = url.searchParams.get("tab") || "active";
    const search = (url.searchParams.get("search") || "").trim().toLowerCase();
    const statusFilter = url.searchParams.get("status") || "all";
    const paymentFilter = url.searchParams.get("payment") || "all";

    if (tab === "archived") {
      let rows = await db
        .select()
        .from(archivedOrders)
        .orderBy(desc(archivedOrders.archivedAt));

      if (search) {
        rows = rows.filter(
          (r) =>
            r.orderNumber.toLowerCase().includes(search) ||
            r.customerName.toLowerCase().includes(search) ||
            r.customerPhone.toLowerCase().includes(search) ||
            r.commune.toLowerCase().includes(search)
        );
      }
      if (statusFilter !== "all") {
        rows = rows.filter((r) => r.finalOrderStatus === statusFilter);
      }

      return NextResponse.json({ archivedOrders: rows });
    }

    let activeRows = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));

    if (search) {
      activeRows = activeRows.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(search) ||
          o.customerName.toLowerCase().includes(search) ||
          o.customerPhone.toLowerCase().includes(search) ||
          o.commune.toLowerCase().includes(search)
      );
    }
    if (statusFilter !== "all") {
      activeRows = activeRows.filter((o) => o.orderStatus === statusFilter);
    }
    if (paymentFilter !== "all") {
      activeRows = activeRows.filter((o) => o.paymentStatus === paymentFilter);
    }

    const orderIds = activeRows.map((o) => o.id);
    const itemsMap = new Map<number, typeof orderItems.$inferSelect[]>();
    const proofsMap = new Map<
      number,
      Array<{
        id: number;
        orderId: number;
        fileName: string;
        mimeType: string;
        fileSizeBytes: number;
        transactionReference: string | null;
        senderInfo: string | null;
        verificationStatus: string;
        rejectionReason: string | null;
        verifiedAt: Date | null;
        uploadedAt: Date;
      }>
    >();

    if (orderIds.length > 0) {
      const [allItems, allProofs] = await Promise.all([
        db
          .select()
          .from(orderItems)
          .where(inArray(orderItems.orderId, orderIds)),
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
          .where(inArray(paymentProofs.orderId, orderIds))
          .orderBy(desc(paymentProofs.uploadedAt)),
      ]);

      for (const item of allItems) {
        const list = itemsMap.get(item.orderId) ?? [];
        list.push(item);
        itemsMap.set(item.orderId, list);
      }

      for (const p of allProofs) {
        const list = proofsMap.get(p.orderId) ?? [];
        list.push(p);
        proofsMap.set(p.orderId, list);
      }
    }

    const enriched = activeRows.map((o) => ({
      ...o,
      items: itemsMap.get(o.id) ?? [],
      paymentProofs: proofsMap.get(o.id) ?? [],
    }));

    return NextResponse.json({ orders: enriched });
  } catch (error) {
    console.error("[GET /api/admin/orders] Error:", error);
    return NextResponse.json(
      { error: "Impossible de charger les commandes." },
      { status: 500 }
    );
  }
}
