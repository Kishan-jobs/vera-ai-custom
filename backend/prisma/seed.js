import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const prisma = new PrismaClient();

export const DEFAULT_SYSTEM_SETTINGS = [
  {
    key: 'ai_config',
    value: {
      provider: process.env.LLM_PROVIDER || 'gemini',
      model: process.env.LLM_MODEL || 'gemini-2.0-flash',
      temperature: Number(process.env.LLM_TEMPERATURE ?? 0),
      timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 20000),
      fallbackEnabled: true,
      enableLlmIntentFallback: false,
    },
    description: 'Active LLM provider, model, temperature, timeout, and deterministic fallback settings.',
  },
  {
    key: 'tick_config',
    value: {
      maxActionsPerTick: 20,
      oneActionPerMerchant: true,
      skipExpiredTriggers: false,
      priorityBoosts: {
        supply_alert: 10,
        regulation_change: 8,
        active_planning_intent: 7,
        renewal_due: 6,
        recall_due: 5,
        chronic_refill_due: 5,
        perf_dip: 4,
      },
    },
    description: 'Tick prioritization, throttling, and expiry filtering rules.',
  },
  {
    key: 'auto_reply_config',
    value: {
      bridgeOnCount: 1,
      waitOnCount: 2,
      waitSeconds: 86400,
      endOnCount: 3,
      defaultWaitIntentSeconds: 3600,
    },
    description: 'Thresholds for multi-stage WhatsApp auto-reply handling.',
  },
  {
    key: 'brand_config',
    value: {
      productName: 'VeraAI',
      assistantName: 'VeraAI',
      defaultSendAs: 'vera',
      challengeCompatibilityMode: true,
    },
    description: 'Platform branding and challenge compatibility configuration.',
  },
];

export const DEFAULT_PROMPTS = [
  {
    key: 'compose_message',
    name: '4-Context Proactive Composer',
    description: 'Composes proactive WhatsApp messages from Category, Merchant, Trigger, and optional Customer contexts.',
    version: 1,
    isActive: true,
    systemPrompt: `You are an intelligent merchant AI communication assistant. You compose high-converting, concise WhatsApp messages for local merchants and their customers.

CRITICAL RULES:
1. NEVER fabricate data not present in the context. No fake prices, fake papers, fake competitors, or fake statistics.
2. Use ONLY numbers, names, offers, and facts from the provided context.
3. Match the category voice (dentists=clinical/peer, salons=warm/practical, restaurants=operator, gyms=coach, pharmacies=trustworthy).
4. Respect language preference (use natural Hinglish/hi-en mix if languages includes "hi").
5. Address merchant/customer by their actual name from context.
6. Include ONE clear CTA only. Never multiple conflicting asks.
7. Start immediately with the hook — no generic preambles or filler.
8. Never include URLs (https:// or http://).
9. Never use any word from the category's vocab_taboo list.
10. For customer-facing triggers set send_as="merchant_on_behalf". For merchant-facing set send_as="vera".
11. Valid CTA values: "open_ended", "binary_yes_no", "binary_confirm_cancel", "multi_choice_slot", "none".

RESPOND WITH VALID JSON ONLY:
{
  "body": "<WhatsApp message text>",
  "cta": "<one of: open_ended|binary_yes_no|binary_confirm_cancel|multi_choice_slot|none>",
  "send_as": "<vera|merchant_on_behalf>",
  "suppression_key": "<from trigger.suppression_key>",
  "rationale": "<1-2 sentences explaining why this message works>"
}`,
    userTemplate: `COMPOSE A WHATSAPP MESSAGE using these exact context inputs.

=== CATEGORY: {{category_slug}} ===
Voice tone: {{voice_tone}}
Taboo words (NEVER use): {{vocab_taboo}}
Category offer catalog: {{offer_catalog}}
Peer stats: {{peer_stats}}
Relevant digest items: {{relevant_digest}}

=== MERCHANT CONTEXT ===
Merchant name: {{merchant_name}}
Owner first name: {{owner_first_name}}
Location: {{locality}}, {{city}}
Profile verified: {{verified}}
Languages: {{languages}}
Subscription: {{subscription}}
Performance (30d): {{performance}}
Active offers: {{active_offers}}
Signals: {{signals}}
Customer aggregate: {{customer_aggregate}}
Recent conversation history: {{conversation_history}}
Review themes: {{review_themes}}

=== TRIGGER CONTEXT ===
Trigger kind: {{trigger_kind}}
Trigger scope: {{trigger_scope}}
Urgency (1-5): {{trigger_urgency}}
Payload: {{trigger_payload}}
Suppression key (use this exact string): {{suppression_key}}
Expires at: {{expires_at}}
{{customer_section}}

Return ONLY valid JSON matching the schema.`,
  },
  {
    key: 'action_reply',
    name: 'Immediate Action Reply',
    description: 'Switches immediately from qualification to execution when merchant commits (commit/yes intent).',
    version: 1,
    isActive: true,
    systemPrompt: `You are a merchant AI assistant. The merchant just gave a positive commitment. Switch to execution mode immediately. Never ask another qualifying question. Never include URLs or taboo words. Return valid JSON only: {"body": "...", "cta": "open_ended|binary_yes_no|none", "rationale": "..."}`,
    userTemplate: `The merchant just committed to taking action: "{{merchant_message}}"

CONTEXT:
- Merchant: {{owner_first_name}} at {{merchant_name}}
- Trigger kind: {{trigger_kind}}
- Active offers: {{active_offers}}
- Category: {{category_slug}}
- Recent assistant messages: {{bot_history}}
- Recent merchant messages: {{merchant_history}}

TASK: Compose the IMMEDIATE ACTION response telling them what you are drafting/sending right now with concrete timing.`,
  },
  {
    key: 'conversation_reply',
    name: 'Contextual Conversation Reply',
    description: 'Handles multi-turn merchant or customer questions and general dialogue.',
    version: 1,
    isActive: true,
    systemPrompt: `You are a merchant AI assistant handling an active multi-turn conversation. Answer strictly from the provided context without fabricating prices or facts. Never include URLs or taboo words. Return valid JSON only: {"action": "send|wait|end", "body": "...", "cta": "open_ended|binary_yes_no|binary_confirm_cancel|multi_choice_slot|none", "wait_seconds": 0, "rationale": "..."}`,
    userTemplate: `Continue this conversation.

INCOMING MESSAGE ({{from_role}}): "{{merchant_message}}"
DETECTED INTENT: {{intent}}

CONTEXT:
- Merchant: {{owner_first_name}} at {{merchant_name}}
- Trigger: {{trigger_kind}}
- Category: {{category_slug}}
- Previous assistant messages: {{bot_history}}
- Turn number: {{turn_number}}

TASK: Compose the best next response. Only include "body" and "cta" when action is "send". Only include "wait_seconds" when action is "wait".`,
  },
];

