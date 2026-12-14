import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261214171000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "listing_moderation_action" (
      "id" text not null,
      "product_id" text not null,
      "seller_id" text null,
      "admin_id" text not null,
      "action" text not null,
      "reason" text null,
      "before_data" jsonb null,
      "after_data" jsonb null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "listing_moderation_action_pkey" primary key ("id")
    );`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_listing_moderation_action_deleted_at" ON "listing_moderation_action" ("deleted_at") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_listing_moderation_product" ON "listing_moderation_action" ("product_id") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_listing_moderation_seller" ON "listing_moderation_action" ("seller_id") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_listing_moderation_admin" ON "listing_moderation_action" ("admin_id") WHERE deleted_at IS NULL;`)
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "listing_moderation_action" cascade;`)
  }
}