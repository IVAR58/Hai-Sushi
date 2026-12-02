export const ORDER_STATUSES = [
  "Nouvelle commande",
  "En attente de paiement",
  "Paiement à vérifier",
  "Confirmée",
  "En préparation",
  "En livraison",
  "Livrée",
  "Annulée",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "En attente de vérification",
  "Paiement à la livraison",
  "Payée",
  "Paiement rejeté",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["baridimob", "cash_on_delivery"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface WebsiteSettings {
  announcementBanner: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroVideoUrl: string;
  heroPosterUrl: string;
  specialOfferBadge: string;
  specialOfferTitle: string;
  specialOfferDescription: string;
  specialOfferCodeNote: string;
  contactPhone: string;
  contactEmail: string;
  instagramUrl: string;
  openingHoursWeek: string;
  openingHoursFriday: string;
  deliveryCoverageNotice: string;
}

export interface PaymentSettings {
  baridimobEnabled: boolean;
  cashEnabled: boolean;
  ripNumber: string;
  accountHolder: string;
  baridimobPhone: string;
  paymentInstructions: string;
}

export interface DeliveryGlobalSettings {
  defaultDeliveryFeeDzd: number;
  freeDeliveryThresholdDzd: number;
  globalMinOrderDzd: number;
  deliveryBannerText: string;
  preparationTimeNote: string;
}

export interface RetentionSettings {
  autoCleanupEnabled: boolean;
  deliveredPaidRetentionHours: number;
  cancelledRetentionHours: number;
}

export interface AllSettings {
  website: WebsiteSettings;
  payment: PaymentSettings;
  delivery: DeliveryGlobalSettings;
  retention: RetentionSettings;
}

export const DEFAULT_SETTINGS: AllSettings = {
  website: {
    announcementBanner:
      "COMMANDE EXCLUSIVEMENT EN LIGNE • LIVRAISON À DOMICILE DANS TOUTE LA WILAYA D’ALGER",
    heroEyebrow: "HAUTE GASTRONOMIE JAPONAISE • ALGER",
    heroTitle: "L’Art du Sushi Préparé à la Minute, Livré Chez Vous.",
    heroSubtitle:
      "Une sélection exigeante de poissons frais, riz vinaigré artisanal et créations signatures. Service 100 % en ligne avec livraison à domicile dans la wilaya d’Alger.",
    heroVideoUrl:
      "https://videos.pexels.com/video-files/5789855/5789855-hd_1920_1080_25fps.mp4",
    heroPosterUrl:
      "https://images.pexels.com/photos/28574950/pexels-photo-28574950.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    specialOfferBadge: "OFFRE SIGNATURE",
    specialOfferTitle: "Livraison Offerte dès 6 500 DZD & Tarifs Privilèges sur nos Boxes",
    specialOfferDescription:
      "Découvrez nos plateaux dégustation HAI Prestige et Tokyo Duo préparés minute par nos maîtres sushis pour vos soirées à Alger.",
    specialOfferCodeNote:
      "Remise appliquée automatiquement sur les coffrets en promotion • Livraison offerte dès 6 500 DZD d’achat.",
    contactPhone: "0784 03 46 77",
    contactEmail: "commande@haisushi.dz",
    instagramUrl: "https://www.instagram.com/hai.sushi.213/",
    openingHoursWeek: "Samedi – Jeudi : 10h30 à 23h00",
    openingHoursFriday: "Vendredi : 16h00 à 23h00",
    deliveryCoverageNotice:
      "HAI SUSHI est une cuisine dédiée exclusivement à la commande en ligne et à la livraison à domicile dans la wilaya d’Alger. Aucun service sur place ni retrait en magasin.",
  },
  payment: {
    baridimobEnabled: true,
    cashEnabled: true,
    ripNumber: "00799999002481953274",
    accountHolder: "HAI SUSHI ALGER",
    baridimobPhone: "0784 03 46 77",
    paymentInstructions:
      "Veuillez effectuer le virement du montant total exact via l’application BaridiMob vers le RIP indiqué, puis téléversez une capture d’écran lisible ou le reçu PDF de la transaction. Votre paiement sera vérifié manuellement par notre équipe avant validation définitive.",
  },
  delivery: {
    defaultDeliveryFeeDzd: 400,
    freeDeliveryThresholdDzd: 6500,
    globalMinOrderDzd: 1800,
    deliveryBannerText:
      "Livraison à domicile uniquement dans les communes éligibles de la wilaya d’Alger.",
    preparationTimeNote:
      "Chaque commande est confectionnée à la minute (35 à 55 minutes selon la commune).",
  },
  retention: {
    autoCleanupEnabled: true,
    deliveredPaidRetentionHours: 72,
    cancelledRetentionHours: 24,
  },
};

export function formatDzd(amount: number): string {
  const rounded = Math.round(amount || 0);
  return `${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} DZD`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `HAI-${y}${m}${d}-${rand}`;
}
