import { activeOffers, formatDate, merchantName, ownerName, usesHindi } from './helpers.js';

export function composePerfDip(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const metric = payload.metric || 'calls';
  const deltaPct = payload.delta_pct || 0;
  const win = payload.window || '7d';
  const owner = ownerName(merchant) || merchantName(merchant);
  const name = merchantName(merchant);
  const pctStr = `${Math.abs(Math.trunc(deltaPct * 100))}%`;
  const hi = usesHindi(merchant);

  const body = hi
    ? `${owner}, ${name} ke ${metric} last ${win} mein ${pctStr} gir gaye. Kya koi specific reason hai? Main aapka Google profile audit kar sakti hoon aur ek quick action plan bana sakti hoon.`
    : `${owner}, your ${metric} are down ${pctStr} over the last ${win} at ${name}. Want me to run a quick audit and identify what's driving this?`;

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Performance dip detected: ${metric} -${pctStr} over ${win}`,
  };
}

export function composePerfSpike(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const metric = payload.metric || 'views';
  const deltaPct = payload.delta_pct || 0;
  const win = payload.window || '7d';
  const driver = payload.likely_driver || '';
  const owner = ownerName(merchant) || merchantName(merchant);
  const pctStr = `${Math.trunc(deltaPct * 100)}%`;

  let body = `${owner}, good news — your ${metric} jumped ${pctStr} this ${win}.`;
  if (driver) body += ` Likely driver: ${driver.replace(/_/g, ' ')}.`;
  body += ' Want me to capitalize on this momentum with a quick post or targeted offer?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Performance spike: ${metric} +${pctStr}`,
  };
}

export function composeMilestone(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const metric = payload.metric || 'review_count';
  const valueNow = payload.value_now || 0;
  const milestone = payload.milestone_value || 0;
  const owner = ownerName(merchant) || merchantName(merchant);
  const name = merchantName(merchant);

  return {
    body: `${owner}, ${name} is at ${valueNow} ${metric.replace(/_/g, ' ')} — just ${milestone - valueNow} away from the ${milestone} milestone. Want me to draft a review-request WhatsApp to push you over the line?`,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Milestone imminent: ${valueNow}/${milestone} ${metric}`,
  };
}

export function composeRenewal(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const days = payload.days_remaining || 0;
  const plan = payload.plan || 'Pro';
  const amount = payload.renewal_amount || 0;
  const owner = ownerName(merchant) || merchantName(merchant);
  const name = merchantName(merchant);
  const hi = usesHindi(merchant);

  const formattedAmount = Number(amount).toLocaleString('en-IN');
  const body = hi
    ? `${owner}, ${name} ka ${plan} plan sirf ${days} din mein expire ho raha hai. Renewal: ₹${formattedAmount}. Renew karne ke baad bhi sab features active rahenge. Abhi karo?`
    : `${owner}, your ${plan} plan at ${name} expires in ${days} days (renewal: ₹${formattedAmount}). Renew now to keep your profile visibility and lead flow going?`;

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Renewal due in ${days} days`,
  };
}

export function composeReviewTheme(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const theme = (payload.theme || '').replace(/_/g, ' ');
  const count = payload.occurrences_30d || 0;
  const trend = payload.trend || '';
  const quote = payload.common_quote || '';
  const owner = ownerName(merchant) || merchantName(merchant);

  let body = `${owner}, ${count} reviews in the last 30 days mention '${theme}'`;
  if (trend) body += ` (trend: ${trend})`;
  body += quote ? `. Common quote: "${quote}".` : '.';
  body += ' Want me to draft a response template + a quick operational fix note?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Review theme: ${theme} (${count} occurrences, trend: ${trend})`,
  };
}

