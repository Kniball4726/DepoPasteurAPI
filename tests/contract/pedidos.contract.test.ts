import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { createInMemoryStore } from '../setup/inMemoryRepos';
import { seedUserAndToken } from '../setup/testDb';

const store = createInMemoryStore();

describe('Contract: Pedidos (/api/v1/pedidos)', () => {
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    store.install();
    app = createApp();
  });

  beforeEach(() => {
    store.reset();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it('P1, P2, P3: creates pedidos with createdBy from JWT, enforces unique nota_pedido only, validates bultos and archivo', async () => {
    const operario = await seedUserAndToken(app, {
      username: 'Operario Deposito',
      dni: 20111222,
      email: 'op@depopasteur.com',
      password: 'Password123!',
      role: 'operario',
    });

    // Empty list returns 200 []
    const emptyRes = await request(app)
      .get('/api/v1/pedidos')
      .set('Authorization', `Bearer ${operario.token}`);
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data).toEqual([]);
    expect(emptyRes.body.meta.total).toBe(0);

    // P1: create valid pedido
    const create1 = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${operario.token}`)
      .send({
        nota_pedido: 1001,
        num_pedido: 500,
        cliente: 'Farmacia Pasteur',
        bultos: 3,
        logistica: 'Andreani',
      });
    expect(create1.status).toBe(201);
    expect(create1.body.data.estado).toBe('pendiente');
    expect(create1.body.data.createdBy).toBe(operario.id);

    // P2: duplicate nota_pedido -> 409
    const dupNota = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${operario.token}`)
      .send({
        nota_pedido: 1001,
        num_pedido: 501,
        cliente: 'Otro Cliente',
        bultos: 1,
        logistica: 'OCA',
      });
    expect(dupNota.status).toBe(409);
    expect(dupNota.body.error.code).toBe('PEDIDO_DUPLICADO');

    // P2: repeated num_pedido with new nota_pedido -> 201
    const sameNumPedido = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${operario.token}`)
      .send({
        nota_pedido: 1002,
        num_pedido: 500,
        cliente: 'Farmacia Pasteur',
        bultos: 2,
        logistica: 'Andreani',
      });
    expect(sameNumPedido.status).toBe(201);

    // P3: bultos = 0 -> 400
    const badBultos = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${operario.token}`)
      .send({
        nota_pedido: 1003,
        num_pedido: 502,
        cliente: 'Cliente X',
        bultos: 0,
        logistica: 'OCA',
      });
    expect(badBultos.status).toBe(400);

    // P3: nonexistent archivo ObjectId -> 404
    const badArchivo = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${operario.token}`)
      .send({
        nota_pedido: 1004,
        num_pedido: 503,
        cliente: 'Cliente Y',
        bultos: 2,
        logistica: 'OCA',
        archivo: '507f1f77bcf86cd799439011',
      });
    expect(badArchivo.status).toBe(404);
    expect(badArchivo.body.error.code).toBe('STORAGE_NOT_FOUND');
  });

  it('P4, P5, P6, P7: operario lists/edits all pedidos, state transitions enforced, only admin deletes, no cache leak', async () => {
    const admin = await seedUserAndToken(app, {
      username: 'Admin',
      dni: 10000099,
      email: 'admin99@depopasteur.com',
      password: 'Password123!',
      role: 'admin',
    });

    const operario = await seedUserAndToken(app, {
      username: 'Operario',
      dni: 20000099,
      email: 'op99@depopasteur.com',
      password: 'Password123!',
      role: 'operario',
    });

    const created = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        nota_pedido: 2001,
        num_pedido: 900,
        cliente: 'Suplementos Norte',
        bultos: 4,
        logistica: 'Correo Argentino',
      });
    expect(created.status).toBe(201);
    const pedidoId = created.body.data.id as string;

    // P4: operario lists and edits pedido created by admin
    const listRes = await request(app)
      .get('/api/v1/pedidos?cliente=norte&estado=pendiente')
      .set('Authorization', `Bearer ${operario.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    // P7: immediate unauthenticated request must return 401 (no cache leak)
    const anonRes = await request(app).get('/api/v1/pedidos');
    expect(anonRes.status).toBe(401);

    const step1 = await request(app)
      .patch(`/api/v1/pedidos/${pedidoId}`)
      .set('Authorization', `Bearer ${operario.token}`)
      .send({ estado: 'en_preparacion', nota: 'En armado' });
    expect(step1.status).toBe(200);
    expect(step1.body.data.estado).toBe('en_preparacion');
    expect(step1.body.data.updatedBy).toBe(operario.id);

    await request(app)
      .patch(`/api/v1/pedidos/${pedidoId}`)
      .set('Authorization', `Bearer ${operario.token}`)
      .send({ estado: 'despachado' });

    const delivered = await request(app)
      .patch(`/api/v1/pedidos/${pedidoId}`)
      .set('Authorization', `Bearer ${operario.token}`)
      .send({ estado: 'entregado' });
    expect(delivered.status).toBe(200);

    // P5: terminal state transition -> 422
    const invalidTransition = await request(app)
      .patch(`/api/v1/pedidos/${pedidoId}`)
      .set('Authorization', `Bearer ${operario.token}`)
      .send({ estado: 'cancelado' });
    expect(invalidTransition.status).toBe(422);
    expect(invalidTransition.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // P6: operario cannot delete
    const opDel = await request(app)
      .delete(`/api/v1/pedidos/${pedidoId}`)
      .set('Authorization', `Bearer ${operario.token}`);
    expect(opDel.status).toBe(403);

    // P6: admin soft-deletes
    const adminDel = await request(app)
      .delete(`/api/v1/pedidos/${pedidoId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminDel.status).toBe(200);
    expect(adminDel.body.data).toEqual({ id: pedidoId, deleted: true });

    // Deleting again returns 404
    const delAgain = await request(app)
      .delete(`/api/v1/pedidos/${pedidoId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delAgain.status).toBe(404);
  });
});
