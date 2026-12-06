import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { createInMemoryStore } from '../setup/inMemoryRepos';
import { seedUserAndToken } from '../setup/testDb';

const store = createInMemoryStore();

describe('Contract: Auth & Users (/api/v1/auth, /api/v1/users)', () => {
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

  it('A1 & A2: login succeeds with clean user DTO and fails with 401 on invalid credentials', async () => {
    await seedUserAndToken(app, {
      username: 'Admin Uno',
      dni: 11111111,
      email: 'admin@depopasteur.com',
      password: 'Password123!',
      role: 'admin',
    });

    const okRes = await request(app).post('/api/v1/auth/login').send({
      email: 'ADMIN@depopasteur.com',
      password: 'Password123!',
    });

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.token).toBeTypeOf('string');
    expect(okRes.body.data.user.username).toBe('Admin Uno');
    expect(okRes.body.data.user).not.toHaveProperty('password');
    expect(okRes.body.data.user).not.toHaveProperty('usernmame');

    const badPass = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@depopasteur.com',
      password: 'WrongPassword1!',
    });
    expect(badPass.status).toBe(401);
    expect(badPass.body.error.code).toBe('INVALID_CREDENTIALS');

    const unknownEmail = await request(app).post('/api/v1/auth/login').send({
      email: 'noexiste@depopasteur.com',
      password: 'Password123!',
    });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('has no public /register route', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      username: 'Intruder',
      dni: 99999999,
      email: 'intruder@example.com',
      password: 'Password123!',
      role: 'admin',
    });
    expect(res.status).toBe(404);
  });

  it('A3, A4, A5: only admin creates users, defaults role to operario, rejects duplicates with 409', async () => {
    const admin = await seedUserAndToken(app, {
      username: 'Admin',
      dni: 10000001,
      email: 'admin@test.com',
      password: 'Password123!',
      role: 'admin',
    });

    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        username: 'Operario Uno',
        dni: 20000001,
        email: 'operario1@test.com',
        password: 'Password123!',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.role).toBe('operario');
    expect(createRes.body.data).not.toHaveProperty('password');

    const dupRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        username: 'Otro',
        dni: 20000001,
        email: 'otro@test.com',
        password: 'Password123!',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('USER_ALREADY_EXISTS');

    const operarioLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'operario1@test.com',
      password: 'Password123!',
    });
    const operarioToken = operarioLogin.body.data.token as string;

    const forbiddenCreate = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${operarioToken}`)
      .send({
        username: 'No permitido',
        dni: 30000001,
        email: 'nopermitido@test.com',
        password: 'Password123!',
      });
    expect(forbiddenCreate.status).toBe(403);
    expect(forbiddenCreate.body.error.code).toBe('FORBIDDEN');
  });

  it('A6, A7, A8, A9: role change, profile security, password change with hash, and soft-delete invalidating JWT', async () => {
    const admin = await seedUserAndToken(app, {
      username: 'Admin Principal',
      dni: 10000010,
      email: 'admin10@test.com',
      password: 'Password123!',
      role: 'admin',
    });

    const operario = await seedUserAndToken(app, {
      username: 'Operario Dos',
      dni: 20000020,
      email: 'operario20@test.com',
      password: 'Password123!',
      role: 'operario',
    });

    // A7: operario cannot escalate role via PATCH /me
    const escalateRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${operario.token}`)
      .send({ username: 'Operario Editado', role: 'admin' });
    expect(escalateRes.status).toBe(400);
    expect(escalateRes.body.error.code).toBe('VALIDATION_ERROR');

    // A8: password change hashes new password and allows login
    const passRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${operario.token}`)
      .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' });
    expect(passRes.status).toBe(200);

    const relogin = await request(app).post('/api/v1/auth/login').send({
      email: 'operario20@test.com',
      password: 'NewPassword456!',
    });
    expect(relogin.status).toBe(200);

    // A6: last admin cannot demote themselves
    const demoteSelf = await request(app)
      .patch(`/api/v1/users/${admin.id}/role`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ role: 'operario' });
    expect(demoteSelf.status).toBe(409);
    expect(demoteSelf.body.error.code).toBe('LAST_ADMIN_PROTECTED');

    // A6: promote operario to admin
    const promoteRes = await request(app)
      .patch(`/api/v1/users/${operario.id}/role`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ role: 'admin' });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.role).toBe('admin');

    // A9: admin cannot delete self
    const selfDel = await request(app)
      .delete(`/api/v1/users/${admin.id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(selfDel.status).toBe(409);
    expect(selfDel.body.error.code).toBe('CANNOT_DELETE_SELF');

    // A9: admin deletes other user -> token stops working
    const delRes = await request(app)
      .delete(`/api/v1/users/${operario.id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data).toEqual({ id: operario.id, deleted: true });

    const deadTokenRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${operario.token}`);
    expect(deadTokenRes.status).toBe(401);
  });

  it('A10: supports account suspension, session revocation by admin, and self logout-all', async () => {
    const admin = await seedUserAndToken(app, {
      username: 'Admin Activo',
      dni: 10000200,
      email: 'admin200@test.com',
      password: 'Password123!',
      role: 'admin',
    });

    const operario = await seedUserAndToken(app, {
      username: 'Operario Activo',
      dni: 20000200,
      email: 'operario200@test.com',
      password: 'Password123!',
      role: 'operario',
    });

    // Admin cannot suspend themselves
    const selfSuspend = await request(app)
      .patch(`/api/v1/users/${admin.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isActive: false });
    expect(selfSuspend.status).toBe(409);
    expect(selfSuspend.body.error.code).toBe('CANNOT_SUSPEND_SELF');

    // Admin suspends operario -> existing token and new login both fail with 401 ACCOUNT_SUSPENDED
    const suspendRes = await request(app)
      .patch(`/api/v1/users/${operario.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isActive: false });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.isActive).toBe(false);

    const blockedReq = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${operario.token}`);
    expect(blockedReq.status).toBe(401);
    expect(blockedReq.body.error.code).toBe('ACCOUNT_SUSPENDED');

    const blockedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'operario200@test.com',
      password: 'Password123!',
    });
    expect(blockedLogin.status).toBe(401);
    expect(blockedLogin.body.error.code).toBe('ACCOUNT_SUSPENDED');

    // Reactivate operario and log in again
    await request(app)
      .patch(`/api/v1/users/${operario.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isActive: true });

    const relogin = await request(app).post('/api/v1/auth/login').send({
      email: 'operario200@test.com',
      password: 'Password123!',
    });
    expect(relogin.status).toBe(200);
    const freshToken = relogin.body.data.token as string;

    // Admin revokes operario sessions -> freshToken immediately becomes TOKEN_REVOKED
    const revokeRes = await request(app)
      .post(`/api/v1/users/${operario.id}/revoke-sessions`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data).toEqual({ id: operario.id, revoked: true });

    const revokedReq = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${freshToken}`);
    expect(revokedReq.status).toBe(401);
    expect(revokedReq.body.error.code).toBe('TOKEN_REVOKED');

    // User logs out all own sessions -> own token becomes TOKEN_REVOKED
    const logoutAllRes = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.data).toEqual({ revoked: true });

    const adminAfterLogout = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminAfterLogout.status).toBe(401);
    expect(adminAfterLogout.body.error.code).toBe('TOKEN_REVOKED');
  });
});
