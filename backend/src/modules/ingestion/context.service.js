import { prisma } from '../../lib/prisma.js';

export const VALID_SCOPES = new Set(['category', 'merchant', 'customer', 'trigger']);

function toContextView(scope, record) {
  if (!record) return null;
  const raw = record.rawPayload && typeof record.rawPayload === 'object' ? record.rawPayload : {};
  if (scope === 'category') {
    return {
      ...raw,
      slug: record.slug,
      name: record.name,
      voice: raw.voice || { tone: record.voiceTone, vocab_taboo: record.vocabTaboo },
      voiceTone: record.voiceTone,
      vocabTaboo: record.vocabTaboo,
      offer_catalog: raw.offer_catalog || record.offerCatalog,
      peer_stats: raw.peer_stats || record.peerStats,
      digest: raw.digest || record.digest,
    };
  }
  if (scope === 'merchant') {
    return {
      ...raw,
      externalId: record.externalId,
      name: record.name,
      ownerFirstName: record.ownerFirstName,
      category_slug: raw.category_slug || record.categorySlug,
      identity: raw.identity || {
        name: record.name,
        owner_first_name: record.ownerFirstName,
        locality: record.locality,
        city: record.city,
        verified: record.verified,
        languages: record.languages,
      },
      subscription: raw.subscription || record.subscription,
      performance: raw.performance || record.performance,
      offers: raw.offers || record.offers,
      signals: raw.signals || record.signals,
      customer_aggregate: raw.customer_aggregate || record.customerAggregate,
      conversation_history: raw.conversation_history || record.conversationHistory,
      review_themes: raw.review_themes || record.reviewThemes,
    };
  }
  if (scope === 'customer') {
    return {
      ...raw,
      externalId: record.externalId,
      name: record.name,
      identity: raw.identity || { name: record.name, language_pref: record.languagePref },
      state: record.state,
      relationship: raw.relationship || record.relationship,
      preferences: raw.preferences || record.preferences,
      consent: raw.consent || record.consent,
    };
  }
  return {
    ...raw,
    id: record.externalId,
    externalId: record.externalId,
    kind: record.kind,
    scope: record.scope,
    merchant_id: record.merchantExternalId,
    customer_id: record.customerExternalId,
    urgency: record.urgency,
    suppression_key: record.suppressionKey,
    expires_at: record.expiresAt ? record.expiresAt.toISOString() : raw.expires_at || '',
    payload: raw.payload || record.payload,
  };
}

