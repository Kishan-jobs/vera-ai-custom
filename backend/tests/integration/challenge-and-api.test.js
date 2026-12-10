import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDemoDataset, seedUsersAndDefaults } from '../../prisma/seed.js';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';

const app = createApp();

describe('Magicpin Challenge Contracts & Platform API Integration', () => {
  beforeAll(async () => {
    await seedUsersAndDefaults();
  });

  afterAll(async () => {
    await seedUsersAndDefaults();
    await seedDemoDataset();
    await prisma.$disconnect();
  });

  describe('Challenge /v1/* Endpoints', () => {
    it('supports teardown -> healthz -> metadata -> context versioning -> tick -> reply', async () => {
      const td = await request(app).post('/v1/teardown');
      expect(td.status).toBe(200);
      expect(td.body.status).toBe('wiped');

      const hz = await request(app).get('/v1/healthz');
      expect(hz.status).toBe(200);
      expect(hz.body.status).toBe('ok');
      expect(hz.body.contexts_loaded).toEqual({
        category: 0,
        merchant: 0,
        customer: 0,
        trigger: 0,
      });

      const meta = await request(app).get('/v1/metadata');
      expect(meta.status).toBe(200);
      expect(meta.body).toHaveProperty('team_name');
      expect(meta.body).toHaveProperty('model');

      // Invalid scope -> 400
      const badScope = await request(app).post('/v1/context').send({
        scope: 'invalid_scope',
        context_id: 'x',
        version: 1,
        payload: {},
      });
      expect(badScope.status).toBe(400);
      expect(badScope.body.reason).toBe('invalid_scope');

      // Push category v2
      const catV2 = await request(app).post('/v1/context').send({
        scope: 'category',
        context_id: 'dentists',
        version: 2,
        payload: {
          slug: 'dentists',
          voice: { tone: 'peer_clinical', vocab_taboo: ['cheap'] },
          offer_catalog: [{ title: 'Scaling ₹799' }],
        },
      });
      expect(catV2.status).toBe(200);
      expect(catV2.body.accepted).toBe(true);

      // Idempotent v2
      const catV2Again = await request(app).post('/v1/context').send({
        scope: 'category',
        context_id: 'dentists',
        version: 2,
        payload: { slug: 'dentists' },
      });
      expect(catV2Again.status).toBe(200);
      expect(catV2Again.body.accepted).toBe(true);

      // Stale v1 -> 409
      const catV1 = await request(app).post('/v1/context').send({
        scope: 'category',
        context_id: 'dentists',
        version: 1,
        payload: { slug: 'dentists' },
      });
      expect(catV1.status).toBe(409);
      expect(catV1.body.reason).toBe('stale_version');
      expect(catV1.body.current_version).toBe(2);

      // Push merchant + two triggers for same merchant (test priority + 1-per-merchant + dedup)
      await request(app).post('/v1/context').send({
        scope: 'merchant',
        context_id: 'm_test_1',
        version: 1,
        payload: {
          category_slug: 'dentists',
          identity: { name: 'BrightSmile', owner_first_name: 'Dr. Roy', languages: ['en'] },
          offers: [{ title: 'Scaling ₹799', status: 'active' }],
        },
      });

      await request(app).post('/v1/context').send({
        scope: 'trigger',
        context_id: 'trg_low',
        version: 1,
        payload: {
          kind: 'curious_ask_due',
          merchant_id: 'm_test_1',
          urgency: 1,
          suppression_key: 'sup_low',
          payload: {},
        },
      });

      await request(app).post('/v1/context').send({
        scope: 'trigger',
        context_id: 'trg_high',
        version: 1,
        payload: {
          kind: 'perf_dip',
          merchant_id: 'm_test_1',
          urgency: 4,
          suppression_key: 'sup_high',
          payload: { metric: 'calls', delta_pct: -0.25, window: '7d' },
        },
      });

      const tick1 = await request(app).post('/v1/tick').send({
        now: new Date().toISOString(),
        available_triggers: ['trg_low', 'trg_high'],
      });
      expect(tick1.status).toBe(200);
      expect(tick1.body.actions.length).toBe(1);
      expect(tick1.body.actions[0].trigger_id).toBe('trg_high');
      const convId = tick1.body.actions[0].conversation_id;

      // Second tick with only trg_high should return 0 actions due to suppression_key
      const tick2 = await request(app).post('/v1/tick').send({
        now: new Date().toISOString(),
        available_triggers: ['trg_high'],
      });
      expect(tick2.body.actions.length).toBe(0);

      // Reply flow: auto-reply 3 times -> send, wait, end
      const ar1 = await request(app).post('/v1/reply').send({
        conversation_id: convId,
        merchant_id: 'm_test_1',
        message: 'Thank you for contacting BrightSmile. Our team will respond shortly.',
        turn_number: 1,
      });
      expect(ar1.body.action).toBe('send');

      const ar2 = await request(app).post('/v1/reply').send({
        conversation_id: convId,
        merchant_id: 'm_test_1',
        message: 'Thank you for contacting BrightSmile. Our team will respond shortly.',
        turn_number: 2,
      });
      expect(ar2.body.action).toBe('wait');
      expect(ar2.body.wait_seconds).toBe(86400);

      const ar3 = await request(app).post('/v1/reply').send({
        conversation_id: convId,
        merchant_id: 'm_test_1',
        message: 'Thank you for contacting BrightSmile. Our team will respond shortly.',
        turn_number: 3,
      });
      expect(ar3.body.action).toBe('end');
    });
  });

  describe('Platform JWT Auth, RBAC & Dashboard APIs', () => {
    it('authenticates Admin and Operator, enforces RBAC, and serves dashboard APIs', async () => {
      const adminLogin = await request(app).post('/api/v1/auth/login').send({
        email: process.env.SEED_ADMIN_EMAIL || 'admin@veraai.local',
        password: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!',
      });
      expect(adminLogin.status).toBe(200);
      expect(adminLogin.body.accessToken).toBeTruthy();
      const adminToken = adminLogin.body.accessToken;

      const operatorLogin = await request(app).post('/api/v1/auth/login').send({
        email: 'operator@veraai.local',
        password: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!',
      });
      expect(operatorLogin.status).toBe(200);
      const operatorToken = operatorLogin.body.accessToken;

      // Operator cannot list users (403)
      const opUsers = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${operatorToken}`);
      expect(opUsers.status).toBe(403);

      // Admin can list users (200)
      const admUsers = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(admUsers.status).toBe(200);
      expect(admUsers.body.items.length).toBeGreaterThanOrEqual(3);

      // Create live merchant & trigger, run tick from dashboard API
      const createMerchant = await request(app)
        .post('/api/v1/merchants')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          externalId: 'merch_api_test_99',
          name: 'Apex Wellness Clinic',
          ownerFirstName: 'Dr. Kavita',
          categorySlug: 'dentists',
          city: 'Pune',
          verified: true,
        });
      expect(createMerchant.status).toBe(201);

      const createTrigger = await request(app)
        .post('/api/v1/triggers')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          externalId: 'trg_api_test_99',
          kind: 'perf_spike',
          merchantExternalId: 'merch_api_test_99',
          urgency: 4,
          payload: { metric: 'views', delta_pct: 0.35, window: '7d' },
        });
      expect(createTrigger.status).toBe(201);

      const runTick = await request(app)
        .post('/api/v1/triggers/tick')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ triggerIds: ['trg_api_test_99'] });
      expect(runTick.status).toBe(200);
      expect(runTick.body.actions.length).toBe(1);

      const overview = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(overview.status).toBe(200);
      expect(overview.body.kpis.merchants).toBeGreaterThanOrEqual(1);

      const logs = await request(app)
        .get('/api/v1/ai-monitoring/logs')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(logs.status).toBe(200);
      expect(logs.body.items.length).toBeGreaterThanOrEqual(1);
    });
  });
});
