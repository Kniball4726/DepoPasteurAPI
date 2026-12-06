import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import yaml from 'js-yaml';
import swaggerUi from 'swagger-ui-express';

export function createDocsRouter(): Router {
  const router = Router();
  const specPath = path.resolve(process.cwd(), 'specs', 'openapi.yaml');
  const rawYaml = fs.readFileSync(specPath, 'utf-8');
  const swaggerDocument = yaml.load(rawYaml) as Record<string, unknown>;

  router.use('/', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
  return router;
}
