"use client";

import React, { useState } from "react";
import {
  X,
  Search,
  Upload,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { formatDzd, PaymentSettings } from "@/lib/constants";

interface OrderTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  paymentSettings: PaymentSettings;
  initialOrderNumber?: string;
}

interface TrackedOrder {
  orderNumber: string;
  customerName: string;
  wilaya: string;
  commune: string;
  subtotalDzd: number;
  deliveryFeeDzd: number;
  totalDzd: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
  items: Array<{
    productName: string;
    quantity: number;
    unitPriceDzd: number;
    lineTotalDzd: number;
  }>;
  latestProof?: {
    id: number;
    verificationStatus: string;
    rejectionReason: string | null;
    uploadedAt: string;
  } | null;
}

export function OrderTrackingModal({
  isOpen,
  onClose,
  paymentSettings,
  initialOrderNumber = "",
}: OrderTrackingModalProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);

  const [newReceipt, setNewReceipt] = useState<File | null>(null);
  const [txRef, setTxRef] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!orderNumber.trim()) return;
    setLoading(true);
    setError(null);
    setUploadSuccess(null);
    try {
      const params = new URLSearchParams();
      if (phone.trim()) params.set("phone", phone.trim());
      const res = await fetch(
        `/api/orders/${encodeURIComponent(
          orderNumber.trim().toUpperCase()
        )}?${params.toString()}`
      );
      const data = await res.json();
      if (!res.ok) {
        setTracked(null);
        setError(data.error || "Commande introuvable.");
      } else {
        setTracked(data.order);
      }
    } catch {
      setError("Erreur réseau lors de la recherche.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReuploadProof(e: React.FormEvent) {
    e.preventDefault();
    if (!tracked || !newReceipt) return;
    setUploading(true);
    setError(null);
    setUploadSuccess(null);
    try {
      const fd = new FormData();
      fd.append("receipt", newReceipt);
      if (phone.trim()) fd.append("phone", phone.trim());
      if (txRef.trim()) fd.append("transactionReference", txRef.trim());

      const res = await fetch(
        `/api/orders/${encodeURIComponent(tracked.orderNumber)}/payment-proof`,
        {
          method: "POST",
          body: fd,
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Impossible d’envoyer le reçu.");
      } else {
        setUploadSuccess(
          "Votre justificatif BaridiMob a bien été transmis. Statut : En attente de vérification."
        );
        setNewReceipt(null);
        setTracked({
          ...tracked,
          paymentStatus: data.paymentStatus,
          orderStatus: data.orderStatus,
        });
      }
    } catch {
      setError("Erreur lors de l’envoi du justificatif.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202020]/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-white border border-[#DCDCD6] shadow-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 w-9 h-9 bg-[#F2F2F0] hover:bg-[#202020] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D92826]">
          Suivi en direct
        </p>
        <h3 className="font-jp-serif text-2xl font-bold text-[#202020] mt-1">
          Suivre ma commande
        </h3>
        <p className="text-xs text-[#666661] mt-1">
          Saisissez votre référence de commande (ex : HAI-2026...) et votre numéro
          de téléphone.
        </p>

        <form onSubmit={handleSearch} className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Référence HAI-..."
            required
            className="sm:col-span-5 h-11 px-3.5 border border-[#CFCFC8] text-sm font-mono-tabular focus:outline-none focus:border-[#202020]"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Téléphone (optionnel)"
            className="sm:col-span-4 h-11 px-3.5 border border-[#CFCFC8] text-sm focus:outline-none focus:border-[#202020]"
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-3 h-11 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" />
            {loading ? "..." : "Vérifier"}
          </button>
        </form>

        {error && (
          <div className="mt-4 p-3 bg-red-50 border-l-2 border-[#D92826] text-xs text-[#9E1C1A] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {uploadSuccess && (
          <div className="mt-4 p-3 bg-emerald-50 border-l-2 border-emerald-600 text-xs text-emerald-900 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadSuccess}</span>
          </div>
        )}

        {tracked && (
          <div className="mt-6 border border-[#E2E2DC] bg-[#F2F2F0]/60 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DCDCD6]">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#666661]">
                  Référence
                </p>
                <p className="font-mono-tabular text-base font-bold text-[#202020]">
                  {tracked.orderNumber}
                </p>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#202020] text-white text-xs font-semibold">
                  <Clock className="w-3.5 h-3.5 text-[#D92826]" />
                  {tracked.orderStatus}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#666661] block">Client & Commune</span>
                <span className="font-semibold text-[#202020]">
                  {tracked.customerName} • {tracked.commune}, {tracked.wilaya}
                </span>
              </div>
              <div>
                <span className="text-[#666661] block">Statut du paiement</span>
                <span className="font-semibold text-[#202020]">
                  {tracked.paymentStatus}
                </span>
              </div>
            </div>

            <div className="bg-white p-3.5 border border-[#E2E2DC] space-y-1.5">
              {tracked.items.map((it, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs"
                >
                  <span>
                    <strong className="font-mono-tabular">{it.quantity}×</strong>{" "}
                    {it.productName}
                  </span>
                  <span className="font-mono-tabular font-medium">
                    {formatDzd(it.lineTotalDzd)}
                  </span>
                </div>
              ))}
              <div className="pt-2 mt-2 border-t border-[#ECECE7] flex items-center justify-between text-xs text-[#666661]">
                <span>Frais de livraison ({tracked.commune})</span>
                <span className="font-mono-tabular">
                  {tracked.deliveryFeeDzd === 0
                    ? "Offerte"
                    : formatDzd(tracked.deliveryFeeDzd)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm font-bold text-[#202020] pt-1">
                <span>Total</span>
                <span className="font-mono-tabular text-[#D92826]">
                  {formatDzd(tracked.totalDzd)}
                </span>
              </div>
            </div>

            {tracked.latestProof?.rejectionReason && (
              <div className="p-3 bg-red-50 border border-red-200 text-xs text-[#9E1C1A]">
                <strong>Motif du rejet du reçu :</strong>{" "}
                {tracked.latestProof.rejectionReason}
              </div>
            )}

            {tracked.paymentMethod === "baridimob" &&
              tracked.paymentStatus !== "Payée" &&
              tracked.orderStatus !== "Annulée" && (
                <form
                  onSubmit={handleReuploadProof}
                  className="bg-white p-4 border border-[#DCDCD6] space-y-3"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#202020]">
                    Envoyer un nouveau justificatif BaridiMob
                  </p>
                  <p className="text-xs text-[#666661]">
                    RIP :{" "}
                    <strong className="font-mono-tabular text-[#202020]">
                      {paymentSettings.ripNumber}
                    </strong>{" "}
                    • Montant exact :{" "}
                    <strong className="font-mono-tabular text-[#D92826]">
                      {formatDzd(tracked.totalDzd)}
                    </strong>
                  </p>
                  <input
                    type="text"
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                    placeholder="Référence de transaction (optionnel)"
                    className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setNewReceipt(e.target.files?.[0] ?? null)}
                    required
                    className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:border-0 file:bg-[#202020] file:text-white file:text-xs file:font-semibold hover:file:bg-[#D92826]"
                  />
                  <button
                    type="submit"
                    disabled={uploading || !newReceipt}
                    className="w-full h-10 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploading
                      ? "Téléversement..."
                      : "Envoyer le reçu pour vérification"}
                  </button>
                </form>
              )}
          </div>
        )}
      </div>
    </div>
  );
}
