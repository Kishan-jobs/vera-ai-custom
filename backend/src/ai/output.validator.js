import { z } from 'zod';

export const VALID_CTAS = [
  'open_ended',
  'binary_yes_no',
  'binary_confirm_cancel',
  'multi_choice_slot',
  'none',
];

export const VALID_SEND_AS = ['vera', 'merchant_on_behalf'];

export const composeOutputSchema = z.object({
  body: z.string().min(10, 'body must be at least 10 characters'),
  cta: z.enum(VALID_CTAS),
  send_as: z.enum(VALID_SEND_AS),
  suppression_key: z.string(),
  rationale: z.string().min(1),
});

export const actionReplyOutputSchema = z.object({
  body: z.string().min(5),
  cta: z.enum(VALID_CTAS).default('open_ended'),
  rationale: z.string().min(1),
});

export const conversationReplyOutputSchema = z.object({
  action: z.enum(['send', 'wait', 'end']),
  body: z.string().optional(),
  cta: z.enum(VALID_CTAS).optional(),
  wait_seconds: z.number().int().nonnegative().optional(),
  rationale: z.string().min(1),
});

export function extractJsonFromText(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    // continue
  }

  const fenced = trimmed.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (fenced) {
    try {
      return JSON.parse(fenced[1]);
    } catch {
      // continue
    }
  }

  const rawMatch = trimmed.match(/\{[\s\S]*\}/);
  if (rawMatch) {
    try {
      return JSON.parse(rawMatch[0]);
    } catch {
      // continue
    }
  }

  return null;
}

export function findTabooWords(body, category) {
  const taboos = category?.voice?.vocab_taboo ?? category?.vocabTaboo ?? [];
  if (!Array.isArray(taboos) || taboos.length === 0) return [];
  const lower = String(body || '').toLowerCase();
  return taboos.filter((word) => word && lower.includes(String(word).toLowerCase()));
}

export function containsUrl(body) {
  return /https?:\/\//i.test(String(body || ''));
}

export function validateAndRepairComposeOutput(rawObj, trigger, category, customer) {
  const errors = [];
  if (!rawObj || typeof rawObj !== 'object') {
    return { ok: false, repaired: false, errors: ['Output is not a JSON object'], data: null };
  }

  let repaired = false;
  const candidate = { ...rawObj };

  if (typeof candidate.body === 'string' && containsUrl(candidate.body)) {
    errors.push('Removed URL from body');
    candidate.body = candidate.body.replace(/https?:\/\/\S+/gi, '').trim();
    repaired = true;
  }

  if (!VALID_CTAS.includes(candidate.cta)) {
    errors.push(`Normalized invalid cta "${candidate.cta}" to "open_ended"`);
    candidate.cta = 'open_ended';
    repaired = true;
  }

  const expectedSendAs = customer ? 'merchant_on_behalf' : 'vera';
  if (!VALID_SEND_AS.includes(candidate.send_as)) {
    errors.push(`Normalized invalid send_as "${candidate.send_as}" to "${expectedSendAs}"`);
    candidate.send_as = expectedSendAs;
    repaired = true;
  }

  if (!candidate.suppression_key) {
    candidate.suppression_key = trigger?.suppression_key ?? trigger?.suppressionKey ?? '';
    repaired = true;
  }

  if (!candidate.rationale) {
    candidate.rationale = `Composed for ${trigger?.kind || 'trigger'}`;
    repaired = true;
  }

  // Strictly enforce taboo check AFTER repair (fixes Python bypass bug)
  const hitTaboos = findTabooWords(candidate.body, category);
  if (hitTaboos.length > 0) {
    errors.push(`Contains prohibited taboo word(s): ${hitTaboos.join(', ')}`);
    return { ok: false, repaired, errors, data: null };
  }

  const parsed = composeOutputSchema.safeParse(candidate);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join('.')}: ${issue.message}`);
    }
    return { ok: false, repaired, errors, data: null };
  }

  return { ok: true, repaired, errors, data: parsed.data };
}

export function validateReplyOutput(rawObj, schema, category) {
  const errors = [];
  if (!rawObj || typeof rawObj !== 'object') {
    return { ok: false, repaired: false, errors: ['Output is not a JSON object'], data: null };
  }

  let repaired = false;
  const candidate = { ...rawObj };

  if (typeof candidate.body === 'string' && containsUrl(candidate.body)) {
    errors.push('Removed URL from reply body');
    candidate.body = candidate.body.replace(/https?:\/\/\S+/gi, '').trim();
    repaired = true;
  }

  if (candidate.cta && !VALID_CTAS.includes(candidate.cta)) {
    errors.push(`Normalized invalid cta "${candidate.cta}" to "open_ended"`);
    candidate.cta = 'open_ended';
    repaired = true;
  }

  if (candidate.body) {
    const hitTaboos = findTabooWords(candidate.body, category);
    if (hitTaboos.length > 0) {
      errors.push(`Contains prohibited taboo word(s): ${hitTaboos.join(', ')}`);
      return { ok: false, repaired, errors, data: null };
    }
  }

  const parsed = schema.safeParse(candidate);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join('.')}: ${issue.message}`);
    }
    return { ok: false, repaired, errors, data: null };
  }

  return { ok: true, repaired, errors, data: parsed.data };
}
