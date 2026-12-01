import {
  consumeInvite,
  undoInviteConsumption,
} from "../../utils/invite-consumption";
import { createRemoteLinkStep } from "@medusajs/core-flows";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
  transform,
} from "@medusajs/framework/workflows-sdk";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createSellerAccountWorkflow,
  approveSellerWorkflow,
} from "@mercurjs/core/workflows";
import { MercurModules } from "@mercurjs/types";
import { SELLER_INVITE_MODULE } from "../../modules/seller-invite";
import { SELLER_REFERRAL_MODULE } from "../../modules/seller-referral";

export type CreateSellerWithInviteInput = {
  invite_id: string;
  seller_request_id?: string;
  auth_identity_id?: string;
  member_id?: string;
  seller: any;
  member_email?: string;
  first_name?: string;
  last_name?: string;
  address?: Record<string, any>;
  professional_details?: Record<string, any>;
  payment_details?: Record<string, any>;
  additional_data?: Record<string, any>;
  region_ids?: string[];
};

export const consumeInviteStep = createStep(
  "consume-invite-step",
  async (input: { inviteId: string; sellerId: string }, { container }) => {
    const invite = await consumeInvite(
      container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
      input.inviteId,
      input.sellerId,
    );
    return new StepResponse({ invite }, input);
  },
  async (data, { container }) => {
    if (data)
      await undoInviteConsumption(
        container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
        data.inviteId,
        data.sellerId,
      );
  },
);

export const recordReferralStep = createStep(
  "record-referral-step",
  async (
    input: {
      sellerId: string;
      inviteId: string;
      referredBySellerId?: string | null;
    },
    { container },
  ) => {
    const sellerReferralService = container.resolve(
      SELLER_REFERRAL_MODULE,
    ) as any;

    const resetsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const [referral] = await sellerReferralService.createSellerReferrals([
      {
        seller_id: input.sellerId,
        referred_by_seller_id: input.referredBySellerId || null,
        invite_id: input.inviteId,
        verification_tier: "INCOMPLETE",
        invite_quota: 0,
        invite_quota_resets_at: resetsAt,
      },
    ]);

    return new StepResponse(referral, {
      referralId: referral.id,
      sellerId: input.sellerId,
    });
  },
  async (compensationData, { container }) => {
    if (!compensationData) return;
    const sellerReferralService = container.resolve(
      SELLER_REFERRAL_MODULE,
    ) as any;

    await sellerReferralService.deleteSellerReferrals([
      compensationData.referralId,
    ]);
  },
);

export async function ensureSellerAddressFromRequest(
  container: any,
  sellerId: string,
  requestId: string,
): Promise<{ addressId?: string; created: boolean }> {
  const sellerInviteService = container.resolve(SELLER_INVITE_MODULE) as any;
  const sellerService = container.resolve(MercurModules.SELLER) as any;

  let sellerRequest: any = null;
  try {
    sellerRequest = await sellerInviteService.retrieveSellerRequest(requestId);
  } catch (_e) {
    console.warn(
      `[ensureSellerAddressFromRequest] Request ${requestId} not found.`,
    );
    return { created: false };
  }

  if (!sellerRequest) {
    return { created: false };
  }

  const existingAddresses = await sellerService.listSellerAddresses({
    seller_id: sellerId,
  });

  if (existingAddresses && existingAddresses.length > 0) {
    const existing = existingAddresses[0];
    if (!existing.city || !existing.postal_code) {
      await sellerService.updateSellerAddresses([
        {
          id: existing.id,
          city: existing.city || sellerRequest.city,
          postal_code: existing.postal_code || sellerRequest.pincode,
          phone: existing.phone || sellerRequest.phone,
          address_1: existing.address_1 || sellerRequest.business_name,
        },
      ]);
    }
    return { addressId: existing.id, created: false };
  }

  const [created] = await sellerService.createSellerAddresses([
    {
      seller_id: sellerId,
      city: sellerRequest.city,
      postal_code: sellerRequest.pincode,
      address_1: sellerRequest.business_name || null,
      phone: sellerRequest.phone || null,
      company: sellerRequest.business_name || null,
      first_name: sellerRequest.contact_name || null,
    },
  ]);

  return { addressId: created.id, created: true };
}

