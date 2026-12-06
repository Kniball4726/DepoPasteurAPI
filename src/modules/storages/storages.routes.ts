import { Router } from 'express';
import { idParamsSchema, paginationQuerySchema } from '../../shared/http/pagination';
import { authMiddleware } from '../../shared/middleware/auth.middleware';
import { requireRole } from '../../shared/middleware/role.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import { StorageProvider } from './providers/storage.provider';
import { createStoragesController } from './storages.controller';
import { createStoragesService, StorageReferenceChecker } from './storages.service';
import { uploadSingleFile } from './upload.middleware';

export function createStoragesRouter(
  isStorageReferenced: StorageReferenceChecker,
  provider?: StorageProvider,
): Router {
  const router = Router();
  const service = createStoragesService(isStorageReferenced, provider);
  const controller = createStoragesController(service);

  router.use(authMiddleware);

  router.post('/', uploadSingleFile, controller.upload);
  router.get('/', validate({ query: paginationQuerySchema }), controller.list);
  router.get('/:id', validate({ params: idParamsSchema }), controller.getById);
  router.get('/:id/download', validate({ params: idParamsSchema }), controller.download);
  router.get('/:id/url', validate({ params: idParamsSchema }), controller.getAccessUrl);
  router.delete(
    '/:id',
    requireRole(['admin']),
    validate({ params: idParamsSchema }),
    controller.deleteById,
  );

  return router;
}
