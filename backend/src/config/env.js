import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),
  HOST: z.string().default('0.0.0.0'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.string().default('info'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16, 'JWT_ACCESS_SECRET must be at least 16 characters')
    .default('veraai_dev_access_secret_change_in_prod'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16, 'JWT_REFRESH_SECRET must be at least 16 characters')
    .default('veraai_dev_refresh_secret_change_in_prod'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  SETTINGS_ENCRYPTION_KEY: z.string().optional().default(''),

  LLM_PROVIDER: z.enum(['gemini', 'openai', 'anthropic', 'deepseek', 'groq']).default('gemini'),
  LLM_API_KEY: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
  OPENAI_API_KEY: z.string().optional().default(''),
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  DEEPSEEK_API_KEY: z.string().optional().default(''),
  GROQ_API_KEY: z.string().optional().default(''),
  LLM_MODEL: z.string().optional().default(''),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  LLM_TEMPERATURE: z.coerce.number().min(0).max(2).default(0),

  CHALLENGE_API_KEY: z.string().optional().default(''),
  TEAM_NAME: z.string().default('VeraAI Team'),
  TEAM_MEMBERS: z.string().default('Developer'),
  CONTACT_EMAIL: z.string().default('contact@example.com'),
  APP_VERSION: z.string().default('2.0.0'),
  MODEL_NAME: z.string().default('gemini-2.0-flash'),
  SUBMITTED_AT: z.string().default(() => new Date().toISOString()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export function resolveProviderApiKey(provider = env.LLM_PROVIDER) {
  const map = {
    gemini: env.GEMINI_API_KEY || env.LLM_API_KEY,
    openai: env.OPENAI_API_KEY || env.LLM_API_KEY,
    anthropic: env.ANTHROPIC_API_KEY || env.LLM_API_KEY,
    deepseek: env.DEEPSEEK_API_KEY || env.LLM_API_KEY,
    groq: env.GROQ_API_KEY || env.LLM_API_KEY,
  };
  return (map[provider] || '').trim();
}
