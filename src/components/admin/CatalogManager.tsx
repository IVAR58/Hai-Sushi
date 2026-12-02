"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Star,
  Check,
  X,
  Search,
  Layers,
} from "lucide-react";
import { formatDzd } from "@/lib/constants";

interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  productCount: number;
}

interface AdminProduct {
  id: number;
  categoryId: number | null;
  name: string;
  slug: string;
  description: string;
  ingredients: string | null;
  pieceCount: number | null;
  priceDzd: number;
  promoPriceDzd: number | null;
  imageUrl: string;
  isAvailable: boolean;
  isActive: boolean;
  isFeatured: boolean;
  isBestseller: boolean;
}

interface CatalogManagerProps {
  mode: "products" | "categories";
  onToast: (msg: string, type?: "success" | "error") => void;
  onConfirmAction: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
  onStatsChanged: () => void;
}

export function CatalogManager({
  mode,
  onToast,
  onConfirmAction,
  onStatsChanged,
}: CatalogManagerProps) {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");

  // Product Form Modal
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(
    null
  );
  const [prodName, setProdName] = useState("");
  const [prodCategoryId, setProdCategoryId] = useState<string>("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodIngredients, setProdIngredients] = useState("");
  const [prodPieces, setProdPieces] = useState<string>("");
  const [prodPrice, setProdPrice] = useState<string>("");
  const [prodPromo, setProdPromo] = useState<string>("");
  const [prodImage, setProdImage] = useState("");
  const [prodAvailable, setProdAvailable] = useState(true);
  const [prodActive, setProdActive] = useState(true);
  const [prodFeatured, setProdFeatured] = useState(false);
  const [prodBestseller, setProdBestseller] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  // Category Form Modal
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(
    null
  );
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catImage, setCatImage] = useState("");
  const [catOrder, setCatOrder] = useState<string>("0");
  const [catActive, setCatActive] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, prodRes] = await Promise.all([
        fetch("/api/admin/categories"),
        fetch("/api/admin/products"),
      ]);
      const catData = await catRes.json();
      const prodData = await prodRes.json();
      if (catRes.ok) setCategories(catData.categories || []);
      if (prodRes.ok) setProducts(prodData.products || []);
    } catch {
      onToast("Erreur lors du chargement du catalogue.", "error");
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  async function handleImageFileUpload(
    file: File,
    targetSetter: (url: string) => void
  ) {
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Échec du téléversement.", "error");
        return;
      }
      targetSetter(data.url);
      onToast("Image téléversée avec succès.", "success");
    } catch {
      onToast("Erreur lors de l’envoi de l’image.", "error");
    } finally {
      setUploadingImage(false);
    }
  }

  function openNewProductModal() {
    setEditingProduct(null);
    setProdName("");
    setProdCategoryId(categories[0]?.id ? String(categories[0].id) : "");
    setProdDesc("");
    setProdIngredients("");
    setProdPieces("8");
    setProdPrice("1500");
    setProdPromo("");
    setProdImage("");
    setProdAvailable(true);
    setProdActive(true);
    setProdFeatured(false);
    setProdBestseller(false);
    setIsProductModalOpen(true);
  }

  function openEditProductModal(p: AdminProduct) {
    setEditingProduct(p);
    setProdName(p.name);
    setProdCategoryId(p.categoryId ? String(p.categoryId) : "");
    setProdDesc(p.description);
    setProdIngredients(p.ingredients || "");
    setProdPieces(p.pieceCount ? String(p.pieceCount) : "");
    setProdPrice(String(p.priceDzd));
    setProdPromo(p.promoPriceDzd ? String(p.promoPriceDzd) : "");
    setProdImage(p.imageUrl);
    setProdAvailable(p.isAvailable);
    setProdActive(p.isActive);
    setProdFeatured(p.isFeatured);
    setProdBestseller(p.isBestseller);
    setIsProductModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: prodName.trim(),
        categoryId: prodCategoryId ? Number(prodCategoryId) : null,
        description: prodDesc.trim(),
        ingredients: prodIngredients.trim() || null,
        pieceCount: prodPieces ? Number(prodPieces) : null,
        priceDzd: Number(prodPrice),
        promoPriceDzd: prodPromo.trim() ? Number(prodPromo) : null,
        imageUrl: prodImage.trim(),
        isAvailable: prodAvailable,
        isActive: prodActive,
        isFeatured: prodFeatured,
        isBestseller: prodBestseller,
      };

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : "/api/admin/products";
      const method = editingProduct ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Erreur d’enregistrement.", "error");
        return;
      }

      onToast(
        editingProduct
          ? "Produit mis à jour avec succès."
          : "Nouveau produit ajouté au menu.",
        "success"
      );
      setIsProductModalOpen(false);
      await loadData();
      onStatsChanged();
    } catch {
      onToast("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function quickToggleProduct(
    p: AdminProduct,
    field: "isAvailable" | "isActive" | "isBestseller"
  ) {
    try {
      const res = await fetch(`/api/admin/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !p[field] }),
      });
      if (res.ok) {
        onToast("Produit mis à jour.", "success");
        await loadData();
        onStatsChanged();
      }
    } catch {
      onToast("Erreur de mise à jour.", "error");
    }
  }

  function openNewCategoryModal() {
    setEditingCategory(null);
    setCatName("");
    setCatDesc("");
    setCatImage("");
    setCatOrder(String(categories.length + 1));
    setCatActive(true);
    setIsCategoryModalOpen(true);
  }

  function openEditCategoryModal(c: AdminCategory) {
    setEditingCategory(c);
    setCatName(c.name);
    setCatDesc(c.description || "");
    setCatImage(c.imageUrl || "");
    setCatOrder(String(c.displayOrder));
    setCatActive(c.isActive);
    setIsCategoryModalOpen(true);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: catName.trim(),
        description: catDesc.trim() || null,
        imageUrl: catImage.trim() || null,
        displayOrder: Number(catOrder) || 0,
        isActive: catActive,
      };

      const url = editingCategory
        ? `/api/admin/categories/${editingCategory.id}`
        : "/api/admin/categories";
      const method = editingCategory ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Erreur d’enregistrement.", "error");
        return;
      }

      onToast(
        editingCategory
          ? "Catégorie modifiée avec succès."
          : "Catégorie créée avec succès.",
        "success"
      );
      setIsCategoryModalOpen(false);
      await loadData();
      onStatsChanged();
    } catch {
      onToast("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));

  const filteredProducts = products.filter((p) => {
    if (catFilter !== "all") {
      if (catFilter === "uncategorized" && p.categoryId !== null) return false;
      if (catFilter !== "uncategorized" && String(p.categoryId) !== catFilter)
        return false;
    }
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
    );
  });

  if (mode === "categories") {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-jp-serif text-2xl font-bold text-[#202020]">
              Gestion des Catégories ({categories.length})
            </h2>
            <p className="text-xs text-[#666661] mt-0.5">
              Organisez l’ordre d’affichage du menu. La suppression d’une
              catégorie conserve toujours vos produits en toute sécurité.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCategoryModal}
            className="h-10 px-4 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nouvelle Catégorie
          </button>
        </div>

        <div className="bg-white border border-[#DCDCD6] overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center text-xs text-[#666661]">
              Chargement des catégories...
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F2F2F0] border-b border-[#DCDCD6] text-[11px] font-bold uppercase tracking-wider text-[#4A4A46]">
                  <th className="py-3.5 px-4">Ordre</th>
                  <th className="py-3.5 px-4">Catégorie</th>
                  <th className="py-3.5 px-4">Produits liés</th>
                  <th className="py-3.5 px-4">Statut</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE7] text-xs">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#F2F2F0]/50">
                    <td className="py-3.5 px-4 font-mono-tabular font-bold">
                      #{cat.displayOrder}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {cat.imageUrl ? (
                          <img
                            src={cat.imageUrl}
                            alt={cat.name}
                            className="w-12 h-9 object-cover bg-[#202020] border border-[#DCDCD6]"
                          />
                        ) : (
                          <div className="w-12 h-9 bg-[#F2F2F0] border border-[#DCDCD6] flex items-center justify-center">
                            <Layers className="w-4 h-4 text-[#888]" />
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-[#202020]">{cat.name}</p>
                          {cat.description && (
                            <p className="text-[#666661] line-clamp-1 max-w-md">
                              {cat.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular font-semibold">
                      {cat.productCount} produit(s)
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold border ${
                          cat.isActive
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-stone-100 text-stone-600 border-stone-300"
                        }`}
                      >
                        {cat.isActive ? "Active" : "Masquée"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditCategoryModal(cat)}
                        className="px-2.5 py-1.5 border border-[#CFCFC8] hover:border-[#202020] text-[#202020] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onConfirmAction({
                            title: `Supprimer la catégorie « ${cat.name} » ?`,
                            message:
                              cat.productCount > 0
                                ? `Cette catégorie contient ${cat.productCount} produit(s). Ils ne seront PAS supprimés : ils seront simplement détachés (sans catégorie) afin qu’aucun produit ne soit perdu.`
                                : "Confirmez-vous la suppression de cette catégorie vide ?",
                            confirmLabel: "Supprimer en sécurité",
                            onConfirm: async () => {
                              const res = await fetch(
                                `/api/admin/categories/${cat.id}`,
                                { method: "DELETE" }
                              );
                              const d = await res.json();
                              if (res.ok) {
                                onToast(
                                  `Catégorie supprimée (${d.preservedProductsCount} produit(s) conservé(s)).`,
                                  "success"
                                );
                                await loadData();
                                onStatsChanged();
                              } else {
                                onToast(
                                  d.error || "Erreur de suppression.",
                                  "error"
                                );
                              }
                            },
                          })
                        }
                        className="px-2.5 py-1.5 border border-red-200 text-[#D92826] hover:bg-[#D92826] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Category Modal */}
        {isCategoryModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202020]/70"
            onClick={() => setIsCategoryModalOpen(false)}
          >
            <form
              onSubmit={handleSaveCategory}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white border border-[#DCDCD6] shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#ECECE7]">
                <h3 className="font-jp-serif text-xl font-bold">
                  {editingCategory
                    ? "Modifier la Catégorie"
                    : "Nouvelle Catégorie"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="p-1 hover:text-[#D92826] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    Nom de la catégorie *
                  </label>
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    className="w-full h-10 px-3 border border-[#CFCFC8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Ordre d’affichage
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={catOrder}
                    onChange={(e) => setCatOrder(e.target.value)}
                    className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Description (optionnel)
                </label>
                <textarea
                  rows={2}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full p-2.5 border border-[#CFCFC8] text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Image de catégorie (URL ou téléversement)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={catImage}
                    onChange={(e) => setCatImage(e.target.value)}
                    placeholder="https://... ou téléverser"
                    className="flex-1 h-10 px-3 border border-[#CFCFC8] text-xs"
                  />
                  <label className="h-10 px-3 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? "..." : "Image"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageFileUpload(f, setCatImage);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={catActive}
                  onChange={(e) => setCatActive(e.target.checked)}
                />
                Catégorie active sur le site public
              </label>

              <div className="pt-3 border-t border-[#ECECE7] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="h-10 px-4 border border-[#CFCFC8] text-xs font-semibold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-5 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  {saving ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // PRODUCTS MODE
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-jp-serif text-2xl font-bold text-[#202020]">
            Gestion des Produits ({products.length})
          </h2>
          <p className="text-xs text-[#666661] mt-0.5">
            Gérez votre carte en français, tarifs en DZD, promotions, images et
            disponibilité en temps réel.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewProductModal}
          className="h-10 px-4 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Ajouter un Produit
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#DCDCD6] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-7 relative">
          <Search className="w-4 h-4 text-[#666661] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un produit..."
            className="w-full h-10 pl-9 pr-3 border border-[#CFCFC8] text-xs focus:outline-none focus:border-[#202020]"
          />
        </div>
        <div className="sm:col-span-5">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="w-full h-10 px-3 border border-[#CFCFC8] text-xs bg-white"
          >
            <option value="all">Toutes les catégories</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
            <option value="uncategorized">Sans catégorie</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-[#DCDCD6] overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#666661]">
            Chargement des produits...
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F2F2F0] border-b border-[#DCDCD6] text-[11px] font-bold uppercase tracking-wider text-[#4A4A46]">
                <th className="py-3.5 px-4">Produit</th>
                <th className="py-3.5 px-4">Catégorie</th>
                <th className="py-3.5 px-4">Prix (DZD)</th>
                <th className="py-3.5 px-4">Disponibilité</th>
                <th className="py-3.5 px-4">Best-seller</th>
                <th className="py-3.5 px-4">Visibilité</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECECE7] text-xs">
              {filteredProducts.map((prod) => (
                <tr key={prod.id} className="hover:bg-[#F2F2F0]/50">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        className="w-14 h-10 object-cover bg-[#202020] border border-[#DCDCD6] shrink-0"
                      />
                      <div>
                        <p className="font-bold text-[#202020]">{prod.name}</p>
                        <p className="text-[11px] text-[#666661]">
                          {prod.pieceCount
                            ? `${prod.pieceCount} pièces`
                            : "À l’unité"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[#4A4A46]">
                    {prod.categoryId
                      ? categoryNameMap.get(prod.categoryId) || "—"
                      : "Sans catégorie"}
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular">
                    {prod.promoPriceDzd ? (
                      <div>
                        <span className="font-bold text-[#D92826] block">
                          {formatDzd(prod.promoPriceDzd)}
                        </span>
                        <span className="line-through text-[#888] text-[11px]">
                          {formatDzd(prod.priceDzd)}
                        </span>
                      </div>
                    ) : (
                      <span className="font-bold text-[#202020]">
                        {formatDzd(prod.priceDzd)}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => quickToggleProduct(prod, "isAvailable")}
                      className={`px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                        prod.isAvailable
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {prod.isAvailable ? "En stock" : "Épuisé"}
                    </button>
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => quickToggleProduct(prod, "isBestseller")}
                      className={`p-1.5 border cursor-pointer ${
                        prod.isBestseller
                          ? "bg-[#202020] text-amber-400 border-[#202020]"
                          : "bg-white text-[#999] border-[#DCDCD6]"
                      }`}
                      title="Basculer Best-seller"
                    >
                      <Star className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => quickToggleProduct(prod, "isActive")}
                      className={`px-2.5 py-1 text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                        prod.isActive
                          ? "bg-white text-[#202020] border-[#202020]"
                          : "bg-stone-100 text-stone-500 border-stone-300"
                      }`}
                    >
                      {prod.isActive ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" /> Actif
                        </>
                      ) : (
                        "Désactivé"
                      )}
                    </button>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => openEditProductModal(prod)}
                      className="px-2.5 py-1.5 border border-[#CFCFC8] hover:border-[#202020] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Éditer
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirmAction({
                          title: `Supprimer « ${prod.name} » ?`,
                          message:
                            "Cette action retirera définitivement ce produit du catalogue. Les commandes existantes conserveront l’historique de cet article.",
                          confirmLabel: "Supprimer le produit",
                          onConfirm: async () => {
                            const res = await fetch(
                              `/api/admin/products/${prod.id}`,
                              { method: "DELETE" }
                            );
                            if (res.ok) {
                              onToast("Produit supprimé.", "success");
                              await loadData();
                              onStatsChanged();
                            } else {
                              onToast("Erreur de suppression.", "error");
                            }
                          },
                        })
                      }
                      className="px-2.5 py-1.5 border border-red-200 text-[#D92826] hover:bg-[#D92826] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Product Add/Edit Modal */}
      {isProductModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202020]/70"
          onClick={() => setIsProductModalOpen(false)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white border border-[#DCDCD6] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#ECECE7]">
              <h3 className="font-jp-serif text-xl font-bold">
                {editingProduct
                  ? `Modifier « ${editingProduct.name} »`
                  : "Ajouter un Produit au Menu"}
              </h3>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 hover:text-[#D92826] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Nom du produit (Français) *
                </label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  className="w-full h-10 px-3 border border-[#CFCFC8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Catégorie
                </label>
                <select
                  value={prodCategoryId}
                  onChange={(e) => setProdCategoryId(e.target.value)}
                  className="w-full h-10 px-3 border border-[#CFCFC8] text-sm bg-white"
                >
                  <option value="">Sans catégorie</option>
                  {categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Prix normal (DZD) *
                </label>
                <input
                  type="number"
                  required
                  min={50}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Prix promo DZD (optionnel)
                </label>
                <input
                  type="number"
                  min={50}
                  value={prodPromo}
                  onChange={(e) => setProdPromo(e.target.value)}
                  placeholder="Vide = aucune promo"
                  className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Nombre de pièces (opt.)
                </label>
                <input
                  type="number"
                  min={1}
                  value={prodPieces}
                  onChange={(e) => setProdPieces(e.target.value)}
                  placeholder="Ex: 8"
                  className="w-full h-10 px-3 border border-[#CFCFC8] text-sm font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Description en français *
              </label>
              <textarea
                rows={2}
                required
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                className="w-full p-2.5 border border-[#CFCFC8] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Ingrédients (optionnel)
              </label>
              <input
                type="text"
                value={prodIngredients}
                onChange={(e) => setProdIngredients(e.target.value)}
                placeholder="Ex: Saumon frais, avocat, riz vinaigré, sésame..."
                className="w-full h-10 px-3 border border-[#CFCFC8] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Photo du produit * (URL ou téléversement depuis votre appareil)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={prodImage}
                  onChange={(e) => setProdImage(e.target.value)}
                  placeholder="https://... ou cliquez sur Téléverser"
                  className="flex-1 h-10 px-3 border border-[#CFCFC8] text-xs"
                />
                <label className="h-10 px-3.5 bg-[#202020] hover:bg-[#D92826] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? "Envoi..." : "Téléverser"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageFileUpload(f, setProdImage);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              {prodImage && (
                <img
                  src={prodImage}
                  alt="Aperçu"
                  className="mt-2 h-24 w-36 object-cover border border-[#DCDCD6]"
                />
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs font-semibold">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodAvailable}
                  onChange={(e) => setProdAvailable(e.target.checked)}
                />
                Disponible
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodActive}
                  onChange={(e) => setProdActive(e.target.checked)}
                />
                Actif au menu
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodBestseller}
                  onChange={(e) => setProdBestseller(e.target.checked)}
                />
                Best-seller
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodFeatured}
                  onChange={(e) => setProdFeatured(e.target.checked)}
                />
                En vedette
              </label>
            </div>

            <div className="pt-3 border-t border-[#ECECE7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="h-10 px-4 border border-[#CFCFC8] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 px-5 bg-[#D92826] hover:bg-[#B51E1C] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {saving ? "Enregistrement..." : "Enregistrer le Produit"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
