import crypto from 'node:crypto';
import { composerService } from '../../ai/composer.service.js';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import { loadContextView } from '../ingestion/context.service.js';

const DEFAULT_BOOSTS = {
  supply_alert: 10,
  regulation_change: 8,
  active_planning_intent: 7,
  renewal_due: 6,
  recall_due: 5,
  chronic_refill_due: 5,
  perf_dip: 4,
};

const TEMPLATE_NAME_MAP = {
  research_digest: 'vera_research_digest_v1',
  regulation_change: 'vera_compliance_alert_v1',
  recall_due: 'merchant_recall_reminder_v1',
  perf_dip: 'vera_perf_alert_v1',
  perf_spike: 'vera_perf_spike_v1',
  renewal_due: 'vera_renewal_v1',
  festival_upcoming: 'vera_festival_v1',
  ipl_match_today: 'vera_ipl_v1',
  supply_alert: 'vera_supply_alert_v1',
  chronic_refill_due: 'merchant_refill_reminder_v1',
};

function priorityScore(trigger, boosts = DEFAULT_BOOSTS) {
  const urgency = Number(trigger?.urgency ?? 1);
  const kind = trigger?.kind || '';
  return urgency + Number(boosts[kind] ?? 0);
}

async function getTickConfig() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'tick_config' } });
  const val = setting?.value && typeof setting.value === 'object' ? setting.value : {};
  return {
    maxActionsPerTick: Number(val.maxActionsPerTick ?? 20),
    oneActionPerMerchant: val.oneActionPerMerchant !== false,
    skipExpiredTriggers: Boolean(val.skipExpiredTriggers),
    priorityBoosts: val.priorityBoosts || DEFAULT_BOOSTS,
  };
}

export async function processTick({ availableTriggers = [], nowStr = '' }) {
  const cfg = await getTickConfig();
  const nowDate = nowStr ? new Date(nowStr) : new Date();
  const effectiveNow = Number.isNaN(nowDate.getTime()) ? new Date() : nowDate;

  const triggers = availableTriggers.length
    ? await prisma.trigger.findMany({
        where: { externalId: { in: availableTriggers } },
      })
    : await prisma.trigger.findMany({
        where: { status: 'PENDING' },
      });

  const existingSuppressions = await prisma.suppressionRecord.findMany({
    select: { suppressionKey: true },
  });
  const suppressedSet = new Set(existingSuppressions.map((s) => s.suppressionKey));

  const candidates = [];
  for (const trg of triggers) {
    if (trg.suppressionKey && suppressedSet.has(trg.suppressionKey)) {
      continue;
    }
    if (cfg.skipExpiredTriggers && trg.expiresAt && trg.expiresAt < effectiveNow) {
      continue;
    }
    candidates.push(trg);
  }

  candidates.sort((a, b) => priorityScore(b, cfg.priorityBoosts) - priorityScore(a, cfg.priorityBoosts));

  const actions = [];
  const seenMerchantsThisTick = new Set();

  for (const trg of candidates) {
    if (actions.length >= cfg.maxActionsPerTick) break;

    const merchantId = trg.merchantExternalId;
    const customerId = trg.customerExternalId || null;

    if (!merchantId) continue;
    if (cfg.oneActionPerMerchant && seenMerchantsThisTick.has(merchantId)) continue;

    const merchant = await loadContextView('merchant', merchantId);
    if (!merchant) continue;

    const categorySlug = merchant.category_slug || '';
    const category = await loadContextView('category', categorySlug);
    if (!category) continue;

    const customer = customerId ? await loadContextView('customer', customerId) : null;
    const triggerView = await loadContextView('trigger', trg.externalId);

    const safeMid = merchantId.replace(/_/g, '').slice(0, 20);
    const safeTid = trg.externalId.replace(/_/g, '').slice(0, 15);
    let convId = `conv_${safeMid}_${safeTid}_${crypto.randomBytes(3).toString('hex')}`;

    const existingConv = await prisma.conversation.findUnique({ where: { conversationId: convId } });
    if (existingConv) {
      convId = `conv_${safeMid}_${safeTid}_${crypto.randomBytes(4).toString('hex')}`;
    }

    let composed;
    try {
      composed = await composerService.compose({
        category,
        merchant,
        trigger: triggerView,
        customer,
        conversationId: convId,
      });
    } catch (err) {
      logger.warn({ err, triggerId: trg.externalId }, 'Composer failed during tick');
      continue;
    }

    const body = composed?.body || '';
    if (!body) continue;

    const suppressionKey = composed.suppression_key || trg.suppressionKey || '';
    const mName = merchant.identity?.name || merchantId;
    const mOwner = merchant.identity?.owner_first_name || mName;
    const templateParams = [
      mOwner || mName,
      body.length > 100 ? body.slice(0, 100) : body,
      composed.cta || 'open_ended',
    ];
    const templateName = TEMPLATE_NAME_MAP[trg.kind] || `vera_${trg.kind}_v1`;

    const action = {
      conversation_id: convId,
      merchant_id: merchantId,
      customer_id: customerId,
      send_as: composed.send_as || 'vera',
      trigger_id: trg.externalId,
      template_name: templateName,
      template_params: templateParams,
      body,
      cta: composed.cta || 'open_ended',
      suppression_key: suppressionKey,
      rationale: composed.rationale || '',
    };

    await prisma.$transaction(async (tx) => {
      await tx.conversation.create({
        data: {
          conversationId: convId,
          merchantExternalId: merchantId,
          customerExternalId: customerId,
          triggerExternalId: trg.externalId,
          categorySlug,
          triggerKind: trg.kind,
          isActive: true,
          status: 'ACTIVE',
          turnNumber: 1,
          metadata: { category_slug: categorySlug, trigger_kind: trg.kind },
          isDemo: trg.isDemo,
          messages: {
            create: {
              senderRole: 'assistant',
              sendAs: action.send_as,
              body,
              cta: action.cta,
              action: 'send',
              rationale: action.rationale,
              usedFallback: Boolean(composed.usedFallback),
              turnNumber: 1,
            },
          },
        },
      });

      await tx.trigger.update({
        where: { externalId: trg.externalId },
        data: { status: 'DISPATCHED' },
      });

      if (suppressionKey) {
        await tx.suppressionRecord.upsert({
          where: { suppressionKey },
          update: {},
          create: {
            suppressionKey,
            merchantExternalId: merchantId,
            triggerExternalId: trg.externalId,
          },
        });
        suppressedSet.add(suppressionKey);
      }
    });

    actions.push(action);
    seenMerchantsThisTick.add(merchantId);
  }

  return actions;
}
