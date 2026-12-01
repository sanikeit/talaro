import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
  transform,
} from "@medusajs/framework/workflows-sdk";
import { createRemoteLinkStep } from "@medusajs/core-flows";
import {
  ContainerRegistrationKeys,
  MedusaError,
  generateEntityId,
} from "@medusajs/framework/utils";
import { MercurModules } from "@mercurjs/types";
import { SELLER_INVITE_MODULE } from "../../modules/seller-invite";
import { generate12CharCode } from "../../utils/code-generator";
import { isSellerQualifiedForQuota } from "../../utils/quota-qualification";

// One transaction serializes resets and reservations on the referral row across replicas.
export async function reserveSellerInvite(
  pg: any,
  sellerId: string,
  qualified: boolean,
) {
  return pg.transaction(async (trx: any) => {
    const referral = await trx("seller_referral")
      .where({ seller_id: sellerId })
      .whereNull("deleted_at")
      .forUpdate()
      .first();
    if (!referral)
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Seller referral record not found.",
      );
    const {
      rows: [clock],
    } = await trx.raw("SELECT NOW() AS now");
    const now = new Date(clock.now);
    const due =
      !referral.invite_quota_resets_at ||
      new Date(referral.invite_quota_resets_at) <= now;
    const quota = due
      ? qualified && referral.verification_tier === "VERIFIED"
        ? 3
        : 0
      : Number(referral.invite_quota);
    const resetsAt = due
      ? new Date(now.getTime() + 30 * 86400000)
      : referral.invite_quota_resets_at;
    if (quota <= 0)
      throw new MedusaError(
        MedusaError.Types.FORBIDDEN,
        `You have no invite quota remaining. Quota resets on ${new Date(resetsAt).toISOString()}.`,
      );
    const generation = Number(referral.quota_generation) + (due ? 1 : 0);
    await trx("seller_referral")
      .where({ id: referral.id })
      .update({
        invite_quota: quota - 1,
        quota_generation: generation,
        invite_quota_resets_at: resetsAt,
        updated_at: now,
      });
    const [invite] = await trx("seller_invite")
      .insert({
        id: generateEntityId(undefined, "sinv"),
        code: generate12CharCode(),
        created_by: sellerId,
        referred_by_seller_id: sellerId,
        role: "seller",
        max_uses: 1,
        use_count: 0,
        status: "pending",
        expires_at: new Date(now.getTime() + 14 * 86400000),
      })
      .returning("*");
    return { invite, referralId: referral.id, generation };
  });
}

export async function undoSellerInvite(pg: any, data: any) {
  await pg.transaction(async (trx: any) => {
    // Same lock order as issuance. Deleting with RETURNING makes retries idempotent.
    await trx("seller_referral")
      .where({ id: data.referralId })
      .forUpdate()
      .first();
    const deleted = await trx("seller_invite")
      .where({ id: data.invite.id, status: "pending", use_count: 0 })
      .delete()
      .returning("id");
    if (deleted.length)
      await trx("seller_referral")
        .where({ id: data.referralId, quota_generation: data.generation })
        .update({
          invite_quota: trx.raw("invite_quota + 1"),
          updated_at: trx.fn.now(),
        });
  });
}

const reserveStep = createStep(
  "reserve-seller-invite",
  async (input: { sellerId: string }, { container }) => {
    const qualified = await isSellerQualifiedForQuota(
      container,
      input.sellerId,
    );
    const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const data = await reserveSellerInvite(pg, input.sellerId, qualified);
    return new StepResponse(data.invite, data);
  },
  async (data, { container }) => {
    if (data)
      await undoSellerInvite(
        container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
        data,
      );
  },
);

const activateStep = createStep(
  "activate-seller-invite",
  async (input: { invite: any; links: unknown }, { container }) => {
    const pg = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION,
    ) as any;
    const [invite] = await pg("seller_invite")
      .where({ id: input.invite.id, status: "pending" })
      .update({ status: "active", updated_at: pg.fn.now() })
      .returning("*");
    if (!invite)
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        "Invite cannot be activated.",
      );
    return new StepResponse(invite);
  },
);

export const issueSellerInviteWorkflow = createWorkflow(
  "issue-seller-invite",
  function (input: { sellerId: string }) {
    const invite = reserveStep(input);
    const links = createRemoteLinkStep(
      transform({ invite, input }, ({ invite, input }) => [
        {
          [MercurModules.SELLER]: { seller_id: input.sellerId },
          [SELLER_INVITE_MODULE]: { seller_invite_id: invite.id },
        },
      ]),
    );
    const active = activateStep({ invite, links });
    return new WorkflowResponse(active);
  },
);
