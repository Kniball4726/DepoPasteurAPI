import { Response } from 'express';
import { PaginationMeta } from './pagination';

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): Response {
  return res.status(statusCode).json({ data });
}

export function sendCreated<T>(res: Response, data: T): Response {
  return res.status(201).json({ data });
}

export function sendPaginated<T>(res: Response, data: T[], meta: PaginationMeta): Response {
  return res.status(200).json({ data, meta });
}
