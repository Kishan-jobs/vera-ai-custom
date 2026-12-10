import {
  composeBridalFollowup,
  composeChronicRefill,
  composeCustomerLapsed,
  composeRecallDue,
  composeTrialFollowup,
} from './customer.templates.js';
import { composeGeneric } from './helpers.js';
import {
  composeCategorySeasonal,
  composeCde,
  composeCompetitor,
  composeFestival,
  composeIpl,
  composeRegulationChange,
  composeResearchDigest,
} from './market.templates.js';
import {
  composeCuriousAsk,
  composeDormant,
  composeGbpUnverified,
  composeMilestone,
  composePerfDip,
  composePerfSpike,
  composePlanningIntent,
  composeRenewal,
  composeReviewTheme,
  composeSeasonalDip,
  composeSupplyAlert,
  composeWinback,
} from './merchant.templates.js';

export const TRIGGER_KIND_TEMPLATES = {
  research_digest: composeResearchDigest,
  regulation_change: composeRegulationChange,
  perf_dip: composePerfDip,
  perf_spike: composePerfSpike,
  milestone_reached: composeMilestone,
  renewal_due: composeRenewal,
  recall_due: composeRecallDue,
  festival_upcoming: composeFestival,
  ipl_match_today: composeIpl,
  review_theme_emerged: composeReviewTheme,
  dormant_with_vera: composeDormant,
  winback_eligible: composeWinback,
  competitor_opened: composeCompetitor,
  curious_ask_due: composeCuriousAsk,
  active_planning_intent: composePlanningIntent,
  supply_alert: composeSupplyAlert,
  chronic_refill_due: composeChronicRefill,
  gbp_unverified: composeGbpUnverified,
  customer_lapsed_hard: composeCustomerLapsed,
  customer_lapsed_soft: composeCustomerLapsed,
  trial_followup: composeTrialFollowup,
  seasonal_perf_dip: composeSeasonalDip,
  category_seasonal: composeCategorySeasonal,
  wedding_package_followup: composeBridalFollowup,
  bridal_followup: composeBridalFollowup,
  cde_opportunity: composeCde,
};

export function composeFallback(category, merchant, trigger, customer = null) {
  const kind = trigger?.kind || '';
  const fn = TRIGGER_KIND_TEMPLATES[kind] || composeGeneric;
  const result = fn(category, merchant, trigger, customer);
  return {
    body: result.body || '',
    cta: result.cta || 'open_ended',
    send_as: result.send_as || 'vera',
    suppression_key: result.suppression_key ?? trigger?.suppression_key ?? trigger?.suppressionKey ?? '',
    rationale: result.rationale || `Fallback composition for ${kind}`,
  };
}
