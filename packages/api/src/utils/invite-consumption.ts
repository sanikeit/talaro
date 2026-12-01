import { MedusaError } from "@medusajs/framework/utils";

export async function consumeInvite(
  pg: any,
  inviteId: string,
  sellerId: string,
) {
  return pg.transaction(async (trx: any) => {
    // Lock before inspecting the receipt, so retried calls are idempotent.
    await trx("seller_invite").where({ id: inviteId }).forUpdate().first();
    const receipt = await trx("seller_invite_consumption")
      .where({ invite_id: inviteId, seller_id: sellerId })
      .first();
    if (receipt) return trx("seller_invite").where({ id: inviteId }).first();
    const { rows } = await trx.raw(
      `UPDATE seller_invite
      SET use_count = use_count + 1, used_at = NOW(), used_by_seller_id = ?, updated_at = NOW(),
        status = CASE WHEN use_count + 1 >= max_uses THEN 'expired' ELSE status END
      WHERE id = ? AND deleted_at IS NULL AND status = 'active'
        AND use_count < max_uses AND expires_at > NOW() RETURNING *`,
      [sellerId, inviteId],
    );
    if (!rows.length)
      throw new MedusaError(
        MedusaError.Types.FORBIDDEN,
        "Invite is invalid, expired, or has reached its maximum uses.",
      );
    await trx("seller_invite_consumption").insert({
      invite_id: inviteId,
      seller_id: sellerId,
    });
    return rows[0];
  });
}

export async function undoInviteConsumption(
  pg: any,
  inviteId: string,
  sellerId: string,
) {
  await pg.transaction(async (trx: any) => {
    await trx("seller_invite").where({ id: inviteId }).forUpdate().first();
    const deleted = await trx("seller_invite_consumption")
      .where({ invite_id: inviteId, seller_id: sellerId })
      .delete()
      .returning("seller_id");
    if (!deleted.length) return;
    const latest = await trx("seller_invite_consumption")
      .where({ invite_id: inviteId })
      .orderBy("created_at", "desc")
      .first();
    await trx.raw(
      `UPDATE seller_invite SET use_count = use_count - 1,
      status = CASE WHEN status = 'expired' AND expires_at > NOW() THEN 'active' ELSE status END,
      used_by_seller_id = ?, used_at = ?, updated_at = NOW()
      WHERE id = ? AND use_count > 0`,
      [latest?.seller_id ?? null, latest?.created_at ?? null, inviteId],
    );
  });
}
