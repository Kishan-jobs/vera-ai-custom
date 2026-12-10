import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
    const source = String(req.query.source || 'all');
    const sourceFilter = source === 'live' ? { isDemo: false } : source === 'demo' ? { isDemo: true } : {};
    const sinceDate = new Date(Date.now() - days * 86400 * 1000);

    const [
      merchantCount,
      demoMerchantCount,
      totalMerchantAll,
      categoryCount,
      triggerCount,
      pendingTriggerCount,
      conversationCount,
      activeConversationCount,
      messageCount,
      aiLogs,
      messages,
      triggers,
      recentLogs,
    ] = await Promise.all([
      prisma.merchant.count({ where: sourceFilter }),
      prisma.merchant.count({ where: { isDemo: true } }),
      prisma.merchant.count(),
      prisma.category.count({ where: sourceFilter }),
      prisma.trigger.count({ where: sourceFilter }),
      prisma.trigger.count({ where: { ...sourceFilter, status: 'PENDING' } }),
      prisma.conversation.count({ where: sourceFilter }),
      prisma.conversation.count({ where: { ...sourceFilter, isActive: true } }),
      prisma.message.count({ where: { conversation: sourceFilter } }),
      prisma.aiExecutionLog.findMany({
        where: { ...sourceFilter, createdAt: { gte: sinceDate } },
        orderBy: { createdAt: 'desc' },
        take: 400,
        select: {
          status: true,
          provider: true,
          latencyMs: true,
          inputTokens: true,
          outputTokens: true,
          triggerKind: true,
          isDemo: true,
          createdAt: true,
        },
      }),
      prisma.message.findMany({
        where: { conversation: sourceFilter, createdAt: { gte: sinceDate } },
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: {
          senderRole: true,
          detectedIntent: true,
          usedFallback: true,
          createdAt: true,
        },
      }),
      prisma.trigger.findMany({
        where: sourceFilter,
        select: { kind: true, status: true, urgency: true, isDemo: true },
      }),
      prisma.aiExecutionLog.findMany({
        where: sourceFilter,
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          operation: true,
          provider: true,
          model: true,
          status: true,
          triggerKind: true,
          merchantExternalId: true,
          conversationId: true,
          latencyMs: true,
          isDemo: true,
          createdAt: true,
        },
      }),
    ]);

    const totalAiRuns = aiLogs.length;
    const llmSuccessCount = aiLogs.filter((l) => l.status === 'SUCCESS' || l.status === 'REPAIRED').length;
    const fallbackCount = aiLogs.filter((l) => l.status === 'FALLBACK').length;
    const avgLatencyMs = totalAiRuns
      ? Math.round(aiLogs.reduce((acc, l) => acc + (l.latencyMs || 0), 0) / totalAiRuns)
      : 0;

    const intentMap = {};
    for (const m of messages) {
      if (m.detectedIntent) {
        intentMap[m.detectedIntent] = (intentMap[m.detectedIntent] || 0) + 1;
      }
    }
    const intentDistribution = Object.entries(intentMap).map(([intent, count]) => ({
      intent,
      count,
    }));

    const triggerKindMap = {};
    for (const t of triggers) {
      triggerKindMap[t.kind] = (triggerKindMap[t.kind] || 0) + 1;
    }
    const triggerDistribution = Object.entries(triggerKindMap)
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const dayBuckets = {};
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayBuckets[key] = { date: key, label: key.slice(5), llm: 0, fallback: 0, messages: 0 };
    }
    for (const log of aiLogs) {
      const key = log.createdAt.toISOString().slice(0, 10);
      if (dayBuckets[key]) {
        if (log.status === 'FALLBACK') dayBuckets[key].fallback += 1;
        else dayBuckets[key].llm += 1;
      }
    }
    for (const msg of messages) {
      const key = msg.createdAt.toISOString().slice(0, 10);
      if (dayBuckets[key]) {
        dayBuckets[key].messages += 1;
      }
    }

    res.json({
      filters: { days, source },
      kpis: {
        merchants: merchantCount,
        liveMerchants: totalMerchantAll - demoMerchantCount,
        demoMerchants: demoMerchantCount,
        categories: categoryCount,
        triggers: triggerCount,
        pendingTriggers: pendingTriggerCount,
        conversations: conversationCount,
        activeConversations: activeConversationCount,
        messages: messageCount,
        aiExecutions: totalAiRuns,
        llmSuccessRate: totalAiRuns ? Math.round((llmSuccessCount / totalAiRuns) * 100) : 0,
        fallbackRate: totalAiRuns ? Math.round((fallbackCount / totalAiRuns) * 100) : 0,
        avgLatencyMs,
      },
      charts: {
        dailyActivity: Object.values(dayBuckets),
        intentDistribution,
        triggerDistribution,
      },
      recentActivity: recentLogs,
      hasDemoData: demoMerchantCount > 0,
    });
  } catch (err) {
    next(err);
  }
});
