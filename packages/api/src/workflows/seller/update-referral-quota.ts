import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

// Each maintenance workflow consists of one atomic SQL mutation, with no later
// side effects to compensate. A reset must never overwrite an unexpired period.
const resetQuotaStep = createStep(
  "reset-seller-referral-quota",
  async (input: { referralId: string }, { container }) => {
    const pg = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION,
    ) as any;
    const { rows } = await pg.raw(
      `UPDATE seller_referral SET invite_quota = 3,
    quota_generation = quota_generation + 1,
    invite_quota_resets_at = NOW() + INTERVAL '30 days', updated_at = NOW()
    WHERE id = ? AND deleted_at IS NULL AND verification_tier = 'VERIFIED'
      AND (invite_quota_resets_at IS NULL OR invite_quota_resets_at <= NOW()) RETURNING id`,
      [input.referralId],
    );
    return new StepResponse({ reset: rows.length > 0 });
  },
);

export const resetReferralQuotaWorkflow = createWorkflow(
  "reset-seller-referral-quota",
  function (input: { referralId: string }) {
    return new WorkflowResponse(resetQuotaStep(input));
  },
);

const penalizeQuotaStep = createStep(
  "penalize-seller-referral-quota",
  async (input: { referralId: string; reason: string }, { container }) => {
    const pg = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION,
    ) as any;
    await pg.raw(
      `UPDATE seller_referral SET
    invite_quota = GREATEST(0, invite_quota - 1),
    invite_quota_resets_at = GREATEST(NOW(), invite_quota_resets_at) + INTERVAL '90 days',
    penalty_reason = ?, updated_at = NOW()
    WHERE id = ? AND deleted_at IS NULL`,
      [input.reason, input.referralId],
    );
    return new StepResponse();
  },
);

export const penalizeReferralQuotaWorkflow = createWorkflow(
  "penalize-seller-referral-quota",
  function (input: { referralId: string; reason: string }) {
    penalizeQuotaStep(input);
    return new WorkflowResponse(undefined);
  },
);
