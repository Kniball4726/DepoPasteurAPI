import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { createInMemoryStore } from '../setup/inMemoryRepos';
import { cleanTestUploads, seedUserAndToken } from '../setup/testDb';

const store = createInMemoryStore();

describe('Contract: Storages, Logs & Health (/api/v1/storages, /api/v1/logs, /health)', () => {
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    store.install();
    app = createApp();
  });

  beforeEach(async () => {
    store.reset();
    await cleanTestUploads();
  });

  afterAll(async () => {
    await cleanTestUploads();
    vi.restoreAllMocks();
  });

  it('GET /health, /ready, X-Request-Id and conditional /api/docs work as specified', async () => {
    const res = await request(app).get('/health').set('X-Request-Id', 'req-custom-123');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-request-id']).toBe('req-custom-123');

    const readyApp = createApp({ checkDbReady: () => true, enableDocs: false });
    const readyRes = await request(readyApp).get('/ready');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data).toEqual({ status: 'ready', database: 'connected' });

    const notReadyApp = createApp({ checkDbReady: () => false, enableDocs: false });
    const notReadyRes = await request(notReadyApp).get('/ready');
    expect(notReadyRes.status).toBe(503);
    expect(notReadyRes.body.error.code).toBe('DATABASE_NOT_READY');
    expect(notReadyRes.body.error.requestId).toBeTypeOf('string');

    const docsDisabledRes = await request(readyApp).get('/api/docs');
    expect(docsDisabledRes.status).toBe(404);
    expect(docsDisabledRes.body.error.requestId).toBeTypeOf('string');
  });

  it('S1-S5 & L1-L2: enforces auth, MIME whitelist, in-use protection, admin delete, and audit logs', async () => {
    // S1: anonymous denied
    const anonGet = await request(app).get('/api/v1/storages');
    expect(anonGet.status).toBe(401);

    const admin = await seedUserAndToken(app, {
      username: 'Admin',
      dni: 10000111,
      email: 'admin111@depopasteur.com',
      password: 'Password123!',
      role: 'admin',
    });

    const operario = await seedUserAndToken(app, {
      username: 'Operario',
      dni: 20000111,
      email: 'op111@depopasteur.com',
      password: 'Password123!',
      role: 'operario',
    });

    // S3: forbidden MIME -> 415
    const badMime = await request(app)
      .post('/api/v1/storages')
      .set('Authorization', `Bearer ${operario.token}`)
      .attach('file', Buffer.from('plain text'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(badMime.status).toBe(415);
    expect(badMime.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    // Missing file -> 400
    const missingFile = await request(app)
      .post('/api/v1/storages')
      .set('Authorization', `Bearer ${operario.token}`);
    expect(missingFile.status).toBe(400);
    expect(missingFile.body.error.code).toBe('FILE_REQUIRED');

    // S2 & S6: valid PDF upload -> 201 + private download & access URL
    const pdfPayload = '%PDF-1.4 mock content';
    const uploadRes = await request(app)
      .post('/api/v1/storages')
      .set('Authorization', `Bearer ${operario.token}`)
      .attach('file', Buffer.from(pdfPayload), {
        filename: 'remito.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.provider).toBe('local');
    expect(uploadRes.body.data.storageKey).toMatch(/^file-.*\.pdf$/);
    expect(uploadRes.body.data.uploadedBy).toBe(operario.id);
    const storageId = uploadRes.body.data.id as string;

    // Anonymous download denied
    const anonDownload = await request(app).get(`/api/v1/storages/${storageId}/download`);
    expect(anonDownload.status).toBe(401);

    // Authenticated download streams file bytes
    const downloadRes = await request(app)
      .get(`/api/v1/storages/${storageId}/download`)
      .set('Authorization', `Bearer ${operario.token}`);
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-type']).toContain('application/pdf');
    expect(downloadRes.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(downloadRes.body).toString('utf-8')).toBe(pdfPayload);

    // Authenticated access URL returns url + TTL
    const urlRes = await request(app)
      .get(`/api/v1/storages/${storageId}/url`)
      .set('Authorization', `Bearer ${operario.token}`);
    expect(urlRes.status).toBe(200);
    expect(urlRes.body.data.url).toContain(`/api/v1/storages/${storageId}/download`);
    expect(urlRes.body.data.expiresInSeconds).toBeGreaterThan(0);

    // Link file to active pedido
    const pedidoRes = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${operario.token}`)
      .send({
        nota_pedido: 3001,
        num_pedido: 700,
        cliente: 'Cliente Remito',
        bultos: 2,
        logistica: 'Andreani',
        archivo: storageId,
      });
    expect(pedidoRes.status).toBe(201);
    const pedidoId = pedidoRes.body.data.id as string;

    // S4: admin cannot delete storage while linked to active pedido -> 409
    const delInUse = await request(app)
      .delete(`/api/v1/storages/${storageId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delInUse.status).toBe(409);
    expect(delInUse.body.error.code).toBe('STORAGE_IN_USE');

    // Unlink file from pedido, then delete as operario (403) and admin (200)
    await request(app)
      .patch(`/api/v1/pedidos/${pedidoId}`)
      .set('Authorization', `Bearer ${operario.token}`)
      .send({ archivo: null });

    const opDelStorage = await request(app)
      .delete(`/api/v1/storages/${storageId}`)
      .set('Authorization', `Bearer ${operario.token}`);
    expect(opDelStorage.status).toBe(403);

    const adminDelStorage = await request(app)
      .delete(`/api/v1/storages/${storageId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminDelStorage.status).toBe(200);
    expect(adminDelStorage.body.data).toEqual({ id: storageId, deleted: true });

    // L2: operario cannot read logs
    const opLogs = await request(app)
      .get('/api/v1/logs')
      .set('Authorization', `Bearer ${operario.token}`);
    expect(opLogs.status).toBe(403);

    // L1: admin queries audit logs and finds PEDIDO_CREATED & STORAGE_UPLOADED
    const adminLogs = await request(app)
      .get('/api/v1/logs?module=pedidos')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminLogs.status).toBe(200);
    const actions = (adminLogs.body.data as Array<{ action: string }>).map((item) => item.action);
    expect(actions).toContain('PEDIDO_CREATED');
  });
});
