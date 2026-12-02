"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  UtensilsCrossed,
  Layers,
  Truck,
  CreditCard,
  Globe,
  Shield,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  AlertTriangle,
  Clock,
  TrendingUp,
  Bell,
} from "lucide-react";
import { HaiSushiLogo } from "@/components/HaiSushiLogo";
import { formatDzd } from "@/lib/constants";
import {
  getOrderStatusBadge,
  getPaymentStatusBadge,
  OrdersManager,
} from "./OrdersManager";
import { CatalogManager } from "./CatalogManager";
import { SettingsAndDeliveryManager } from "./SettingsAndDeliveryManager";

type AdminSection =
  | "overview"
  | "orders"
  | "products"
  | "categories"
  | "delivery"
  | "payment"
  | "website"
  | "security";

interface OverviewStats {
  totalOrders: number;
  activeOrdersCount: number;
  archivedOrdersCount: number;
  newOrders: number;
  awaitingVerification: number;
  confirmedOrders: number;
  completedOrders: number;
  totalRevenueDzd: number;
  activeProductsCount: number;
  totalProductsCount: number;
  totalCategoriesCount: number;
}

interface RecentOrderSummary {
  id: number;
  orderNumber: string;
  customerName: string;
  commune: string;
  totalDzd: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
}

interface AdminDashboardClientProps {
  admin: {
    id: number;
    username: string;
    email: string;
    role: string;
    sessionExpiresAt: string;
  };
}

