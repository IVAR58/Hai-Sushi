"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ShoppingBag,
  Search,
  Plus,
  Minus,
  Clock,
  MapPin,
  Phone,
  CheckCircle2,
  Eye,
  Menu,
  X,
  ArrowUpRight,
  Truck,
  Sparkles,
  PackageCheck,
} from "lucide-react";
import { HaiSushiLogo } from "@/components/HaiSushiLogo";
import {
  HankoSeal,
  JapaneseWaveDivider,
} from "@/components/JapanesePatterns";
import { formatDzd } from "@/lib/constants";
import {
  CartItem,
  getEffectivePrice,
  StoreCategory,
  StoreDeliveryArea,
  StorefrontPublicSettings,
  StoreProduct,
} from "./types";
import { ProductDetailModal } from "./ProductDetailModal";
import { CartCheckoutDrawer } from "./CartCheckoutDrawer";
import { OrderTrackingModal } from "./OrderTrackingModal";

interface StorefrontClientProps {
  initialCategories: StoreCategory[];
  initialProducts: StoreProduct[];
  initialDeliveryAreas: StoreDeliveryArea[];
  initialSettings: StorefrontPublicSettings;
}

const CART_STORAGE_KEY = "hai_sushi_cart_v1";

const JAPANESE_NUMERALS = ["壱", "弐", "参", "肆", "伍", "陸", "漆", "捌"];

const TESTIMONIALS = [
  {
    name: "Yasmine K.",
    commune: "Hydra, Alger",
    quote:
      "Fraîcheur irréprochable et découpe digne d’une grande table japonaise. Le Dragon Rouge Aburi arrive toujours à température idéale dans un coffret très soigné.",
    ordered: "Box HAI Signature — 24 Pièces",
  },
  {
    name: "Mehdi B.",
    commune: "El Biar, Alger",
    quote:
      "Commande en ligne fluide en deux minutes, livraison ponctuelle en 30 minutes sur El Biar. Le riz vinaigré est parfaitement assaisonné et le saumon fond en bouche.",
    ordered: "Crispy Hot Volcano & Nigiri Saumon",
  },
  {
    name: "Nadia A.",
    commune: "Dély Ibrahim, Alger",
    quote:
      "Le Plateau Prestige 42 pièces a fait l’unanimité lors de notre dîner en famille. Le règlement par BaridiMob avec suivi de commande est super pratique.",
    ordered: "Plateau Prestige Alger — 42 Pièces",
  },
];

