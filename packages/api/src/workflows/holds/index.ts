import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
  transform,
} from "@medusajs/framework/workflows-sdk";
import { createRemoteLinkStep } from "@medusajs/medusa/core-flows";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { randomBytes, randomUUID } from "crypto";

const fail = (message: string) => {
  throw new MedusaError(MedusaError.Types.NOT_ALLOWED, message);
};
export const eligibleOffer = (o: any) =>
  Boolean(
    o &&
    !o.deleted_at &&
    o.seller?.status === "open" &&
    !o.seller.deleted_at &&
    o.product?.status === "published" &&
    !o.product.deleted_at &&
    o.prices?.some(
      (p: any) =>
        !p.deleted_at &&
        p.currency_code?.toLowerCase() === "inr" &&
        Number.isFinite(p.amount) &&
        p.amount >= 0,
    ),
  );

export const createHoldStep = createStep(
  "create-courtesy-hold",
  async (input: any, { container }) => {
    if (
      typeof input.offer_id !== "string" ||
      !input.offer_id.trim() ||
      !/^\+91[0-9]{10}$/.test(input.buyer_phone) ||
      typeof input.buyer_name !== "string" ||
      input.buyer_name.length > 100
    )
      fail("Invalid hold request.");
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    let offer: any;
    const pg = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION,
    ) as any;
    const hold = await pg.transaction(async (trx: any) => {
      // Transaction-scoped locks serialize limits across API processes, not just this worker.
      await trx.raw("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", [
        `hold-buyer:${input.buyer_phone}`,
      ]);
      await trx.raw("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", [
        `hold-offer:${input.offer_id}`,
      ]);
      const { data } = await query.graph({
        entity: "offer",
        fields: [
          "id",
          "seller_id",
          "deleted_at",
          "seller.*",
          "product.*",
          "prices.*",
        ],
        filters: { id: input.offer_id },
      });
      offer = data[0];
      if (!eligibleOffer(offer))
        fail("This offer is not available for a courtesy hold.");
      const now = new Date();
      // Expiry is an irreversible clock fact; rollback must never revive stale holds.
      // This cleanup and insertion share a transaction, so failed creation rolls both back.
      await trx("stock_hold")
        .whereNull("deleted_at")
        .whereIn("status", ["requested", "confirmed"])
        .where("expires_at", "<=", now)
        .where((q: any) =>
          q
            .where("buyer_phone", input.buyer_phone)
            .orWhere("offer_id", input.offer_id),
        )
        .update({
          status: "expired",
          seller_action: "timeout",
          updated_at: now,
        });
      const active = await trx("stock_hold")
        .whereNull("deleted_at")
        .whereIn("status", ["requested", "confirmed"])
        .where((q: any) =>
          q
            .where("buyer_phone", input.buyer_phone)
            .orWhere("offer_id", input.offer_id),
        );
      if (active.some((h: any) => h.offer_id === input.offer_id))
        fail("This item is already on hold.");
      if (
        active.filter((h: any) => h.buyer_phone === input.buyer_phone).length >=
        2
      )
        fail("Active hold limit reached.");
      const daily = await trx("stock_hold")
        .where({ buyer_phone: input.buyer_phone })
        .where("requested_at", ">=", new Date(now.getTime() - 86400000));
      if (daily.length >= 3) fail("Daily hold limit reached.");
      const [row] = await trx("stock_hold")
        .insert({
          id: `hold_${randomUUID()}`,
          offer_id: offer.id,
          seller_id: offer.seller_id,
          buyer_phone: input.buyer_phone,
          buyer_name: input.buyer_name,
          status: "requested",
          token: randomBytes(24).toString("hex"),
          seller_token: randomBytes(24).toString("hex"),
          requested_at: now,
          expires_at: new Date(now.getTime() + 14400000),
        })
        .returning("*");
      return row;
    });
    return new StepResponse({ hold, offer }, hold.id);
  },
  async (id: string | undefined, { container }) => {
    if (id)
      await (container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any)(
        "stock_hold",
      )
        .where({ id, status: "requested" })
        .delete();
  },
);

