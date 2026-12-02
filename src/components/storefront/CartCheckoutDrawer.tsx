"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Check,
  AlertTriangle,
  Upload,
  ShieldCheck,
  Banknote,
  Smartphone,
  MapPin,
} from "lucide-react";
import { formatDzd, PaymentMethod } from "@/lib/constants";
import { algerianPhoneRegex } from "@/lib/validation";
import {
  CartItem,
  getEffectivePrice,
  StoreDeliveryArea,
  StorefrontPublicSettings,
  StoreProduct,
} from "./types";
import {
  ReceiptPrinter,
  type ReceiptPrinterStage,
} from "@/components/ReceiptPrinter";

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: StoreProduct[];
  deliveryAreas: StoreDeliveryArea[];
  settings: StorefrontPublicSettings;
  onUpdateQuantity: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
}

type CheckoutStep = "cart" | "details" | "summary" | "confirmed";

interface ConfirmedOrderResult {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  wilaya: string;
  commune: string;
  addressDetail: string;
  subtotalDzd: number;
  deliveryFeeDzd: number;
  totalDzd: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  estimatedMinutes: string;
  items: Array<{
    productName: string;
    quantity: number;
    unitPriceDzd: number;
    lineTotalDzd: number;
  }>;
}

const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;

const ALLOWED_RECEIPT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