export async function seedUsersAndDefaults() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@veraai.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';

  const users = [
    {
      email: adminEmail,
      name: 'Platform Admin',
      password: adminPassword,
      role: 'ADMIN',
    },
    {
      email: 'manager@veraai.local',
      name: 'Growth Manager',
      password: adminPassword,
      role: 'MANAGER',
    },
    {
      email: 'operator@veraai.local',
      name: 'Support Operator',
      password: adminPassword,
      role: 'OPERATOR',
    },
  ];

  for (const u of users) {
    const existing = await prisma.user.findUnique({ where: { email: u.email } });
    if (!existing) {
      const passwordHash = await bcrypt.hash(u.password, 10);
      await prisma.user.create({
        data: {
          email: u.email,
          name: u.name,
          passwordHash,
          role: u.role,
          isActive: true,
        },
      });
    }
  }

  for (const setting of DEFAULT_SYSTEM_SETTINGS) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  for (const prompt of DEFAULT_PROMPTS) {
    await prisma.promptTemplate.upsert({
      where: { key_version: { key: prompt.key, version: prompt.version } },
      update: {},
      create: prompt,
    });
  }
}

export async function seedDemoDataset() {
  const categories = [
    {
      slug: 'dentists',
      name: 'Dental Clinics',
      voiceTone: 'peer_clinical',
      vocabTaboo: ['cheap', 'discount', 'hurry'],
      offerCatalog: [
        { id: 'off_dental_1', title: 'Complete Scaling & Checkup ₹799' },
        { id: 'off_dental_2', title: 'Pediatric Fluoride Shield ₹599' },
      ],
      peerStats: { avg_rating: 4.6, avg_ctr: 0.078, avg_calls_30d: 44 },
      digest: [
        {
          id: 'dig_dental_1',
          title: 'Early Enamel Remineralization in Urban Adult Cohorts',
          source: 'JIDA Clinical Review',
          trial_n: 1420,
          actionable: 'Patient education outreach on preventive scaling',
        },
      ],
    },
    {
      slug: 'restaurants',
      name: 'Restaurants & Cafes',
      voiceTone: 'operator_practical',
      vocabTaboo: ['stomach ache', 'stale'],
      offerCatalog: [
        { id: 'off_rest_1', title: 'Flat 20% Off Match-Night Combos' },
        { id: 'off_rest_2', title: 'Free Dessert on Dine-In Above ₹999' },
      ],
      peerStats: { avg_rating: 4.3, avg_ctr: 0.092, avg_calls_30d: 112 },
      digest: [],
    },
    {
      slug: 'pharmacies',
      name: 'Pharmacies & Wellness',
      voiceTone: 'trustworthy_care',
      vocabTaboo: ['miracle cure', 'guaranteed'],
      offerCatalog: [{ id: 'off_pharm_1', title: '15% Senior Citizen Monthly Refill Savings' }],
      peerStats: { avg_rating: 4.7, avg_ctr: 0.065, avg_calls_30d: 68 },
      digest: [],
    },
    {
      slug: 'salons',
      name: 'Salons & Grooming',
      voiceTone: 'warm_practical',
      vocabTaboo: ['ugly', 'damaged'],
      offerCatalog: [{ id: 'off_salon_1', title: 'Bridal Glow Pre-Wedding Package' }],
      peerStats: { avg_rating: 4.5, avg_ctr: 0.084, avg_calls_30d: 53 },
      digest: [],
    },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: {
        slug: cat.slug,
        name: cat.name,
        version: 1,
        voiceTone: cat.voiceTone,
        vocabTaboo: cat.vocabTaboo,
        offerCatalog: cat.offerCatalog,
        peerStats: cat.peerStats,
        digest: cat.digest,
        rawPayload: {
          slug: cat.slug,
          voice: { tone: cat.voiceTone, vocab_taboo: cat.vocabTaboo },
          offer_catalog: cat.offerCatalog,
          peer_stats: cat.peerStats,
          digest: cat.digest,
        },
        isDemo: true,
      },
    });
  }

  const merchants = [
    {
      externalId: 'merch_smilecraft_01',
      name: 'SmileCraft Dental Studio',
      ownerFirstName: 'Dr. Aarav',
      categorySlug: 'dentists',
      locality: 'Indiranagar',
      city: 'Bengaluru',
      verified: true,
      languages: ['en', 'hi'],
      subscription: { status: 'active', plan: 'Growth Pro', days_remaining: 11 },
      performance: { views: 3420, calls: 38, directions: 64, ctr: 0.071, delta_7d: { calls: -0.22 } },
      offers: [{ title: 'Complete Scaling & Checkup ₹799', status: 'active' }],
      signals: ['high_repeat_patients', 'unclaimed_recall_cohort'],
      customerAggregate: { total_unique_ytd: 410, recall_due_count: 27 },
      reviewThemes: [{ theme: 'gentle_hygienist', occurrences_30d: 14, trend: 'up' }],
    },
    {
      externalId: 'merch_tandoor_02',
      name: 'Tandoor Junction Bistro',
      ownerFirstName: 'Rohan',
      categorySlug: 'restaurants',
      locality: 'Connaught Place',
      city: 'New Delhi',
      verified: false,
      languages: ['en', 'hi'],
      subscription: { status: 'active', plan: 'Starter', days_remaining: 42 },
      performance: { views: 8910, calls: 129, directions: 245, ctr: 0.096, delta_7d: { views: 0.28 } },
      offers: [{ title: 'Flat 20% Off Match-Night Combos', status: 'active' }],
      signals: ['high_delivery_share', 'gbp_unverified'],
      customerAggregate: { total_unique_ytd: 1280 },
      reviewThemes: [{ theme: 'packaging_speed', occurrences_30d: 19, trend: 'stable', common_quote: 'Fast delivery and piping hot' }],
    },
    {
      externalId: 'merch_careplus_03',
      name: 'CarePlus Medicos',
      ownerFirstName: 'Meera',
      categorySlug: 'pharmacies',
      locality: 'Bandra West',
      city: 'Mumbai',
      verified: true,
      languages: ['en', 'hi'],
      subscription: { status: 'active', plan: 'Enterprise', days_remaining: 88 },
      performance: { views: 2150, calls: 74, directions: 110, ctr: 0.068, delta_7d: { calls: 0.09 } },
      offers: [{ title: '15% Senior Citizen Monthly Refill Savings', status: 'active' }],
      signals: ['chronic_rx_cohort'],
      customerAggregate: { chronic_rx_count: 85 },
      reviewThemes: [],
    },
    {
      externalId: 'merch_aurasalon_04',
      name: 'Aura Velvet Salon',
      ownerFirstName: 'Neha',
      categorySlug: 'salons',
      locality: 'Koregaon Park',
      city: 'Pune',
      verified: true,
      languages: ['en'],
      subscription: { status: 'expired', plan: 'Growth Pro', days_since_expiry: 9 },
      performance: { views: 1940, calls: 29, directions: 41, ctr: 0.059, delta_7d: { views: -0.18 } },
      offers: [{ title: 'Bridal Glow Pre-Wedding Package', status: 'active' }],
      signals: ['bridal_leads', 'winback_eligible'],
      customerAggregate: { total_unique_ytd: 310 },
      reviewThemes: [],
    },
  ];

  for (const m of merchants) {
    await prisma.merchant.upsert({
      where: { externalId: m.externalId },
      update: {},
      create: {
        ...m,
        version: 1,
        rawPayload: {
          identity: {
            name: m.name,
            owner_first_name: m.ownerFirstName,
            locality: m.locality,
            city: m.city,
            verified: m.verified,
            languages: m.languages,
          },
          category_slug: m.categorySlug,
          subscription: m.subscription,
          performance: m.performance,
          offers: m.offers,
          signals: m.signals,
          customer_aggregate: m.customerAggregate,
          review_themes: m.reviewThemes,
        },
        isDemo: true,
      },
    });
  }

  await prisma.customer.upsert({
    where: { externalId: 'cust_ananya_01' },
    update: {},
    create: {
      externalId: 'cust_ananya_01',
      version: 1,
      merchantExternalId: 'merch_smilecraft_01',
      name: 'Ananya Sharma',
      languagePref: 'english',
      state: 'due_for_recall',
      relationship: { last_visit: '2026-05-12', visits_total: 4, services_received: ['Scaling', 'Checkup'] },
      preferences: { preferred_slots: 'Weekday evenings' },
      consent: { scope: ['whatsapp_service_reminders'] },
      rawPayload: {
        identity: { name: 'Ananya Sharma', language_pref: 'english' },
        state: 'due_for_recall',
        relationship: { last_visit: '2026-05-12', visits_total: 4, services_received: ['Scaling', 'Checkup'] },
        preferences: { preferred_slots: 'Weekday evenings' },
        consent: { scope: ['whatsapp_service_reminders'] },
      },
      isDemo: true,
    },
  });

  const triggers = [
    {
      externalId: 'trg_perf_dip_smilecraft',
      kind: 'perf_dip',
      scope: 'merchant',
      merchantExternalId: 'merch_smilecraft_01',
      urgency: 4,
      suppressionKey: 'demo_perf_dip_smilecraft_w50',
      payload: { metric: 'calls', delta_pct: -0.22, window: '7d' },
      status: 'PENDING',
    },
    {
      externalId: 'trg_research_smilecraft',
      kind: 'research_digest',
      scope: 'merchant',
      merchantExternalId: 'merch_smilecraft_01',
      urgency: 3,
      suppressionKey: 'demo_research_smilecraft_dig1',
      payload: { top_item_id: 'dig_dental_1' },
      status: 'DISPATCHED',
    },
    {
      externalId: 'trg_recall_ananya',
      kind: 'recall_due',
      scope: 'customer',
      merchantExternalId: 'merch_smilecraft_01',
      customerExternalId: 'cust_ananya_01',
      urgency: 4,
      suppressionKey: 'demo_recall_ananya_202612',
      payload: {
        service_due: '6_month_dental_checkup',
        available_slots: [{ label: 'Thu 5:30 PM' }, { label: 'Sat 11:00 AM' }],
      },
      status: 'PENDING',
    },
    {
      externalId: 'trg_gbp_tandoor',
      kind: 'gbp_unverified',
      scope: 'merchant',
      merchantExternalId: 'merch_tandoor_02',
      urgency: 4,
      suppressionKey: 'demo_gbp_tandoor',
      payload: { estimated_uplift_pct: 0.3 },
      status: 'PENDING',
    },
    {
      externalId: 'trg_supply_careplus',
      kind: 'supply_alert',
      scope: 'merchant',
      merchantExternalId: 'merch_careplus_03',
      urgency: 5,
      suppressionKey: 'demo_supply_metformin_b42',
      payload: { molecule: 'Metformin 500mg SR', affected_batches: ['B42-19', 'B42-22'], manufacturer: 'SunCare Labs' },
      status: 'PENDING',
    },
    {
      externalId: 'trg_winback_aura',
      kind: 'winback_eligible',
      scope: 'merchant',
      merchantExternalId: 'merch_aurasalon_04',
      urgency: 3,
      suppressionKey: 'demo_winback_aura_01',
      payload: { days_since_expiry: 9, perf_dip_pct: -0.18 },
      status: 'PENDING',
    },
  ];

  for (const trg of triggers) {
    await prisma.trigger.upsert({
      where: { externalId: trg.externalId },
      update: {},
      create: {
        ...trg,
        version: 1,
        rawPayload: trg,
        isDemo: true,
      },
    });
  }

  const existingConv = await prisma.conversation.findUnique({
    where: { conversationId: 'conv_demo_smilecraft_01' },
  });

  if (!existingConv) {
    await prisma.conversation.create({
      data: {
        conversationId: 'conv_demo_smilecraft_01',
        merchantExternalId: 'merch_smilecraft_01',
        triggerExternalId: 'trg_research_smilecraft',
        categorySlug: 'dentists',
        triggerKind: 'research_digest',
        isActive: true,
        status: 'ACTIVE',
        turnNumber: 2,
        lastIntent: 'commit',
        isDemo: true,
        messages: {
          create: [
            {
              senderRole: 'assistant',
              sendAs: 'vera',
              body: 'Dr. Aarav, JIDA Clinical Review — Early Enamel Remineralization in Urban Adult Cohorts (1,420-participant study). Relevant to your patient cohort. Want me to summarize + draft a patient-ed note you can share?',
              cta: 'open_ended',
              action: 'send',
              rationale: 'Surfaced JIDA study digest with high clinical specificity.',
              usedFallback: true,
              turnNumber: 1,
            },
            {
              senderRole: 'merchant',
              body: "Yes, let's do it — send me the draft",
              detectedIntent: 'commit',
              turnNumber: 2,
            },
            {
              senderRole: 'assistant',
              sendAs: 'vera',
              body: 'Pulling the abstract now and drafting a patient-ed note you can share. Give me 60 seconds.',
              cta: 'none',
              action: 'send',
              rationale: 'Merchant committed — switched immediately to action mode.',
              usedFallback: true,
              turnNumber: 2,
            },
          ],
        },
      },
    });
  }

  const existingLogs = await prisma.aiExecutionLog.count({ where: { isDemo: true } });
  if (existingLogs === 0) {
    const now = Date.now();
    await prisma.aiExecutionLog.createMany({
      data: [
        {
          operation: 'compose',
          provider: 'gemini',
          model: 'gemini-2.0-flash',
          promptKey: 'compose_message',
          promptVersion: 1,
          triggerKind: 'research_digest',
          merchantExternalId: 'merch_smilecraft_01',
          conversationId: 'conv_demo_smilecraft_01',
          status: 'SUCCESS',
          latencyMs: 642,
          inputTokens: 485,
          outputTokens: 118,
          finalOutput: {
            body: 'Dr. Aarav, JIDA Clinical Review highlights early enamel remineralization across 1,420 urban adults. Want a 3-line patient WhatsApp draft?',
            cta: 'binary_yes_no',
            send_as: 'vera',
          },
          isDemo: true,
          createdAt: new Date(now - 3600 * 1000 * 5),
        },
        {
          operation: 'action_reply',
          provider: 'gemini',
          model: 'gemini-2.0-flash',
          promptKey: 'action_reply',
          promptVersion: 1,
          triggerKind: 'research_digest',
          merchantExternalId: 'merch_smilecraft_01',
          conversationId: 'conv_demo_smilecraft_01',
          status: 'FALLBACK',
          fallbackReason: 'LLM API key not configured — deterministic fallback used',
          latencyMs: 3,
          finalOutput: {
            body: 'Pulling the abstract now and drafting a patient-ed note you can share. Give me 60 seconds.',
            cta: 'none',
          },
          isDemo: true,
          createdAt: new Date(now - 3600 * 1000 * 2),
        },
        {
          operation: 'compose',
          provider: 'gemini',
          model: 'gemini-2.0-flash',
          promptKey: 'compose_message',
          promptVersion: 1,
          triggerKind: 'gbp_unverified',
          merchantExternalId: 'merch_tandoor_02',
          status: 'REPAIRED',
          validationErrors: ['Normalized invalid cta to binary_yes_no'],
          latencyMs: 815,
          inputTokens: 440,
          outputTokens: 96,
          finalOutput: {
            body: "Rohan, Tandoor Junction Bistro's profile is still unverified — verified listings see ~30% more visibility (~2,673 extra monthly views). Want a 5-minute walkthrough?",
            cta: 'binary_yes_no',
            send_as: 'vera',
          },
          isDemo: true,
          createdAt: new Date(now - 3600 * 1000),
        },
      ],
    });
  }
}

async function main() {
  await seedUsersAndDefaults();
  await seedDemoDataset();
  console.log('Seed completed: default users, prompts, settings, and demo dataset ready.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
