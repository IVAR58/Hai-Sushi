"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Save,
  Plus,
  Trash2,
  ShieldCheck,
  Database,
  Play,
  Lock,
} from "lucide-react";
import { AllSettings, formatDzd } from "@/lib/constants";

interface DeliveryAreaRow {
  id: number;
  wilaya: string;
  commune: string;
  deliveryFeeDzd: number;
  estimatedMinutes: string;
  minOrderDzd: number;
  isActive: boolean;
}

interface CleanupLogRow {
  id: number;
  archivedDeliveredCount: number;
  deletedCancelledCount: number;
  triggeredBy: string;
  details: string | null;
  executedAt: string;
}

interface SettingsAndDeliveryManagerProps {
  section: "delivery" | "payment" | "website" | "security";
  adminInfo: {
    username: string;
    email: string;
    role: string;
    sessionExpiresAt: string;
  };
  onToast: (msg: string, type?: "success" | "error") => void;
  onConfirmAction: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
}

export function SettingsAndDeliveryManager({
  section,
  adminInfo,
  onToast,
  onConfirmAction,
}: SettingsAndDeliveryManagerProps) {
  const [settings, setSettings] = useState<AllSettings | null>(null);
  const [areas, setAreas] = useState<DeliveryAreaRow[]>([]);
  const [cleanupLogs, setCleanupLogs] = useState<CleanupLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // New commune state
  const [newCommune, setNewCommune] = useState("");
  const [newFee, setNewFee] = useState("400");
  const [newTime, setNewTime] = useState("35 – 50 min");
  const [newMinOrder, setNewMinOrder] = useState("1800");

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [setRes, areaRes, logRes] = await Promise.all([
        fetch("/api/admin/settings"),
        fetch("/api/admin/delivery-areas"),
        fetch("/api/admin/cleanup"),
      ]);
      const setJson = await setRes.json();
      const areaJson = await areaRes.json();
      const logJson = await logRes.json();
      if (setRes.ok) setSettings(setJson.settings);
      if (areaRes.ok) setAreas(areaJson.deliveryAreas || []);
      if (logRes.ok) setCleanupLogs(logJson.logs || []);
    } catch {
      onToast("Erreur lors du chargement des paramètres.", "error");
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  async function saveSettingsPayload(
    partial: Partial<AllSettings>,
    successMsg: string
  ) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(partial),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Erreur d’enregistrement.", "error");
        return;
      }
      setSettings(data.settings);
      onToast(successMsg, "success");
    } catch {
      onToast("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCommune(e: React.FormEvent) {
    e.preventDefault();
    if (!newCommune.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/delivery-areas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commune: newCommune.trim(),
          deliveryFeeDzd: Number(newFee),
          estimatedMinutes: newTime.trim(),
          minOrderDzd: Number(newMinOrder),
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Impossible d’ajouter la commune.", "error");
        return;
      }
      setNewCommune("");
      onToast("Commune d’Alger ajoutée.", "success");
      await loadAll();
    } catch {
      onToast("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handlePatchArea(
    area: DeliveryAreaRow,
    patch: Partial<DeliveryAreaRow>
  ) {
    try {
      const res = await fetch(`/api/admin/delivery-areas/${area.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        onToast(`Commune ${area.commune} mise à jour.`, "success");
        await loadAll();
      }
    } catch {
      onToast("Erreur de mise à jour.", "error");
    }
  }

  async function handleRunCleanupNow() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/cleanup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Erreur lors du nettoyage.", "error");
        return;
      }
      onToast(
        `Maintenance terminée : ${data.result.details}`,
        "success"
      );
      await loadAll();
    } catch {
      onToast("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Échec du changement de mot de passe.", "error");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onToast("Mot de passe administrateur modifié avec succès.", "success");
    } catch {
      onToast("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !settings) {
    return (
      <div className="p-12 bg-white border border-[#DCDCD6] text-center text-xs text-[#666661]">
        Chargement des paramètres...
      </div>
    );
  }

  // SECTION E: DELIVERY SETTINGS
  if (section === "delivery") {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="font-jp-serif text-2xl font-bold text-[#202020]">
            Paramètres de Livraison — Wilaya d’Alger
          </h2>
          <p className="text-xs text-[#666661] mt-0.5">
            Configurez les frais de livraison, le minimum de commande et les
            communes éligibles d’Alger.
          </p>
        </div>

        {/* Global Delivery Rules */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingsPayload(
              { delivery: settings.delivery },
              "Règles globales de livraison enregistrées."
            );
          }}
          className="bg-white border border-[#DCDCD6] p-6 space-y-4"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020] pb-2 border-b border-[#ECECE7]">
            Règles Globales de Livraison
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Minimum de commande global (DZD)
              </label>
              <input
                type="number"
                min={0}
                value={settings.delivery.globalMinOrderDzd}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    delivery: {
                      ...settings.delivery,
                      globalMinOrderDzd: Number(e.target.value),
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Seuil livraison offerte (DZD, 0 = désactivé)
              </label>
              <input
                type="number"
                min={0}
                value={settings.delivery.freeDeliveryThresholdDzd}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    delivery: {
                      ...settings.delivery,
                      freeDeliveryThresholdDzd: Number(e.target.value),
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Tarif par défaut (DZD)
              </label>
              <input
                type="number"
                min={0}
                value={settings.delivery.defaultDeliveryFeeDzd}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    delivery: {
                      ...settings.delivery,
                      defaultDeliveryFeeDzd: Number(e.target.value),
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Note d’information livraison
              </label>
              <input
                type="text"
                value={settings.delivery.deliveryBannerText}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    delivery: {
                      ...settings.delivery,
                      deliveryBannerText: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Délai de préparation affiché
              </label>
              <input
                type="text"
                value={settings.delivery.preparationTimeNote}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    delivery: {
                      ...settings.delivery,
                      preparationTimeNote: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Enregistrer les règles globales
          </button>
        </form>

        {/* Add Commune Form */}
        <form
          onSubmit={handleAddCommune}
          className="bg-white border border-[#DCDCD6] p-6 space-y-4"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020]">
            Ajouter une Commune Éligible (Wilaya d’Alger)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              required
              value={newCommune}
              onChange={(e) => setNewCommune(e.target.value)}
              placeholder="Nom de la commune (ex: Saïd Hamdine)"
              className="sm:col-span-4 h-10 px-3 border border-[#CFCFC8] text-xs"
            />
            <input
              type="number"
              min={0}
              required
              value={newFee}
              onChange={(e) => setNewFee(e.target.value)}
              placeholder="Frais DZD"
              className="sm:col-span-2 h-10 px-3 border border-[#CFCFC8] text-xs font-mono-tabular"
            />
            <input
              type="text"
              required
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              placeholder="Délai (35 - 50 min)"
              className="sm:col-span-3 h-10 px-3 border border-[#CFCFC8] text-xs"
            />
            <input
              type="number"
              min={0}
              required
              value={newMinOrder}
              onChange={(e) => setNewMinOrder(e.target.value)}
              placeholder="Min DZD"
              className="sm:col-span-1 h-10 px-2 border border-[#CFCFC8] text-xs font-mono-tabular"
            />
            <button
              type="submit"
              disabled={saving}
              className="sm:col-span-2 h-10 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter
            </button>
          </div>
        </form>

        {/* Communes Table */}
        <div className="bg-white border border-[#DCDCD6] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F2F2F0] border-b border-[#DCDCD6] text-[11px] font-bold uppercase tracking-wider text-[#4A4A46]">
                <th className="py-3 px-4">Commune (Alger)</th>
                <th className="py-3 px-4">Frais Livraison (DZD)</th>
                <th className="py-3 px-4">Min. Commande</th>
                <th className="py-3 px-4">Délai Estimé</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECECE7] text-xs">
              {areas.map((area) => (
                <tr key={area.id} className="hover:bg-[#F2F2F0]/40">
                  <td className="py-3 px-4 font-bold text-[#202020]">
                    {area.commune}
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min={0}
                      defaultValue={area.deliveryFeeDzd}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (v !== area.deliveryFeeDzd) {
                          handlePatchArea(area, { deliveryFeeDzd: v });
                        }
                      }}
                      className="w-24 h-8 px-2 border border-[#CFCFC8] font-mono-tabular text-xs"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min={0}
                      defaultValue={area.minOrderDzd}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (v !== area.minOrderDzd) {
                          handlePatchArea(area, { minOrderDzd: v });
                        }
                      }}
                      className="w-24 h-8 px-2 border border-[#CFCFC8] font-mono-tabular text-xs"
                    />
                  </td>
                  <td className="py-3 px-4 text-[#555]">
                    {area.estimatedMinutes}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() =>
                        handlePatchArea(area, { isActive: !area.isActive })
                      }
                      className={`px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                        area.isActive
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-stone-100 text-stone-600 border-stone-300"
                      }`}
                    >
                      {area.isActive ? "Desservie" : "Désactivée"}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        onConfirmAction({
                          title: `Supprimer la commune ${area.commune} ?`,
                          message:
                            "Les clients ne pourront plus sélectionner cette commune lors du passage en caisse.",
                          confirmLabel: "Supprimer",
                          onConfirm: async () => {
                            await fetch(`/api/admin/delivery-areas/${area.id}`, {
                              method: "DELETE",
                            });
                            onToast("Commune retirée.", "success");
                            await loadAll();
                          },
                        })
                      }
                      className="p-1.5 text-[#D92826] hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // SECTION F: PAYMENT SETTINGS (BARIDIMOB & CASH ONLY)
  if (section === "payment") {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-jp-serif text-2xl font-bold text-[#202020]">
            Paramètres de Paiement (BaridiMob & Espèces)
          </h2>
          <p className="text-xs text-[#666661] mt-0.5">
            Configurez votre RIP BaridiMob et les instructions affichées lors du
            paiement. Tout reçu téléversé reste « En attente de vérification »
            jusqu’à validation manuelle.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingsPayload(
              { payment: settings.payment },
              "Paramètres BaridiMob et paiement enregistrés."
            );
          }}
          className="bg-white border border-[#DCDCD6] p-6 space-y-5 max-w-3xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#ECECE7]">
            <label className="p-3.5 border border-[#DCDCD6] bg-[#F2F2F0]/50 flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.payment.baridimobEnabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    payment: {
                      ...settings.payment,
                      baridimobEnabled: e.target.checked,
                    },
                  })
                }
              />
              <div>
                <p className="text-xs font-bold text-[#202020]">
                  Activer BaridiMob (Algérie Poste)
                </p>
                <p className="text-[11px] text-[#666661]">
                  Avec téléversement obligatoire du reçu
                </p>
              </div>
            </label>

            <label className="p-3.5 border border-[#DCDCD6] bg-[#F2F2F0]/50 flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.payment.cashEnabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    payment: {
                      ...settings.payment,
                      cashEnabled: e.target.checked,
                    },
                  })
                }
              />
              <div>
                <p className="text-xs font-bold text-[#202020]">
                  Activer le Paiement en Espèces à la Livraison
                </p>
                <p className="text-[11px] text-[#666661]">
                  Règlement en dinars algériens au livreur
                </p>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Numéro RIP CCP (BaridiMob) *
              </label>
              <input
                type="text"
                required
                value={settings.payment.ripNumber}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    payment: {
                      ...settings.payment,
                      ripNumber: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Nom du titulaire du compte *
              </label>
              <input
                type="text"
                required
                value={settings.payment.accountHolder}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    payment: {
                      ...settings.payment,
                      accountHolder: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Téléphone de contact paiement
            </label>
            <input
              type="text"
              value={settings.payment.baridimobPhone}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  payment: {
                    ...settings.payment,
                    baridimobPhone: e.target.value,
                  },
                })
              }
              className="w-full sm:w-1/2 h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Instructions affichées aux clients BaridiMob
            </label>
            <textarea
              rows={3}
              value={settings.payment.paymentInstructions}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  payment: {
                    ...settings.payment,
                    paymentInstructions: e.target.value,
                  },
                })
              }
              className="w-full p-3 border border-[#CFCFC8] text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Enregistrer les paramètres de paiement
          </button>
        </form>
      </div>
    );
  }

  // SECTION G: WEBSITE SETTINGS & AUTOMATIC RETENTION CLEANUP
  if (section === "website") {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="font-jp-serif text-2xl font-bold text-[#202020]">
            Paramètres du Site & Rétention Base de Données
          </h2>
          <p className="text-xs text-[#666661] mt-0.5">
            Personnalisez les bannières, coordonnées, réseaux sociaux et règles
            d’archivage automatique des commandes.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingsPayload(
              { website: settings.website },
              "Contenus du site public enregistrés."
            );
          }}
          className="bg-white border border-[#DCDCD6] p-6 space-y-4"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020] pb-2 border-b border-[#ECECE7]">
            Bannières, Vidéo Hero, Offres & Coordonnées
          </h3>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Bannière supérieure d’annonce
            </label>
            <input
              type="text"
              value={settings.website.announcementBanner}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  website: {
                    ...settings.website,
                    announcementBanner: e.target.value,
                  },
                })
              }
              className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Titre principal Hero
              </label>
              <input
                type="text"
                value={settings.website.heroTitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: { ...settings.website, heroTitle: e.target.value },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Sous-titre Hero
              </label>
              <input
                type="text"
                value={settings.website.heroSubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: {
                      ...settings.website,
                      heroSubtitle: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                URL Vidéo Cinématique Hero (MP4)
              </label>
              <input
                type="text"
                value={settings.website.heroVideoUrl}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: {
                      ...settings.website,
                      heroVideoUrl: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Titre Section Offre Spéciale
              </label>
              <input
                type="text"
                value={settings.website.specialOfferTitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: {
                      ...settings.website,
                      specialOfferTitle: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Description Offre Spéciale
            </label>
            <textarea
              rows={2}
              value={settings.website.specialOfferDescription}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  website: {
                    ...settings.website,
                    specialOfferDescription: e.target.value,
                  },
                })
              }
              className="w-full p-2.5 border border-[#CFCFC8] text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Téléphone HAI SUSHI
              </label>
              <input
                type="text"
                value={settings.website.contactPhone}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: {
                      ...settings.website,
                      contactPhone: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                E-mail de contact
              </label>
              <input
                type="email"
                value={settings.website.contactEmail}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: {
                      ...settings.website,
                      contactEmail: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Lien Instagram
              </label>
              <input
                type="url"
                value={settings.website.instagramUrl}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: {
                      ...settings.website,
                      instagramUrl: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Horaires Samedi – Jeudi
              </label>
              <input
                type="text"
                value={settings.website.openingHoursWeek}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: {
                      ...settings.website,
                      openingHoursWeek: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Horaires Vendredi
              </label>
              <input
                type="text"
                value={settings.website.openingHoursFriday}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    website: {
                      ...settings.website,
                      openingHoursFriday: e.target.value,
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Enregistrer les paramètres du site
          </button>
        </form>

        {/* Automatic Database Retention & Archiving Configuration */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingsPayload(
              { retention: settings.retention },
              "Règles de rétention et d’archivage enregistrées."
            );
          }}
          className="bg-white border border-[#DCDCD6] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#ECECE7]">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#D92826]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020]">
                Archivage & Nettoyage Automatique de la Base de Données
              </h3>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleRunCleanupNow}
              className="h-9 px-3.5 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Exécuter la maintenance maintenant
            </button>
          </div>

          <p className="text-xs text-[#555] leading-relaxed">
            Les commandes <strong>en attente</strong>,{" "}
            <strong>à vérifier</strong>, <strong>en préparation</strong> ou{" "}
            <strong>en livraison</strong> ne sont <strong>jamais</strong>{" "}
            supprimées automatiquement. Seules les commandes{" "}
            <strong>Livrées + Payées</strong> sont archivées dans le registre
            comptable immuable avant retrait opérationnel, et les commandes{" "}
            <strong>Annulées</strong> sont purgées après leur délai configuré.
          </p>

          <label className="flex items-center gap-2.5 text-xs font-bold text-[#202020] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.retention.autoCleanupEnabled}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  retention: {
                    ...settings.retention,
                    autoCleanupEnabled: e.target.checked,
                  },
                })
              }
            />
            Activer la tâche planifiée serveur d’archivage et nettoyage
            automatique
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Rétention opérationnelle commandes Livrées + Payées (heures)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={settings.retention.deliveredPaidRetentionHours}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    retention: {
                      ...settings.retention,
                      deliveredPaidRetentionHours: Number(e.target.value),
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Délai avant suppression des commandes Annulées (heures)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={settings.retention.cancelledRetentionHours}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    retention: {
                      ...settings.retention,
                      cancelledRetentionHours: Number(e.target.value),
                    },
                  })
                }
                className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Enregistrer la politique de rétention
          </button>

          {cleanupLogs.length > 0 && (
            <div className="pt-4 border-t border-[#ECECE7]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#666661] mb-2">
                Journal récent des opérations de nettoyage serveur
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                {cleanupLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="p-2 bg-[#F2F2F0] flex flex-wrap justify-between gap-2"
                  >
                    <span>
                      <strong>{log.triggeredBy}</strong> — {log.details}
                    </span>
                    <span className="font-mono-tabular text-[#666661]">
                      {new Date(log.executedAt).toLocaleString("fr-FR")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    );
  }

  // SECTION H: SECURITY & ACCOUNT SETTINGS
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="font-jp-serif text-2xl font-bold text-[#202020]">
          Sécurité & Compte Administrateur
        </h2>
        <p className="text-xs text-[#666661] mt-0.5">
          Gérez vos identifiants d’accès sécurisés. La modification du mot de
          passe révoque immédiatement toutes les autres sessions actives.
        </p>
      </div>

      <div className="bg-white border border-[#DCDCD6] p-6 space-y-2 text-xs">
        <div className="flex items-center gap-2 text-[#202020] font-bold uppercase tracking-wider pb-2 border-b border-[#ECECE7]">
          <ShieldCheck className="w-4 h-4 text-[#D92826]" />
          Session Active
        </div>
        <p>
          <span className="text-[#666661]">Identifiant :</span>{" "}
          <strong className="font-mono-tabular">{adminInfo.username}</strong>
        </p>
        <p>
          <span className="text-[#666661]">E-mail :</span>{" "}
          <strong>{adminInfo.email}</strong>
        </p>
        <p>
          <span className="text-[#666661]">Expiration de session :</span>{" "}
          <strong className="font-mono-tabular">
            {new Date(adminInfo.sessionExpiresAt).toLocaleString("fr-FR")}
          </strong>
        </p>
      </div>

      <form
        onSubmit={handleChangePassword}
        className="bg-white border border-[#DCDCD6] p-6 space-y-4"
      >
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020] flex items-center gap-2 pb-2 border-b border-[#ECECE7]">
          <Lock className="w-4 h-4 text-[#D92826]" />
          Modifier le Mot de Passe Administrateur
        </h3>

        <div>
          <label className="block text-xs font-semibold mb-1">
            Mot de passe actuel *
          </label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full h-10 px-3 border border-[#CFCFC8] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            Nouveau mot de passe * (min. 8 caractères, majuscule, minuscule,
            chiffre)
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full h-10 px-3 border border-[#CFCFC8] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            Confirmer le nouveau mot de passe *
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full h-10 px-3 border border-[#CFCFC8] text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-11 px-6 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? "Mise à jour..." : "Mettre à jour le mot de passe"}
        </button>
      </form>
    </div>
  );
}
