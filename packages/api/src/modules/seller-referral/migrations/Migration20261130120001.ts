import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261130120001 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `ALTER TABLE seller_referral ADD COLUMN quota_generation integer NOT NULL DEFAULT 0`,
    );
    this.addSql(
      `UPDATE seller_referral SET invite_quota_resets_at = created_at + INTERVAL '30 days' WHERE invite_quota_resets_at IS NULL`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(`ALTER TABLE seller_referral DROP COLUMN quota_generation`);
  }
}
