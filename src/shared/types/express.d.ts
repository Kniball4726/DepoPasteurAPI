export type UserRole = 'operario' | 'admin';

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  dni: number;
  role: UserRole;
  isActive: boolean;
  imagen: string;
}

export interface ValidatedRequestData {
  body?: unknown;
  params?: unknown;
  query?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: AuthenticatedUser;
      validated?: ValidatedRequestData;
    }
  }
}
