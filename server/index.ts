import { createApp } from './app.js';
import { loadEnv } from './config/env.js';

const env = loadEnv();
const app = createApp({ config: env });

app.listen(env.port, () => {
  const staticMode = env.nodeEnv === 'production' ? 'enabled (serving dist/)' : 'disabled (Vite dev)';
  console.log(
    `[ARTech Server] listening on http://localhost:${env.port} | env=${env.nodeEnv} | static=${staticMode} | geminiConfigured=${env.geminiConfigured} | model=${env.geminiModel}`,
  );
});