export const createHoldWorkflow = createWorkflow(
  "create-courtesy-hold-workflow",
  function (input: any) {
    const result = createHoldStep(input);
    const offerLink = transform(
      result,
      ({ hold }): import("@medusajs/framework/types").LinkDefinition[] => [
        {
          offer: { offer_id: hold.offer_id },
          seller_hold: { stock_hold_id: hold.id },
        },
      ],
    );
    const linkedOffer = createRemoteLinkStep(offerLink).config({
      name: "link-courtesy-hold-offer",
    });
    // Separate link mutations so a failure in the second link compensates the first.
    const sellerLink = transform(
      { result, linkedOffer },
      ({
        result: { hold },
      }): import("@medusajs/framework/types").LinkDefinition[] => [
        {
          seller: { seller_id: hold.seller_id },
          seller_hold: { stock_hold_id: hold.id },
        },
      ],
    );
    createRemoteLinkStep(sellerLink).config({
      name: "link-courtesy-hold-seller",
    });
    return new WorkflowResponse(result);
  },
);

export function transitionPatch(
  hold: any,
  action: string,
  now: Date,
  reason?: string,
) {
  const active = ["requested", "confirmed"].includes(hold.status);
  const expired = hold.expires_at && new Date(hold.expires_at) <= now;
  if (action === "expire") {
    if (!active || !expired) return null;
    return { status: "expired", seller_action: "timeout" };
  }
  if (!active || expired) fail("This hold is no longer actionable.");
  switch (action) {
    case "confirm":
      if (hold.status !== "requested")
        fail("Only requested holds can be confirmed.");
      return {
        status: "confirmed",
        seller_action: "confirm",
        responded_at: now,
        expires_at: new Date(now.getTime() + 86400000),
      };
    case "reject":
      if (hold.status !== "requested")
        fail("Only requested holds can be rejected.");
      return {
        status: "rejected",
        seller_action: "reject",
        responded_at: now,
        rejection_reason: reason || "Item unavailable",
      };
    case "pickup":
      if (hold.status !== "confirmed")
        fail("Only confirmed holds can be picked up.");
      return {
        status: "picked_up",
        notes: reason || "Customer completed purchase in store",
      };
    case "cancel":
      return { status: "cancelled", notes: reason || "Cancelled by buyer" };
    default:
      return fail("Invalid hold action.");
  }
}

export const transitionHoldStep = createStep(
  "transition-courtesy-hold",
  async (input: any, { container }): Promise<StepResponse<any, any>> => {
    const pg = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION,
    ) as any;
    return await pg.transaction(
      async (trx: any): Promise<StepResponse<any, any>> => {
        const selector = input.seller_token
          ? { seller_token: input.seller_token }
          : input.token
            ? { token: input.token }
            : { id: input.id };
        const before = await trx("stock_hold")
          .where(selector)
          .whereNull("deleted_at")
          .forUpdate()
          .first();
        if (!before)
          throw new MedusaError(MedusaError.Types.NOT_FOUND, "Hold not found.");
        if (input.action !== "expire") {
          if (
            input.action === "cancel"
              ? !input.token
              : !(
                  input.seller_token ||
                  (input.seller_id && input.seller_id === before.seller_id)
                )
          )
            fail("Not authorized to manage this hold.");
        }
        if (
          input.reason !== undefined &&
          (typeof input.reason !== "string" || input.reason.length > 500)
        )
          fail("Invalid reason.");
        const patch = transitionPatch(
          before,
          input.action,
          new Date(),
          input.reason,
        );
        if (!patch) return new StepResponse(before);
        const [after] = await trx("stock_hold")
          .where({ id: before.id })
          .update({ ...patch, updated_at: new Date() })
          .returning("*");
        return new StepResponse(after, { before, after });
      },
    );
  },
  async (data: any, { container }) => {
    if (!data) return;
    const { before, after } = data;
    // Never overwrite a later action during compensation. The unique index also
    // prevents restoring an active hold if another buyer already acquired the offer.
    await (container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any)(
      "stock_hold",
    )
      .where({
        id: after.id,
        status: after.status,
        updated_at: after.updated_at,
      })
      .update(
        Object.fromEntries(
          [
            "status",
            "seller_action",
            "responded_at",
            "expires_at",
            "rejection_reason",
            "notes",
            "updated_at",
          ].map((k) => [k, before[k]]),
        ),
      );
  },
);
export const transitionHoldWorkflow = createWorkflow(
  "transition-courtesy-hold-workflow",
  function (input: any) {
    return new WorkflowResponse(transitionHoldStep(input));
  },
);
