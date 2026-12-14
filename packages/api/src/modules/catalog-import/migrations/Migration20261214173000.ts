import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261214173000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "catalog_import_draft" add column if not exists "source_image_url" text null;`)
    this.addSql(`update "catalog_import_draft" set "source_image_url" = "image_url" where "source_image_url" is null;`)
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "catalog_import_draft" drop column if exists "source_image_url";`)
  }
}
