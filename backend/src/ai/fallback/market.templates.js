import {
  activeOffers,
  formatDate,
  formatDayHour,
  formatTime,
  merchantName,
  ownerName,
  usesHindi,
} from './helpers.js';

export function composeResearchDigest(category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const topItemId = payload.top_item_id || '';
  const owner = ownerName(merchant) || merchantName(merchant);
  const digestItems = category?.digest || [];
  const item = digestItems.find((d) => d?.id === topItemId) || digestItems[0] || null;
  const hi = usesHindi(merchant);

  let body;
  if (item) {
    const title = item.title || '';
    const source = item.source || '';
    const n = item.trial_n;
    body = `${owner}, ${source} — ${title}.`;
    if (n) body += ` (${Number(n).toLocaleString('en-US')}-participant study)`;
    body += hi
      ? ' Aapke patient cohort ke liye relevant ho sakta hai. Dekhna chahenge + ek patient-ed WhatsApp draft karein?'
      : ' Relevant to your patient cohort. Want me to summarize + draft a patient-ed note you can share?';
  } else {
    body = `${owner}, this week's digest has new research updates. Want me to pull the highlights for your practice?`;
  }

  return {
    body,
    cta: 'open_ended',
    send_as: 'vera',
    suppression_key:
      trigger?.suppression_key || trigger?.suppressionKey || `research:${trigger?.id || trigger?.externalId || ''}`,
    rationale: `Research digest trigger — surfacing ${item?.source || 'latest'} to merchant`,
  };
}

export function composeRegulationChange(category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const topItemId = payload.top_item_id || '';
  const deadline = payload.deadline_iso || '';
  const owner = ownerName(merchant) || merchantName(merchant);
  const digestItems = category?.digest || [];
  const item = digestItems.find((d) => d?.id === topItemId) || null;

  let body;
  if (item) {
    body = `${owner}, compliance update: ${item.title || ''}. Source: ${item.source || ''}.`;
    if (deadline) body += ` Deadline: ${formatDate(deadline)}.`;
    body += item.actionable
      ? ` Action required: ${item.actionable}. Should I help you get this sorted before the deadline?`
      : ' Want me to walk you through the action items?';
  } else {
    body = `${owner}, there's an important regulatory update for your category with a compliance deadline. Want me to walk you through the action items?`;
  }

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: 'Regulation change — urgent compliance action required',
  };
}

export function composeFestival(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const festival = payload.festival || 'upcoming festival';
  const daysUntil = payload.days_until ?? '';
  const owner = ownerName(merchant) || merchantName(merchant);
  const offers = activeOffers(merchant);
  const offerRef = offers.length ? ` with your ${offers[0]}` : '';
  const daysText = daysUntil !== '' ? `${daysUntil} days away` : 'coming soon';

  return {
    body: `${owner}, ${festival} is ${daysText}. One of the highest-footfall windows of the year${offerRef}. Want me to draft a ${festival} post + customer offer for your WhatsApp list?`,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Festival trigger: ${festival} in ${daysUntil} days`,
  };
}

export function composeIpl(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const match = payload.match || 'IPL match';
  const matchTimeIso = payload.match_time_iso || '';
  const isWeeknight = payload.is_weeknight ?? true;
  const owner = ownerName(merchant) || merchantName(merchant);
  const offers = activeOffers(merchant);
  const offerRef = offers.length ? `your ${offers[0]}` : 'a match-night offer';

  const formattedTime = formatTime(matchTimeIso);
  const timeText = formattedTime ? ` at ${formattedTime}` : '';

  const body = isWeeknight
    ? `Quick heads-up ${owner} — ${match} tonight${timeText}. Match nights boost delivery orders ~20%. Want me to push ${offerRef} as a match-night special on delivery platforms?`
    : `Quick heads-up ${owner} — ${match} tonight${timeText}. Note: Saturday IPL matches typically shift -12% restaurant covers to home delivery. Skip the match-night dine-in promo; push ${offerRef} as a delivery-only special instead. Want me to draft it?`;

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `IPL match ${match} — delivery opportunity with day-of-week nuance`,
  };
}

export function composeCompetitor(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const compName = payload.competitor_name || 'a new competitor';
  const distance = payload.distance_km || '';
  const theirOffer = payload.their_offer || '';
  const openedDate = payload.opened_date || '';
  const owner = ownerName(merchant) || merchantName(merchant);
  const offers = activeOffers(merchant);

  let body = `${owner}, heads up — ${compName} opened`;
  if (distance) body += ` ${distance}km from you`;
  if (openedDate) body += ` (${formatDate(openedDate)})`;
  body += '.';
  if (theirOffer) body += ` Their listed offer: ${theirOffer}.`;
  body += offers.length
    ? ` Your active offer is ${offers[0]} — want me to update your GBP to make the differentiation clear?`
    : ' Want me to help you craft a competitive response?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `New competitor ${compName} opened nearby`,
  };
}

export function composeCategorySeasonal(_category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const season = (payload.season || '').replace(/_/g, ' ');
  const trends = payload.trends || [];
  const owner = ownerName(merchant) || merchantName(merchant);
  const offers = activeOffers(merchant);

  const trendStr = trends.length
    ? trends.slice(0, 3).map((t) => String(t).replace(/_demand_/g, ' demand ')).join(', ')
    : '';

  let body = `${owner}, seasonal demand shift underway (${season}).`;
  if (trendStr) body += ` Key trends: ${trendStr}.`;
  if (offers.length) body += ` Your current offer (${offers[0]}) may need a seasonal refresh.`;
  body += ' Want me to review your offer/shelf strategy for this season?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Category seasonal shift: ${season}`,
  };
}

export function composeCde(category, merchant, trigger) {
  const payload = trigger?.payload || {};
  const credits = payload.credits || 0;
  const fee = payload.fee || '';
  const digestItems = category?.digest || [];
  const item = digestItems.find((d) => d?.id === (payload.digest_item_id || '')) || null;
  const owner = ownerName(merchant) || merchantName(merchant);

  let body = `${owner}, there's a CDE/training opportunity`;
  if (item) {
    body += `: ${item.title || ''}.`;
    const dt = formatDayHour(item.date);
    if (dt) body += ` Date: ${dt}.`;
  }
  body += ` ${credits} credit(s)`;
  if (fee) body += ` — ${fee}`;
  body += '. Want me to register you?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `CDE opportunity: ${credits} credits, fee: ${fee}`,
  };
}
