import fs from 'node:fs/promises';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Express } from 'express';
import request from 'supertest';
import { usersRepository } from '../../src/modules/users/users.repository';
import { env } from '../../src/shared/config/env';
import { hashPassword } from '../../src/shared/security/password';
import { UserRole } from '../../src/shared/types/express';

let mongoServer: MongoMemoryServer | null = null;

export async function startTestDb(): Promise<void> {
  if (process.env.TEST_DB_URI_MONGO) {
    await mongoose.connect(process.env.TEST_DB_URI_MONGO);
    return;
  }
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}

export async function clearTestDb(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const collection of Object.values(collections)) {
    await collection.deleteMany({});
  }
}

export async function stopTestDb(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export async function cleanTestUploads(): Promise<void> {
  const uploadDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
  try {
    const entries = await fs.readdir(uploadDir);
    await Promise.all(
      entries.map((entry) => fs.rm(path.join(uploadDir, entry), { force: true })),
    );
  } catch {
    // Directory may not exist yet
  }
}

export interface SeedAccountInput {
  username: string;
  dni: number;
  email: string;
  password: string;
  role: UserRole;
}

export async function seedUserAndToken(
  app: Express,
  input: SeedAccountInput,
): Promise<{ id: string; token: string; email: string; role: UserRole }> {
  const passwordHash = await hashPassword(input.password);
  const created = await usersRepository.create({
    username: input.username,
    dni: input.dni,
    email: input.email,
    password: passwordHash,
    role: input.role,
  });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: input.email, password: input.password });

  if (loginRes.status !== 200) {
    throw new Error(`No se pudo autenticar usuario de prueba: ${JSON.stringify(loginRes.body)}`);
  }

  return {
    id: created.id,
    token: loginRes.body.data.token as string,
    email: created.email,
    role: created.role,
  };
}