type PopulateAddressStepInput = {
  sellerId: string;
  inviteId: string;
  sellerRequestId?: string | null;
};

type PopulateAddressStepOutput = {
  populated: boolean;
  addressId?: string;
  reason?: string;
};

type PopulateAddressCompensation = {
  addressId?: string;
};

export const populateAddressStep = createStep(
  "populate-address-step",
  async (
    input: PopulateAddressStepInput,
    { container },
  ): Promise<
    StepResponse<PopulateAddressStepOutput, PopulateAddressCompensation>
  > => {
    const sellerInviteService = container.resolve(SELLER_INVITE_MODULE) as any;
    let requestId = input.sellerRequestId;

    if (!requestId) {
      try {
        const invite = await sellerInviteService.retrieveSellerInvite(
          input.inviteId,
        );
        requestId = invite?.request_id || null;
      } catch (_e) {}
    }

    if (!requestId) {
      console.warn(
        `[populateAddressStep] Invite ${input.inviteId} has no request_id. Skipping address population.`,
      );
      return new StepResponse(
        { populated: false, reason: "no_request_id" },
        {},
      );
    }

    const { addressId, created } = await ensureSellerAddressFromRequest(
      container,
      input.sellerId,
      requestId,
    );

    return new StepResponse(
      { populated: true, addressId },
      { addressId: created ? addressId : undefined },
    );
  },
  async (
    compensationData: PopulateAddressCompensation | undefined,
    { container },
  ) => {
    if (compensationData?.addressId) {
      const sellerService = container.resolve(MercurModules.SELLER) as any;
      try {
        await sellerService.deleteSellerAddresses([compensationData.addressId]);
      } catch (_err) {}
    }
  },
);

export const optionalApproveStep = createStep(
  "optional-approve-step",
  async (
    input: {
      sellerId: string;
      inviteId: string;
    },
    { container },
  ) => {
    const sellerInviteService = container.resolve(SELLER_INVITE_MODULE) as any;
    const sellerReferralService = container.resolve(
      SELLER_REFERRAL_MODULE,
    ) as any;

    const invite = await sellerInviteService.retrieveSellerInvite(
      input.inviteId,
    );
    if (!invite) {
      return new StepResponse({ approved: false, tier: "LISTED" });
    }

    // Condition 1: Admin invite (referred_by_seller_id IS NULL)
    // Seller-referral invites always require manual admin review.
    const isAdminInvite = !invite.referred_by_seller_id;

    let sellerRequest: any = null;
    if (isAdminInvite) {
      if (invite.request_id) {
        try {
          sellerRequest = await sellerInviteService.retrieveSellerRequest(
            invite.request_id,
          );
        } catch (_e) {}
      } else {
        // Fallback: search approved seller requests reviewed by invite creator
        console.warn(
          `[optionalApproveStep] Legacy invite without request_id: ${invite.id}. Falling back to reviewed_by heuristic.`,
        );
        try {
          const requests = await sellerInviteService.listSellerRequests({
            status: "approved",
          });
          if (requests && requests.length > 0) {
            sellerRequest =
              requests.find((r: any) => r.reviewed_by === invite.created_by) ||
              requests[0];
          }
        } catch (_e) {}
      }
    }

    const hasShopFront = Boolean(
      sellerRequest?.shop_front_photo_url &&
      sellerRequest.shop_front_photo_url.trim(),
    );
    const hasBillBook = Boolean(
      sellerRequest?.bill_book_photo_url &&
      sellerRequest.bill_book_photo_url.trim(),
    );
    const isApprovedWithProofs =
      sellerRequest &&
      sellerRequest.status === "approved" &&
      hasShopFront &&
      hasBillBook;

    const referrals = await sellerReferralService.listSellerReferrals({
      seller_id: input.sellerId,
    });
    const referral = referrals?.[0];

    if (isAdminInvite && isApprovedWithProofs) {
      // Auto-approve seller
      await approveSellerWorkflow(container).run({
        input: { seller_id: input.sellerId },
      });

      if (referral) {
        await sellerReferralService.updateSellerReferrals([
          {
            id: referral.id,
            verification_tier: "VERIFIED",
          },
        ]);
      }

      // Ensure seller_address exists with city/pincode after approval
      if (invite.request_id) {
        await ensureSellerAddressFromRequest(
          container,
          input.sellerId,
          invite.request_id,
        );
      } else {
        console.warn(
          `[optionalApproveStep] Legacy invite without request_id: ${invite.id}. Skipping address check.`,
        );
      }

      return new StepResponse({ approved: true, tier: "VERIFIED" });
    } else {
      // Leave in pending_approval, set verification_tier = 'LISTED'
      if (referral) {
        await sellerReferralService.updateSellerReferrals([
          {
            id: referral.id,
            verification_tier: "LISTED",
          },
        ]);
      }

      // Ensure seller_address exists even when not auto-approved
      if (invite.request_id) {
        await ensureSellerAddressFromRequest(
          container,
          input.sellerId,
          invite.request_id,
        );
      } else {
        console.warn(
          `[optionalApproveStep] Legacy invite without request_id: ${invite.id}. Skipping address check.`,
        );
      }

      return new StepResponse({ approved: false, tier: "LISTED" });
    }
  },
);

