/**
 * Entitlement model. Everything in the core product is free and needs no account.
 * This module is the single seam for a future payment provider: when one is integrated,
 * `resolvePlan()` is the only function that has to learn about subscription status.
 * No payment, checkout or licence logic exists today, deliberately.
 */

export type PlanId = 'free' | 'premium';
export type SubscriptionStatus = 'none' | 'active' | 'past_due' | 'cancelled';

export interface PlanLimits {
  /** Images that can be queued at once. */
  maxFilesPerBatch: number;
}

export interface Plan {
  id: PlanId;
  name: string;
  limits: PlanLimits;
  adFree: boolean;
  /** Future premium-only capabilities. None are implemented yet. */
  features: Record<PremiumFeature, boolean>;
}

export type PremiumFeature = 'advancedOptimization' | 'extendedWorkflows' | 'advancedBatch' | 'cloudStorage' | 'developerApi';

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free', name: 'Free',
    limits: { maxFilesPerBatch: 100 },
    adFree: false,
    features: { advancedOptimization: false, extendedWorkflows: false, advancedBatch: false, cloudStorage: false, developerApi: false },
  },
  premium: {
    id: 'premium', name: 'Premium',
    limits: { maxFilesPerBatch: 1000 },
    adFree: true,
    features: { advancedOptimization: true, extendedWorkflows: true, advancedBatch: true, cloudStorage: true, developerApi: true },
  },
};

export interface Entitlements {
  plan: Plan;
  status: SubscriptionStatus;
  can(feature: PremiumFeature): boolean;
}

/** Placeholder: always the free plan until a legitimate payment provider is integrated. */
export function resolvePlan(): { planId: PlanId; status: SubscriptionStatus } {
  return { planId: 'free', status: 'none' };
}

export function getEntitlements(): Entitlements {
  const { planId, status } = resolvePlan();
  const plan = PLANS[planId];
  return { plan, status, can: (f) => plan.features[f] };
}

/** Advertising is OFF. Enable only after a provider approves the site, and update the CSP in public/_headers. */
export const ADS = {
  enabled: false,
  provider: null as null | 'adsense',
  /** e.g. 'ca-pub-XXXXXXXXXXXXXXXX' — never commit a real id until approved. */
  clientId: '',
};
