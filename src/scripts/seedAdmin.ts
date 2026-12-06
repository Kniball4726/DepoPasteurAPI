import dotenv from 'dotenv';
import { z } from 'zod';
import { usersRepository } from '../modules/users/users.repository';
import { env } from '../shared/config/env';
import { connectDatabase, disconnectDatabase } from '../shared/database/mongo';
import { hashPassword } from '../shared/security/password';

dotenv.config();

const seedAdminSchema = z.object({
  SEED_ADMIN_USERNAME: z.string().trim().min(2).max(60),
  SEED_ADMIN_DNI: z.coerce.number().int().min(1),
  SEED_ADMIN_EMAIL: z.string().trim().email().toLowerCase(),
  SEED_ADMIN_PASSWORD: z.string().min(8).max(72),
});

async function seedInitialAdmin(): Promise<void> {
  const parsed = seedAdminSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Variables SEED_ADMIN_* inválidas o faltantes:', parsed.error.flatten().fieldErrors);
    process.exitCode = 1;
    return;
  }

  await connectDatabase(env.DB_URI_MONGO);
  try {
    const existingAdminCount = await usersRepository.countActiveByRole('admin');
    if (existingAdminCount > 0) {
      console.log('Ya existe al menos un administrador activo. Seed omitido.');
      return;
    }

    const { SEED_ADMIN_USERNAME, SEED_ADMIN_DNI, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } =
      parsed.data;

    const exists = await usersRepository.existsActiveByEmailOrDni(SEED_ADMIN_EMAIL, SEED_ADMIN_DNI);
    if (exists) {
      console.error('Ya existe un usuario activo con ese email o DNI.');
      process.exitCode = 1;
      return;
    }

    const passwordHash = await hashPassword(SEED_ADMIN_PASSWORD);
    const admin = await usersRepository.create({
      username: SEED_ADMIN_USERNAME,
      dni: SEED_ADMIN_DNI,
      email: SEED_ADMIN_EMAIL,
      password: passwordHash,
      role: 'admin',
    });

    console.log(`Administrador inicial creado correctamente: ${admin.email} (id: ${admin.id})`);
  } finally {
    await disconnectDatabase();
  }
}

seedInitialAdmin().catch((err: unknown) => {
  console.error('Error al ejecutar seed:admin:', err);
  process.exit(1);
});