export async function pushVersionedContext({ scope, context_id, version, payload, isDemo = false }) {
  if (!VALID_SCOPES.has(scope)) {
    return {
      statusCode: 400,
      body: {
        accepted: false,
        reason: 'invalid_scope',
        details: 'scope must be one of category, merchant, customer, trigger',
      },
    };
  }

  const now = new Date();
  const storedAtIso = now.toISOString();

  return prisma.$transaction(async (tx) => {
    let existing = null;

    if (scope === 'category') {
      existing = await tx.category.findUnique({ where: { slug: context_id } });
    } else if (scope === 'merchant') {
      existing = await tx.merchant.findUnique({ where: { externalId: context_id } });
    } else if (scope === 'customer') {
      existing = await tx.customer.findUnique({ where: { externalId: context_id } });
    } else if (scope === 'trigger') {
      existing = await tx.trigger.findUnique({ where: { externalId: context_id } });
    }

    if (existing) {
      if (existing.version > version) {
        return {
          statusCode: 409,
          body: {
            accepted: false,
            reason: 'stale_version',
            current_version: existing.version,
          },
        };
      }
      if (existing.version === version) {
        return {
          statusCode: 200,
          body: {
            accepted: true,
            ack_id: `ack_${context_id}_v${version}`,
            stored_at: existing.storedAt.toISOString(),
          },
        };
      }
    }

    if (scope === 'category') {
      const voice = payload.voice || {};
      await tx.category.upsert({
        where: { slug: context_id },
        update: {
          version,
          name: payload.name || payload.slug || context_id,
          voiceTone: voice.tone || 'peer_clinical',
          vocabTaboo: voice.vocab_taboo || [],
          offerCatalog: payload.offer_catalog || [],
          peerStats: payload.peer_stats || {},
          digest: payload.digest || [],
          rawPayload: payload,
          isDemo,
          storedAt: now,
        },
        create: {
          slug: context_id,
          name: payload.name || payload.slug || context_id,
          version,
          voiceTone: voice.tone || 'peer_clinical',
          vocabTaboo: voice.vocab_taboo || [],
          offerCatalog: payload.offer_catalog || [],
          peerStats: payload.peer_stats || {},
          digest: payload.digest || [],
          rawPayload: payload,
          isDemo,
          storedAt: now,
        },
      });
    } else if (scope === 'merchant') {
      const identity = payload.identity || {};
      const data = {
        version,
        name: identity.name || payload.name || context_id,
        ownerFirstName: identity.owner_first_name || '',
        categorySlug: payload.category_slug || 'general',
        locality: identity.locality || '',
        city: identity.city || '',
        verified: Boolean(identity.verified),
        languages: identity.languages || ['en'],
        subscription: payload.subscription || {},
        performance: payload.performance || {},
        offers: payload.offers || [],
        signals: payload.signals || [],
        customerAggregate: payload.customer_aggregate || {},
        conversationHistory: payload.conversation_history || [],
        reviewThemes: payload.review_themes || [],
        rawPayload: payload,
        isDemo,
        storedAt: now,
      };
      await tx.merchant.upsert({
        where: { externalId: context_id },
        update: data,
        create: { externalId: context_id, ...data },
      });
    } else if (scope === 'customer') {
      const identity = payload.identity || {};
      const data = {
        version,
        merchantExternalId: payload.merchant_id || null,
        name: identity.name || payload.name || context_id,
        languagePref: identity.language_pref || 'english',
        state: payload.state || 'active',
        relationship: payload.relationship || {},
        preferences: payload.preferences || {},
        consent: payload.consent || {},
        rawPayload: payload,
        isDemo,
        storedAt: now,
      };
      await tx.customer.upsert({
        where: { externalId: context_id },
        update: data,
        create: { externalId: context_id, ...data },
      });
    } else if (scope === 'trigger') {
      const parsedExp = payload.expires_at ? new Date(payload.expires_at) : null;
      const expiresAt = parsedExp && !Number.isNaN(parsedExp.getTime()) ? parsedExp : null;
      const data = {
        version,
        kind: payload.kind || 'generic',
        scope: payload.scope || 'merchant',
        merchantExternalId: payload.merchant_id || '',
        customerExternalId: payload.customer_id || null,
        urgency: Number(payload.urgency ?? 1),
        suppressionKey: payload.suppression_key || '',
        expiresAt,
        payload: payload.payload || {},
        rawPayload: payload,
        isDemo,
        storedAt: now,
      };
      await tx.trigger.upsert({
        where: { externalId: context_id },
        update: data,
        create: { externalId: context_id, ...data },
      });
    }

    return {
      statusCode: 200,
      body: {
        accepted: true,
        ack_id: `ack_${context_id}_v${version}`,
        stored_at: storedAtIso,
      },
    };
  });
}

export async function getContextCounts() {
  const [category, merchant, customer, trigger] = await Promise.all([
    prisma.category.count(),
    prisma.merchant.count(),
    prisma.customer.count(),
    prisma.trigger.count(),
  ]);
  return { category, merchant, customer, trigger };
}

export async function loadContextView(scope, id) {
  if (!id) return null;
  if (scope === 'category') {
    const rec = await prisma.category.findUnique({ where: { slug: id } });
    return toContextView('category', rec);
  }
  if (scope === 'merchant') {
    const rec = await prisma.merchant.findUnique({ where: { externalId: id } });
    return toContextView('merchant', rec);
  }
  if (scope === 'customer') {
    const rec = await prisma.customer.findUnique({ where: { externalId: id } });
    return toContextView('customer', rec);
  }
  if (scope === 'trigger') {
    const rec = await prisma.trigger.findUnique({ where: { externalId: id } });
    return toContextView('trigger', rec);
  }
  return null;
}

export async function wipeChallengeState() {
  await prisma.$transaction([
    prisma.suppressionRecord.deleteMany({}),
    prisma.message.deleteMany({}),
    prisma.conversation.deleteMany({}),
    prisma.trigger.deleteMany({}),
    prisma.customer.deleteMany({}),
    prisma.merchant.deleteMany({}),
    prisma.category.deleteMany({}),
    prisma.aiExecutionLog.deleteMany({}),
  ]);
}
