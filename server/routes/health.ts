import { Router } from 'express';
import type { AppEnv } from '../config/env.js';

/**
 * Creates the `/api/health` router exposing safe liveness and readiness metadata.
 * Never exposes secret API keys or tokens.
 */
export function createHealthRouter(config: AppEnv): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'artech-backend',
      environment: config.nodeEnv,
      timestamp: new Date().toISOString(),
      geminiConfigured: config.geminiConfigured,
      geminiModel: config.geminiModel,
      optionalSources: {
        waqiConfigured: config.waqiConfigured,
        cpcbConfigured: config.cpcbConfigured,
      },
    });
  });

  return router;
}
