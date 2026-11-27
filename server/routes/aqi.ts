import { Router } from 'express';
import { aqiQuerySchema } from '../schemas/aqiSchemas.js';
import { fetchAirQualityForLocation } from '../services/aqiService.js';

export function createAqiRouter(fetchFn: typeof fetch = fetch): Router {
  const router = Router();

  router.get('/', async (req, res, next) => {
    const parsed = aqiQuerySchema.safeParse({
      lat: req.query.lat,
      lon: req.query.lon,
      name: req.query.name,
      state: req.query.state,
      district: req.query.district,
      subdistrict: req.query.subdistrict,
      locationSource: req.query.locationSource,
      locationId: req.query.locationId,
      sourceType: req.query.sourceType,
    });

    if (!parsed.success) {
      res.status(400).json({
        error: 'Valid latitude (-90 to 90) and longitude (-180 to 180) are required.',
      });
      return;
    }

    try {
      const report = await fetchAirQualityForLocation(parsed.data, fetchFn);
      res.status(200).json(report);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
