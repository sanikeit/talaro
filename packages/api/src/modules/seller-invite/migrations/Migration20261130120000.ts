import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261130120000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`CREATE TABLE seller_invite_consumption (
      invite_id text NOT NULL REFERENCES seller_invite(id),
      seller_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (invite_id, seller_id)
    )`);
  }
  override async down(): Promise<void> {
    this.addSql(`DROP TABLE seller_invite_consumption`);
  }
}
