import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261214180000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "catalog_image_asset" (
      "id" text not null,
      "content_hash" text not null,
      "source_url" text null,
      "image_url" text not null,
      "thumbnail_url" text null,
      "image_file_key" text null,
      "thumbnail_file_key" text null,
      "mime_type" text not null,
      "bytes" integer not null,
      "thumbnail_bytes" integer null,
      "width" integer null,
      "height" integer null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "catalog_image_asset_pkey" primary key ("id")
    );`)
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_catalog_image_asset_hash_unique" ON "catalog_image_asset" ("content_hash") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_catalog_image_asset_deleted_at" ON "catalog_image_asset" ("deleted_at") WHERE deleted_at IS NULL;`)

    this.addSql(`alter table "catalog_import_draft" add column if not exists "source_record_id" text null;`)
    this.addSql(`alter table "catalog_import_draft" add column if not exists "image_asset_id" text null;`)
    this.addSql(`alter table "catalog_import_draft" add column if not exists "thumbnail_url" text null;`)
    this.addSql(`alter table "catalog_import_draft" drop column if exists "raw_text";`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_catalog_import_draft_image_asset" ON "catalog_import_draft" ("image_asset_id") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_catalog_import_draft_source_record" ON "catalog_import_draft" ("source_record_id") WHERE deleted_at IS NULL;`)
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "catalog_import_draft" drop column if exists "source_record_id";`)
    this.addSql(`alter table "catalog_import_draft" drop column if exists "image_asset_id";`)
    this.addSql(`alter table "catalog_import_draft" drop column if exists "thumbnail_url";`)
    this.addSql(`alter table "catalog_import_draft" add column if not exists "raw_text" text null;`)
    this.addSql(`drop table if exists "catalog_image_asset" cascade;`)
  }
}