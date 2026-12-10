export function merchantName(merchant) {
  return merchant?.identity?.name || merchant?.name || 'merchant';
}

export function ownerName(merchant) {
  return merchant?.identity?.owner_first_name || merchant?.ownerFirstName || '';
}

export function activeOffers(merchant) {
  return (merchant?.offers || [])
    .filter((o) => o?.status === 'active')
    .map((o) => o?.title || '')
    .filter(Boolean);
}

export function usesHindi(merchant, customer = null) {
  if (customer) {
    const lang = customer?.identity?.language_pref || customer?.languagePref || '';
    return lang.includes('hi') || lang.toLowerCase().includes('hindi');
  }
  const langs = merchant?.identity?.languages || merchant?.languages || [];
  return Array.isArray(langs) && langs.includes('hi');
}

export function formatDate(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return String(isoStr);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${day} ${months[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

export function formatTime(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  let hours = dt.getUTCHours();
  const minutes = String(dt.getUTCMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

export function formatDayHour(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let hours = dt.getUTCHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(dt.getUTCDate()).padStart(2, '0')} ${months[dt.getUTCMonth()]}, ${String(hours).padStart(2, '0')}${ampm}`;
}

export function composeGeneric(category, merchant, trigger) {
  const kind = trigger?.kind || 'update';
  const owner = ownerName(merchant) || merchantName(merchant);
  const name = merchantName(merchant);
  const offers = activeOffers(merchant);
  const offerRef = offers.length ? ` Active: ${offers[0]}.` : '';

  return {
    body: `Hi ${owner}, quick update for ${name} — there's a ${kind.replace(/_/g, ' ')} relevant to your business.${offerRef} Want me to share the details?`,
    cta: 'open_ended',
    send_as: 'vera',
    suppression_key: trigger?.suppression_key || trigger?.suppressionKey || `generic:${trigger?.id || trigger?.externalId || ''}`,
    rationale: `Generic fallback for trigger kind: ${kind}`,
  };
}
