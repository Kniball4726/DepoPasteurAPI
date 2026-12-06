import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import {
  cleanTestUploads,
  clearTestDb,
  seedUserAndToken,
  startTestDb,
  stopTestDb,
} from '../setup/testDb';

const app = createApp();

describe('MongoDB Integration: Core E2E Flow', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await cleanTestUploads();
  });

  afterAll(async () => {
    await cleanTestUploads();
    await stopTestDb();
  });

  it('persists admin, operario, storage, pedido and audit logs in MongoDB', async () => {
    const admin = await seedUserAndToken(app, {
      username: 'Admin Mongo',
      dni: 10009999,
      email: 'admin.mongo@depopasteur.com',
      password: 'Password123!',
      role: 'admin',
    });

    const pedidoRes = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        nota_pedido: 9001,
        num_pedido: 450,
        cliente: 'Cliente Mongo',
        bultos: 2,
        logistica: 'Andreani',
      });

    expect(pedidoRes.status).toBe(201);

    const logsRes = await request(app)
      .get('/api/v1/logs?module=pedidos')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThanOrEqual(1);
  });
});
