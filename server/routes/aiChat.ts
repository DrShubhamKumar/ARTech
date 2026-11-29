import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { aiChatRequestSchema } from '../schemas/aiChatSchemas.js';
import type { GeminiService } from '../services/geminiService.js';

export function createAiChatRouter(geminiService: GeminiService): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const parsed = aiChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'invalid_request' });
      return;
    }

    const correlationId = randomUUID();
    res.locals.correlationId = correlationId;

    let result: Awaited<ReturnType<GeminiService['generateReply']>>;
    try {
      result = parsed.data.aqiContext
        ? await geminiService.generateReply(
            parsed.data.message,
            parsed.data.language,
            correlationId,
            parsed.data.aqiContext,
          )
        : await geminiService.generateReply(
            parsed.data.message,
            parsed.data.language,
            correlationId,
          );
    } catch {
      res.status(502).json({ error: 'provider_error' });
      return;
    }
    if (result.ok) {
      res.status(200).json({ reply: result.reply });
      return;
    }

    switch (result.reason) {
      case 'not_configured':
        res.status(503).json({ error: 'service_unavailable' });
        return;
      case 'timeout':
        res.status(504).json({ error: 'timeout' });
        return;
      case 'empty_response':
      case 'incomplete_response':
      case 'provider_error':
        res.status(502).json({ error: 'provider_error' });
    }
  });

  return router;
}