export function AdminDashboardClient({ admin }: AdminDashboardClientProps) {
  const router = useRouter();

  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<RecentOrderSummary[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Sound settings
  const [soundEnabled, setSoundEnabled] = useState(false);
  const orderSoundRef = useRef<HTMLAudioElement | null>(null);

  // New order notification
  const [newOrderNotification, setNewOrderNotification] =
    useState<RecentOrderSummary | null>(null);

  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const hasInitializedOrderTrackingRef = useRef(false);
  const overviewRequestRef = useRef(false);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const [confirmBusy, setConfirmBusy] = useState(false);

  // Toast message
  const showToast = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      setToast({ message, type });

      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 3500);
    },
    [],
  );

  // Enable or disable notification sound
  const enableOrderSound = async () => {
    const audio = orderSoundRef.current;

    if (!audio) {
      showToast("Fichier audio introuvable.", "error");
      return;
    }

    try {
      audio.volume = 0.7;
      audio.currentTime = 0;

      await audio.play();

      setSoundEnabled(true);
      showToast("Son des nouvelles commandes activé.", "success");
    } catch (error) {
      console.error("[Admin] Sound activation error:", error);
      showToast("Impossible de lire le fichier audio.", "error");
    }
  };

  // Fetch overview and detect new orders
  const fetchOverview = useCallback(async () => {
    if (overviewRequestRef.current) return;

    overviewRequestRef.current = true;

    try {
      const res = await fetch("/api/admin/overview", {
        method: "GET",
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache",
        },
      });

      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to fetch overview");
      }

      const data = await res.json();

      const incomingOrders: RecentOrderSummary[] = data.recentOrders || [];

      if (!hasInitializedOrderTrackingRef.current) {
        // First load: remember existing orders without notifications
        incomingOrders.forEach((order) => {
          seenOrderIdsRef.current.add(String(order.id));
        });

        hasInitializedOrderTrackingRef.current = true;
      } else {
        // Detect orders that were not seen before
        const unseenOrders = incomingOrders.filter(
          (order) => !seenOrderIdsRef.current.has(String(order.id)),
        );

        // Remember all received orders
        incomingOrders.forEach((order) => {
          seenOrderIdsRef.current.add(String(order.id));
        });

        // Display the newest unseen order
        if (unseenOrders.length > 0) {
          setNewOrderNotification(unseenOrders[0]);
        }
      }

      setStats(data.stats);
      setRecentOrders(incomingOrders);
    } catch (error) {
      console.error("[Admin] Overview refresh error:", error);
    } finally {
      overviewRequestRef.current = false;
      setLoadingOverview(false);
    }
  }, [router]);

  // Initial load and automatic checking every second
  useEffect(() => {
    void fetchOverview();

    const interval = setInterval(() => {
      void fetchOverview();
    }, 1000);

    return () => clearInterval(interval);
  }, [fetchOverview]);

  // Play sound when a new order is detected
  useEffect(() => {
    if (!newOrderNotification || !soundEnabled) return;

    const audio = orderSoundRef.current;

    if (!audio) return;

    audio.currentTime = 0;

    void audio.play().catch((error) => {
      console.error("[Admin] Notification sound error:", error);
    });
  }, [newOrderNotification, soundEnabled]);

  // Automatically hide notification after 15 seconds
  useEffect(() => {
    if (!newOrderNotification) return;

    const timer = setTimeout(() => {
      setNewOrderNotification(null);
    }, 15000);

    return () => clearTimeout(timer);
  }, [newOrderNotification]);

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", {
      method: "POST",
    });

    router.push("/admin/login");
    router.refresh();
  }

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    {
      id: "overview",
      label: "Vue d’ensemble",
      icon: LayoutDashboard,
    },
    {
      id: "orders",
      label: "Commandes",
      icon: ShoppingBag,
      badge:
        stats && stats.newOrders + stats.awaitingVerification > 0
          ? stats.newOrders + stats.awaitingVerification
          : undefined,
    },
    {
      id: "products",
      label: "Produits",
      icon: UtensilsCrossed,
    },
    {
      id: "categories",
      label: "Catégories",
      icon: Layers,
    },
    {
      id: "delivery",
      label: "Livraison Alger",
      icon: Truck,
    },
    {
      id: "payment",
      label: "Paiement BaridiMob",
      icon: CreditCard,
    },
    {
      id: "website",
      label: "Site & Rétention",
      icon: Globe,
    },
    {
      id: "security",
      label: "Sécurité & Compte",
      icon: Shield,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F2F2F0] text-[#202020] flex">
      {/* Notification audio */}
      <audio ref={orderSoundRef} src="/sounds/new-order.mp3" preload="auto" />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-68 bg-[#202020] text-white shrink-0 border-r border-white/10">
        <div className="p-6 border-b border-white/10">
          <HaiSushiLogo theme="dark" compact />

          <p className="text-[10px] uppercase tracking-[0.22em] text-[#D92826] font-bold mt-3">
            Console d’Administration
          </p>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                  active
                    ? "bg-[#D92826] text-white"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>

                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-mono-tabular font-bold ${
                      active
                        ? "bg-[#202020] text-white"
                        : "bg-[#D92826] text-white"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-[11px] text-white/70 truncate">
            Connecté : <strong className="text-white">{admin.username}</strong>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-10 border border-white/20 hover:bg-[#D92826] hover:border-[#D92826] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#202020]/70 flex"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <div
            className="w-72 bg-[#202020] text-white h-full flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <HaiSushiLogo theme="dark" compact />

              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="p-1.5 text-white/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between ${
                      active ? "bg-[#D92826] text-white" : "text-white/80"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>

                    {item.badge !== undefined && (
                      <span className="px-1.5 py-0.5 bg-[#D92826] text-white text-[10px] font-mono-tabular">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full h-10 bg-[#D92826] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                Déconnexion
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="min-h-16 bg-white border-b border-[#DCDCD6] px-4 sm:px-8 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 py-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 border border-[#DCDCD6]"
              aria-label="Menu administration"
            >
              <Menu className="w-4 h-4" />
            </button>

            <h1 className="font-jp-serif text-lg sm:text-xl font-bold text-[#202020]">
              {navItems.find((n) => n.id === activeSection)?.label}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {stats && stats.awaitingVerification > 0 && (
              <button
                type="button"
                onClick={() => setActiveSection("orders")}
                className="px-3 py-1.5 bg-amber-50 border border-amber-300 text-amber-900 font-semibold flex items-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5 text-[#D92826]" />

                <span>
                  {stats.awaitingVerification} reçu(s) BaridiMob à vérifier
                </span>
              </button>
            )}

            {/* Sound toggle button */}
            <button
              type="button"
              onClick={() => {
                if (soundEnabled) {
                  setSoundEnabled(false);
                  showToast("Son des notifications désactivé.", "success");
                } else {
                  void enableOrderSound();
                }
              }}
              aria-pressed={soundEnabled}
              className={`px-3 py-1.5 border font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
                soundEnabled
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                  : "border-[#D92826] bg-white text-[#D92826] hover:bg-red-50"
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              {soundEnabled ? "Son activé" : "Activer le son"}
            </button>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 border border-[#DCDCD6] hover:border-[#202020] font-semibold text-[#202020] whitespace-nowrap"
            >
              Voir la boutique ↗
            </a>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {/* SECTION A: OVERVIEW */}
          {activeSection === "overview" && (
            <div className="space-y-8">
              {loadingOverview || !stats ? (
                <div className="p-12 bg-white border border-[#DCDCD6] text-center text-xs text-[#666661]">
                  Chargement du tableau de bord...
                </div>
              ) : (
                <>
                  {/* KPI Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="bg-[#202020] text-white p-6 border-t-4 border-[#D92826]">
                      <div className="flex items-center justify-between text-white/70 text-xs uppercase tracking-wider">
                        <span>Chiffre d’Affaires Vérifié</span>
                        <TrendingUp className="w-4 h-4 text-[#D92826]" />
                      </div>

                      <p className="font-mono-tabular text-2xl sm:text-3xl font-bold mt-2">
                        {formatDzd(stats.totalRevenueDzd)}
                      </p>

                      <p className="text-[11px] text-white/60 mt-1">
                        Inclut les commandes actives payées et l’archive
                        comptable
                      </p>
                    </div>

                    <div className="bg-white p-6 border border-[#DCDCD6]">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#666661]">
                        Total des Commandes
                      </p>

                      <p className="font-mono-tabular text-3xl font-bold text-[#202020] mt-2">
                        {stats.totalOrders}
                      </p>

                      <p className="text-[11px] text-[#666661] mt-1">
                        {stats.activeOrdersCount} opérationnelle(s) •{" "}
                        {stats.archivedOrdersCount} archivée(s)
                      </p>
                    </div>

                    <div className="bg-white p-6 border border-[#DCDCD6]">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#D92826]">
                        Paiements BaridiMob à Vérifier
                      </p>

                      <p className="font-mono-tabular text-3xl font-bold text-[#D92826] mt-2">
                        {stats.awaitingVerification}
                      </p>

                      <button
                        type="button"
                        onClick={() => setActiveSection("orders")}
                        className="text-[11px] font-semibold underline text-[#202020] mt-1 cursor-pointer"
                      >
                        Examiner les reçus →
                      </button>
                    </div>

                    <div className="bg-white p-5 border border-[#DCDCD6]">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#666661]">
                        Nouvelles Commandes
                      </p>

                      <p className="font-mono-tabular text-2xl font-bold text-[#202020] mt-1">
                        {stats.newOrders}
                      </p>
                    </div>

                    <div className="bg-white p-5 border border-[#DCDCD6]">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#666661]">
                        Confirmées / En cours
                      </p>

                      <p className="font-mono-tabular text-2xl font-bold text-[#202020] mt-1">
                        {stats.confirmedOrders}
                      </p>
                    </div>

                    <div className="bg-white p-5 border border-[#DCDCD6]">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#666661]">
                        Commandes Livrées
                      </p>

                      <p className="font-mono-tabular text-2xl font-bold text-emerald-700 mt-1">
                        {stats.completedOrders}
                      </p>
                    </div>
                  </div>

                  {/* Recent Activity */}
                  <div className="bg-white border border-[#DCDCD6]">
                    <div className="px-6 py-4 border-b border-[#DCDCD6] flex items-center justify-between">
                      <h2 className="font-jp-serif text-lg font-bold text-[#202020] flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#D92826]" />
                        Activité Récente des Commandes
                      </h2>

                      <button
                        type="button"
                        onClick={() => setActiveSection("orders")}
                        className="text-xs font-bold uppercase tracking-wider text-[#D92826] cursor-pointer"
                      >
                        Toutes les commandes →
                      </button>
                    </div>

                    {recentOrders.length === 0 ? (
                      <div className="p-10 text-center text-xs text-[#666661]">
                        Aucune commande active pour l’instant.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#F2F2F0] border-b border-[#DCDCD6] text-[11px] font-bold uppercase tracking-wider text-[#4A4A46]">
                              <th className="py-3 px-4">Référence</th>
                              <th className="py-3 px-4">Client</th>
                              <th className="py-3 px-4">Commune</th>
                              <th className="py-3 px-4">Paiement</th>
                              <th className="py-3 px-4">Statut</th>
                              <th className="py-3 px-4">Total</th>
                            </tr>
                          </thead>

                          <tbody className="divide-y divide-[#ECECE7] text-xs">
                            {recentOrders.map((ord) => (
                              <tr
                                key={ord.id}
                                onClick={() => setActiveSection("orders")}
                                className="hover:bg-[#F2F2F0]/60 cursor-pointer"
                              >
                                <td className="py-3 px-4 font-mono-tabular font-bold">
                                  {ord.orderNumber}
                                </td>

                                <td className="py-3 px-4 font-semibold">
                                  {ord.customerName}
                                </td>

                                <td className="py-3 px-4 text-[#666661]">
                                  {ord.commune}
                                </td>

                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2 py-0.5 border text-[11px] font-semibold ${getPaymentStatusBadge(
                                      ord.paymentStatus,
                                    )}`}
                                  >
                                    {ord.paymentStatus}
                                  </span>
                                </td>

                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2 py-0.5 border text-[11px] font-semibold ${getOrderStatusBadge(
                                      ord.orderStatus,
                                    )}`}
                                  >
                                    {ord.orderStatus}
                                  </span>
                                </td>

                                <td className="py-3 px-4 font-mono-tabular font-bold">
                                  {formatDzd(ord.totalDzd)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* SECTION B: ORDERS */}
          {activeSection === "orders" && (
            <OrdersManager
              onToast={showToast}
              onConfirmAction={setConfirmDialog}
              onStatsChanged={fetchOverview}
            />
          )}

          {/* SECTION C & D: PRODUCTS & CATEGORIES */}
          {(activeSection === "products" || activeSection === "categories") && (
            <CatalogManager
              mode={activeSection}
              onToast={showToast}
              onConfirmAction={setConfirmDialog}
              onStatsChanged={fetchOverview}
            />
          )}

          {/* SECTIONS E, F, G, H */}
          {(activeSection === "delivery" ||
            activeSection === "payment" ||
            activeSection === "website" ||
            activeSection === "security") && (
            <SettingsAndDeliveryManager
              section={activeSection}
              adminInfo={admin}
              onToast={showToast}
              onConfirmAction={setConfirmDialog}
            />
          )}
        </main>
      </div>

      {/* Destructive Action Confirmation Modal */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202020]/75"
          role="dialog"
          aria-modal="true"
          onClick={() => !confirmBusy && setConfirmDialog(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#DCDCD6] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#D92826] shrink-0 mt-0.5" />

              <div>
                <h3 className="font-jp-serif text-lg font-bold text-[#202020]">
                  {confirmDialog.title}
                </h3>

                <p className="text-xs text-[#555] mt-1.5 leading-relaxed">
                  {confirmDialog.message}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#ECECE7] flex justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmDialog(null)}
                className="h-10 px-4 border border-[#CFCFC8] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>

              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);

                  try {
                    await confirmDialog.onConfirm();
                    setConfirmDialog(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className="h-10 px-4 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {confirmBusy ? "Traitement..." : confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Order Notification */}
      {newOrderNotification && (
        <button
          type="button"
          onClick={() => {
            setActiveSection("orders");
            setNewOrderNotification(null);
          }}
          className="fixed top-20 right-4 sm:right-6 z-[100] w-[calc(100%-2rem)] sm:w-96 bg-[#202020] text-white border-l-4 border-[#D92826] shadow-2xl p-5 text-left animate-in slide-in-from-right duration-300 cursor-pointer"
        >
          <div className="flex items-center gap-3 mb-3">
            <span className="w-9 h-9 bg-[#D92826] flex items-center justify-center">
              <Bell className="w-5 h-5 text-white" />
            </span>

            <div>
              <p className="text-sm font-bold">Nouvelle commande !</p>

              <p className="text-[10px] text-white/50 uppercase tracking-wider">
                HAI SUSHI · Nouvelle notification
              </p>
            </div>

            <span className="ml-auto w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          </div>

          <div className="space-y-1">
            <p className="text-xs text-white/70">
              Commande :{" "}
              <strong className="text-white">
                {newOrderNotification.orderNumber}
              </strong>
            </p>

            <p className="text-xs text-white/70">
              Client :{" "}
              <strong className="text-white">
                {newOrderNotification.customerName}
              </strong>
            </p>

            <p className="text-sm font-bold text-[#FF5555] mt-2">
              {formatDzd(newOrderNotification.totalDzd)}
            </p>
          </div>

          <p className="text-[10px] text-white/50 mt-3">
            Cliquez pour consulter la commande →
          </p>
        </button>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 shadow-xl text-xs font-semibold flex items-center gap-2.5 border-l-4 ${
            toast.type === "error"
              ? "bg-red-950 text-white border-[#D92826]"
              : "bg-[#202020] text-white border-emerald-500"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle className="w-4 h-4 text-[#D92826]" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          )}

          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