export function CartCheckoutDrawer({
  isOpen,
  onClose,
  cart,
  products,
  deliveryAreas,
  settings,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<CheckoutStep>("cart");

  // Customer & Delivery form state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [wilaya, setWilaya] = useState<"Alger" | "Hors_Alger">("Alger");
  const [commune, setCommune] = useState<string>(
    deliveryAreas[0]?.commune || "",
  );
  const [addressDetail, setAddressDetail] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");

  // Payment state
  const defaultMethod: PaymentMethod = settings.payment.cashEnabled
    ? "cash_on_delivery"
    : "baridimob";

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>(defaultMethod);

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [transactionReference, setTransactionReference] = useState("");
  const [senderInfo, setSenderInfo] = useState("");

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmedOrder, setConfirmedOrder] =
    useState<ConfirmedOrderResult | null>(null);

  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Receipt printer animation
  const [receiptStage, setReceiptStage] =
    useState<ReceiptPrinterStage>("processing");

  useEffect(() => {
    if (step !== "confirmed" || !confirmedOrder) return;

    setReceiptStage("printing");

    const timer = window.setTimeout(() => {
      setReceiptStage("complete");
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [step, confirmedOrder]);

  const enrichedItems = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));

    return cart
      .map((item) => {
        const product = productMap.get(item.productId);
        if (!product) return null;

        const unitPrice = getEffectivePrice(product);

        return {
          product,
          quantity: item.quantity,
          unitPrice,
          lineTotal: unitPrice * item.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, products]);

  const subtotalDzd = useMemo(
    () => enrichedItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [enrichedItems],
  );

  const selectedArea = useMemo(
    () =>
      deliveryAreas.find((a) => a.commune === commune) ||
      deliveryAreas[0] ||
      null,
    [deliveryAreas, commune],
  );

  const requiredMinOrder = useMemo(() => {
    return Math.max(
      settings.delivery.globalMinOrderDzd,
      selectedArea?.minOrderDzd ?? 0,
    );
  }, [settings.delivery.globalMinOrderDzd, selectedArea]);

  const deliveryFeeDzd = useMemo(() => {
    if (!selectedArea) return settings.delivery.defaultDeliveryFeeDzd;

    const freeThreshold = settings.delivery.freeDeliveryThresholdDzd;

    if (freeThreshold > 0 && subtotalDzd >= freeThreshold) {
      return 0;
    }

    return selectedArea.deliveryFeeDzd;
  }, [selectedArea, settings.delivery, subtotalDzd]);

  const totalDzd = subtotalDzd + deliveryFeeDzd;

  if (!isOpen) return null;

  function copyText(text: string, key: string) {
    navigator.clipboard?.writeText(text);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  }

  function handleReceiptFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;

    if (!file) return;

    if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
      setReceiptFile(null);
      setFormError(
        "Format de fichier non accepté. Veuillez choisir une image JPG, PNG, WEBP ou un fichier PDF.",
      );
      e.target.value = "";
      return;
    }

    if (file.size > MAX_RECEIPT_SIZE) {
      setReceiptFile(null);
      setFormError(
        "Le fichier est trop volumineux. La taille maximale autorisée est de 5 Mo.",
      );
      e.target.value = "";
      return;
    }

    setReceiptFile(file);
    setFormError(null);
  }

  function handleProceedToSummary(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (wilaya !== "Alger") {
      setFormError(
        "La livraison HAI SUSHI est exclusivement assurée dans la wilaya d’Alger. Les commandes hors Alger ne peuvent pas être acceptées.",
      );
      return;
    }

    if (customerName.trim().length < 3) {
      setFormError("Veuillez saisir votre nom complet.");
      return;
    }

    const normalizedPhone = customerPhone.replace(/[\s.-]/g, "");

    if (!algerianPhoneRegex.test(normalizedPhone)) {
      setFormError(
        "Veuillez saisir un numéro de téléphone algérien valide (ex : 0784034677).",
      );
      return;
    }

    if (!selectedArea || !commune) {
      setFormError(
        "Veuillez sélectionner une commune éligible dans la wilaya d’Alger.",
      );
      return;
    }

    if (addressDetail.trim().length < 8) {
      setFormError(
        "Veuillez préciser votre adresse exacte (rue, bâtiment, étage ou point de repère).",
      );
      return;
    }

    if (subtotalDzd < requiredMinOrder) {
      setFormError(
        `Le minimum de commande pour ${selectedArea.commune} est de ${formatDzd(
          requiredMinOrder,
        )}.`,
      );
      return;
    }

    if (paymentMethod === "baridimob" && !receiptFile) {
      setFormError(
        "Pour un règlement par BaridiMob, veuillez téléverser la capture d’écran ou le reçu PDF du paiement.",
      );
      return;
    }

    setStep("summary");
  }

  async function handleConfirmOrder() {
    if (!selectedArea) return;

    setSubmitting(true);
    setFormError(null);

    try {
      const orderPayload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.replace(/[\s.-]/g, ""),
        wilaya: "Alger",
        commune: selectedArea.commune,
        addressDetail: addressDetail.trim(),
        deliveryInstructions: deliveryInstructions.trim(),
        paymentMethod,
        transactionReference: transactionReference.trim(),
        senderInfo: senderInfo.trim(),
        items: enrichedItems.map((it) => ({
          productId: it.product.id,
          quantity: it.quantity,
        })),
      };

      let response: Response;

      if (paymentMethod === "baridimob" && receiptFile) {
        const fd = new FormData();
        fd.append("order", JSON.stringify(orderPayload));
        fd.append("receipt", receiptFile);

        response = await fetch("/api/orders", {
          method: "POST",
          body: fd,
        });
      } else {
        response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(orderPayload),
        });
      }

      const data = await response.json();

      if (!response.ok) {
        setFormError(
          data.error || "Une erreur est survenue lors de la validation.",
        );
        return;
      }

      if (!data.order) {
        setFormError(
          "Le serveur n'a pas retourné les informations de commande.",
        );
        return;
      }

      setConfirmedOrder(data.order);
      setReceiptStage("printing");
      onClearCart();
      setStep("confirmed");
    } catch {
      setFormError("Erreur de connexion au serveur. Veuillez réessayer.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetAndClose() {
    if (step === "confirmed") {
      setStep("cart");
      setConfirmedOrder(null);
      setReceiptFile(null);
      setTransactionReference("");
      setSenderInfo("");
      setReceiptStage("processing");
    }

    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#202020]/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Panier et commande"
      onClick={handleResetAndClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full flex flex-col shadow-2xl border-l border-[#DCDCD6]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 bg-[#202020] text-white flex items-center justify-between shrink-0">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#D92826] font-bold">
              HAI SUSHI • ALGER
            </p>

            <h2 className="font-jp-serif text-xl font-bold mt-0.5">
              {step === "cart" && "Votre Panier"}
              {step === "details" && "Livraison & Paiement"}
              {step === "summary" && "Récapitulatif de la Commande"}
              {step === "confirmed" && "Commande Enregistrée"}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Fermer le panier"
            className="w-9 h-9 border border-white/20 hover:bg-[#D92826] hover:border-[#D92826] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        {step !== "confirmed" && enrichedItems.length > 0 && (
          <div className="grid grid-cols-3 bg-[#F2F2F0] border-b border-[#DCDCD6] text-[11px] font-semibold uppercase tracking-wider shrink-0">
            <button
              type="button"
              onClick={() => setStep("cart")}
              className={`py-2.5 text-center border-b-2 transition-colors cursor-pointer ${
                step === "cart"
                  ? "border-[#D92826] text-[#202020] bg-white"
                  : "border-transparent text-[#666661]"
              }`}
            >
              1. Panier
            </button>

            <button
              type="button"
              onClick={() => {
                if (enrichedItems.length > 0) setStep("details");
              }}
              className={`py-2.5 text-center border-b-2 transition-colors cursor-pointer ${
                step === "details"
                  ? "border-[#D92826] text-[#202020] bg-white"
                  : "border-transparent text-[#666661]"
              }`}
            >
              2. Livraison
            </button>

            <div
              className={`py-2.5 text-center border-b-2 ${
                step === "summary"
                  ? "border-[#D92826] text-[#202020] bg-white"
                  : "border-transparent text-[#666661]"
              }`}
            >
              3. Validation
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* STEP 1: CART */}
          {step === "cart" && (
            <>
              {enrichedItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <div className="w-14 h-14 border border-[#DCDCD6] bg-[#F2F2F0] flex items-center justify-center font-jp-serif text-xl text-[#D92826] mb-4">
                    鮨
                  </div>

                  <p className="font-jp-serif text-xl font-bold text-[#202020]">
                    Votre panier est vide
                  </p>

                  <p className="text-sm text-[#666661] mt-2 max-w-xs">
                    Parcourez notre carte pour composer votre sélection de
                    sushis livrés à domicile sur Alger.
                  </p>

                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 px-6 h-11 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Découvrir le menu
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-3 bg-[#F2F2F0] border-l-2 border-[#D92826] text-xs text-[#3A3A38] flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#D92826] shrink-0" />
                    <span>
                      Commande exclusivement en ligne • Livraison à domicile
                      dans la wilaya d’Alger.
                    </span>
                  </div>

                  {/* Commune Quick Fee Estimator */}
                  <div className="p-3.5 border border-[#E2E2DC] bg-white">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666661] mb-1.5">
                      Commune de livraison (Alger)
                    </label>

                    <select
                      value={commune}
                      onChange={(e) => setCommune(e.target.value)}
                      className="w-full h-10 px-3 border border-[#CFCFC8] text-sm bg-white focus:outline-none focus:border-[#202020]"
                    >
                      {deliveryAreas.map((area) => (
                        <option key={area.id} value={area.commune}>
                          {area.commune} — Livraison{" "}
                          {formatDzd(area.deliveryFeeDzd)} (
                          {area.estimatedMinutes})
                        </option>
                      ))}
                    </select>

                    {settings.delivery.freeDeliveryThresholdDzd > 0 && (
                      <p className="text-[11px] text-[#666661] mt-1.5">
                        {subtotalDzd >=
                        settings.delivery.freeDeliveryThresholdDzd ? (
                          <span className="text-emerald-700 font-semibold">
                            ✓ Livraison offerte appliquée sur votre commande !
                          </span>
                        ) : (
                          <>
                            Plus que{" "}
                            <strong className="font-mono-tabular text-[#202020]">
                              {formatDzd(
                                settings.delivery.freeDeliveryThresholdDzd -
                                  subtotalDzd,
                              )}
                            </strong>{" "}
                            pour bénéficier de la livraison offerte.
                          </>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Items list */}
                  <div className="divide-y divide-[#E5E5E0] border-t border-b border-[#E5E5E0]">
                    {enrichedItems.map(
                      ({ product, quantity, unitPrice, lineTotal }) => (
                        <div
                          key={product.id}
                          className="py-4 flex items-start gap-3.5"
                        >
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-20 h-16 object-cover bg-[#202020] shrink-0 border border-[#E5E5E0]"
                          />

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold text-[#202020] leading-snug">
                                  {product.name}
                                </h4>

                                <p className="text-xs text-[#666661] font-mono-tabular mt-0.5">
                                  {formatDzd(unitPrice)}
                                  {product.pieceCount
                                    ? ` • ${product.pieceCount} pces`
                                    : ""}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => onRemoveItem(product.id)}
                                aria-label={`Retirer ${product.name}`}
                                className="text-[#8A8A84] hover:text-[#D92826] p-1 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="mt-3 flex items-center justify-between">
                              <div className="inline-flex items-center border border-[#CFCFC8] h-8">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateQuantity(product.id, -1)
                                  }
                                  className="w-8 h-full flex items-center justify-center hover:bg-[#F2F2F0] cursor-pointer"
                                  aria-label="Diminuer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>

                                <span className="w-8 text-center font-mono-tabular text-xs font-bold">
                                  {quantity}
                                </span>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateQuantity(product.id, 1)
                                  }
                                  className="w-8 h-full flex items-center justify-center hover:bg-[#F2F2F0] cursor-pointer"
                                  aria-label="Augmenter"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <span className="font-mono-tabular text-sm font-bold text-[#202020]">
                                {formatDzd(lineTotal)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ),
                    )}
                  </div>

                  {subtotalDzd < requiredMinOrder && (
                    <div className="p-3 bg-amber-50 border-l-2 border-amber-600 text-xs text-amber-900">
                      Minimum de commande pour{" "}
                      <strong>{selectedArea?.commune || "Alger"}</strong> :{" "}
                      <strong className="font-mono-tabular">
                        {formatDzd(requiredMinOrder)}
                      </strong>{" "}
                      (manque{" "}
                      <span className="font-mono-tabular font-semibold">
                        {formatDzd(requiredMinOrder - subtotalDzd)}
                      </span>
                      ).
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* STEP 2: DELIVERY ADDRESS & PAYMENT */}
          {step === "details" && (
            <form
              id="checkout-details-form"
              onSubmit={handleProceedToSummary}
              className="space-y-6"
            >
              {formError && (
                <div className="p-3.5 bg-red-50 border-l-2 border-[#D92826] text-xs text-[#9E1C1A] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#202020] border-b border-[#E5E5E0] pb-2">
                  Coordonnées & Adresse de Livraison
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#202020] mb-1">
                      Nom complet *
                    </label>

                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ex : Karim Benali"
                      className="w-full h-10 px-3 border border-[#CFCFC8] text-sm focus:outline-none focus:border-[#202020]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#202020] mb-1">
                      Numéro de téléphone *
                    </label>

                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Ex : 0784 03 46 77"
                      className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular focus:outline-none focus:border-[#202020]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#202020] mb-1">
                      Wilaya *
                    </label>

                    <select
                      value={wilaya}
                      onChange={(e) =>
                        setWilaya(e.target.value as "Alger" | "Hors_Alger")
                      }
                      className="w-full h-10 px-3 border border-[#CFCFC8] text-sm bg-white focus:outline-none focus:border-[#202020]"
                    >
                      <option value="Alger">16 — Alger</option>
                      <option value="Hors_Alger">
                        Autre wilaya (Hors zone de livraison)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#202020] mb-1">
                      Commune d’Alger *
                    </label>

                    <select
                      value={commune}
                      disabled={wilaya !== "Alger"}
                      onChange={(e) => setCommune(e.target.value)}
                      className="w-full h-10 px-3 border border-[#CFCFC8] text-sm bg-white focus:outline-none focus:border-[#202020] disabled:bg-[#F2F2F0] disabled:text-[#8A8A84]"
                    >
                      {deliveryAreas.map((area) => (
                        <option key={area.id} value={area.commune}>
                          {area.commune} ({formatDzd(area.deliveryFeeDzd)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {wilaya !== "Alger" && (
                  <div className="p-3.5 bg-red-50 border border-[#D92826] text-xs text-[#9E1C1A]">
                    <strong>Zone non couverte :</strong> HAI SUSHI livre
                    exclusivement à domicile dans la wilaya d’Alger. Il est
                    impossible de soumettre une commande hors d’Alger.
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#202020] mb-1">
                    Adresse détaillée de livraison *
                  </label>

                  <textarea
                    rows={2}
                    required
                    value={addressDetail}
                    onChange={(e) => setAddressDetail(e.target.value)}
                    placeholder="Rue, numéro de bâtiment, résidence, étage, repère..."
                    className="w-full p-3 border border-[#CFCFC8] text-sm focus:outline-none focus:border-[#202020]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#202020] mb-1">
                    Instructions complémentaires pour le livreur (optionnel)
                  </label>

                  <input
                    type="text"
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="Ex : Appeler en arrivant devant le portail..."
                    className="w-full h-10 px-3 border border-[#CFCFC8] text-sm focus:outline-none focus:border-[#202020]"
                  />
                </div>
              </div>

              {/* PAYMENT METHODS */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#202020] border-b border-[#E5E5E0] pb-2">
                  Mode de Paiement
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {settings.payment.cashEnabled && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("cash_on_delivery")}
                      className={`p-4 border text-left transition-all cursor-pointer ${
                        paymentMethod === "cash_on_delivery"
                          ? "border-[#D92826] bg-[#F2F2F0]/70 ring-1 ring-[#D92826]"
                          : "border-[#CFCFC8] bg-white hover:border-[#202020]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <Banknote className="w-5 h-5 text-[#D92826]" />
                        <span
                          className={`w-3.5 h-3.5 border flex items-center justify-center ${
                            paymentMethod === "cash_on_delivery"
                              ? "border-[#D92826] bg-[#D92826]"
                              : "border-[#999]"
                          }`}
                        />
                      </div>

                      <p className="text-xs font-bold uppercase tracking-wide text-[#202020]">
                        Paiement à la livraison
                      </p>

                      <p className="text-[11px] text-[#666661] mt-1">
                        Règlement en espèces (DZD) à la réception.
                      </p>
                    </button>
                  )}

                  {settings.payment.baridimobEnabled && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("baridimob")}
                      className={`p-4 border text-left transition-all cursor-pointer ${
                        paymentMethod === "baridimob"
                          ? "border-[#D92826] bg-[#F2F2F0]/70 ring-1 ring-[#D92826]"
                          : "border-[#CFCFC8] bg-white hover:border-[#202020]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <Smartphone className="w-5 h-5 text-[#D92826]" />
                        <span
                          className={`w-3.5 h-3.5 border flex items-center justify-center ${
                            paymentMethod === "baridimob"
                              ? "border-[#D92826] bg-[#D92826]"
                              : "border-[#999]"
                          }`}
                        />
                      </div>

                      <p className="text-xs font-bold uppercase tracking-wide text-[#202020]">
                        BaridiMob (Algérie Poste)
                      </p>

                      <p className="text-[11px] text-[#666661] mt-1">
                        Virement RIP + envoi de la capture du reçu.
                      </p>
                    </button>
                  )}
                </div>

                {/* BaridiMob Instructions & Receipt Upload */}
                {paymentMethod === "baridimob" && (
                  <div className="p-4 bg-[#F2F2F0] border border-[#DCDCD6] space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#202020]">
                        Coordonnées BaridiMob HAI SUSHI
                      </span>

                      <span className="text-[11px] px-2 py-0.5 bg-[#202020] text-white font-semibold">
                        Vérification manuelle
                      </span>
                    </div>

                    <div className="bg-white p-3 border border-[#E2E2DC] space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#666661]">RIP CCP :</span>

                        <div className="flex items-center gap-1.5">
                          <strong className="font-mono-tabular text-[#202020] select-all">
                            {settings.payment.ripNumber}
                          </strong>

                          <button
                            type="button"
                            onClick={() =>
                              copyText(settings.payment.ripNumber, "rip")
                            }
                            className="p-1 text-[#666661] hover:text-[#D92826] cursor-pointer"
                            title="Copier le RIP"
                          >
                            {copiedField === "rip" ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#666661]">Titulaire :</span>
                        <strong className="text-[#202020]">
                          {settings.payment.accountHolder}
                        </strong>
                      </div>

                      {settings.payment.baridimobPhone && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#666661]">Contact :</span>
                          <strong className="font-mono-tabular text-[#202020]">
                            {settings.payment.baridimobPhone}
                          </strong>
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#ECECE7] flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#202020]">
                          Montant exact à transférer :
                        </span>

                        <strong className="font-mono-tabular text-sm text-[#D92826]">
                          {formatDzd(totalDzd)}
                        </strong>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#4E4E4A] leading-relaxed">
                      {settings.payment.paymentInstructions}
                    </p>

                    <div className="space-y-2.5 pt-1">
                      <div>
                        <label className="block text-xs font-semibold text-[#202020] mb-1">
                          Capture d’écran ou reçu PDF BaridiMob * (max 5 Mo)
                        </label>

                        <label className="flex items-center justify-center gap-2 w-full min-h-[52px] px-3 py-2.5 bg-white border border-dashed border-[#202020] hover:border-[#D92826] text-xs font-medium text-[#202020] cursor-pointer transition-colors">
                          <Upload className="w-4 h-4 text-[#D92826] shrink-0" />

                          <span className="truncate">
                            {receiptFile
                              ? `${receiptFile.name} (${Math.round(
                                  receiptFile.size / 1024,
                                )} Ko)`
                              : "Choisir la capture d’écran ou le reçu PDF"}
                          </span>

                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            onChange={handleReceiptFileChange}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={transactionReference}
                          onChange={(e) =>
                            setTransactionReference(e.target.value)
                          }
                          placeholder="Réf. transaction (optionnel)"
                          className="h-9 px-3 bg-white border border-[#CFCFC8] text-xs"
                        />

                        <input
                          type="text"
                          value={senderInfo}
                          onChange={(e) => setSenderInfo(e.target.value)}
                          placeholder="Nom / RIP émetteur (optionnel)"
                          className="h-9 px-3 bg-white border border-[#CFCFC8] text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </form>
          )}

          {/* STEP 3: COMPLETE ORDER SUMMARY */}
          {step === "summary" && (
            <div className="space-y-5">
              {formError && (
                <div className="p-3.5 bg-red-50 border-l-2 border-[#D92826] text-xs text-[#9E1C1A] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="p-4 bg-[#F2F2F0] border border-[#DCDCD6] space-y-2 text-xs">
                <p className="font-bold uppercase tracking-wider text-[#202020] mb-1">
                  Informations de livraison
                </p>

                <p>
                  <span className="text-[#666661]">Destinataire :</span>{" "}
                  <strong>{customerName}</strong> ({customerPhone})
                </p>

                <p>
                  <span className="text-[#666661]">Zone :</span>{" "}
                  <strong>{selectedArea?.commune}, Wilaya d’Alger</strong> (
                  {selectedArea?.estimatedMinutes})
                </p>

                <p>
                  <span className="text-[#666661]">Adresse :</span>{" "}
                  {addressDetail}
                </p>

                {deliveryInstructions && (
                  <p>
                    <span className="text-[#666661]">Instructions :</span>{" "}
                    {deliveryInstructions}
                  </p>
                )}
              </div>

              <div className="p-4 bg-white border border-[#DCDCD6] space-y-2.5 text-xs">
                <p className="font-bold uppercase tracking-wider text-[#202020] pb-2 border-b border-[#ECECE7]">
                  Détail des articles commandés
                </p>

                {enrichedItems.map(
                  ({ product, quantity, unitPrice, lineTotal }) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono-tabular font-bold text-[#D92826]">
                          {quantity}×
                        </span>{" "}
                        <span className="font-medium text-[#202020]">
                          {product.name}
                        </span>
                        <span className="text-[#777] font-mono-tabular ml-1">
                          ({formatDzd(unitPrice)})
                        </span>
                      </div>

                      <span className="font-mono-tabular font-semibold text-[#202020]">
                        {formatDzd(lineTotal)}
                      </span>
                    </div>
                  ),
                )}

                <div className="pt-3 mt-3 border-t border-[#E5E5E0] space-y-1.5">
                  <div className="flex justify-between text-[#666661]">
                    <span>Sous-total</span>
                    <span className="font-mono-tabular">
                      {formatDzd(subtotalDzd)}
                    </span>
                  </div>

                  <div className="flex justify-between text-[#666661]">
                    <span>Livraison ({selectedArea?.commune})</span>
                    <span className="font-mono-tabular">
                      {deliveryFeeDzd === 0
                        ? "Offerte (0 DZD)"
                        : formatDzd(deliveryFeeDzd)}
                    </span>
                  </div>

                  <div className="flex justify-between text-base font-bold text-[#202020] pt-2 border-t border-[#202020]">
                    <span>Total à régler</span>
                    <span className="font-mono-tabular text-[#D92826]">
                      {formatDzd(totalDzd)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-[#F2F2F0] border-l-2 border-[#202020] text-xs space-y-1">
                <p className="font-bold text-[#202020] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#D92826]" />
                  Mode de règlement sélectionné :{" "}
                  {paymentMethod === "baridimob"
                    ? "BaridiMob"
                    : "Paiement en espèces à la livraison"}
                </p>

                {paymentMethod === "baridimob" ? (
                  <p className="text-[#555]">
                    Justificatif joint : <strong>{receiptFile?.name}</strong> •
                    Statut initial : <strong>En attente de vérification</strong>
                    .
                  </p>
                ) : (
                  <p className="text-[#555]">
                    Vous paierez <strong>{formatDzd(totalDzd)}</strong> en
                    espèces à l’arrivée du livreur.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: CONFIRMED RECEIPT */}
          {step === "confirmed" && confirmedOrder && (
            <div className="py-4 space-y-6">
              <ReceiptPrinter.Root stage={receiptStage}>
                <ReceiptPrinter.Machine>
                  <ReceiptPrinter.Header>
                    <div className="flex items-center gap-2 text-white">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D92826]">
                        <CheckCircle2 className="h-5 w-5" />
                      </span>

                      <div>
                        <p className="text-sm font-bold">HAI SUSHI</p>
                        <p className="text-[10px] text-white/60">
                          Système de commande
                        </p>
                      </div>
                    </div>

                    <span className="text-[10px] uppercase tracking-wider text-white/60">
                      Reçu
                    </span>
                  </ReceiptPrinter.Header>

                  <ReceiptPrinter.Screen>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">IMPRIMANTE</span>

                      <span className="text-[10px] font-semibold text-[#D92826]">
                        {receiptStage === "complete" ? "TERMINÉ" : "EN COURS"}
                      </span>
                    </div>

                    <p className="mt-2 text-[11px] text-gray-600">
                      {receiptStage === "complete"
                        ? "Votre reçu est prêt."
                        : "Impression de votre reçu en cours..."}
                    </p>

                    <ReceiptPrinter.Status />
                  </ReceiptPrinter.Screen>

                  <ReceiptPrinter.Output>
                    <ReceiptPrinter.Paper>
                      <div className="text-center">
                        <p className="text-lg font-black tracking-widest">
                          HAI SUSHI
                        </p>

                        <p className="text-[9px] tracking-widest text-gray-500">
                          COMMANDE • ALGER
                        </p>

                        <div className="my-4 border-t border-dashed border-gray-400" />

                        <p className="text-[10px] text-gray-500">
                          RÉFÉRENCE DE COMMANDE
                        </p>

                        <p className="mt-1 text-lg font-black">
                          {confirmedOrder.orderNumber}
                        </p>
                      </div>

                      <div className="my-4 border-t border-dashed border-gray-400" />

                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between gap-2">
                          <span>Client</span>
                          <strong>{confirmedOrder.customerName}</strong>
                        </div>

                        <div className="flex justify-between gap-2">
                          <span>Téléphone</span>
                          <strong>{confirmedOrder.customerPhone}</strong>
                        </div>

                        <div className="flex justify-between gap-2">
                          <span>Commune</span>
                          <strong>{confirmedOrder.commune}</strong>
                        </div>
                      </div>

                      <div className="my-4 border-t border-dashed border-gray-400" />

                      <p className="mb-3 text-center text-[10px] font-bold tracking-widest">
                        DÉTAIL DE LA COMMANDE
                      </p>

                      <div className="space-y-2 text-xs">
                        {confirmedOrder.items.map((item, index) => (
                          <div
                            key={`${item.productName}-${index}`}
                            className="flex justify-between gap-3"
                          >
                            <span>
                              {item.quantity} × {item.productName}
                            </span>

                            <strong className="whitespace-nowrap">
                              {formatDzd(item.lineTotalDzd)}
                            </strong>
                          </div>
                        ))}
                      </div>

                      <div className="my-4 border-t border-dashed border-gray-400" />

                      <div className="flex justify-between text-sm font-black">
                        <span>TOTAL</span>
                        <span>{formatDzd(confirmedOrder.totalDzd)}</span>
                      </div>

                      <p className="mt-4 text-center text-[9px] text-gray-500">
                        MERCI POUR VOTRE COMMANDE !
                      </p>
                    </ReceiptPrinter.Paper>
                  </ReceiptPrinter.Output>
                </ReceiptPrinter.Machine>
              </ReceiptPrinter.Root>

              {/* ORDER CONFIRMATION */}
              <div className="p-6 bg-[#202020] text-white border-t-4 border-[#D92826]">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                  <CheckCircle2 className="w-4 h-4" />
                  Commande transmise avec succès
                </div>

                <h3 className="font-jp-serif text-2xl font-bold mt-2">
                  Merci, {confirmedOrder.customerName} !
                </h3>

                <p className="text-xs text-white/75 mt-1.5 leading-relaxed">
                  Conservez précieusement votre référence unique pour suivre
                  l’avancement de votre livraison sur Alger.
                </p>

                <div className="mt-5 p-3.5 bg-white/10 border border-white/15 flex items-center justify-between">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-white/60">
                      Référence de commande
                    </span>

                    <span className="font-mono-tabular text-lg font-bold text-white">
                      {confirmedOrder.orderNumber}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      copyText(confirmedOrder.orderNumber, "orderNo")
                    }
                    className="px-3 py-1.5 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === "orderNo" ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Copiée
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copier
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="p-4 border border-[#DCDCD6] bg-[#F2F2F0] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#666661]">Statut commande :</span>
                  <strong className="text-[#202020]">
                    {confirmedOrder.orderStatus}
                  </strong>
                </div>

                <div className="flex justify-between">
                  <span className="text-[#666661]">Statut paiement :</span>
                  <strong className="text-[#202020]">
                    {confirmedOrder.paymentStatus}
                  </strong>
                </div>

                <div className="flex justify-between">
                  <span className="text-[#666661]">Livraison estimée :</span>
                  <strong className="text-[#202020]">
                    {confirmedOrder.commune} ({confirmedOrder.estimatedMinutes})
                  </strong>
                </div>

                <div className="flex justify-between pt-2 border-t border-[#DCDCD6] text-sm">
                  <span className="font-bold text-[#202020]">Total :</span>
                  <strong className="font-mono-tabular text-[#D92826]">
                    {formatDzd(confirmedOrder.totalDzd)}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full h-11 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Retourner à l’accueil HAI SUSHI
              </button>
            </div>
          )}
        </div>

        {/* Sticky Footer Totals & Actions */}
        {step !== "confirmed" && enrichedItems.length > 0 && (
          <div className="p-5 bg-[#F2F2F0] border-t border-[#DCDCD6] shrink-0 space-y-3">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#555]">
                <span>Sous-total</span>
                <span className="font-mono-tabular font-medium">
                  {formatDzd(subtotalDzd)}
                </span>
              </div>

              <div className="flex justify-between text-[#555]">
                <span>Livraison ({selectedArea?.commune || "Alger"})</span>
                <span className="font-mono-tabular font-medium">
                  {deliveryFeeDzd === 0 ? "Offerte" : formatDzd(deliveryFeeDzd)}
                </span>
              </div>

              <div className="flex justify-between text-base font-bold text-[#202020] pt-1.5 border-t border-[#DCDCD6]">
                <span>Total (DZD)</span>
                <span className="font-mono-tabular text-[#D92826]">
                  {formatDzd(totalDzd)}
                </span>
              </div>
            </div>

            {step === "cart" && (
              <button
                type="button"
                disabled={subtotalDzd < requiredMinOrder}
                onClick={() => {
                  setFormError(null);
                  setStep("details");
                }}
                className="w-full h-12 bg-[#D92826] hover:bg-[#B51E1C] disabled:bg-[#BDBDB6] text-white text-xs font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Passer à la livraison</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {step === "details" && (
              <div className="grid grid-cols-12 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep("cart")}
                  className="col-span-4 h-12 border border-[#202020] text-[#202020] hover:bg-[#202020] hover:text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Panier
                </button>

                <button
                  type="submit"
                  form="checkout-details-form"
                  disabled={wilaya !== "Alger"}
                  className="col-span-8 h-12 bg-[#D92826] hover:bg-[#B51E1C] disabled:bg-[#BDBDB6] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Vérifier le récapitulatif</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {step === "summary" && (
              <div className="grid grid-cols-12 gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep("details")}
                  className="col-span-4 h-12 border border-[#202020] text-[#202020] hover:bg-[#202020] hover:text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Modifier
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmOrder}
                  className="col-span-8 h-12 bg-[#D92826] hover:bg-[#B51E1C] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {submitting
                    ? "Validation en cours..."
                    : "Confirmer ma commande"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