export function StorefrontClient({
  initialCategories,
  initialProducts,
  initialDeliveryAreas,
  initialSettings,
}: StorefrontClientProps) {
  const [categories] = useState<StoreCategory[]>(initialCategories);
  const [products] = useState<StoreProduct[]>(initialProducts);
  const [deliveryAreas] = useState<StoreDeliveryArea[]>(initialDeliveryAreas);
  const [settings] = useState<StorefrontPublicSettings>(initialSettings);

  // Cart state persisted in localStorage
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Menu filters
  const [selectedCategoryId, setSelectedCategoryId] = useState<
    number | "all" | "promos"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [communeSearch, setCommuneSearch] = useState("");
  const [activeProductModal, setActiveProductModal] =
    useState<StoreProduct | null>(null);

  // Subtle hero parallax
  const { scrollY } = useScroll();
  const heroVideoY = useTransform(scrollY, [0, 700], [0, 110]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(CART_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const validIds = new Set(
              products
                .filter((p) => p.isActive && p.isAvailable)
                .map((p) => p.id)
            );
            setCart(
              parsed.filter(
                (item: CartItem) =>
                  validIds.has(item.productId) &&
                  Number.isInteger(item.quantity) &&
                  item.quantity > 0
              )
            );
          }
        }
      } catch {
        // Ignore storage errors
      } finally {
        setCartHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [products]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart, cartHydrated]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }

  function addToCart(product: StoreProduct, quantity: number = 1) {
    if (!product.isAvailable) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Math.min(50, i.quantity + quantity) }
            : i
        );
      }
      return [...prev, { productId: product.id, quantity }];
    });
    showToast(`${product.name} ajouté au panier`);
  }

  function updateCartQuantity(productId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeCartItem(productId: number) {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }

  function clearCart() {
    setCart([]);
  }

  const cartQuantityMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of cart) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [cart]);

  const totalCartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const totalCartAmount = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return cart.reduce((sum, item) => {
      const prod = map.get(item.productId);
      if (!prod) return sum;
      return sum + getEffectivePrice(prod) * item.quantity;
    }, 0);
  }, [cart, products]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const featuredCollections = useMemo(
    () => categories.slice(0, 4),
    [categories]
  );

  const bestsellers = useMemo(
    () => products.filter((p) => p.isBestseller).slice(0, 6),
    [products]
  );

  const promoProducts = useMemo(
    () =>
      products
        .filter(
          (p) =>
            p.promoPriceDzd != null &&
            p.promoPriceDzd > 0 &&
            p.promoPriceDzd < p.priceDzd
        )
        .slice(0, 4),
    [products]
  );

  const filteredMenuProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId === "promos") {
        if (
          !(
            p.promoPriceDzd != null &&
            p.promoPriceDzd > 0 &&
            p.promoPriceDzd < p.priceDzd
          )
        ) {
          return false;
        }
      } else if (
        selectedCategoryId !== "all" &&
        p.categoryId !== selectedCategoryId
      ) {
        return false;
      }

      if (!q) return true;
      const catName = p.categoryId
        ? categoryMap.get(p.categoryId)?.name.toLowerCase() || ""
        : "";
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.ingredients && p.ingredients.toLowerCase().includes(q)) ||
        catName.includes(q)
      );
    });
  }, [products, selectedCategoryId, searchQuery, categoryMap]);

  const filteredCommunes = useMemo(() => {
    const q = communeSearch.trim().toLowerCase();
    if (!q) return deliveryAreas;
    return deliveryAreas.filter((a) => a.commune.toLowerCase().includes(q));
  }, [deliveryAreas, communeSearch]);

  function handleSelectCategoryAndScroll(catId: number | "all" | "promos") {
    setSelectedCategoryId(catId);
    const el = document.getElementById("la-carte");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F2F0] text-[#202020]">
      {/* Top Announcement Bar */}
      {settings.website.announcementBanner && (
        <div className="bg-[#D92826] text-white text-[11px] sm:text-xs font-semibold tracking-[0.14em] uppercase py-2.5 px-4 text-center">
          {settings.website.announcementBanner}
        </div>
      )}

      {/* Sticky Navigation Header (NO Admin link anywhere!) */}
      <header className="sticky top-0 z-40 bg-[#202020] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <a href="#accueil" className="shrink-0">
            <HaiSushiLogo theme="dark" compact />
          </a>

          <nav
            className="hidden lg:flex items-center gap-8 text-xs font-semibold uppercase tracking-[0.16em]"
            aria-label="Navigation principale"
          >
            <a
              href="#collections"
              className="text-white/85 hover:text-[#D92826] transition-colors"
            >
              Collections
            </a>
            <a
              href="#incontournables"
              className="text-white/85 hover:text-[#D92826] transition-colors"
            >
              Incontournables
            </a>
            <a
              href="#la-carte"
              className="text-white/85 hover:text-[#D92826] transition-colors"
            >
              La Carte
            </a>
            <a
              href="#offres"
              className="text-white/85 hover:text-[#D92826] transition-colors"
            >
              Offres
            </a>
            <a
              href="#livraison"
              className="text-white/85 hover:text-[#D92826] transition-colors"
            >
              Livraison Alger
            </a>
            <button
              type="button"
              onClick={() => setIsTrackingOpen(true)}
              className="text-white/85 hover:text-[#D92826] transition-colors uppercase tracking-[0.16em] cursor-pointer"
            >
              Suivi Commande
            </button>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={`tel:${settings.website.contactPhone.replace(/\s+/g, "")}`}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-tabular text-white/80 hover:text-white px-3 py-2 border border-white/15"
            >
              <Phone className="w-3.5 h-3.5 text-[#D92826]" />
              <span>{settings.website.contactPhone}</span>
            </a>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="h-11 px-4 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2.5 transition-colors cursor-pointer"
              aria-label="Ouvrir le panier"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Panier</span>
              <span className="px-1.5 py-0.5 bg-[#202020] text-white font-mono-tabular text-[11px]">
                {totalCartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-label="Menu mobile"
              className="lg:hidden w-11 h-11 border border-white/20 flex items-center justify-center text-white hover:border-[#D92826] cursor-pointer"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {isMobileMenuOpen && (
          <div className="lg:hidden bg-[#202020] border-t border-white/10 px-6 py-5 space-y-3.5 text-xs font-semibold uppercase tracking-[0.16em]">
            <a
              href="#collections"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block py-1.5 text-white/90 hover:text-[#D92826]"
            >
              Collections Signatures
            </a>
            <a
              href="#incontournables"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block py-1.5 text-white/90 hover:text-[#D92826]"
            >
              Nos Incontournables
            </a>
            <a
              href="#la-carte"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block py-1.5 text-white/90 hover:text-[#D92826]"
            >
              La Carte Complète
            </a>
            <a
              href="#offres"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block py-1.5 text-white/90 hover:text-[#D92826]"
            >
              Offres Spéciales
            </a>
            <a
              href="#livraison"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block py-1.5 text-white/90 hover:text-[#D92826]"
            >
              Livraison Wilaya d’Alger
            </a>
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                setIsTrackingOpen(true);
              }}
              className="block py-1.5 text-left text-[#D92826] uppercase tracking-[0.16em]"
            >
              Suivre ma commande
            </button>
          </div>
        )}
      </header>

      {/* SECTION 1: CINEMATIC VIDEO HERO */}
      <section
        id="accueil"
        className="relative min-h-[84vh] flex items-center bg-[#202020] text-white overflow-hidden"
      >
        <motion.div
          style={{ y: heroVideoY }}
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={settings.website.heroPosterUrl}
            className="w-full h-full object-cover opacity-55 scale-105"
          >
            <source src={settings.website.heroVideoUrl} type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-[#202020]/60" />
        </motion.div>

        {/* Subtle Architectural Red & White Framing */}
        <div
          className="hidden xl:flex flex-col items-center gap-3 absolute right-10 top-1/2 -translate-y-1/2 text-white/20 select-none pointer-events-none"
          aria-hidden="true"
        >
          <div className="w-px h-20 bg-[#D92826]" />
          <span className="font-jp-serif text-2xl tracking-widest [writing-mode:vertical-rl]">
            ハイ寿司・アルジェ宅配専門
          </span>
          <div className="w-px h-20 bg-white/25" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 w-full">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="max-w-3xl"
          >
            <div className="inline-flex items-center gap-3 mb-6">
              <span className="w-8 h-[2px] bg-[#D92826]" />
              <span className="text-xs font-bold uppercase tracking-[0.25em] text-white/90">
                {settings.website.heroEyebrow}
              </span>
            </div>

            <h1 className="font-jp-serif text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.12] tracking-tight text-white">
              {settings.website.heroTitle}
            </h1>

            <p className="mt-6 text-base sm:text-lg text-white/85 leading-relaxed max-w-2xl">
              {settings.website.heroSubtitle}
            </p>

            {/* Online-only & Algiers Delivery Badges */}
            <div className="mt-7 flex flex-wrap items-center gap-3 text-xs text-white/90">
              <span className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#202020]/85 border border-white/20">
                <span className="w-2 h-2 bg-[#D92826]" />
                Commande exclusivement en ligne
              </span>
              <span className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#202020]/85 border border-white/20">
                <Truck className="w-3.5 h-3.5 text-[#D92826]" />
                Livraison à domicile — Toute la wilaya d’Alger
              </span>
            </div>

            {/* Hero CTA Buttons */}
            <div className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <a
                href="#la-carte"
                className="h-13 px-8 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs sm:text-sm font-bold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2.5 transition-colors"
              >
                <span>Commander maintenant</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
              <a
                href="#collections"
                className="h-13 px-8 bg-transparent hover:bg-white hover:text-[#202020] border border-white text-white text-xs sm:text-sm font-bold uppercase tracking-[0.16em] inline-flex items-center justify-center transition-colors"
              >
                Découvrir le menu
              </a>
            </div>
          </motion.div>
        </div>

        {/* Bottom Architectural Bar */}
        <div className="absolute bottom-0 inset-x-0 bg-[#202020]/90 border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-white/80">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#D92826] shrink-0" />
              <span>{settings.website.openingHoursWeek}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#D92826] shrink-0" />
              <span>{settings.website.openingHoursFriday}</span>
            </div>
            <div className="flex items-center gap-2 sm:justify-end">
              <MapPin className="w-4 h-4 text-[#D92826] shrink-0" />
              <span>100 % En ligne • Livraison Wilaya d’Alger</span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: FEATURED SUSHI COLLECTIONS */}
      <section
        id="collections"
        className="py-20 lg:py-24 bg-seigaiha-light border-b border-[#DCDCD6]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <HankoSeal label="選" />
                <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#D92826]">
                  Collections HAI SUSHI
                </span>
              </div>
              <h2 className="font-jp-serif text-3xl sm:text-4xl font-bold text-[#202020]">
                Nos Collections Signatures
              </h2>
            </div>
            <p className="text-sm text-[#555550] max-w-md">
              Des rouleaux contemporains flambés minute aux découpes pures de
              sashimi, explorez nos univers culinaires préparés à la commande.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredCollections.map((cat, idx) => (
              <motion.button
                key={cat.id}
                type="button"
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                onClick={() => handleSelectCategoryAndScroll(cat.id)}
                className="group text-left bg-white border border-[#DCDCD6] hover:border-[#202020] transition-all overflow-hidden flex flex-col cursor-pointer"
              >
                <div className="relative aspect-[4/3] bg-[#202020] overflow-hidden w-full">
                  {cat.imageUrl && (
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-[#202020]/25 group-hover:bg-[#202020]/10 transition-colors" />
                  <span className="absolute top-3 left-3 w-8 h-8 bg-[#202020] text-white font-jp-serif text-sm flex items-center justify-center border border-white/20">
                    {JAPANESE_NUMERALS[idx] || "壱"}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-jp-serif text-xl font-bold text-[#202020] group-hover:text-[#D92826] transition-colors">
                      {cat.name}
                    </h3>
                    {cat.description && (
                      <p className="text-xs text-[#666661] mt-2 line-clamp-2 leading-relaxed">
                        {cat.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#ECECE7] flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#202020]">
                    <span>Explorer</span>
                    <ArrowUpRight className="w-4 h-4 text-[#D92826] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: BEST-SELLING PRODUCTS */}
      {bestsellers.length > 0 && (
        <section id="incontournables" className="py-20 lg:py-24 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#D92826] mb-2">
                  Plébiscités à Alger
                </p>
                <h2 className="font-jp-serif text-3xl sm:text-4xl font-bold text-[#202020]">
                  Les Incontournables HAI SUSHI
                </h2>
              </div>
              <a
                href="#la-carte"
                className="text-xs font-bold uppercase tracking-[0.16em] text-[#202020] hover:text-[#D92826] inline-flex items-center gap-1.5 border-b border-[#202020] pb-1 self-start md:self-auto"
              >
                <span>Voir toute la carte</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {bestsellers.map((product, idx) => {
                const effectivePrice = getEffectivePrice(product);
                const hasPromo = effectivePrice < product.priceDzd;
                const qtyInCart = cartQuantityMap.get(product.id) ?? 0;

                return (
                  <motion.article
                    key={product.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.4, delay: (idx % 3) * 0.07 }}
                    className="group bg-[#F2F2F0] border border-[#DCDCD6] hover:border-[#202020] transition-all flex flex-col"
                  >
                    <div className="relative aspect-[16/10] bg-[#202020] overflow-hidden">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        onClick={() => setActiveProductModal(product)}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 cursor-pointer"
                      />
                      <div className="absolute top-3 left-3 flex gap-1.5">
                        <span className="px-2.5 py-1 bg-[#202020] text-white text-[10px] font-bold uppercase tracking-wider">
                          Best-seller
                        </span>
                        {hasPromo && (
                          <span className="px-2.5 py-1 bg-[#D92826] text-white text-[10px] font-bold uppercase tracking-wider">
                            Promo
                          </span>
                        )}
                      </div>
                      {product.pieceCount && (
                        <span className="absolute bottom-3 left-3 px-2.5 py-0.5 bg-white/95 text-[#202020] text-[11px] font-semibold">
                          {product.pieceCount}{" "}
                          {product.pieceCount > 1 ? "pièces" : "unité"}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveProductModal(product)}
                        aria-label={`Détails de ${product.name}`}
                        className="absolute bottom-3 right-3 w-8 h-8 bg-[#202020]/90 hover:bg-[#D92826] text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between bg-white">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h3
                            onClick={() => setActiveProductModal(product)}
                            className="font-jp-serif text-xl font-bold text-[#202020] group-hover:text-[#D92826] transition-colors cursor-pointer"
                          >
                            {product.name}
                          </h3>
                        </div>
                        <p className="text-xs text-[#666661] mt-2 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#ECECE7] flex items-center justify-between gap-3">
                        <div>
                          <span className="font-mono-tabular text-lg font-bold text-[#202020] block">
                            {formatDzd(effectivePrice)}
                          </span>
                          {hasPromo && (
                            <span className="font-mono-tabular text-xs line-through text-[#8A8A84]">
                              {formatDzd(product.priceDzd)}
                            </span>
                          )}
                        </div>

                        {!product.isAvailable ? (
                          <span className="px-3 py-2 bg-[#E5E5E0] text-[#666661] text-[11px] font-bold uppercase tracking-wider">
                            Indisponible
                          </span>
                        ) : qtyInCart > 0 ? (
                          <div className="inline-flex items-center border border-[#202020] h-10 bg-[#F2F2F0]">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(product.id, -1)}
                              className="w-9 h-full flex items-center justify-center hover:bg-[#202020] hover:text-white transition-colors cursor-pointer"
                              aria-label="Retirer une unité"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-9 text-center font-mono-tabular text-xs font-bold">
                              {qtyInCart}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(product.id, 1)}
                              className="w-9 h-full flex items-center justify-center hover:bg-[#D92826] hover:text-white transition-colors cursor-pointer"
                              aria-label="Ajouter une unité"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(product, 1)}
                            className="h-10 px-4 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Ajouter</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <JapaneseWaveDivider />

      {/* SECTION 4: COMPLETE DYNAMIC MENU */}
      <section id="la-carte" className="py-20 lg:py-24 bg-[#F2F2F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <HankoSeal label="品" />
                <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#D92826]">
                  Carte Dynamique • Préparation Minute
                </span>
              </div>
              <h2 className="font-jp-serif text-3xl sm:text-4xl font-bold text-[#202020]">
                La Carte Complète HAI SUSHI
              </h2>
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-96">
              <Search className="w-4 h-4 text-[#666661] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un sushi, ingrédient, box..."
                aria-label="Rechercher un produit dans le menu"
                className="w-full h-11 pl-10 pr-4 bg-white border border-[#CFCFC8] text-sm focus:outline-none focus:border-[#202020]"
              />
            </div>
          </div>

          {/* Dynamic Category Filter Bar */}
          <div
            className="flex items-center gap-2 overflow-x-auto pb-3 mb-8 border-b border-[#DCDCD6]"
            role="tablist"
            aria-label="Catégories du menu"
          >
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              className={`shrink-0 h-10 px-4 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                selectedCategoryId === "all"
                  ? "bg-[#202020] text-white"
                  : "bg-white text-[#202020] border border-[#DCDCD6] hover:border-[#202020]"
              }`}
            >
              Toute la carte ({products.length})
            </button>

            {promoProducts.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategoryId("promos")}
                className={`shrink-0 h-10 px-4 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  selectedCategoryId === "promos"
                    ? "bg-[#D92826] text-white"
                    : "bg-white text-[#D92826] border border-[#D92826]/40 hover:border-[#D92826]"
                }`}
              >
                Offres Spéciales
              </button>
            )}

            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`shrink-0 h-10 px-4 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  selectedCategoryId === cat.id
                    ? "bg-[#202020] text-white"
                    : "bg-white text-[#202020] border border-[#DCDCD6] hover:border-[#202020]"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Menu Grid */}
          {filteredMenuProducts.length === 0 ? (
            <div className="bg-white border border-[#DCDCD6] p-12 text-center">
              <p className="font-jp-serif text-xl font-bold text-[#202020]">
                Aucun produit ne correspond à votre recherche
              </p>
              <p className="text-xs text-[#666661] mt-2">
                Essayez un autre mot-clé ou réinitialisez les filtres de
                catégories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId("all");
                  setSearchQuery("");
                }}
                className="mt-5 h-10 px-5 bg-[#202020] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Afficher toute la carte
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredMenuProducts.map((product) => {
                const effectivePrice = getEffectivePrice(product);
                const hasPromo = effectivePrice < product.priceDzd;
                const qtyInCart = cartQuantityMap.get(product.id) ?? 0;
                const cat = product.categoryId
                  ? categoryMap.get(product.categoryId)
                  : undefined;

                return (
                  <div
                    key={product.id}
                    className="group bg-white border border-[#DCDCD6] hover:border-[#202020] transition-all flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-[#202020] overflow-hidden">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        onClick={() => setActiveProductModal(product)}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 cursor-pointer"
                      />
                      {hasPromo && (
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#D92826] text-white text-[10px] font-bold uppercase tracking-wider">
                          Offre
                        </span>
                      )}
                      {product.pieceCount && (
                        <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 bg-[#202020]/90 text-white text-[10px] font-semibold">
                          {product.pieceCount}{" "}
                          {product.pieceCount > 1 ? "pces" : "unité"}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveProductModal(product)}
                        aria-label={`Voir détails de ${product.name}`}
                        className="absolute bottom-2.5 right-2.5 w-8 h-8 bg-white/95 hover:bg-[#D92826] text-[#202020] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        {cat && (
                          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#D92826]">
                            {cat.name}
                          </span>
                        )}
                        <h3
                          onClick={() => setActiveProductModal(product)}
                          className="font-jp-serif text-lg font-bold text-[#202020] mt-1 group-hover:text-[#D92826] transition-colors cursor-pointer leading-snug"
                        >
                          {product.name}
                        </h3>
                        <p className="text-xs text-[#666661] mt-1.5 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      </div>

                      <div className="mt-4 pt-3.5 border-t border-[#ECECE7] flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono-tabular text-base font-bold text-[#202020] block">
                            {formatDzd(effectivePrice)}
                          </span>
                          {hasPromo && (
                            <span className="font-mono-tabular text-[11px] line-through text-[#8A8A84]">
                              {formatDzd(product.priceDzd)}
                            </span>
                          )}
                        </div>

                        {!product.isAvailable ? (
                          <span className="px-2.5 py-1.5 bg-[#E5E5E0] text-[#666661] text-[10px] font-bold uppercase">
                            Épuisé
                          </span>
                        ) : qtyInCart > 0 ? (
                          <div className="inline-flex items-center border border-[#202020] h-9 bg-[#F2F2F0]">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(product.id, -1)}
                              className="w-8 h-full flex items-center justify-center hover:bg-[#202020] hover:text-white cursor-pointer"
                              aria-label="Moins"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center font-mono-tabular text-xs font-bold">
                              {qtyInCart}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(product.id, 1)}
                              className="w-8 h-full flex items-center justify-center hover:bg-[#D92826] hover:text-white cursor-pointer"
                              aria-label="Plus"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(product, 1)}
                            className="h-9 px-3.5 bg-[#D92826] hover:bg-[#B51E1C] text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Ajouter</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 5: SPECIAL OFFERS */}
      <section
        id="offres"
        className="py-20 lg:py-24 bg-seigaiha-dark text-white border-y border-white/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <span className="inline-block px-3 py-1 bg-[#D92826] text-white text-[11px] font-bold uppercase tracking-[0.2em]">
                {settings.website.specialOfferBadge}
              </span>
              <h2 className="font-jp-serif text-3xl sm:text-4xl font-bold leading-tight">
                {settings.website.specialOfferTitle}
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                {settings.website.specialOfferDescription}
              </p>
              <div className="p-4 bg-white/5 border-l-2 border-[#D92826] text-xs text-white/90 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#D92826] shrink-0 mt-0.5" />
                <span>{settings.website.specialOfferCodeNote}</span>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleSelectCategoryAndScroll("promos")}
                  className="h-12 px-7 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Commander une Box en Offre</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {(promoProducts.length > 0
                ? promoProducts.slice(0, 2)
                : bestsellers.slice(0, 2)
              ).map((prod) => {
                const eff = getEffectivePrice(prod);
                return (
                  <div
                    key={prod.id}
                    className="bg-[#2A2A2A] border border-white/15 flex flex-col justify-between overflow-hidden"
                  >
                    <div className="relative aspect-[16/10] bg-black overflow-hidden">
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      {eff < prod.priceDzd && (
                        <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#D92826] text-white text-[10px] font-bold uppercase tracking-wider">
                          -{formatDzd(prod.priceDzd - eff)}
                        </span>
                      )}
                    </div>
                    <div className="p-5">
                      <h3 className="font-jp-serif text-xl font-bold text-white">
                        {prod.name}
                      </h3>
                      <p className="text-xs text-white/70 mt-1.5 line-clamp-2">
                        {prod.description}
                      </p>
                      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                        <div>
                          <span className="font-mono-tabular text-lg font-bold text-white">
                            {formatDzd(eff)}
                          </span>
                          {eff < prod.priceDzd && (
                            <span className="font-mono-tabular text-xs line-through text-white/50 ml-2">
                              {formatDzd(prod.priceDzd)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(prod, 1)}
                          className="h-9 px-3.5 bg-white hover:bg-[#D92826] text-[#202020] hover:text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                        >
                          + Panier
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: DELIVERY INFORMATION — WILAYA D'ALGER ONLY */}
      <section
        id="livraison"
        className="py-20 lg:py-24 bg-white border-b border-[#DCDCD6]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 space-y-5">
              <div className="flex items-center gap-3">
                <HankoSeal label="配" />
                <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#D92826]">
                  Service 100 % en ligne
                </span>
              </div>
              <h2 className="font-jp-serif text-3xl sm:text-4xl font-bold text-[#202020]">
                Livraison à Domicile dans la Wilaya d’Alger
              </h2>
              <p className="text-sm text-[#4A4A46] leading-relaxed">
                {settings.website.deliveryCoverageNotice}
              </p>

              <div className="space-y-3 pt-2">
                <div className="p-4 bg-[#F2F2F0] border-l-2 border-[#D92826] flex items-start gap-3">
                  <PackageCheck className="w-5 h-5 text-[#D92826] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold uppercase tracking-wider text-[#202020]">
                      Commande exclusivement en ligne
                    </p>
                    <p className="text-[#555550]">
                      Aucun restaurant physique, aucun accueil sur place ni
                      retrait au comptoir. Nos livreurs acheminent votre
                      commande directement à votre porte.
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-[#F2F2F0] border-l-2 border-[#202020] flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#202020] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold uppercase tracking-wider text-[#202020]">
                      Horaires de commande & livraison
                    </p>
                    <p className="text-[#555550]">
                      {settings.website.openingHoursWeek}
                    </p>
                    <p className="text-[#555550]">
                      {settings.website.openingHoursFriday}
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-[#F2F2F0] border-l-2 border-[#202020] flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#D92826] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold uppercase tracking-wider text-[#202020]">
                      Modes de paiement acceptés
                    </p>
                    <p className="text-[#555550]">
                      Paiement en espèces à la livraison (DZD) ou virement
                      BaridiMob avec vérification de votre reçu.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Supported Communes Table / Explorer */}
            <div className="lg:col-span-7 bg-[#F2F2F0] border border-[#DCDCD6] p-6 sm:p-8 flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCDCD6]">
                <div>
                  <h3 className="font-jp-serif text-xl font-bold text-[#202020]">
                    Communes Desservies — Wilaya d’Alger
                  </h3>
                  <p className="text-xs text-[#666661] mt-0.5">
                    {deliveryAreas.length} communes actives •{" "}
                    {settings.delivery.freeDeliveryThresholdDzd > 0
                      ? `Livraison offerte dès ${formatDzd(
                          settings.delivery.freeDeliveryThresholdDzd
                        )}`
                      : settings.delivery.preparationTimeNote}
                  </p>
                </div>

                <input
                  type="search"
                  value={communeSearch}
                  onChange={(e) => setCommuneSearch(e.target.value)}
                  placeholder="Filtrer une commune..."
                  aria-label="Filtrer les communes d’Alger"
                  className="h-9 px-3 bg-white border border-[#CFCFC8] text-xs sm:w-52 focus:outline-none focus:border-[#202020]"
                />
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                {filteredCommunes.map((area) => (
                  <div
                    key={area.id}
                    className="p-3 bg-white border border-[#E2E2DC] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#202020]">
                        {area.commune}
                      </p>
                      <p className="text-[11px] text-[#666661]">
                        {area.estimatedMinutes} • Min.{" "}
                        <span className="font-mono-tabular">
                          {formatDzd(
                            Math.max(
                              settings.delivery.globalMinOrderDzd,
                              area.minOrderDzd
                            )
                          )}
                        </span>
                      </p>
                    </div>
                    <span className="px-2.5 py-1 bg-[#F2F2F0] font-mono-tabular text-xs font-bold text-[#D92826]">
                      {formatDzd(area.deliveryFeeDzd)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: CUSTOMER TESTIMONIALS */}
      <section className="py-20 lg:py-24 bg-seigaiha-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#D92826] mb-2">
              Expérience Client à Domicile
            </p>
            <h2 className="font-jp-serif text-3xl sm:text-4xl font-bold text-[#202020]">
              Ce que disent nos clients à Alger
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, index) => (
              <div
                key={index}
                className="bg-white border border-[#DCDCD6] p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-1 text-[#D92826] text-xs font-bold mb-4">
                    <span>★</span>
                    <span>★</span>
                    <span>★</span>
                    <span>★</span>
                    <span>★</span>
                  </div>
                  <p className="text-sm text-[#2E2E2C] leading-relaxed italic">
                    « {t.quote} »
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#ECECE7]">
                  <p className="text-xs font-bold text-[#202020]">{t.name}</p>
                  <p className="text-[11px] text-[#666661]">
                    Livré à {t.commune} • {t.ordered}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 8: ELEGANT FOOTER (NO physical address, NO Admin link!) */}
      <footer className="bg-[#202020] text-white border-t-4 border-[#D92826]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="space-y-4">
              <HaiSushiLogo theme="dark" />
              <p className="text-xs text-white/75 leading-relaxed">
                Cuisine japonaise dédiée exclusivement à la commande en ligne et
                à la livraison à domicile dans la wilaya d’Alger.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#D92826] mb-4">
                Navigation
              </h3>
              <ul className="space-y-2.5 text-xs text-white/80">
                <li>
                  <a
                    href="#collections"
                    className="hover:text-white transition-colors"
                  >
                    Collections Signatures
                  </a>
                </li>
                <li>
                  <a
                    href="#incontournables"
                    className="hover:text-white transition-colors"
                  >
                    Nos Incontournables
                  </a>
                </li>
                <li>
                  <a
                    href="#la-carte"
                    className="hover:text-white transition-colors"
                  >
                    La Carte Complète
                  </a>
                </li>
                <li>
                  <a
                    href="#livraison"
                    className="hover:text-white transition-colors"
                  >
                    Communes Livrées (Alger)
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsTrackingOpen(true)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Suivre ma commande
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#D92826] mb-4">
                Horaires de Livraison
              </h3>
              <ul className="space-y-2 text-xs text-white/80">
                <li>{settings.website.openingHoursWeek}</li>
                <li>{settings.website.openingHoursFriday}</li>
                <li className="pt-2 text-white/60">
                  Commande en ligne uniquement • Livraison à domicile (Wilaya
                  d’Alger).
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#D92826] mb-4">
                Contact & Réseaux
              </h3>
              <div className="space-y-3 text-xs text-white/85">
                <a
                  href={`tel:${settings.website.contactPhone.replace(
                    /\s+/g,
                    ""
                  )}`}
                  className="flex items-center gap-2 hover:text-[#D92826] transition-colors font-mono-tabular"
                >
                  <Phone className="w-4 h-4 text-[#D92826]" />
                  <span>{settings.website.contactPhone}</span>
                </a>
                {settings.website.instagramUrl && (
                  <a
                    href={settings.website.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 hover:text-[#D92826] transition-colors"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-4 h-4 text-[#D92826]"
                      aria-hidden="true"
                    >
                      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                    </svg>
                    <span>@hai.sushi.213</span>
                  </a>
                )}
                <p className="text-[11px] text-white/60 pt-1">
                  Paiements : Espèces à la livraison & BaridiMob (DZD).
                </p>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-white/55">
            <p>
              © {new Date().getFullYear()} HAI SUSHI ALGER. Tous droits
              réservés.
            </p>
            <p>
              Service de livraison à domicile • Wilaya d’Alger, Algérie
            </p>
          </div>
        </div>
      </footer>

      {/* Mobile Floating Cart Bar */}
      {totalCartCount > 0 && !isCartOpen && (
        <div className="fixed bottom-4 inset-x-4 z-30 sm:hidden">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="w-full h-13 px-5 bg-[#202020] text-white border border-[#D92826] shadow-xl flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 bg-[#D92826] text-white font-mono-tabular text-xs font-bold flex items-center justify-center">
                {totalCartCount}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider">
                Voir mon panier
              </span>
            </div>
            <span className="font-mono-tabular text-sm font-bold text-white">
              {formatDzd(totalCartAmount)}
            </span>
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-[#202020] text-white border-l-4 border-[#D92826] shadow-xl text-xs font-semibold flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-[#D92826]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={activeProductModal}
        category={
          activeProductModal?.categoryId
            ? categoryMap.get(activeProductModal.categoryId)
            : undefined
        }
        onClose={() => setActiveProductModal(null)}
        onAddToCart={addToCart}
      />

      {/* Shopping Cart & Checkout Drawer */}
      <CartCheckoutDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        products={products}
        deliveryAreas={deliveryAreas}
        settings={settings}
        onUpdateQuantity={updateCartQuantity}
        onRemoveItem={removeCartItem}
        onClearCart={clearCart}
      />

      {/* Live Order Tracking Modal */}
      <OrderTrackingModal
        isOpen={isTrackingOpen}
        onClose={() => setIsTrackingOpen(false)}
        paymentSettings={settings.payment}
      />
    </div>
  );
}
