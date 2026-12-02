import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  email: varchar("email", { length: 160 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 40 }).default("superadmin").notNull(),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(),
    adminId: integer("admin_id")
      .notNull()
      .references(() => admins.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    ipAddress: varchar("ip_address", { length: 80 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_admin_sessions_admin_id").on(table.adminId),
    index("idx_admin_sessions_expires_at").on(table.expiresAt),
  ]
);

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 140 }).notNull(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    description: text("description"),
    imageUrl: text("image_url"),
    displayOrder: integer("display_order").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_categories_order").on(table.displayOrder),
    index("idx_categories_active").on(table.isActive),
  ]
);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 180 }).notNull(),
    slug: varchar("slug", { length: 200 }).notNull().unique(),
    description: text("description").notNull(),
    ingredients: text("ingredients"),
    pieceCount: integer("piece_count"),
    priceDzd: integer("price_dzd").notNull(),
    promoPriceDzd: integer("promo_price_dzd"),
    imageUrl: text("image_url").notNull(),
    isAvailable: boolean("is_available").default(true).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    isFeatured: boolean("is_featured").default(false).notNull(),
    isBestseller: boolean("is_bestseller").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_products_category").on(table.categoryId),
    index("idx_products_active_avail").on(table.isActive, table.isAvailable),
    index("idx_products_bestseller").on(table.isBestseller),
    index("idx_products_featured").on(table.isFeatured),
  ]
);

export const deliveryAreas = pgTable(
  "delivery_areas",
  {
    id: serial("id").primaryKey(),
    wilaya: varchar("wilaya", { length: 80 }).default("Alger").notNull(),
    commune: varchar("commune", { length: 120 }).notNull().unique(),
    deliveryFeeDzd: integer("delivery_fee_dzd").notNull(),
    estimatedMinutes: varchar("estimated_minutes", { length: 60 })
      .default("35 – 50 min")
      .notNull(),
    minOrderDzd: integer("min_order_dzd").default(1800).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("idx_delivery_areas_active").on(table.isActive)]
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: varchar("order_number", { length: 40 }).notNull().unique(),
    customerName: varchar("customer_name", { length: 160 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 40 }).notNull(),
    wilaya: varchar("wilaya", { length: 80 }).default("Alger").notNull(),
    commune: varchar("commune", { length: 120 }).notNull(),
    addressDetail: text("address_detail").notNull(),
    deliveryInstructions: text("delivery_instructions"),
    subtotalDzd: integer("subtotal_dzd").notNull(),
    deliveryFeeDzd: integer("delivery_fee_dzd").notNull(),
    totalDzd: integer("total_dzd").notNull(),
    paymentMethod: varchar("payment_method", { length: 40 }).notNull(), // 'baridimob' | 'cash_on_delivery'
    paymentStatus: varchar("payment_status", { length: 60 }).notNull(), // 'En attente de vérification' | 'Paiement à la livraison' | 'Payée' | 'Paiement rejeté'
    orderStatus: varchar("order_status", { length: 60 }).notNull(), // 'Nouvelle commande' | 'En attente de paiement' | 'Paiement à vérifier' | 'Confirmée' | 'En préparation' | 'En livraison' | 'Livrée' | 'Annulée'
    deliveredAt: timestamp("delivered_at"),
    paidConfirmedAt: timestamp("paid_confirmed_at"),
    cancelledAt: timestamp("cancelled_at"),
    scheduledCleanupAt: timestamp("scheduled_cleanup_at"),
    adminNotes: text("admin_notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_orders_status").on(table.orderStatus),
    index("idx_orders_payment_status").on(table.paymentStatus),
    index("idx_orders_cleanup").on(table.scheduledCleanupAt),
    index("idx_orders_created_at").on(table.createdAt),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    productName: varchar("product_name", { length: 180 }).notNull(),
    unitPriceDzd: integer("unit_price_dzd").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotalDzd: integer("line_total_dzd").notNull(),
    pieceCount: integer("piece_count"),
  },
  (table) => [index("idx_order_items_order_id").on(table.orderId)]
);

export const paymentProofs = pgTable(
  "payment_proofs",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    fileDataBase64: text("file_data_base64").notNull(),
    transactionReference: varchar("transaction_reference", { length: 120 }),
    senderInfo: varchar("sender_info", { length: 120 }),
    verificationStatus: varchar("verification_status", { length: 40 })
      .default("pending")
      .notNull(), // 'pending' | 'verified' | 'rejected'
    rejectionReason: text("rejection_reason"),
    verifiedByAdminId: integer("verified_by_admin_id").references(
      () => admins.id,
      { onDelete: "set null" }
    ),
    verifiedAt: timestamp("verified_at"),
    uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
  },
  (table) => [index("idx_payment_proofs_order_id").on(table.orderId)]
);

export interface ArchivedOrderItemSnapshot {
  productId: number | null;
  productName: string;
  unitPriceDzd: number;
  quantity: number;
  lineTotalDzd: number;
  pieceCount: number | null;
}

export interface ArchivedPaymentMeta {
  proofId?: number;
  transactionReference?: string | null;
  verifiedByAdminId?: number | null;
  verifiedAt?: string | null;
}

export const archivedOrders = pgTable(
  "archived_orders",
  {
    id: serial("id").primaryKey(),
    originalOrderId: integer("original_order_id").notNull(),
    orderNumber: varchar("order_number", { length: 40 }).notNull().unique(),
    customerName: varchar("customer_name", { length: 160 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 40 }).notNull(),
    wilaya: varchar("wilaya", { length: 80 }).notNull(),
    commune: varchar("commune", { length: 120 }).notNull(),
    subtotalDzd: integer("subtotal_dzd").notNull(),
    deliveryFeeDzd: integer("delivery_fee_dzd").notNull(),
    totalDzd: integer("total_dzd").notNull(),
    paymentMethod: varchar("payment_method", { length: 40 }).notNull(),
    paymentStatus: varchar("payment_status", { length: 60 }).notNull(),
    finalOrderStatus: varchar("final_order_status", { length: 60 }).notNull(), // 'Livrée' | 'Annulée'
    itemsSnapshot: jsonb("items_snapshot")
      .$type<ArchivedOrderItemSnapshot[]>()
      .notNull(),
    paymentMeta: jsonb("payment_meta").$type<ArchivedPaymentMeta | null>(),
    orderCreatedAt: timestamp("order_created_at").notNull(),
    closedAt: timestamp("closed_at").notNull(),
    archivedAt: timestamp("archived_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_archived_orders_status").on(table.finalOrderStatus),
    index("idx_archived_orders_archived_at").on(table.archivedAt),
  ]
);

export const cleanupLogs = pgTable("cleanup_logs", {
  id: serial("id").primaryKey(),
  archivedDeliveredCount: integer("archived_delivered_count")
    .default(0)
    .notNull(),
  deletedCancelledCount: integer("deleted_cancelled_count")
    .default(0)
    .notNull(),
  triggeredBy: varchar("triggered_by", { length: 60 })
    .default("scheduler")
    .notNull(),
  details: text("details"),
  executedAt: timestamp("executed_at").defaultNow().notNull(),
});

export const uploadedMedia = pgTable("uploaded_media", {
  id: serial("id").primaryKey(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  fileSizeBytes: integer("file_size_bytes").notNull(),
  fileDataBase64: text("file_data_base64").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
