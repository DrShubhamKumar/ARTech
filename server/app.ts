import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { loadEnv, type AppEnv } from './config/env.js';
import { createAiChatRouter } from './routes/aiChat.js';
import { createAqiRouter } from './routes/aqi.js';
import { createCitiesRouter } from './routes/cities.js';
import { createHealthRouter } from './routes/health.js';
import {
  createGeminiService,
  type GeminiService,
} from './services/geminiService.js';

export interface CreateAppOptions {
  config?: AppEnv;
  serveStatic?: boolean;
  staticDir?: string;
  fetchFn?: typeof fetch;
  geminiService?: GeminiService;
}

class CorsOriginError extends Error {
  status = 403;
}

/**
 * Builds the configured Express application for development, production, and testing.
 */
export function createApp(options: CreateAppOptions = {}): express.Express {
  const config = options.config ?? loadEnv();
  const serveStatic = options.serveStatic ?? config.nodeEnv === 'production';
  const staticDir = options.staticDir ?? path.resolve(process.cwd(), 'dist');
  const geminiService = options.geminiService ?? createGeminiService(config);

  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin requests and curl/health probes have no Origin header.
        if (!origin) {
          callback(null, true);
          return;
        }
        if (config.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new CorsOriginError('Origin not allowed by CORS policy'));
      },
    }),
  );

  app.use(express.json({ limit: '16kb' }));

  const apiLimiter = rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a minute before trying again.' },
  });
  app.use('/api', apiLimiter);

  // The default MemoryStore is process-local; multi-instance deployments need a shared store.
  const aiChatLimiter = rateLimit({
    windowMs: 60_000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: 'rate_limited' });
    },
  });

  app.use('/api/health', createHealthRouter(config));
  app.use('/api/cities', createCitiesRouter(options.fetchFn, config));
  app.use('/api/aqi', createAqiRouter(options.fetchFn));
  app.use('/api/ai/chat', aiChatLimiter, createAiChatRouter(geminiService));

  // Ensure unknown API endpoints always return JSON 404 rather than HTML fallback.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  if (serveStatic) {
    const indexPath = path.join(staticDir, 'index.html');
    app.use(express.static(staticDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api')) {
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
          return;
        }
        res.status(503).json({
          error: 'Frontend build not found. Run `npm run build` before starting in production.',
        });
        return;
      }
      next();
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 500;

    if (status === 403) {
      res.status(403).json({ error: 'Forbidden by CORS policy' });
      return;
    }
    if (status === 400 || status === 413) {
      res.status(status).json({ error: 'Invalid or oversized JSON request payload' });
      return;
    }
    if (status === 502 || status === 504) {
      const safeUpstreamMsg =
        err instanceof Error ? err.message : 'Upstream air quality service error';
      res.status(status).json({ error: safeUpstreamMsg });
      return;
    }

    const message =
      config.nodeEnv === 'production'
        ? 'Internal server error'
        : err instanceof Error
          ? err.message
          : 'Internal server error';
    res.status(status).json({ error: message });
  });

  return app;
}
