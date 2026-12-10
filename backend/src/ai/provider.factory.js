import { env, resolveProviderApiKey } from '../config/env.js';
import { decryptSecret } from '../lib/crypto.js';
import { prisma } from '../lib/prisma.js';
import { AnthropicProvider } from './providers/anthropic.provider.js';
import { GeminiProvider } from './providers/gemini.provider.js';
import { OpenAICompatProvider } from './providers/openai-compat.provider.js';

export const SUPPORTED_PROVIDERS = {
  gemini: {
    label: 'Google Gemini',
    defaultModel: 'gemini-2.0-flash',
    models: ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-pro'],
  },
  openai: {
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o'],
  },
  anthropic: {
    label: 'Anthropic Claude',
    defaultModel: 'claude-3-5-haiku-20241022',
    models: ['claude-3-5-haiku-20241022', 'claude-3-5-sonnet-20241022'],
  },
  deepseek: {
    label: 'DeepSeek',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat'],
  },
  groq: {
    label: 'Groq',
    defaultModel: 'llama-3.1-70b-versatile',
    models: ['llama-3.1-70b-versatile', 'llama-3.3-70b-versatile'],
  },
};

export async function getRuntimeAiConfig() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'ai_config' } });
  const stored = (setting?.value && typeof setting.value === 'object') ? setting.value : {};

  const provider = stored.provider || env.LLM_PROVIDER || 'gemini';
  const defaultModel = SUPPORTED_PROVIDERS[provider]?.defaultModel || 'gemini-2.0-flash';
  const model = stored.model || env.LLM_MODEL || defaultModel;
  const temperature = Number(stored.temperature ?? env.LLM_TEMPERATURE ?? 0);
  const timeoutMs = Number(stored.timeoutMs ?? env.LLM_TIMEOUT_MS ?? 20000);
  const fallbackEnabled = stored.fallbackEnabled !== false;
  const enableLlmIntentFallback = Boolean(stored.enableLlmIntentFallback);

  let apiKey = resolveProviderApiKey(provider);
  if (!apiKey && stored.encryptedApiKey) {
    apiKey = decryptSecret(stored.encryptedApiKey);
  }

  return {
    provider,
    model,
    temperature,
    timeoutMs,
    fallbackEnabled,
    enableLlmIntentFallback,
    apiKey,
    hasApiKey: Boolean(apiKey),
  };
}

export function instantiateProvider(providerName, apiKey, model) {
  if (!apiKey) return null;

  switch (providerName) {
    case 'gemini':
      return new GeminiProvider(apiKey, model);
    case 'anthropic':
      return new AnthropicProvider(apiKey, model);
    case 'openai':
    case 'deepseek':
    case 'groq':
      return new OpenAICompatProvider(providerName, apiKey, model);
    default:
      return null;
  }
}
