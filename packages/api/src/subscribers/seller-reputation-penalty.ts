import { penalizeReferralQuotaWorkflow } from "../workflows/seller/update-referral-quota";
import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework";
import { SELLER_REFERRAL_MODULE } from "../modules/seller-referral";

type SellerEventData = {
  id: string;
};

/**
 * Handles seller reputation penalty when a referred seller is suspended or terminated.
 */
export async function applySellerReputationPenalty(
  container: SubscriberArgs["container"],
  sellerId: string,
  eventSource: string,
) {
  const sellerReferralService = container.resolve(
    SELLER_REFERRAL_MODULE,
  ) as any;

  // 1. Load seller_referral for the suspended/terminated seller (seller B)
  const referrals = await sellerReferralService.listSellerReferrals({
    seller_id: sellerId,
  });
  const referralB = referrals?.[0];
  if (!referralB) {
    return;
  }

  // 2. If referred_by_seller_id is null → no-op (admin invite, no referrer to penalize)
  if (!referralB.referred_by_seller_id) {
    return;
  }

  const referrerSellerId = referralB.referred_by_seller_id;

  // 3. If referred_by_seller_id is set → load referrer's seller_referral
  const referrerReferrals = await sellerReferralService.listSellerReferrals({
    seller_id: referrerSellerId,
  });
  const referrerReferral = referrerReferrals?.[0];
  if (!referrerReferral) {
    return;
  }

  await penalizeReferralQuotaWorkflow(container).run({
    input: {
      referralId: referrerReferral.id,
      reason: `Referred seller ${sellerId} was ${eventSource}. Quota reduced and reset frozen for 90 days.`,
    },
  });
}

export default async function sellerSuspendedSubscriber({
  event: { name, data },
  container,
}: SubscriberArgs<SellerEventData>) {
  if (!data?.id) return;
  await applySellerReputationPenalty(container, data.id, name);
}

export const config: SubscriberConfig = {
  event: ["seller.suspended", "seller.terminated"],
};
