import { prisma } from '../lib/prisma.js';

const FALLBACK_SYSTEM_PROMPT = `You are an intelligent merchant AI communication assistant. Compose concise WhatsApp messages strictly using provided context. Return ONLY valid JSON.`;

export function renderTemplate(template, vars) {
  return String(template || '').replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    const val = vars[key];
    if (val === undefined || val === null) return '';
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  });
}

export async function getActivePrompt(key) {
  const prompt = await prisma.promptTemplate.findFirst({
    where: { key, isActive: true },
    orderBy: { version: 'desc' },
  });
  return prompt;
}

export function buildComposeVariables(category, merchant, trigger, customer) {
  const catSlug = category?.slug || 'unknown';
  const catVoice = category?.voice || {};
  const catTone = catVoice.tone || category?.voiceTone || 'peer_clinical';
  const catTaboos = catVoice.vocab_taboo || category?.vocabTaboo || [];
  const catOffers = (category?.offer_catalog || category?.offerCatalog || [])
    .slice(0, 3)
    .map((o) => o?.title || '');
  const peerStats = category?.peer_stats || category?.peerStats || {};

  const digestItems = category?.digest || [];
  const triggerPayload = trigger?.payload || {};
  const topItemId =
    triggerPayload.top_item_id || triggerPayload.alert_id || triggerPayload.digest_item_id || '';
  let relevantDigest = [];
  if (topItemId) {
    const found = digestItems.find((d) => d?.id === topItemId);
    if (found) relevantDigest = [found];
  }
  if (relevantDigest.length === 0 && digestItems.length > 0) {
    relevantDigest = digestItems.slice(0, 2);
  }

  const mIdentity = merchant?.identity || {};
  const mName = mIdentity.name || merchant?.name || 'merchant';
  const mOwner = mIdentity.owner_first_name ?? merchant?.ownerFirstName ?? '';
  const mLanguages = mIdentity.languages || merchant?.languages || ['en'];
  const mLocality = mIdentity.locality ?? merchant?.locality ?? '';
  const mCity = mIdentity.city ?? merchant?.city ?? '';
  const mVerified = mIdentity.verified ?? merchant?.verified ?? false;
  const mPerf = merchant?.performance || {};
  const mOffers = (merchant?.offers || [])
    .filter((o) => o?.status === 'active')
    .map((o) => o?.title);
  const mSignals = merchant?.signals || [];
  const mAgg = merchant?.customer_aggregate || merchant?.customerAggregate || {};
  const mConvHist = (merchant?.conversation_history || merchant?.conversationHistory || []).slice(-2);
  const mSub = merchant?.subscription || {};
  const mReviewThemes = (merchant?.review_themes || merchant?.reviewThemes || []).slice(0, 2);

  let customerSection = '';
  if (customer) {
    const cId = customer.identity || {};
    const cRel = customer.relationship || {};
    const cPrefs = customer.preferences || {};
    const cConsent = customer.consent || {};
    customerSection = `
CUSTOMER CONTEXT:
- Name: ${cId.name || customer.name || ''}
- Language preference: ${cId.language_pref || customer.languagePref || 'english'}
- State: ${customer.state || ''}
- Last visit: ${cRel.last_visit || ''}
- Visits total: ${cRel.visits_total ?? 0}
- Services received: ${JSON.stringify((cRel.services_received || []).slice(0, 4))}
- Preferred slot: ${cPrefs.preferred_slots || ''}
- Consent scope: ${JSON.stringify(cConsent.scope || [])}`;
  }

  return {
    category_slug: catSlug,
    voice_tone: catTone,
    vocab_taboo: JSON.stringify(catTaboos),
    offer_catalog: JSON.stringify(catOffers),
    peer_stats: JSON.stringify(peerStats),
    relevant_digest: JSON.stringify(relevantDigest),
    merchant_name: mName,
    owner_first_name: mOwner || mName,
    locality: mLocality,
    city: mCity,
    verified: String(mVerified),
    languages: JSON.stringify(mLanguages),
    subscription: JSON.stringify(mSub),
    performance: JSON.stringify(mPerf),
    active_offers: JSON.stringify(mOffers),
    signals: JSON.stringify(mSignals),
    customer_aggregate: JSON.stringify(mAgg),
    conversation_history: JSON.stringify(mConvHist),
    review_themes: JSON.stringify(mReviewThemes),
    trigger_kind: trigger?.kind || '',
    trigger_scope: trigger?.scope || 'merchant',
    trigger_urgency: String(trigger?.urgency ?? 1),
    trigger_payload: JSON.stringify(triggerPayload),
    suppression_key: trigger?.suppression_key ?? trigger?.suppressionKey ?? '',
    expires_at: trigger?.expires_at ?? trigger?.expiresAt ?? '',
    customer_section: customerSection,
  };
}

export async function renderPromptPair(key, vars) {
  const promptRecord = await getActivePrompt(key);
  if (!promptRecord) {
    return {
      version: 0,
      systemPrompt: FALLBACK_SYSTEM_PROMPT,
      userPrompt: JSON.stringify(vars, null, 2),
    };
  }
  return {
    version: promptRecord.version,
    systemPrompt: promptRecord.systemPrompt,
    userPrompt: renderTemplate(promptRecord.userTemplate, vars),
  };
}
