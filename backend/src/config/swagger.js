import { env } from './env.js';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'VeraAI Platform API',
    version: env.APP_VERSION,
    description:
      'REST API for the VeraAI Merchant Communication Platform plus Magicpin Challenge Compatibility Endpoints (/v1/*).',
  },
  servers: [{ url: `http://localhost:${env.PORT}`, description: 'Local Development' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/v1/healthz': {
      get: {
        tags: ['Challenge Compatibility'],
        summary: 'Liveness probe and loaded context counts',
        responses: { 200: { description: 'OK' } },
      },
    },
    '/v1/metadata': {
      get: {
        tags: ['Challenge Compatibility'],
        summary: 'Bot & model metadata',
        responses: { 200: { description: 'OK' } },
      },
    },
    '/v1/context': {
      post: {
        tags: ['Challenge Compatibility'],
        summary: 'Push versioned context (category, merchant, customer, trigger)',
        responses: {
          200: { description: 'Accepted or idempotent re-push' },
          400: { description: 'Invalid scope' },
          409: { description: 'Stale version' },
        },
      },
    },
    '/v1/tick': {
      post: {
        tags: ['Challenge Compatibility'],
        summary: 'Process available triggers and compose proactive actions',
        responses: { 200: { description: 'List of composed actions' } },
      },
    },
    '/v1/reply': {
      post: {
        tags: ['Challenge Compatibility'],
        summary: 'Handle merchant/customer reply with intent and auto-reply routing',
        responses: { 200: { description: 'send | wait | end action' } },
      },
    },
    '/v1/teardown': {
      post: {
        tags: ['Challenge Compatibility'],
        summary: 'Wipe runtime context/conversation/suppression state',
        responses: { 200: { description: 'State cleared' } },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user and issue JWT access/refresh tokens',
        responses: { 200: { description: 'Authenticated' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/api/v1/analytics/overview': {
      get: {
        tags: ['Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Dashboard KPIs and chart series',
        responses: { 200: { description: 'Overview metrics' } },
      },
    },
    '/api/v1/merchants': {
      get: {
        tags: ['Merchants'],
        security: [{ bearerAuth: [] }],
        summary: 'List merchants with search and category/source filters',
        responses: { 200: { description: 'Merchant list' } },
      },
      post: {
        tags: ['Merchants'],
        security: [{ bearerAuth: [] }],
        summary: 'Create a live merchant record',
        responses: { 201: { description: 'Created' } },
      },
    },
    '/api/v1/triggers/tick': {
      post: {
        tags: ['Triggers'],
        security: [{ bearerAuth: [] }],
        summary: 'Manually invoke the tick engine from the dashboard',
        responses: { 200: { description: 'Dispatched actions' } },
      },
    },
    '/api/v1/conversations': {
      get: {
        tags: ['Conversations'],
        security: [{ bearerAuth: [] }],
        summary: 'List conversations',
        responses: { 200: { description: 'Conversations list' } },
      },
    },
    '/api/v1/prompts': {
      get: {
        tags: ['Prompts'],
        security: [{ bearerAuth: [] }],
        summary: 'List versioned prompt templates',
        responses: { 200: { description: 'Prompt templates' } },
      },
    },
    '/api/v1/ai-monitoring/logs': {
      get: {
        tags: ['AI Monitoring'],
        security: [{ bearerAuth: [] }],
        summary: 'AI execution logs, latency, token usage, and fallback reasons',
        responses: { 200: { description: 'Execution logs' } },
      },
    },
    '/api/v1/users': {
      get: {
        tags: ['Users & RBAC'],
        security: [{ bearerAuth: [] }],
        summary: 'List platform users',
        responses: { 200: { description: 'User list' } },
      },
    },
    '/api/v1/settings': {
      get: {
        tags: ['Settings'],
        security: [{ bearerAuth: [] }],
        summary: 'Read system settings',
        responses: { 200: { description: 'Settings list' } },
      },
    },
  },
};
