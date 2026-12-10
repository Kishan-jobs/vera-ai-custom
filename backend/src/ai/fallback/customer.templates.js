import {
  activeOffers,
  composeGeneric,
  formatDate,
  merchantName,
  ownerName,
  usesHindi,
} from './helpers.js';

export function composeRecallDue(category, merchant, trigger, customer) {
  if (!customer) return composeGeneric(category, merchant, trigger);

  const payload = trigger?.payload || {};
  const serviceDue = (payload.service_due || 'appointment').replace(/_/g, ' ');
  const slots = payload.available_slots || [];
  const custName = customer?.identity?.name || customer?.name || '';
  const hi = usesHindi(merchant, customer);
  const mName = merchantName(merchant);
  const offers = activeOffers(merchant);

  let slotText = '';
  if (slots.length >= 2) {
    slotText = `${slots[0]?.label || ''} ${hi ? 'ya' : 'or'} ${slots[1]?.label || ''}`;
  } else if (slots.length === 1) {
    slotText = slots[0]?.label || '';
  }

  const offerText = offers.length ? ` ${offers[0]} offer available.` : '';

  let body;
  if (hi) {
    body = `Hi ${custName} 🌟 ${mName} se bol rahe hain. Aapki ${serviceDue} due hai — time aa gaya hai.`;
    if (slotText) body += ` Slots: ${slotText}. Reply 1 ya 2 choose karo.`;
    if (offerText) body += offerText;
  } else {
    body = `Hi ${custName}, ${mName} here. Your ${serviceDue} is due.`;
    if (slotText) body += ` Available slots: ${slotText}. Reply 1 or 2 to book.`;
    if (offerText) body += offerText;
  }

  return {
    body,
    cta: 'multi_choice_slot',
    send_as: 'merchant_on_behalf',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Customer recall due for ${serviceDue}; offering available slots`,
  };
}

export function composeChronicRefill(category, merchant, trigger, customer) {
  if (!customer) return composeGeneric(category, merchant, trigger);

  const payload = trigger?.payload || {};
  const molecules = payload.molecule_list || [];
  const runsOut = payload.stock_runs_out_iso || '';
  const deliverySaved = Boolean(payload.delivery_address_saved);
  const custName = customer?.identity?.name || customer?.name || '';
  const hi = usesHindi(merchant, customer);
  const mName = merchantName(merchant);
  const offers = activeOffers(merchant);
  const seniorOffer = offers.find((o) => o.toLowerCase().includes('senior') || o.includes('15%'));

  const molStr = molecules.length ? molecules.slice(0, 3).join(', ') : 'your medicines';
  const runStr = runsOut ? formatDate(runsOut) : '';

  let body;
  if (hi) {
    body = `Namaste — ${mName} se bol rahe hain. ${custName} ji ki ${molStr} `;
    if (runStr) body += `${runStr} ko khatam hongi. `;
    body += 'Same dose, same brand ready hai.';
    if (seniorOffer) body += ` ${seniorOffer} apply hai.`;
    if (deliverySaved) body += ' Free home delivery saved address pe. CONFIRM karein?';
  } else {
    body = `Hello ${custName}, ${mName} here. Your ${molStr} stock runs out`;
    if (runStr) body += ` around ${runStr}`;
    body += '. Same doses ready.';
    if (seniorOffer) body += ` ${seniorOffer} applied.`;
    if (deliverySaved) body += ' Free delivery to saved address. Reply CONFIRM to dispatch.';
  }

  return {
    body,
    cta: 'binary_confirm_cancel',
    send_as: 'merchant_on_behalf',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Chronic refill for ${custName}: ${molStr} runs out ${runStr}`,
  };
}

export function composeCustomerLapsed(category, merchant, trigger, customer) {
  if (!customer) return composeGeneric(category, merchant, trigger);

  const payload = trigger?.payload || {};
  const daysLapsed = payload.days_since_last_visit || 0;
  const prevFocus = (payload.previous_focus || '').replace(/_/g, ' ');
  const prevMonths = payload.previous_membership_months || 0;
  const custName = customer?.identity?.name || customer?.name || '';
  const mName = merchantName(merchant);
  const owner = ownerName(merchant) || mName;
  const offers = activeOffers(merchant);
  const offerRef = offers.length ? ` Our current offer: ${offers[0]}.` : '';

  let body = `Hi ${custName} 👋 ${owner} from ${mName} here. It's been about ${Math.trunc(daysLapsed / 7)} weeks`;
  if (prevMonths) body += ` since your last visit (you were with us ${prevMonths} months)`;
  body += ' — no pressure, just checking in.';
  if (prevFocus) body += ` We've added new options for ${prevFocus} goals.`;
  body += `${offerRef} Reply YES for a free trial slot, no strings attached.`;

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'merchant_on_behalf',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Customer lapsed ${daysLapsed} days — no-shame winback`,
  };
}

export function composeTrialFollowup(category, merchant, trigger, customer) {
  if (!customer) return composeGeneric(category, merchant, trigger);

  const payload = trigger?.payload || {};
  const trialDate = payload.trial_date || '';
  const nextSessions = payload.next_session_options || [];
  const custName = customer?.identity?.name || customer?.name || '';
  const mName = merchantName(merchant);
  const owner = ownerName(merchant) || mName;
  const nextSlot = nextSessions.length ? nextSessions[0]?.label || '' : '';

  let body = `Hi ${custName}, ${owner} from ${mName} here — hope you enjoyed your trial`;
  if (trialDate) body += ` on ${trialDate}`;
  body += '!';
  if (nextSlot) {
    body += ` Next session slot available: ${nextSlot}. Reply YES to confirm.`;
  } else {
    body += " Ready to continue? Tell me your preferred day/time and I'll book it.";
  }

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'merchant_on_behalf',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: 'Trial followup — converting trial to paid membership',
  };
}

export function composeBridalFollowup(category, merchant, trigger, customer) {
  if (!customer) return composeGeneric(category, merchant, trigger);

  const payload = trigger?.payload || {};
  const daysToWedding = payload.days_to_wedding || '';
  const nextWindow = (payload.next_step_window_open || '').replace(/_/g, ' ');
  const custName = customer?.identity?.name || customer?.name || '';
  const mName = merchantName(merchant);
  const owner = ownerName(merchant) || mName;
  const offers = activeOffers(merchant);
  const bridalOffer = offers.find((o) => o.toLowerCase().includes('bridal'));

  let body = `Hi ${custName} 💍 ${owner} from ${mName} here.`;
  if (daysToWedding) body += ` ${daysToWedding} days to your wedding!`;
  if (nextWindow) body += ` Perfect window to start the ${nextWindow}.`;
  if (bridalOffer) body += ` ${bridalOffer}.`;
  else if (offers.length) body += ` ${offers[0]}.`;
  body += ' Want me to block your preferred slot for next week?';

  return {
    body,
    cta: 'binary_yes_no',
    send_as: 'merchant_on_behalf',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || '',
    rationale: `Bridal followup for ${custName}: ${daysToWedding} days to wedding`,
  };
}
