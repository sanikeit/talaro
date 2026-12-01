import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261130120000 extends Migration {
  override async up(): Promise<void> {
    // Fail on pre-existing duplicate active holds: operators must resolve those
    // explicitly rather than silently cancelling a customer's reservation.
    this.addSql(
      `CREATE UNIQUE INDEX "idx_stock_hold_one_active_offer" ON "stock_hold" ("offer_id") WHERE deleted_at IS NULL AND status IN ('requested', 'confirmed');`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(`DROP INDEX IF EXISTS "idx_stock_hold_one_active_offer";`);
  }
}
