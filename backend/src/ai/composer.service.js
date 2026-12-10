import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';
import { composeFallback } from './fallback/index.js';
import {
  actionReplyOutputSchema,
  conversationReplyOutputSchema,
  extractJsonFromText,
  validateAndRepairComposeOutput,
  validateReplyOutput,
} from './output.validator.js';
import { buildComposeVariables, renderPromptPair } from './prompt.renderer.js';
import { getRuntimeAiConfig, instantiateProvider } from './provider.factory.js';

async function writeAiLog(entry) {
  try {
    await prisma.aiExecutionLog.create({ data: entry });
  } catch (err) {
    logger.warn({ err }, 'Failed to persist AiExecutionLog');
  }
}

export class ComposerService {
  async compose({ category, merchant, trigger, customer = null, conversationId = null, isPreview = false }) {
    const cfg = await getRuntimeAiConfig();
    const provider = instantiateProvider(cfg.provider, cfg.apiKey, cfg.model);
    const vars = buildComposeVariables(category, merchant, trigger, customer);
    const rendered = await renderPromptPair('compose_message', vars);

    const baseLog = {
      operation: isPreview ? 'preview' : 'compose',
      provider: cfg.provider,
      model: cfg.model,
      promptKey: 'compose_message',
      promptVersion: rendered.version,
      triggerKind: trigger?.kind || null,
      merchantExternalId: merchant?.externalId || merchant?.id || null,
      conversationId,
      promptPreview: rendered.userPrompt.slice(0, 1200),
    };

    if (provider) {
      try {
        const res = await provider.complete({
          prompt: rendered.userPrompt,
          system: rendered.systemPrompt,
          temperature: cfg.temperature,
          timeoutMs: cfg.timeoutMs,
          jsonMode: true,
        });

        const parsedJson = extractJsonFromText(res.text);
        const validation = validateAndRepairComposeOutput(parsedJson, trigger, category, customer);

        if (validation.ok) {
          await writeAiLog({
            ...baseLog,
            status: validation.repaired ? 'REPAIRED' : 'SUCCESS',
            validationErrors: validation.errors,
            latencyMs: res.latencyMs,
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            rawOutput: res.text.slice(0, 2000),
            finalOutput: validation.data,
          });
          return { ...validation.data, usedFallback: false };
        }

        await writeAiLog({
          ...baseLog,
          status: cfg.fallbackEnabled ? 'FALLBACK' : 'FAILED',
          fallbackReason: `Validation failed: ${validation.errors.join('; ')}`,
          validationErrors: validation.errors,
          latencyMs: res.latencyMs,
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens,
          rawOutput: res.text.slice(0, 2000),
          finalOutput: null,
        });
      } catch (err) {
        await writeAiLog({
          ...baseLog,
          status: cfg.fallbackEnabled ? 'FALLBACK' : 'FAILED',
          fallbackReason: err?.message || 'LLM request error',
          latencyMs: 0,
        });
      }
    } else {
      await writeAiLog({
        ...baseLog,
        status: 'FALLBACK',
        fallbackReason: 'No LLM API key configured — deterministic fallback used',
        latencyMs: 0,
      });
    }

    const fallback = composeFallback(category, merchant, trigger, customer);
    return { ...fallback, usedFallback: true };
  }