export function composeDormant(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const days = payload.days_since_last_merchant_message || 0;
  const lastTopic = (payload.last_topic || '').replace(/_/g, ' ');
  const owner = ownerName(merchant) || merchantName(merchant);
  const name = merchantName(merchant);
  const offers = activeOffers(merchant);
  const offerRef = offers.length ? `Active offer: ${offers[0]}. ` : '';

  let body = `Hi ${owner}, checking in on ${name} — it's been ${days} days since we last connected. `;
  if (lastTopic) body += `Last we spoke about ${lastTopic}. `;
  body += `${offerRef}Anything I can help with this week — profile, offers, or customer reach?`;

  return {
    body,
    cta: 'open_ended',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Merchant dormant for ${days} days — re-engagement`,
  };
}

export function composeWinback(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const daysExpired = payload.days_since_expiry || 0;
  const dip = payload.perf_dip_pct || 0;
  const owner = ownerName(merchant) || merchantName(merchant);
  const name = merchantName(merchant);
  const pctStr = dip ? `${Math.abs(Math.trunc(dip * 100))}%` : '';

  let body = `Hi ${owner}, it's been ${daysExpired} days since your ${name} plan expired. `;
  if (pctStr) body += `Your visibility has dipped ${pctStr} since then. `;
  body += "We'd love to help you get back on track — want me to show you what's changed and the fastest path to recovery?";

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Winback: ${daysExpired} days post-expiry`,
  };
}

export function composeCuriousAsk(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const askTemplate = payload.ask_template || 'what_service_in_demand_this_week';
  const owner = ownerName(merchant) || merchantName(merchant);
  const name = merchantName(merchant);
  const hi = usesHindi(merchant);

  let body;
  if (askTemplate === 'what_service_in_demand_this_week') {
    body = hi
      ? `Hi ${owner}! Quick check — is week ${name} mein kaunsi service sabse zyada demand mein hai? Main usse Google post + customer reply template mein convert kar deti hoon. 5 minute ka kaam.`
      : `Hi ${owner}! Quick check — what service has been most asked-for this week at ${name}? I'll turn it into a Google post + a ready reply template. 5 minutes.`;
  } else {
    body = `Hi ${owner}, quick question for ${name} — what's been working well this week? I can draft a post or offer around it.`;
  }

  return {
    body,
    cta: 'open_ended',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: 'Curiosity-ask — low-stakes engagement question',
  };
}

export function composePlanningIntent(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const intentTopic = (payload.intent_topic || '').replace(/_/g, ' ');
  const lastMessage = payload.merchant_last_message || '';
  const owner = ownerName(merchant) || merchantName(merchant);

  let body = `${owner}, picking up from your message`;
  if (lastMessage) {
    const short = lastMessage.slice(0, 60).trim();
    body += ` ("${short}${lastMessage.length > 60 ? '...' : ''}")`;
  }
  body += ` — let me draft a quick plan for ${intentTopic}. Starter version in 2 min. Shall I go?`;

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Active planning intent: ${intentTopic}`,
  };
}

export function composeGbpUnverified(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const uplift = payload.estimated_uplift_pct ?? 0.3;
  const upliftPct = `${Math.trunc(uplift * 100)}%`;
  const owner = ownerName(merchant) || merchantName(merchant);
  const name = merchantName(merchant);
  const views = merchant?.performance?.views || 0;
  const estUplift = views ? Math.trunc(views * uplift) : 0;

  let body = `${owner}, ${name}'s Google Business Profile is still unverified. Verified profiles get ~${upliftPct} more visibility`;
  if (estUplift) body += ` (~${estUplift.toLocaleString('en-IN')} additional views/month at your current traffic)`;
  body += '. Verification takes ~5 min via postcard or phone call. Want me to walk you through it?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `GBP unverified — ${upliftPct} visibility uplift available`,
  };
}

export function composeSeasonalDip(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const metric = payload.metric || 'views';
  const deltaPct = payload.delta_pct || 0;
  const isExpected = payload.is_expected_seasonal ?? true;
  const seasonNote = (payload.season_note || '').replace(/_/g, ' ');
  const owner = ownerName(merchant) || merchantName(merchant);
  const pctStr = `${Math.abs(Math.trunc(deltaPct * 100))}%`;
  const agg = merchant?.customer_aggregate || merchant?.customerAggregate || {};
  const activeMembers = agg.total_active_members || agg.total_unique_ytd || 0;

  let body = `${owner}, your ${metric} are down ${pctStr} this week.`;
  if (isExpected && seasonNote) {
    body += ` Good news — this is the normal ${seasonNote} window (industry-wide pattern).`;
  }
  if (activeMembers) {
    body += ` Recommendation: skip new-acquisition spend for now; focus on retaining your ${activeMembers} existing customers.`;
  }
  body += ' Want me to draft a retention campaign to keep them through the dip?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Expected seasonal dip ${pctStr} — recommending retention focus`,
  };
}

export function composeSupplyAlert(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const molecule = payload.molecule || '';
  const batches = payload.affected_batches || [];
  const manufacturer = payload.manufacturer || '';
  const owner = ownerName(merchant) || merchantName(merchant);
  const agg = merchant?.customer_aggregate || merchant?.customerAggregate || {};
  const chronicCount = agg.chronic_rx_count || 0;
  const batchStr = batches.length ? batches.slice(0, 3).join(', ') : 'affected batches';

  let body = `${owner}, urgent: voluntary recall on ${molecule} batch(es) ${batchStr}`;
  if (manufacturer) body += ` by ${manufacturer}`;
  body += ' — sub-potency, no safety risk, but customers need replacement.';
  body += chronicCount
    ? ` You have ${chronicCount} chronic-Rx customers on file — I can filter for the affected ones. Want the list + draft WhatsApp?`
    : ' Want me to draft the customer notification?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Supply/recall alert for ${molecule}: ${batchStr}`,
  };
}

export function composeFallbackDate(iso) {
  return formatDate(iso);
}
