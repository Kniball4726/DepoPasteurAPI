import crypto from 'node:crypto';
import { vi } from 'vitest';
import {
  AuditLogDto,
  CreateLogInput,
  LogFilter,
  logsRepository,
} from '../../src/modules/logs/logs.repository';
import {
  CreatePedidoRecord,
  PedidoDto,
  pedidosRepository,
  UpdatePedidoRecord,
} from '../../src/modules/pedidos/pedidos.repository';
import { ListPedidosQuery } from '../../src/modules/pedidos/pedidos.schema';
import {
  CreateStorageRecord,
  StorageDto,
  storagesRepository,
} from '../../src/modules/storages/storages.repository';
import { DEFAULT_USER_AVATAR } from '../../src/modules/users/user.model';
import {
  CreateUserRecord,
  UserAuthRecord,
  UserDto,
  usersRepository,
  UserWithPassword,
} from '../../src/modules/users/users.repository';
import { UserRole } from '../../src/shared/types/express';

interface StoredUser extends UserWithPassword {
  deletedAt: Date | null;
}

interface StoredPedido extends PedidoDto {
  deletedAt: Date | null;
}

interface StoredStorage extends StorageDto {
  deletedAt: Date | null;
}

function newObjectId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function stripSensitive(user: StoredUser): UserDto {
  const { password: _p, tokenVersion: _tv, deletedAt: _d, ...dto } = user;
  return dto;
}

function toAuthRecord(user: StoredUser): UserAuthRecord {
  const { password: _p, deletedAt: _d, ...record } = user;
  return record;
}

function stripDeletedPedido(pedido: StoredPedido): PedidoDto {
  const { deletedAt: _d, ...dto } = pedido;
  return dto;
}

function stripDeletedStorage(storage: StoredStorage): StorageDto {
  const { deletedAt: _d, ...dto } = storage;
  return dto;
}

