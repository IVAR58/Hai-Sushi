import {
  DeliveryGlobalSettings,
  PaymentSettings,
  WebsiteSettings,
} from "@/lib/constants";

export interface StoreCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface StoreProduct {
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

export interface StoreDeliveryArea {
  id: number;
  wilaya: string;
  commune: string;
  deliveryFeeDzd: number;
  estimatedMinutes: string;
  minOrderDzd: number;
  isActive: boolean;
}

export interface StorefrontPublicSettings {
  website: WebsiteSettings;
  payment: PaymentSettings;
  delivery: DeliveryGlobalSettings;
}

export interface CartItem {
  productId: number;
  quantity: number;
}

export function getEffectivePrice(product: StoreProduct): number {
  if (
    product.promoPriceDzd != null &&
    product.promoPriceDzd > 0 &&
    product.promoPriceDzd < product.priceDzd
  ) {
    return product.promoPriceDzd;
  }
  return product.priceDzd;
}