  async composeReply({
    conversationState,
    incomingMessage,
    fromRole = 'merchant',
    intent,
    category,
    merchant,
    trigger,
    autoReplyConfig,
  }) {
    if (intent === 'hostile') {
      return {
        action: 'end',
        rationale: 'Merchant expressed frustration/hostility. Closing gracefully to respect their preference.',
        usedFallback: true,
      };
    }

    if (intent === 'auto_reply') {
      const count = conversationState.autoReplyCount;
      const bridgeOn = autoReplyConfig?.bridgeOnCount ?? 1;
      const waitOn = autoReplyConfig?.waitOnCount ?? 2;
      const waitSeconds = autoReplyConfig?.waitSeconds ?? 86400;

      if (count <= bridgeOn) {
        const owner = merchant?.identity?.owner_first_name || merchant?.ownerFirstName || '';
        const name = merchant?.identity?.name || merchant?.name || 'merchant';
        return {
          action: 'send',
          body: `Looks like an automated reply 😊 When ${owner || 'the owner'} at ${name} gets this — just reply YES to continue, or tell me a good time to follow up.`,
          cta: 'binary_yes_no',
          rationale: 'Detected auto-reply; sending one bridging message to reach the owner.',
          usedFallback: true,
        };
      }
      if (count <= waitOn) {
        return {
          action: 'wait',
          wait_seconds: waitSeconds,
          rationale: 'Same auto-reply again — owner not at phone. Backing off 24h.',
          usedFallback: true,
        };
      }
      return {
        action: 'end',
        rationale: `Auto-reply detected ${count} times in a row. No engagement signal; closing conversation.`,
        usedFallback: true,
      };
    }

    if (intent === 'no') {
      return {
        action: 'end',
        rationale: 'Recipient indicated not interested. Closing conversation; will not re-engage on this topic.',
        usedFallback: true,
      };
    }

    if (intent === 'wait') {
      return {
        action: 'wait',
        wait_seconds: autoReplyConfig?.defaultWaitIntentSeconds ?? 3600,
        rationale: 'Recipient asked for time. Backing off 1 hour.',
        usedFallback: true,
      };
    }

    if (intent === 'commit' || intent === 'yes') {
      return this.#composeActionReply({
        conversationState,
        incomingMessage,
        category,
        merchant,
        trigger,
      });
    }

    return this.#composeConversationReply({
      conversationState,
      incomingMessage,
      fromRole,
      intent,
      category,
      merchant,
      trigger,
    });
  }

  async #composeActionReply({ conversationState, incomingMessage, category, merchant, trigger }) {
    const cfg = await getRuntimeAiConfig();
    const provider = instantiateProvider(cfg.provider, cfg.apiKey, cfg.model);

    if (provider && category && trigger) {
      const vars = {
        merchant_message: incomingMessage,
        owner_first_name: merchant?.identity?.owner_first_name || merchant?.ownerFirstName || merchant?.name || '',
        merchant_name: merchant?.identity?.name || merchant?.name || '',
        trigger_kind: trigger?.kind || '',
        active_offers: JSON.stringify(
          (merchant?.offers || []).filter((o) => o?.status === 'active').map((o) => o?.title),
        ),
        category_slug: category?.slug || '',
        bot_history: JSON.stringify(conversationState.botMessages.slice(-2)),
        merchant_history: JSON.stringify(conversationState.merchantMessages.slice(-2)),
      };
      const rendered = await renderPromptPair('action_reply', vars);

      try {
        const res = await provider.complete({
          prompt: rendered.userPrompt,
          system: rendered.systemPrompt,
          temperature: cfg.temperature,
          timeoutMs: cfg.timeoutMs,
          jsonMode: true,
        });
        const parsed = extractJsonFromText(res.text);
        const validation = validateReplyOutput(parsed, actionReplyOutputSchema, category);
        if (validation.ok) {
          await writeAiLog({
            operation: 'action_reply',
            provider: cfg.provider,
            model: cfg.model,
            promptKey: 'action_reply',
            promptVersion: rendered.version,
            triggerKind: trigger?.kind || null,
            merchantExternalId: merchant?.externalId || null,
            conversationId: conversationState.conversationId,
            status: validation.repaired ? 'REPAIRED' : 'SUCCESS',
            validationErrors: validation.errors,
            latencyMs: res.latencyMs,
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            rawOutput: res.text.slice(0, 2000),
            finalOutput: validation.data,
          });
          return {
            action: 'send',
            body: validation.data.body,
            cta: validation.data.cta || 'open_ended',
            rationale: validation.data.rationale,
            usedFallback: false,
          };
        }
      } catch (err) {
        await writeAiLog({
          operation: 'action_reply',
          provider: cfg.provider,
          model: cfg.model,
          promptKey: 'action_reply',
          triggerKind: trigger?.kind || null,
          merchantExternalId: merchant?.externalId || null,
          conversationId: conversationState.conversationId,
          status: 'FALLBACK',
          fallbackReason: err?.message || 'LLM error on action_reply',
          latencyMs: 0,
        });
      }
    }

    const triggerKind = trigger?.kind || '';
    let body;
    if (triggerKind.includes('planning') || triggerKind.includes('intent')) {
      body = "Done — I'll draft the plan now and have a starter version ready in 2 minutes. I'll send it over for your review.";
    } else if (triggerKind.includes('recall') || triggerKind.toLowerCase().includes('customer')) {
      body = "Sending the message to the customer now. I'll let you know once it's delivered.";
    } else if (triggerKind.includes('research') || triggerKind.includes('digest')) {
      body = 'Pulling the abstract now and drafting a patient-ed note you can share. Give me 60 seconds.';
    } else if (triggerKind.includes('post') || triggerKind.includes('profile')) {
      body = "Perfect — drafting the post now. I'll send you a preview for approval in 2 minutes.";
    } else {
      body = "Great, proceeding now. I'll have everything ready for your review shortly. Reply STOP anytime if you change your mind.";
    }

    return {
      action: 'send',
      body,
      cta: 'none',
      rationale: 'Merchant committed to action — proceeding immediately without further qualification.',
      usedFallback: true,
    };
  }

  async #composeConversationReply({
    conversationState,
    incomingMessage,
    fromRole,
    intent,
    category,
    merchant,
    trigger,
  }) {
    const cfg = await getRuntimeAiConfig();
    const provider = instantiateProvider(cfg.provider, cfg.apiKey, cfg.model);

    if (provider && category) {
      const vars = {
        merchant_message: incomingMessage,
        from_role: fromRole,
        intent,
        owner_first_name: merchant?.identity?.owner_first_name || merchant?.ownerFirstName || merchant?.name || '',
        merchant_name: merchant?.identity?.name || merchant?.name || '',
        trigger_kind: trigger?.kind || '',
        category_slug: category?.slug || '',
        bot_history: JSON.stringify(conversationState.botMessages.slice(-3)),
        turn_number: String(conversationState.turnNumber),
      };
      const rendered = await renderPromptPair('conversation_reply', vars);

      try {
        const res = await provider.complete({
          prompt: rendered.userPrompt,
          system: rendered.systemPrompt,
          temperature: cfg.temperature,
          timeoutMs: cfg.timeoutMs,
          jsonMode: true,
        });
        const parsed = extractJsonFromText(res.text);
        const validation = validateReplyOutput(parsed, conversationReplyOutputSchema, category);
        if (validation.ok) {
          await writeAiLog({
            operation: 'conversation_reply',
            provider: cfg.provider,
            model: cfg.model,
            promptKey: 'conversation_reply',
            promptVersion: rendered.version,
            triggerKind: trigger?.kind || null,
            merchantExternalId: merchant?.externalId || null,
            conversationId: conversationState.conversationId,
            status: validation.repaired ? 'REPAIRED' : 'SUCCESS',
            validationErrors: validation.errors,
            latencyMs: res.latencyMs,
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            rawOutput: res.text.slice(0, 2000),
            finalOutput: validation.data,
          });
          const data = validation.data;
          if (data.action === 'send') {
            return {
              action: 'send',
              body: data.body || '',
              cta: data.cta || 'open_ended',
              rationale: data.rationale,
              usedFallback: false,
            };
          }
          if (data.action === 'wait') {
            return {
              action: 'wait',
              wait_seconds: data.wait_seconds ?? 3600,
              rationale: data.rationale,
              usedFallback: false,
            };
          }
          return { action: 'end', rationale: data.rationale, usedFallback: false };
        }
      } catch (err) {
        await writeAiLog({
          operation: 'conversation_reply',
          provider: cfg.provider,
          model: cfg.model,
          promptKey: 'conversation_reply',
          triggerKind: trigger?.kind || null,
          merchantExternalId: merchant?.externalId || null,
          conversationId: conversationState.conversationId,
          status: 'FALLBACK',
          fallbackReason: err?.message || 'LLM error on conversation_reply',
          latencyMs: 0,
        });
      }
    }

    const triggerKind = trigger?.kind || '';
    const body =
      intent === 'question'
        ? `Good question! Based on what I can see for your account — the most relevant next step would be around your ${triggerKind.replace(/_/g, ' ') || 'current update'}. Want me to share the details?`
        : fromRole === 'customer'
          ? 'Thanks for your message! Would you like me to check available appointment slots or share our current offer details?'
          : "Got it. Is there anything specific you'd like help with — profile updates, customer outreach, or offers?";

    return {
      action: 'send',
      body,
      cta: 'open_ended',
      rationale: `Conversational reply to ${fromRole} message (intent: ${intent})`,
      usedFallback: true,
    };
  }
}

export const composerService = new ComposerService();
