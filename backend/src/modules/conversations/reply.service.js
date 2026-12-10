import { composerService } from '../../ai/composer.service.js';
import { classifyIntent } from '../../ai/intent.classifier.js';
import { prisma } from '../../lib/prisma.js';
import { loadContextView } from '../ingestion/context.service.js';

async function getAutoReplyConfig() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'auto_reply_config' } });
  const val = setting?.value && typeof setting.value === 'object' ? setting.value : {};
  return {
    bridgeOnCount: Number(val.bridgeOnCount ?? 1),
    waitOnCount: Number(val.waitOnCount ?? 2),
    waitSeconds: Number(val.waitSeconds ?? 86400),
    endOnCount: Number(val.endOnCount ?? 3),
    defaultWaitIntentSeconds: Number(val.defaultWaitIntentSeconds ?? 3600),
  };
}

export async function processReply({
  conversation_id,
  merchant_id = null,
  customer_id = null,
  from_role = 'merchant',
  message,
  turn_number = 1,
}) {
  let conv = await prisma.conversation.findUnique({
    where: { conversationId: conversation_id },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });

  if (!conv) {
    conv = await prisma.conversation.create({
      data: {
        conversationId: conversation_id,
        merchantExternalId: merchant_id || '',
        customerExternalId: customer_id || null,
        isActive: true,
        status: 'ACTIVE',
        turnNumber: turn_number,
      },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  const actualMerchantId = conv.merchantExternalId || merchant_id || '';
  const actualCustomerId = conv.customerExternalId || customer_id || null;

  const intent = classifyIntent(message);
  let autoReplyCount = 0;

  if (intent === 'auto_reply') {
    if (actualMerchantId) {
      const mRecord = await prisma.merchant.findUnique({ where: { externalId: actualMerchantId } });
      if (mRecord) {
        const updated = await prisma.merchant.update({
          where: { externalId: actualMerchantId },
          data: { autoReplyCount: { increment: 1 } },
        });
        autoReplyCount = updated.autoReplyCount;
      } else {
        autoReplyCount = conv.autoReplyCount + 1;
      }
    } else {
      autoReplyCount = conv.autoReplyCount + 1;
    }
  } else if (actualMerchantId) {
    await prisma.merchant.updateMany({
      where: { externalId: actualMerchantId },
      data: { autoReplyCount: 0 },
    });
  }

  await prisma.message.create({
    data: {
      conversationId: conversation_id,
      senderRole: from_role === 'customer' ? 'customer' : 'merchant',
      body: message,
      detectedIntent: intent,
      turnNumber: turn_number,
    },
  });

  if (!conv.isActive) {
    await prisma.conversation.update({
      where: { conversationId: conversation_id },
      data: { turnNumber: turn_number, lastIntent: intent, autoReplyCount },
    });
    return {
      action: 'end',
      rationale: 'Conversation was already closed.',
    };
  }

  const merchantView = (actualMerchantId && (await loadContextView('merchant', actualMerchantId))) || {
    identity: { name: 'merchant' },
    name: 'merchant',
  };
  const categorySlug = merchantView.category_slug || conv.categorySlug || '';
  const categoryView = categorySlug ? await loadContextView('category', categorySlug) : null;
  const triggerView = conv.triggerExternalId
    ? await loadContextView('trigger', conv.triggerExternalId)
    : null;
  const customerView = actualCustomerId ? await loadContextView('customer', actualCustomerId) : null;

  const botMessages = conv.messages.filter((m) => m.senderRole === 'assistant').map((m) => m.body);
  const merchantMessages = conv.messages
    .filter((m) => m.senderRole !== 'assistant')
    .map((m) => m.body)
    .concat(message);

  const autoReplyConfig = await getAutoReplyConfig();

  const result = await composerService.composeReply({
    conversationState: {
      conversationId: conversation_id,
      turnNumber: turn_number,
      autoReplyCount,
      botMessages,
      merchantMessages,
    },
    incomingMessage: message,
    fromRole: from_role,
    intent,
    category: categoryView,
    merchant: merchantView,
    trigger: triggerView,
    customer: customerView,
    autoReplyConfig,
  });

  let finalBody = result.body || '';
  if (result.action === 'send' && finalBody) {
    const repeated = botMessages.some((b) => b.trim() === finalBody.trim());
    if (repeated) {
      finalBody = `${finalBody.trimEnd()} Let me know if you'd like more details.`;
      result.body = finalBody;
    }

    await prisma.message.create({
      data: {
        conversationId: conversation_id,
        senderRole: 'assistant',
        sendAs: customerView ? 'merchant_on_behalf' : 'vera',
        body: finalBody,
        cta: result.cta || 'open_ended',
        action: 'send',
        rationale: result.rationale || '',
        usedFallback: Boolean(result.usedFallback),
        turnNumber: turn_number,
      },
    });
  } else if (result.action === 'wait' || result.action === 'end') {
    await prisma.message.create({
      data: {
        conversationId: conversation_id,
        senderRole: 'system',
        body: result.rationale || `Action: ${result.action}`,
        action: result.action,
        waitSeconds: result.wait_seconds ?? null,
        rationale: result.rationale || '',
        usedFallback: true,
        turnNumber: turn_number,
      },
    });
  }

  const nextIsActive = result.action !== 'end';
  const nextStatus = result.action === 'end' ? 'ENDED' : result.action === 'wait' ? 'WAITING' : 'ACTIVE';

  await prisma.conversation.update({
    where: { conversationId: conversation_id },
    data: {
      turnNumber: turn_number,
      autoReplyCount,
      lastIntent: intent,
      isActive: nextIsActive,
      status: nextStatus,
      ...(intent === 'auto_reply'
        ? {
            autoReplyMessages: Array.from(
              new Set([...(Array.isArray(conv.autoReplyMessages) ? conv.autoReplyMessages : []), message.trim()]),
            ),
          }
        : {}),
    },
  });

  const responsePayload = {
    action: result.action,
    rationale: result.rationale,
  };
  if (result.action === 'send') {
    responsePayload.body = result.body;
    responsePayload.cta = result.cta || 'open_ended';
  }
  if (result.action === 'wait' && result.wait_seconds !== undefined) {
    responsePayload.wait_seconds = result.wait_seconds;
  }

  return responsePayload;
}
