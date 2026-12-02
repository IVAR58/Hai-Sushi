"use client";

import React, { useState } from "react";
import { X, Plus, Minus, ShoppingBag, Sparkles } from "lucide-react";
import { formatDzd } from "@/lib/constants";
import { getEffectivePrice, StoreCategory, StoreProduct } from "./types";

interface ProductDetailModalProps {
  product: StoreProduct | null;
  category?: StoreCategory;
  onClose: () => void;
  onAddToCart: (product: StoreProduct, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  category,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);

  if (!product) return null;

  const effectivePrice = getEffectivePrice(product);
  const hasPromo = effectivePrice < product.priceDzd;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202020]/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-white border border-[#DCDCD6] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-3 right-3 z-10 w-9 h-9 bg-[#202020] text-white flex items-center justify-center hover:bg-[#D92826] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Image */}
        <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[380px] bg-[#202020] overflow-hidden">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {product.isBestseller && (
              <span className="px-2.5 py-1 bg-[#202020] text-white text-[11px] font-semibold tracking-wider uppercase">
                Incontournable
              </span>
            )}
            {hasPromo && (
              <span className="px-2.5 py-1 bg-[#D92826] text-white text-[11px] font-semibold tracking-wider uppercase">
                Offre Spéciale
              </span>
            )}
          </div>
          {product.pieceCount && (
            <div className="absolute bottom-3 left-3 px-2.5 py-1 bg-white/95 text-[#202020] text-xs font-semibold tracking-wide">
              {product.pieceCount} {product.pieceCount > 1 ? "pièces" : "unité"}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="p-6 sm:p-8 flex flex-col justify-between bg-white">
          <div>
            {category && (
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D92826] mb-2">
                {category.name}
              </p>
            )}
            <h3
              id="modal-product-title"
              className="font-jp-serif text-2xl sm:text-3xl font-bold text-[#202020] leading-tight"
            >
              {product.name}
            </h3>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono-tabular text-2xl font-bold text-[#202020]">
                {formatDzd(effectivePrice)}
              </span>
              {hasPromo && (
                <span className="font-mono-tabular text-sm line-through text-[#7A7A75]">
                  {formatDzd(product.priceDzd)}
                </span>
              )}
            </div>

            <div className="my-5 h-px bg-[#E5E5E0]" />

            <p className="text-sm text-[#3A3A38] leading-relaxed">
              {product.description}
            </p>

            {product.ingredients && (
              <div className="mt-5 p-3.5 bg-[#F2F2F0] border-l-2 border-[#D92826]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#202020] flex items-center gap-1.5 mb-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#D92826]" />
                  Composition & Ingrédients
                </p>
                <p className="text-xs text-[#4F4F4B] leading-relaxed">
                  {product.ingredients}
                </p>
              </div>
            )}
          </div>

          <div className="mt-8 pt-4 border-t border-[#E5E5E0]">
            {product.isAvailable ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-[#202020] h-11">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-full flex items-center justify-center text-[#202020] hover:bg-[#F2F2F0] cursor-pointer"
                    aria-label="Diminuer la quantité"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono-tabular text-sm font-semibold">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(30, q + 1))}
                    className="w-10 h-full flex items-center justify-center text-[#202020] hover:bg-[#F2F2F0] cursor-pointer"
                    aria-label="Augmenter la quantité"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(product, qty);
                    onClose();
                  }}
                  className="flex-1 h-11 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs sm:text-sm font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer px-4"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Ajouter • {formatDzd(effectivePrice * qty)}</span>
                </button>
              </div>
            ) : (
              <div className="w-full h-11 bg-[#E5E5E0] text-[#666661] text-xs font-semibold uppercase tracking-wider flex items-center justify-center">
                Momentanément indisponible
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
