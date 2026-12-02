"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ExternalLink,
  Archive,
  Clock,
  Ban,
  FileText,
  X,
} from "lucide-react";
import { formatDzd, ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/constants";

interface OrderItemRow {
  id?: number;
  productName: string;
  unitPriceDzd: number;
  quantity: number;
  lineTotalDzd: number;
  pieceCount?: number | null;
}

interface PaymentProofMeta {
  id: number;
  orderId: number;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  transactionReference: string | null;
  senderInfo: string | null;
  verificationStatus: string;
  rejectionReason: string | null;
  verifiedAt: string | null;
  uploadedAt: string;
}

export interface AdminOrderRow {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  wilaya: string;
  commune: string;
  addressDetail: string;
  deliveryInstructions: string | null;
  subtotalDzd: number;
  deliveryFeeDzd: number;
  totalDzd: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  scheduledCleanupAt: string | null;
  adminNotes: string | null;
  createdAt: string;
  items: OrderItemRow[];
  paymentProofs: PaymentProofMeta[];
}

interface ArchivedOrderRow {
  id: number;
  originalOrderId: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  wilaya: string;
  commune: string;
  subtotalDzd: number;
  deliveryFeeDzd: number;
  totalDzd: number;
  paymentMethod: string;
  paymentStatus: string;
  finalOrderStatus: string;
  itemsSnapshot: OrderItemRow[];
  orderCreatedAt: string;
  closedAt: string;
  archivedAt: string;
}

interface OrdersManagerProps {
  onToast: (msg: string, type?: "success" | "error") => void;
  onConfirmAction: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
  onStatsChanged: () => void;
}

export function getOrderStatusBadge(status: string) {
  switch (status) {
    case "Nouvelle commande":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "En attente de paiement":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Paiement à vérifier":
      return "bg-orange-50 text-orange-800 border-orange-300";
    case "Confirmée":
      return "bg-indigo-50 text-indigo-800 border-indigo-200";
    case "En préparation":
      return "bg-purple-50 text-purple-800 border-purple-200";
    case "En livraison":
      return "bg-cyan-50 text-cyan-800 border-cyan-200";
    case "Livrée":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "Annulée":
      return "bg-red-50 text-red-800 border-red-200";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200";
  }
}

export function getPaymentStatusBadge(status: string) {
  switch (status) {
    case "Payée":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "En attente de vérification":
      return "bg-amber-50 text-amber-800 border-amber-300";
    case "Paiement à la livraison":
      return "bg-stone-100 text-stone-800 border-stone-300";
    case "Paiement rejeté":
      return "bg-red-50 text-red-800 border-red-200";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200";
  }
}

export function OrdersManager({
  onToast,
  onConfirmAction,
  onStatsChanged,
}: OrdersManagerProps) {
  const [subTab, setSubTab] = useState<"active" | "archived">("active");
  const [ordersList, setOrdersList] = useState<AdminOrderRow[]>([]);
  const [archivedList, setArchivedList] = useState<ArchivedOrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRow | null>(
    null,
  );
  const [updatingOrder, setUpdatingOrder] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [adminNotesDraft, setAdminNotesDraft] = useState("");

  // Automatic refresh information
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const pollingRequestRef = useRef(false);

  const fetchOrders = useCallback(
    async (silent = false) => {
      // Prevent overlapping requests
      if (pollingRequestRef.current) return;

      pollingRequestRef.current = true;

      if (!silent) {
        setLoading(true);
      }

      try {
        const params = new URLSearchParams({
          tab: subTab,
          search,
          status: statusFilter,
          payment: paymentFilter,
        });

        const res = await fetch(`/api/admin/orders?${params.toString()}`, {
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error("Failed to load orders");
        }

        const data = await res.json();

        if (subTab === "archived") {
          setArchivedList(data.archivedOrders || []);
        } else {
          const list: AdminOrderRow[] = data.orders || [];

          setOrdersList(list);

          setSelectedOrder((prev) =>
            prev ? (list.find((o) => o.id === prev.id) ?? null) : null,
          );
        }

        setLastUpdated(new Date());
      } catch {
        // Only show errors for manual or initial requests
        if (!silent) {
          onToast("Erreur lors du chargement des commandes.", "error");
        }
      } finally {
        pollingRequestRef.current = false;

        if (!silent) {
          setLoading(false);
        }
      }
    },
    [subTab, search, statusFilter, paymentFilter, onToast],
  );

  // Initial loading and filter updates
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchOrders();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchOrders]);

  // Automatic refresh every 2 seconds
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;

    const startPolling = () => {
      if (interval) {
        clearInterval(interval);
        interval = undefined;
      }

      if (document.visibilityState !== "visible") {
        return;
      }

      interval = setInterval(() => {
        void fetchOrders(true);
      }, 250);
    };

    startPolling();

    document.addEventListener("visibilitychange", startPolling);

    return () => {
      if (interval) {
        clearInterval(interval);
      }

      document.removeEventListener("visibilitychange", startPolling);
    };
  }, [fetchOrders]);

  async function patchOrder(
    orderId: number,
    payload: Record<string, unknown>,
    successMsg: string,
  ) {
    setUpdatingOrder(true);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        onToast(data.error || "Échec de la mise à jour.", "error");
        return;
      }

      onToast(successMsg, "success");

      await fetchOrders();
      onStatsChanged();
    } catch {
      onToast("Erreur réseau.", "error");
    } finally {
      setUpdatingOrder(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex bg-white border border-[#DCDCD6] p-1">
          <button
            type="button"
            onClick={() => {
              setSubTab("active");
              setStatusFilter("all");
            }}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              subTab === "active"
                ? "bg-[#202020] text-white"
                : "text-[#666661] hover:text-[#202020]"
            }`}
          >
            Commandes Actives
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTab("archived");
              setStatusFilter("all");
            }}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
              subTab === "archived"
                ? "bg-[#202020] text-white"
                : "text-[#666661] hover:text-[#202020]"
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            Historique & Archives
          </button>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-[10px] text-[#666661]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              {lastUpdated && <> · {lastUpdated.toLocaleTimeString("fr-FR")}</>}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="h-10 px-4 bg-white border border-[#DCDCD6] hover:border-[#202020] text-xs font-semibold flex items-center gap-2 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualiser
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-[#DCDCD6] p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-[#666661] absolute left-3 top-1/2 -translate-y-1/2" />

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Réf HAI-..., client, téléphone, commune..."
            className="w-full h-10 pl-9 pr-3 border border-[#CFCFC8] text-xs focus:outline-none focus:border-[#202020]"
          />
        </div>

        <div className="md:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-10 px-3 border border-[#CFCFC8] text-xs bg-white focus:outline-none focus:border-[#202020]"
          >
            <option value="all">Tous les statuts de commande</option>

            {subTab === "active" ? (
              ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))
            ) : (
              <>
                <option value="Livrée">Livrée (Archivée)</option>
                <option value="Annulée">Annulée (Purgée)</option>
              </>
            )}
          </select>
        </div>

        {subTab === "active" && (
          <div className="md:col-span-3">
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="w-full h-10 px-3 border border-[#CFCFC8] text-xs bg-white focus:outline-none focus:border-[#202020]"
            >
              <option value="all">Tous les paiements</option>

              {PAYMENT_STATUSES.map((ps) => (
                <option key={ps} value={ps}>
                  {ps}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-[#DCDCD6] overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#666661]">
            Chargement des commandes...
          </div>
        ) : subTab === "active" ? (
          ordersList.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#666661]">
              Aucune commande active ne correspond à ces critères.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F2F2F0] border-b border-[#DCDCD6] text-[11px] font-bold uppercase tracking-wider text-[#4A4A46]">
                  <th className="py-3.5 px-4">Référence</th>
                  <th className="py-3.5 px-4">Client & Commune</th>
                  <th className="py-3.5 px-4">Paiement</th>
                  <th className="py-3.5 px-4">Statut Commande</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#ECECE7] text-xs">
                {ordersList.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-[#F2F2F0]/50 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono-tabular font-bold text-[#202020]">
                      {order.orderNumber}

                      {order.paymentProofs.length > 0 && (
                        <span className="block text-[10px] text-[#D92826] font-sans font-semibold mt-0.5">
                          📎 Reçu BaridiMob joint
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#202020]">
                        {order.customerName}
                      </p>
                      <p className="text-[#666661] font-mono-tabular">
                        {order.customerPhone} • {order.commune}
                      </p>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 border text-[11px] font-semibold ${getPaymentStatusBadge(
                          order.paymentStatus,
                        )}`}
                      >
                        {order.paymentStatus}
                      </span>

                      <span className="block text-[10px] text-[#666661] mt-1 uppercase">
                        {order.paymentMethod === "baridimob"
                          ? "BaridiMob"
                          : "Espèces livraison"}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 border text-[11px] font-semibold ${getOrderStatusBadge(
                          order.orderStatus,
                        )}`}
                      >
                        {order.orderStatus}
                      </span>

                      {order.scheduledCleanupAt && (
                        <span className="block text-[10px] text-[#666661] mt-1">
                          Archivage prévu :{" "}
                          {new Date(order.scheduledCleanupAt).toLocaleString(
                            "fr-FR",
                          )}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-mono-tabular font-bold text-[#202020]">
                      {formatDzd(order.totalDzd)}
                    </td>

                    <td className="py-3.5 px-4 text-[#666661]">
                      {new Date(order.createdAt).toLocaleString("fr-FR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrder(order);
                          setAdminNotesDraft(order.adminNotes || "");
                          setRejectionReason("");
                        }}
                        className="px-3 py-1.5 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Gérer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : archivedList.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#666661]">
            Aucune commande archivée pour le moment.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F2F2F0] border-b border-[#DCDCD6] text-[11px] font-bold uppercase tracking-wider text-[#4A4A46]">
                <th className="py-3.5 px-4">Référence</th>
                <th className="py-3.5 px-4">Client & Commune</th>
                <th className="py-3.5 px-4">Articles</th>
                <th className="py-3.5 px-4">Statut Final</th>
                <th className="py-3.5 px-4">Paiement</th>
                <th className="py-3.5 px-4">Total</th>
                <th className="py-3.5 px-4">Archivée le</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#ECECE7] text-xs">
              {archivedList.map((arch) => (
                <tr key={arch.id} className="hover:bg-[#F2F2F0]/40">
                  <td className="py-3.5 px-4 font-mono-tabular font-bold">
                    {arch.orderNumber}
                  </td>

                  <td className="py-3.5 px-4">
                    <p className="font-semibold">{arch.customerName}</p>
                    <p className="text-[#666661]">
                      {arch.customerPhone} • {arch.commune}
                    </p>
                  </td>

                  <td className="py-3.5 px-4 text-[#555]">
                    {arch.itemsSnapshot
                      .map((i) => `${i.quantity}× ${i.productName}`)
                      .join(", ")}
                  </td>

                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 border text-[11px] font-semibold ${getOrderStatusBadge(
                        arch.finalOrderStatus,
                      )}`}
                    >
                      {arch.finalOrderStatus}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">{arch.paymentStatus}</td>

                  <td className="py-3.5 px-4 font-mono-tabular font-bold">
                    {formatDzd(arch.totalDzd)}
                  </td>

                  <td className="py-3.5 px-4 text-[#666661]">
                    {new Date(arch.archivedAt).toLocaleString("fr-FR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Detail & Verification Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202020]/70"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white border border-[#DCDCD6] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#202020] text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-[#D92826] font-bold">
                  Gestion de Commande
                </p>
                <h3 className="font-mono-tabular text-lg font-bold">
                  {selectedOrder.orderNumber}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-8 h-8 border border-white/20 hover:bg-[#D92826] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left column: Customer, Items & Receipt */}
              <div className="lg:col-span-7 space-y-5">
                <div className="p-4 bg-[#F2F2F0] border border-[#DCDCD6] space-y-1.5 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#202020] mb-2">
                    Client & Adresse de Livraison (Alger)
                  </p>

                  <p>
                    <span className="text-[#666661]">Client :</span>{" "}
                    <strong>{selectedOrder.customerName}</strong>
                  </p>

                  <p>
                    <span className="text-[#666661]">Téléphone :</span>{" "}
                    <a
                      href={`tel:${selectedOrder.customerPhone}`}
                      className="font-mono-tabular font-bold text-[#D92826] underline"
                    >
                      {selectedOrder.customerPhone}
                    </a>
                  </p>

                  <p>
                    <span className="text-[#666661]">Commune :</span>{" "}
                    <strong>
                      {selectedOrder.commune}, Wilaya d’{selectedOrder.wilaya}
                    </strong>
                  </p>

                  <p>
                    <span className="text-[#666661]">Adresse :</span>{" "}
                    {selectedOrder.addressDetail}
                  </p>

                  {selectedOrder.deliveryInstructions && (
                    <p>
                      <span className="text-[#666661]">Instructions :</span>{" "}
                      {selectedOrder.deliveryInstructions}
                    </p>
                  )}
                </div>

                {/* Ordered Items */}
                <div className="border border-[#DCDCD6]">
                  <div className="px-4 py-2.5 bg-[#F2F2F0] border-b border-[#DCDCD6] text-xs font-bold uppercase tracking-wider">
                    Articles commandés ({selectedOrder.items.length})
                  </div>

                  <div className="p-4 divide-y divide-[#ECECE7] text-xs">
                    {selectedOrder.items.map((item, i) => (
                      <div
                        key={i}
                        className="py-2 flex items-center justify-between"
                      >
                        <div>
                          <strong className="font-mono-tabular text-[#D92826]">
                            {item.quantity}×
                          </strong>{" "}
                          <span className="font-semibold text-[#202020]">
                            {item.productName}
                          </span>
                          <span className="text-[#666661] font-mono-tabular ml-1.5">
                            ({formatDzd(item.unitPriceDzd)})
                          </span>
                        </div>

                        <span className="font-mono-tabular font-bold">
                          {formatDzd(item.lineTotalDzd)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 bg-[#F2F2F0] border-t border-[#DCDCD6] space-y-1 text-xs">
                    <div className="flex justify-between text-[#666661]">
                      <span>Sous-total</span>
                      <span className="font-mono-tabular">
                        {formatDzd(selectedOrder.subtotalDzd)}
                      </span>
                    </div>

                    <div className="flex justify-between text-[#666661]">
                      <span>Livraison ({selectedOrder.commune})</span>
                      <span className="font-mono-tabular">
                        {formatDzd(selectedOrder.deliveryFeeDzd)}
                      </span>
                    </div>

                    <div className="flex justify-between text-sm font-bold text-[#202020] pt-1.5 border-t border-[#DCDCD6]">
                      <span>Total commande</span>
                      <span className="font-mono-tabular text-[#D92826]">
                        {formatDzd(selectedOrder.totalDzd)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* BaridiMob Payment Proofs */}
                {selectedOrder.paymentMethod === "baridimob" && (
                  <div className="border border-[#DCDCD6] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#202020]">
                        Justificatif(s) BaridiMob
                      </p>

                      <span
                        className={`px-2 py-0.5 border text-[11px] font-semibold ${getPaymentStatusBadge(
                          selectedOrder.paymentStatus,
                        )}`}
                      >
                        {selectedOrder.paymentStatus}
                      </span>
                    </div>

                    {selectedOrder.paymentProofs.length === 0 ? (
                      <p className="text-xs text-[#666661]">
                        Aucun reçu téléversé pour le moment.
                      </p>
                    ) : (
                      selectedOrder.paymentProofs.map((proof) => (
                        <div
                          key={proof.id}
                          className="p-3 bg-[#F2F2F0] border border-[#DCDCD6] space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <p className="font-semibold text-[#202020]">
                                {proof.fileName} (
                                {Math.round(proof.fileSizeBytes / 1024)} Ko)
                              </p>

                              {proof.transactionReference && (
                                <p className="text-[#555] font-mono-tabular">
                                  Réf : {proof.transactionReference}
                                </p>
                              )}

                              {proof.senderInfo && (
                                <p className="text-[#555]">
                                  Émetteur : {proof.senderInfo}
                                </p>
                              )}
                            </div>

                            <a
                              href={`/api/admin/payment-proofs/${proof.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Ouvrir le reçu sécurisé
                            </a>
                          </div>

                          {proof.mimeType.startsWith("image/") ? (
                            <div className="border border-[#CFCFC8] bg-white p-2 max-h-64 overflow-auto">
                              <img
                                src={`/api/admin/payment-proofs/${proof.id}`}
                                alt="Reçu BaridiMob"
                                className="max-h-56 w-auto mx-auto object-contain"
                              />
                            </div>
                          ) : (
                            <div className="p-3 bg-white border border-[#CFCFC8] flex items-center gap-2 text-xs">
                              <FileText className="w-4 h-4 text-[#D92826]" />
                              <span>
                                Document PDF sécurisé prêt à consulter.
                              </span>
                            </div>
                          )}
                        </div>
                      ))
                    )}

                    {/* Verify or Reject Controls */}
                    {selectedOrder.paymentStatus !== "Payée" && (
                      <div className="pt-2 space-y-2.5 border-t border-[#ECECE7]">
                        <button
                          type="button"
                          disabled={updatingOrder}
                          onClick={() =>
                            patchOrder(
                              selectedOrder.id,
                              { proofAction: "verify" },
                              "Paiement BaridiMob vérifié et commande confirmée.",
                            )
                          }
                          className="w-full h-10 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Valider le paiement BaridiMob (
                          {formatDzd(selectedOrder.totalDzd)})
                        </button>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Motif du rejet (ex: montant illisible)..."
                            className="flex-1 h-9 px-3 border border-[#CFCFC8] text-xs"
                          />

                          <button
                            type="button"
                            disabled={updatingOrder}
                            onClick={() =>
                              patchOrder(
                                selectedOrder.id,
                                {
                                  proofAction: "reject",
                                  rejectionReason:
                                    rejectionReason ||
                                    "Justificatif non conforme.",
                                },
                                "Justificatif rejeté.",
                              )
                            }
                            className="px-3.5 h-9 bg-red-700 hover:bg-red-800 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Rejeter
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right column: Status Workflows & Actions */}
              <div className="lg:col-span-5 space-y-5">
                <div className="p-4 border border-[#DCDCD6] bg-white space-y-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#202020]">
                    Progression du Statut
                  </p>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#666661] mb-1">
                      Statut de la commande
                    </label>

                    <select
                      value={selectedOrder.orderStatus}
                      disabled={updatingOrder}
                      onChange={(e) =>
                        patchOrder(
                          selectedOrder.id,
                          { orderStatus: e.target.value },
                          `Statut changé en « ${e.target.value} ».`,
                        )
                      }
                      className="w-full h-10 px-3 border border-[#202020] text-xs font-semibold bg-white"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#666661] mb-1">
                      Statut du paiement
                    </label>

                    <select
                      value={selectedOrder.paymentStatus}
                      disabled={updatingOrder}
                      onChange={(e) =>
                        patchOrder(
                          selectedOrder.id,
                          { paymentStatus: e.target.value },
                          `Statut de paiement changé en « ${e.target.value} ».`,
                        )
                      }
                      className="w-full h-10 px-3 border border-[#CFCFC8] text-xs bg-white"
                    >
                      {PAYMENT_STATUSES.map((ps) => (
                        <option key={ps} value={ps}>
                          {ps}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quick Cash-on-Delivery workflow buttons */}
                  {selectedOrder.paymentMethod === "cash_on_delivery" && (
                    <div className="pt-2 space-y-2 border-t border-[#ECECE7]">
                      {selectedOrder.orderStatus === "Nouvelle commande" && (
                        <button
                          type="button"
                          disabled={updatingOrder}
                          onClick={() =>
                            patchOrder(
                              selectedOrder.id,
                              { orderStatus: "Confirmée" },
                              "Commande paiement à la livraison confirmée.",
                            )
                          }
                          className="w-full h-10 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                        >
                          Confirmer la commande (Espèces)
                        </button>
                      )}

                      {(selectedOrder.orderStatus !== "Livrée" ||
                        selectedOrder.paymentStatus !== "Payée") &&
                        selectedOrder.orderStatus !== "Annulée" && (
                          <button
                            type="button"
                            disabled={updatingOrder}
                            onClick={() =>
                              patchOrder(
                                selectedOrder.id,
                                {
                                  orderStatus: "Livrée",
                                  paymentStatus: "Payée",
                                },
                                "Commande marquée Livrée et espèces encaissées.",
                              )
                            }
                            className="w-full h-10 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                          >
                            Marquer Livrée & Espèces Encaissées
                          </button>
                        )}
                    </div>
                  )}

                  {/* Retention notice */}
                  <div className="p-3 bg-[#F2F2F0] text-[11px] text-[#555] flex items-start gap-2">
                    <Clock className="w-4 h-4 text-[#D92826] shrink-0 mt-0.5" />

                    {selectedOrder.scheduledCleanupAt ? (
                      <span>
                        Rétention programmée le{" "}
                        <strong>
                          {new Date(
                            selectedOrder.scheduledCleanupAt,
                          ).toLocaleString("fr-FR")}
                        </strong>
                        .
                      </span>
                    ) : (
                      <span>
                        Commande opérationnelle protégée contre la suppression
                        automatique tant qu’elle n’est pas livrée+payée ou
                        annulée.
                      </span>
                    )}
                  </div>
                </div>

                {/* Internal Admin Notes */}
                <div className="p-4 border border-[#DCDCD6] bg-white space-y-2.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202020]">
                    Notes internes cuisine / livreur
                  </label>

                  <textarea
                    rows={3}
                    value={adminNotesDraft}
                    onChange={(e) => setAdminNotesDraft(e.target.value)}
                    placeholder="Ajouter une note interne..."
                    className="w-full p-2.5 border border-[#CFCFC8] text-xs"
                  />

                  <button
                    type="button"
                    disabled={updatingOrder}
                    onClick={() =>
                      patchOrder(
                        selectedOrder.id,
                        { adminNotes: adminNotesDraft },
                        "Note interne enregistrée.",
                      )
                    }
                    className="h-9 px-4 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold cursor-pointer"
                  >
                    Enregistrer la note
                  </button>
                </div>

                {/* Destructive Cancel Order Button with Confirmation */}
                {selectedOrder.orderStatus !== "Annulée" && (
                  <button
                    type="button"
                    onClick={() =>
                      onConfirmAction({
                        title: "Annuler cette commande ?",
                        message: `Confirmez-vous l’annulation de la commande ${selectedOrder.orderNumber} ? Elle sera planifiée pour nettoyage automatique après la période de rétention configurée.`,
                        confirmLabel: "Oui, annuler la commande",
                        onConfirm: async () => {
                          await patchOrder(
                            selectedOrder.id,
                            { orderStatus: "Annulée" },
                            "Commande annulée.",
                          );
                        },
                      })
                    }
                    className="w-full h-10 border border-[#D92826] text-[#D92826] hover:bg-[#D92826] hover:text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Ban className="w-4 h-4" />
                    Annuler la commande
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
