import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "./constants";

export function sanitizeText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .trim();
}

export const algerianPhoneRegex = /^(?:\+213|00213|0)(?:5|6|7|2|4)[0-9]{8}$/;

export const checkoutOrderSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(3, "Veuillez saisir votre nom complet (au moins 3 caractères).")
    .max(150, "Le nom est trop long.")
    .transform(sanitizeText),
  customerPhone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.-]/g, ""))
    .refine(
      (v) => algerianPhoneRegex.test(v),
      "Veuillez saisir un numéro de téléphone algérien valide (ex: 0784034677)."
    ),
  wilaya: z
    .string()
    .trim()
    .refine(
      (w) => w.toLowerCase() === "alger",
      "La livraison est disponible uniquement dans la wilaya d’Alger."
    ),
  commune: z
    .string()
    .trim()
    .min(2, "Veuillez sélectionner votre commune de livraison.")
    .max(120)
    .transform(sanitizeText),
  addressDetail: z
    .string()
    .trim()
    .min(
      8,
      "Veuillez indiquer votre adresse complète (rue, bâtiment, étage ou repère)."
    )
    .max(500, "L’adresse est trop longue.")
    .transform(sanitizeText),
  deliveryInstructions: z
    .string()
    .trim()
    .max(400, "Les instructions ne doivent pas dépasser 400 caractères.")
    .optional()
    .default("")
    .transform(sanitizeText),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    message: "Mode de paiement non pris en charge.",
  }),
  transactionReference: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default("")
    .transform(sanitizeText),
  senderInfo: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default("")
    .transform(sanitizeText),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, "Votre panier est vide."),
});

export const adminLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(2, "Identifiant requis.")
    .max(160),
  password: z.string().min(4, "Mot de passe requis.").max(200),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Le mot de passe actuel est requis."),
    newPassword: z
      .string()
      .min(8, "Le nouveau mot de passe doit contenir au moins 8 caractères.")
      .max(128)
      .refine(
        (v) => /[A-Z]/.test(v) && /[a-z]/.test(v) && /[0-9]/.test(v),
        "Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre."
      ),
    confirmPassword: z.string().min(1, "Veuillez confirmer le mot de passe."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "La confirmation du mot de passe ne correspond pas.",
    path: ["confirmPassword"],
  });

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Le nom de la catégorie est requis.")
    .max(140)
    .transform(sanitizeText),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizeText(v) : null)),
  imageUrl: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v ? v.trim() : null)),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const productInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Le nom du produit est requis.")
      .max(180)
      .transform(sanitizeText),
    categoryId: z.coerce.number().int().positive().nullable().optional(),
    description: z
      .string()
      .trim()
      .min(5, "Veuillez saisir une description en français.")
      .max(1200)
      .transform(sanitizeText),
    ingredients: z
      .string()
      .trim()
      .max(600)
      .optional()
      .nullable()
      .transform((v) => (v ? sanitizeText(v) : null)),
    pieceCount: z.coerce
      .number()
      .int()
      .min(1)
      .max(200)
      .optional()
      .nullable(),
    priceDzd: z.coerce
      .number()
      .int()
      .min(50, "Le prix doit être supérieur ou égal à 50 DZD.")
      .max(500000),
    promoPriceDzd: z.coerce
      .number()
      .int()
      .min(50)
      .max(500000)
      .optional()
      .nullable(),
    imageUrl: z
      .string()
      .trim()
      .min(4, "Une image de produit est requise.")
      .max(1500),
    isAvailable: z.boolean().default(true),
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    isBestseller: z.boolean().default(false),
  })
  .refine(
    (data) =>
      data.promoPriceDzd == null || data.promoPriceDzd < data.priceDzd,
    {
      message: "Le prix promotionnel doit être inférieur au prix normal.",
      path: ["promoPriceDzd"],
    }
  );

export const deliveryAreaInputSchema = z.object({
  commune: z
    .string()
    .trim()
    .min(2, "Le nom de la commune est requis.")
    .max(120)
    .transform(sanitizeText),
  deliveryFeeDzd: z.coerce.number().int().min(0).max(10000),
  estimatedMinutes: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .default("35 – 50 min")
    .transform(sanitizeText),
  minOrderDzd: z.coerce.number().int().min(0).max(100000).default(1800),
  isActive: z.boolean().default(true),
});

export const orderAdminUpdateSchema = z.object({
  orderStatus: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  adminNotes: z
    .string()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v != null ? sanitizeText(v) : undefined)),
  proofAction: z.enum(["verify", "reject"]).optional(),
  rejectionReason: z
    .string()
    .max(400)
    .optional()
    .transform((v) => (v ? sanitizeText(v) : undefined)),
});

const ALLOWED_PROOF_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateUploadedFileBuffer(
  buffer: Buffer,
  mimeType: string,
  options: { allowPdf: boolean; maxBytes: number }
): { valid: boolean; error?: string } {
  if (buffer.length === 0) {
    return { valid: false, error: "Le fichier téléversé est vide." };
  }
  if (buffer.length > options.maxBytes) {
    const mb = Math.round(options.maxBytes / (1024 * 1024));
    return {
      valid: false,
      error: `Le fichier dépasse la taille maximale autorisée (${mb} Mo).`,
    };
  }

  const allowedSet = options.allowPdf ? ALLOWED_PROOF_MIME : ALLOWED_IMAGE_MIME;
  if (!allowedSet.has(mimeType)) {
    return {
      valid: false,
      error: options.allowPdf
        ? "Format non autorisé. Utilisez JPG, PNG, WEBP ou PDF."
        : "Format d’image non autorisé. Utilisez JPG, PNG ou WEBP.",
    };
  }

  // Verify magic bytes signature
  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  const isPdf =
    options.allowPdf &&
    buffer.length >= 4 &&
    buffer.subarray(0, 4).toString("ascii") === "%PDF";

  if (!isJpeg && !isPng && !isWebp && !isPdf) {
    return {
      valid: false,
      error: "Le contenu du fichier ne correspond pas à un format valide.",
    };
  }

  return { valid: true };
}
