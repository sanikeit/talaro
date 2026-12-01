import { resetReferralQuotaWorkflow } from "../workflows/seller/update-referral-quota";
import { MedusaContainer } from "@medusajs/framework/types";
import { SELLER_REFERRAL_MODULE } from "../modules/seller-referral";
import { isSellerQualifiedForQuota } from "../utils/quota-qualification";

/**
 * Checks seller eligibility for invite quota (quota=3) based on 3 criteria:
 * a. seller.created_at <= now() - 30 days
 * b. verification_tier = 'VERIFIED'
 * c. At least 3 active offers (deleted_at IS NULL, status='active')
 */
export async function qualifySellersForQuota(
  container: MedusaContainer,
): Promise<string[]> {
  const sellerReferralService = container.resolve(
    SELLER_REFERRAL_MODULE,
  ) as any;

  // Query all referrals with verification_tier = 'VERIFIED'
  const referrals = await sellerReferralService.listSellerReferrals({
    verification_tier: "VERIFIED",
  });

  const now = new Date();
  const qualifiedSellerIds: string[] = [];

  for (const referral of referrals) {
    if (
      referral.invite_quota_resets_at &&
      new Date(referral.invite_quota_resets_at) > now
    )
      continue;

    const qualified = await isSellerQualifiedForQuota(
      container,
      referral.seller_id,
    );
    if (!qualified) {
      continue;
    }

    const { result } = await resetReferralQuotaWorkflow(container).run({
      input: { referralId: referral.id },
    });
    if (!result.reset) continue;

    qualifiedSellerIds.push(referral.seller_id);
  }

  return qualifiedSellerIds;
}

export default async function sellerQuotaQualificationJob(
  container: MedusaContainer,
) {
  try {
    const qualified = await qualifySellersForQuota(container);
    if (qualified.length > 0) {
      console.log(
        `[sellerQuotaQualificationJob] Qualified ${qualified.length} sellers for invite quota:`,
        qualified,
      );
    }
  } catch (error) {
    console.error(
      "[sellerQuotaQualificationJob] Failed to evaluate seller quota qualification:",
      error,
    );
  }
}

export const config = {
  name: "seller-quota-qualification",
  schedule: "0 0 * * *", // Runs daily at midnight
};