export function createInMemoryStore() {
  const users: StoredUser[] = [];
  const pedidos: StoredPedido[] = [];
  const storages: StoredStorage[] = [];
  const logs: AuditLogDto[] = [];

  const reset = () => {
    users.length = 0;
    pedidos.length = 0;
    storages.length = 0;
    logs.length = 0;
  };

  const install = () => {
    vi.spyOn(usersRepository, 'create').mockImplementation(async (data: CreateUserRecord) => {
      const now = new Date().toISOString();
      const record: StoredUser = {
        id: newObjectId(),
        username: data.username,
        dni: data.dni,
        email: data.email.toLowerCase(),
        password: data.password,
        role: data.role,
        isActive: true,
        tokenVersion: 0,
        imagen: data.imagen ?? DEFAULT_USER_AVATAR,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      users.push(record);
      return stripSensitive(record);
    });

    vi.spyOn(usersRepository, 'findActiveById').mockImplementation(async (id: string) => {
      const found = users.find((u) => u.id === id && u.deletedAt === null);
      return found ? stripSensitive(found) : null;
    });

    vi.spyOn(usersRepository, 'findActiveAuthById').mockImplementation(async (id: string) => {
      const found = users.find((u) => u.id === id && u.deletedAt === null);
      return found ? toAuthRecord(found) : null;
    });

    vi.spyOn(usersRepository, 'findActiveByIdWithPassword').mockImplementation(
      async (id: string) => {
        const found = users.find((u) => u.id === id && u.deletedAt === null);
        if (!found) return null;
        const { deletedAt: _d, ...withPass } = found;
        return withPass;
      },
    );

    vi.spyOn(usersRepository, 'findActiveByEmailWithPassword').mockImplementation(
      async (email: string) => {
        const found = users.find(
          (u) => u.email === email.toLowerCase() && u.deletedAt === null,
        );
        if (!found) return null;
        const { deletedAt: _d, ...withPass } = found;
        return withPass;
      },
    );

    vi.spyOn(usersRepository, 'existsActiveByEmailOrDni').mockImplementation(
      async (email?: string, dni?: number, excludeId?: string) => {
        return users.some(
          (u) =>
            u.deletedAt === null &&
            u.id !== excludeId &&
            ((email !== undefined && u.email === email.toLowerCase()) ||
              (dni !== undefined && u.dni === dni)),
        );
      },
    );

    vi.spyOn(usersRepository, 'countActiveByRole').mockImplementation(async (role: UserRole) => {
      return users.filter((u) => u.deletedAt === null && u.isActive && u.role === role).length;
    });

    vi.spyOn(usersRepository, 'findPaginated').mockImplementation(
      async (role: UserRole | undefined, page: number, limit: number) => {
        const filtered = users.filter(
          (u) => u.deletedAt === null && (!role || u.role === role),
        );
        const start = (page - 1) * limit;
        return {
          items: filtered.slice(start, start + limit).map(stripSensitive),
          total: filtered.length,
        };
      },
    );

    vi.spyOn(usersRepository, 'updateActiveById').mockImplementation(async (id, update) => {
      const found = users.find((u) => u.id === id && u.deletedAt === null);
      if (!found) return null;
      Object.assign(found, update, { updatedAt: new Date().toISOString() });
      return stripSensitive(found);
    });

    vi.spyOn(usersRepository, 'incrementTokenVersion').mockImplementation(async (id: string) => {
      const found = users.find((u) => u.id === id && u.deletedAt === null);
      if (!found) return false;
      found.tokenVersion += 1;
      return true;
    });

    vi.spyOn(usersRepository, 'softDeleteById').mockImplementation(async (id: string) => {
      const found = users.find((u) => u.id === id && u.deletedAt === null);
      if (!found) return false;
      found.deletedAt = new Date();
      found.isActive = false;
      found.tokenVersion += 1;
      return true;
    });

    vi.spyOn(storagesRepository, 'create').mockImplementation(
      async (input: CreateStorageRecord) => {
        const now = new Date().toISOString();
        const record: StoredStorage = {
          id: input.id ?? newObjectId(),
          filename: input.filename,
          storageKey: input.storageKey,
          provider: input.provider,
          originalName: input.originalName,
          mimeType: input.mimeType,
          size: input.size,
          url: input.url,
          uploadedBy: input.uploadedBy,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        storages.push(record);
        return stripDeletedStorage(record);
      },
    );

    vi.spyOn(storagesRepository, 'findActiveById').mockImplementation(async (id: string) => {
      const found = storages.find((s) => s.id === id && s.deletedAt === null);
      return found ? stripDeletedStorage(found) : null;
    });

    vi.spyOn(storagesRepository, 'findPaginated').mockImplementation(
      async (page: number, limit: number) => {
        const active = storages.filter((s) => s.deletedAt === null);
        const start = (page - 1) * limit;
        return {
          items: active.slice(start, start + limit).map(stripDeletedStorage),
          total: active.length,
        };
      },
    );

    vi.spyOn(storagesRepository, 'softDeleteById').mockImplementation(async (id: string) => {
      const found = storages.find((s) => s.id === id && s.deletedAt === null);
      if (!found) return null;
      found.deletedAt = new Date();
      return stripDeletedStorage(found);
    });

    vi.spyOn(pedidosRepository, 'create').mockImplementation(async (input: CreatePedidoRecord) => {
      const now = new Date().toISOString();
      const record: StoredPedido = {
        id: newObjectId(),
        nota_pedido: input.nota_pedido,
        num_pedido: input.num_pedido,
        cliente: input.cliente,
        bultos: input.bultos,
        logistica: input.logistica,
        estado: input.estado,
        createdBy: input.createdBy,
        updatedBy: null,
        nota: input.nota ?? null,
        archivo: input.archivo ?? null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      pedidos.push(record);
      return stripDeletedPedido(record);
    });

    vi.spyOn(pedidosRepository, 'findActiveById').mockImplementation(async (id: string) => {
      const found = pedidos.find((p) => p.id === id && p.deletedAt === null);
      return found ? stripDeletedPedido(found) : null;
    });

    vi.spyOn(pedidosRepository, 'existsActiveByNotaPedido').mockImplementation(
      async (notaPedido: number, excludeId?: string) => {
        return pedidos.some(
          (p) => p.deletedAt === null && p.id !== excludeId && p.nota_pedido === notaPedido,
        );
      },
    );

    vi.spyOn(pedidosRepository, 'existsActiveByArchivo').mockImplementation(
      async (storageId: string) => {
        return pedidos.some((p) => p.deletedAt === null && p.archivo === storageId);
      },
    );

    vi.spyOn(pedidosRepository, 'findPaginated').mockImplementation(
      async (query: ListPedidosQuery) => {
        const filtered = pedidos.filter((p) => {
          if (p.deletedAt !== null) return false;
          if (query.estado && p.estado !== query.estado) return false;
          if (query.nota_pedido && p.nota_pedido !== query.nota_pedido) return false;
          if (query.num_pedido && p.num_pedido !== query.num_pedido) return false;
          if (query.cliente && !p.cliente.toLowerCase().includes(query.cliente.toLowerCase())) {
            return false;
          }
          if (
            query.logistica &&
            !p.logistica.toLowerCase().includes(query.logistica.toLowerCase())
          ) {
            return false;
          }
          return true;
        });
        const start = (query.page - 1) * query.limit;
        return {
          items: filtered.slice(start, start + query.limit).map(stripDeletedPedido),
          total: filtered.length,
        };
      },
    );

    vi.spyOn(pedidosRepository, 'updateActiveById').mockImplementation(
      async (id: string, input: UpdatePedidoRecord) => {
        const found = pedidos.find((p) => p.id === id && p.deletedAt === null);
        if (!found) return null;
        Object.assign(found, input, { updatedAt: new Date().toISOString() });
        return stripDeletedPedido(found);
      },
    );

    vi.spyOn(pedidosRepository, 'softDeleteById').mockImplementation(
      async (id: string, deletedBy: string) => {
        const found = pedidos.find((p) => p.id === id && p.deletedAt === null);
        if (!found) return false;
        found.deletedAt = new Date();
        found.updatedBy = deletedBy;
        return true;
      },
    );

    vi.spyOn(logsRepository, 'create').mockImplementation(async (input: CreateLogInput) => {
      const record: AuditLogDto = {
        id: newObjectId(),
        userId: input.userId ?? null,
        username: input.username,
        action: input.action,
        module: input.module,
        resourceId: input.resourceId ?? null,
        metadata: input.metadata ?? {},
        createdAt: new Date().toISOString(),
      };
      logs.unshift(record);
      return record;
    });

    vi.spyOn(logsRepository, 'findPaginated').mockImplementation(
      async (filter: LogFilter, page: number, limit: number) => {
        const filtered = logs.filter((l) => {
          if (filter.module && l.module !== filter.module) return false;
          if (filter.action && l.action !== filter.action) return false;
          if (filter.userId && l.userId !== filter.userId) return false;
          return true;
        });
        const start = (page - 1) * limit;
        return {
          items: filtered.slice(start, start + limit),
          total: filtered.length,
        };
      },
    );
  };

  return { install, reset };
}
