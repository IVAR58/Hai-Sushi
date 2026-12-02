CREATE TABLE "admin_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"admin_id" integer NOT NULL,
	"expires_at" timestamp NOT NULL,
	"ip_address" varchar(80),
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admins" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" varchar(100) NOT NULL,
	"email" varchar(160) NOT NULL,
	"password_hash" text NOT NULL,
	"role" varchar(40) DEFAULT 'superadmin' NOT NULL,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "admins_username_unique" UNIQUE("username"),
	CONSTRAINT "admins_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "archived_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"original_order_id" integer NOT NULL,
	"order_number" varchar(40) NOT NULL,
	"customer_name" varchar(160) NOT NULL,
	"customer_phone" varchar(40) NOT NULL,
	"wilaya" varchar(80) NOT NULL,
	"commune" varchar(120) NOT NULL,
	"subtotal_dzd" integer NOT NULL,
	"delivery_fee_dzd" integer NOT NULL,
	"total_dzd" integer NOT NULL,
	"payment_method" varchar(40) NOT NULL,
	"payment_status" varchar(60) NOT NULL,
	"final_order_status" varchar(60) NOT NULL,
	"items_snapshot" jsonb NOT NULL,
	"payment_meta" jsonb,
	"order_created_at" timestamp NOT NULL,
	"closed_at" timestamp NOT NULL,
	"archived_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "archived_orders_order_number_unique" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(140) NOT NULL,
	"slug" varchar(160) NOT NULL,
	"description" text,
	"image_url" text,
	"display_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "cleanup_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"archived_delivered_count" integer DEFAULT 0 NOT NULL,
	"deleted_cancelled_count" integer DEFAULT 0 NOT NULL,
	"triggered_by" varchar(60) DEFAULT 'scheduler' NOT NULL,
	"details" text,
	"executed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "delivery_areas" (
	"id" serial PRIMARY KEY NOT NULL,
	"wilaya" varchar(80) DEFAULT 'Alger' NOT NULL,
	"commune" varchar(120) NOT NULL,
	"delivery_fee_dzd" integer NOT NULL,
	"estimated_minutes" varchar(60) DEFAULT '35 – 50 min' NOT NULL,
	"min_order_dzd" integer DEFAULT 1800 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "delivery_areas_commune_unique" UNIQUE("commune")
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"product_id" integer,
	"product_name" varchar(180) NOT NULL,
	"unit_price_dzd" integer NOT NULL,
	"quantity" integer NOT NULL,
	"line_total_dzd" integer NOT NULL,
	"piece_count" integer
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_number" varchar(40) NOT NULL,
	"customer_name" varchar(160) NOT NULL,
	"customer_phone" varchar(40) NOT NULL,
	"wilaya" varchar(80) DEFAULT 'Alger' NOT NULL,
	"commune" varchar(120) NOT NULL,
	"address_detail" text NOT NULL,
	"delivery_instructions" text,
	"subtotal_dzd" integer NOT NULL,
	"delivery_fee_dzd" integer NOT NULL,
	"total_dzd" integer NOT NULL,
	"payment_method" varchar(40) NOT NULL,
	"payment_status" varchar(60) NOT NULL,
	"order_status" varchar(60) NOT NULL,
	"delivered_at" timestamp,
	"paid_confirmed_at" timestamp,
	"cancelled_at" timestamp,
	"scheduled_cleanup_at" timestamp,
	"admin_notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "orders_order_number_unique" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "payment_proofs" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"file_size_bytes" integer NOT NULL,
	"file_data_base64" text NOT NULL,
	"transaction_reference" varchar(120),
	"sender_info" varchar(120),
	"verification_status" varchar(40) DEFAULT 'pending' NOT NULL,
	"rejection_reason" text,
	"verified_by_admin_id" integer,
	"verified_at" timestamp,
	"uploaded_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"category_id" integer,
	"name" varchar(180) NOT NULL,
	"slug" varchar(200) NOT NULL,
	"description" text NOT NULL,
	"ingredients" text,
	"piece_count" integer,
	"price_dzd" integer NOT NULL,
	"promo_price_dzd" integer,
	"image_url" text NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_bestseller" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "products_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" varchar(100) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "uploaded_media" (
	"id" serial PRIMARY KEY NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"file_size_bytes" integer NOT NULL,
	"file_data_base64" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."admins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_verified_by_admin_id_admins_id_fk" FOREIGN KEY ("verified_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_admin_sessions_admin_id" ON "admin_sessions" USING btree ("admin_id");--> statement-breakpoint
CREATE INDEX "idx_admin_sessions_expires_at" ON "admin_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_archived_orders_status" ON "archived_orders" USING btree ("final_order_status");--> statement-breakpoint
CREATE INDEX "idx_archived_orders_archived_at" ON "archived_orders" USING btree ("archived_at");--> statement-breakpoint
CREATE INDEX "idx_categories_order" ON "categories" USING btree ("display_order");--> statement-breakpoint
CREATE INDEX "idx_categories_active" ON "categories" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_delivery_areas_active" ON "delivery_areas" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_order_items_order_id" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_orders_status" ON "orders" USING btree ("order_status");--> statement-breakpoint
CREATE INDEX "idx_orders_payment_status" ON "orders" USING btree ("payment_status");--> statement-breakpoint
CREATE INDEX "idx_orders_cleanup" ON "orders" USING btree ("scheduled_cleanup_at");--> statement-breakpoint
CREATE INDEX "idx_orders_created_at" ON "orders" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_payment_proofs_order_id" ON "payment_proofs" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_products_category" ON "products" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "idx_products_active_avail" ON "products" USING btree ("is_active","is_available");--> statement-breakpoint
CREATE INDEX "idx_products_bestseller" ON "products" USING btree ("is_bestseller");--> statement-breakpoint
CREATE INDEX "idx_products_featured" ON "products" USING btree ("is_featured");