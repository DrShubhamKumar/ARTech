// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.js';
import { parseEnv } from '../../server/config/env.js';

describe('Stage 1 Express server, security middleware & health endpoint', () => {
  const testConfig = parseEnv({
    NODE_ENV: 'test',
    PORT: '3001',
    GEMINI_API_KEY: 'super_secret_test_key_never_expose',
    GEMINI_MODEL: 'gemini-3.8-flash',
    ALLOWED_ORIGINS: 'http://localhost:5173',
  });

  it('GET /api/health returns 200 with safe readiness flags and never leaks secrets', async () => {
    const app = createApp({ config: testConfig, serveStatic: false });
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('artech-backend');
    expect(res.body.geminiConfigured).toBe(true);
    expect(res.body.geminiModel).toBe('gemini-3.8-flash');
    expect(res.body.optionalSources).toEqual({
      waqiConfigured: false,
      cpcbConfigured: false,
    });
    expect(JSON.stringify(res.body)).not.toContain('super_secret_test_key_never_expose');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('returns 404 JSON for unknown /api/* routes', async () => {
    const app = createApp({ config: testConfig, serveStatic: false });
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'API endpoint not found' });
  });

  it('enforces strict CORS allowlist for cross-origin requests', async () => {
    const app = createApp({ config: testConfig, serveStatic: false });

    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example.com');
    expect(blocked.status).toBe(403);
  });

  it('serves built frontend static files and SPA fallback in production mode', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'artech-dist-'));
    try {
      fs.writeFileSync(
        path.join(tmpDir, 'index.html'),
        '<!doctype html><html><body>ARTech Prod SPA</body></html>',
      );

      const prodConfig = parseEnv({
        NODE_ENV: 'production',
        PORT: '3001',
        GEMINI_MODEL: 'gemini-3.8-flash',
      });
      const app = createApp({ config: prodConfig, serveStatic: true, staticDir: tmpDir });

      const rootRes = await request(app).get('/');
      expect(rootRes.status).toBe(200);
      expect(rootRes.text).toContain('ARTech Prod SPA');

      const spaRouteRes = await request(app).get('/planner');
      expect(spaRouteRes.status).toBe(200);
      expect(spaRouteRes.text).toContain('ARTech Prod SPA');

      const apiRes = await request(app).get('/api/health');
      expect(apiRes.status).toBe(200);
      expect(apiRes.body.status).toBe('ok');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