export const createSellerWithInviteWorkflowId = "create-seller-with-invite";

export const createSellerWithInviteWorkflow = createWorkflow(
  createSellerWithInviteWorkflowId,
  function (input: CreateSellerWithInviteInput) {
    // Account creation is compensated if the atomic invite claim fails.
    const seller = createSellerAccountWorkflow.runAsStep({
      input: {
        auth_identity_id: input.auth_identity_id as string,
        member_id: input.member_id,
        seller: input.seller,
        member_email: input.member_email,
        first_name: input.first_name,
        last_name: input.last_name,
        address: input.address,
        professional_details: input.professional_details,
        payment_details: input.payment_details,
        additional_data: input.additional_data,
        region_ids: input.region_ids,
      } as any,
    });

    // Step 3: Consume invite
    const step3Input = transform({ input, seller }, ({ input, seller }) => ({
      inviteId: input.invite_id,
      sellerId: seller.id,
    }));
    const { invite } = consumeInviteStep(step3Input);

    // Step 4: Record referral & remote link
    const step4Input = transform(
      { input, seller, invite },
      ({ input, seller, invite }) => ({
        sellerId: seller.id,
        inviteId: input.invite_id,
        referredBySellerId: invite.referred_by_seller_id,
      }),
    );
    const referral = recordReferralStep(step4Input);
    createRemoteLinkStep(
      transform({ seller, referral }, ({ seller, referral }) => [
        {
          [MercurModules.SELLER]: { seller_id: seller.id },
          [SELLER_REFERRAL_MODULE]: { seller_referral_id: referral.id },
        },
      ]),
    );

    // Step 5: Populate seller address from linked seller request
    const step5AddressInput = transform(
      { input, seller, invite },
      ({ input, seller, invite }) => ({
        sellerId: seller.id,
        inviteId: input.invite_id,
        sellerRequestId: input.seller_request_id || invite.request_id || null,
      }),
    );
    populateAddressStep(step5AddressInput);

    // Step 6: Optional auto-approve based on proof & invite type
    const step6Input = transform({ input, seller }, ({ input, seller }) => ({
      sellerId: seller.id,
      inviteId: input.invite_id,
    }));
    optionalApproveStep(step6Input);

    return new WorkflowResponse(seller);
  },
);
