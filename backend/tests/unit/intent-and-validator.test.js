import { describe, expect, it } from 'vitest';
import { composeFallback, TRIGGER_KIND_TEMPLATES } from '../../src/ai/fallback/index.js';
import { classifyIntent, isAutoReply } from '../../src/ai/intent.classifier.js';
import {
  extractJsonFromText,
  validateAndRepairComposeOutput,
} from '../../src/ai/output.validator.js';

describe('Intent Classifier & Auto-Reply Detection', () => {
  it('detects WhatsApp Business auto-replies in English and Hinglish', () => {
    expect(isAutoReply('Thank you for contacting SmileCraft Dental. Our team will respond shortly.')).toBe(true);
    expect(isAutoReply('Aapki jaankari ke liye shukriya, team tak pahuncha diya hai')).toBe(true);
    expect(isAutoReply('Yes please send the draft')).toBe(false);
  });

  it('classifies hostile, commit, question, wait, no, and yes accurately', () => {
    expect(classifyIntent('Stop bothering me with spam')).toBe('hostile');
    expect(classifyIntent("ok let's do it")).toBe('commit');
    expect(classifyIntent('go ahead')).toBe('commit');
    expect(classifyIntent("what's next?")).toBe('commit');
    expect(classifyIntent('how do I start with this?')).toBe('question');
    expect(classifyIntent('what is the pricing?')).toBe('question');
    expect(classifyIntent('give me some time, will reply later')).toBe('wait');
    expect(classifyIntent('not interested')).toBe('no');
    expect(classifyIntent('haan ji')).toBe('yes');
  });
});

describe('Output Validator & Repair Guardrails', () => {
  const category = {
    slug: 'dentists',
    voice: { tone: 'peer_clinical', vocab_taboo: ['cheap', 'guaranteed'] },
  };
  const trigger = { kind: 'perf_dip', suppression_key: 'sup_1' };

  it('extracts JSON from markdown code fences', () => {
    const raw = '```json\n{"body":"Hello Dr. Rao, calls dipped 15% this week.","cta":"binary_yes_no","send_as":"vera","suppression_key":"sup_1","rationale":"Alert"}\n```';
    const parsed = extractJsonFromText(raw);
    expect(parsed.cta).toBe('binary_yes_no');
  });

  it('repairs invalid CTA and strips URLs', () => {
    const raw = {
      body: 'Dr. Rao, check your stats at https://evil.example.com — calls dipped 20% this week.',
      cta: 'invalid_cta',
      send_as: 'vera',
      suppression_key: '',
      rationale: 'Dip alert',
    };
    const res = validateAndRepairComposeOutput(raw, trigger, category, null);
    expect(res.ok).toBe(true);
    expect(res.repaired).toBe(true);
    expect(res.data.body).not.toContain('https://');
    expect(res.data.cta).toBe('open_ended');
    expect(res.data.suppression_key).toBe('sup_1');
  });

  it('strictly rejects taboo words even when repairable issues are present', () => {
    const raw = {
      body: 'Dr. Rao, try this cheap scaling offer https://example.com today!',
      cta: 'invalid_cta',
      send_as: 'vera',
      suppression_key: 'sup_1',
      rationale: 'Test',
    };
    const res = validateAndRepairComposeOutput(raw, trigger, category, null);
    expect(res.ok).toBe(false);
    expect(res.errors.join(' ')).toContain('cheap');
  });
});

describe('Deterministic Fallback Composer (All 26 Trigger Kinds)', () => {
  const category = {
    slug: 'dentists',
    digest: [{ id: 'd1', title: 'Enamel Study', source: 'JIDA', trial_n: 500, date: '2026-12-15T10:00:00Z' }],
  };
  const merchant = {
    identity: { name: 'Smile Studio', owner_first_name: 'Dr. Aarav', languages: ['en'] },
    offers: [{ title: 'Scaling ₹799', status: 'active' }],
    performance: { views: 2000 },
    customer_aggregate: { chronic_rx_count: 15, total_active_members: 120 },
  };
  const customer = {
    identity: { name: 'Ananya', language_pref: 'english' },
  };

  it('produces valid non-empty responses for every registered trigger kind', () => {
    const kinds = Object.keys(TRIGGER_KIND_TEMPLATES);
    expect(kinds.length).toBe(26);

    for (const kind of kinds) {
      const result = composeFallback(
        category,
        merchant,
        {
          id: `t_${kind}`,
          kind,
          suppression_key: `sup_${kind}`,
          payload: {
            top_item_id: 'd1',
            digest_item_id: 'd1',
            metric: 'calls',
            delta_pct: -0.2,
            value_now: 98,
            milestone_value: 100,
            days_remaining: 5,
            service_due: 'cleaning',
            available_slots: [{ label: '10 AM' }, { label: '4 PM' }],
            molecule_list: ['Metformin'],
            affected_batches: ['B1'],
          },
        },
        customer,
      );
      expect(result.body.length).toBeGreaterThan(10);
      expect(result.suppression_key).toBe(`sup_${kind}`);
      expect(['vera', 'merchant_on_behalf']).toContain(result.send_as);
    }
  });
});
