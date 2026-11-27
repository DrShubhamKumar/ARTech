import { Router } from 'express';
import { cityQuerySchema } from '../schemas/aqiSchemas.js';
import { searchIndianLocations } from '../services/geocodingService.js';
import type { AppEnv } from '../config/env.js';

export function createCitiesRouter(fetchFn: typeof fetch = fetch, config?: AppEnv): Router {
  const router = Router();

  router.get('/', async (req, res, next) => {
    const parsed = cityQuerySchema.safeParse({ q: req.query.q });
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid city search query.',
      });
      return;
    }

    try {
      const data = await searchIndianLocations(parsed.data.q, fetchFn, {
        geoapifyApiKey: config?.geoapifyApiKey,
      });
      res.status(200).json(data);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
