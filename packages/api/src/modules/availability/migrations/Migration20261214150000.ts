import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261214150000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "offer_availability" (
      "id" text not null,
      "offer_id" text not null,
      "seller_id" text not null,
      "last_confirmed_at" timestamptz not null,
      "status" text not null default 'green',
      "report_count" integer not null default 0,
      "last_reported_at" timestamptz null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "offer_availability_pkey" primary key ("id")
    );`)
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_offer_availability_offer_id_unique" ON "offer_availability" ("offer_id") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_offer_availability_deleted_at" ON "offer_availability" ("deleted_at") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_offer_availability_seller" ON "offer_availability" ("seller_id") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_offer_availability_status" ON "offer_availability" ("status", "last_confirmed_at") WHERE deleted_at IS NULL;`)

    this.addSql(`create table if not exists "availability_report" (
      "id" text not null,
      "offer_id" text not null,
      "seller_id" text not null,
      "reason" text null,
      "reporter_fingerprint" text null,
      "status" text not null default 'open',
      "resolved_at" timestamptz null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "availability_report_pkey" primary key ("id")
    );`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_availability_report_deleted_at" ON "availability_report" ("deleted_at") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "idx_availability_report_offer_status" ON "availability_report" ("offer_id", "status") WHERE deleted_at IS NULL;`)
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "availability_report" cascade;`)
    this.addSql(`drop table if exists "offer_availability" cascade;`)
  }
}