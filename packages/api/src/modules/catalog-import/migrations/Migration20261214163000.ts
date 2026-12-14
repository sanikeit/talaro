import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261214163000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "catalog_import_draft" (
      "id" text not null,
      "seller_id" text not null,
      "source_url" text not null,
      "source_host" text not null,
      "source_hash" text null,
      "status" text not null default 'draft',
      "title" text not null,
      "category_id" text not null,
      "description" text null,
      "image_url" text null,
      "attributes" jsonb not null default '{}',
      "price_mode" text not null default 'on_request',
      "price_amount" numeric null,
      "source_price_text" text null,
      "source_currency" text null,
      "raw_text" text null,
      "warnings" jsonb not null default '[]',
      "created_product_id" text null,
      "created_offer_id" text null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "catalog_import_draft_pkey" primary key ("id")
    );`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_catalog_import_draft_deleted_at" ON "catalog_import_draft" ("deleted_at") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_catalog_import_draft_seller" ON "catalog_import_draft" ("seller_id") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_catalog_import_draft_status" ON "catalog_import_draft" ("status") WHERE deleted_at IS NULL;`)

    this.addSql(`create table if not exists "catalog_source_record" (
      "id" text not null,
      "seller_id" text not null,
      "source_url" text not null,
      "source_host" text not null,
      "source_hash" text not null,
      "content_type" text null,
      "extractor" text not null,
      "raw_text" text null,
      "parsed" jsonb not null default '{}',
      "warnings" jsonb not null default '[]',
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "catalog_source_record_pkey" primary key ("id")
    );`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_catalog_source_record_deleted_at" ON "catalog_source_record" ("deleted_at") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_catalog_source_record_seller_hash" ON "catalog_source_record" ("seller_id", "source_hash") WHERE deleted_at IS NULL;`)
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "catalog_import_draft" cascade;`)
    this.addSql(`drop table if exists "catalog_source_record" cascade;`)
  }
}