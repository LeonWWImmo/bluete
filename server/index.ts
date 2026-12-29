import Anthropic from '@anthropic-ai/sdk';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app';
import { createRecognizer } from './recognize';

const {
  ANTHROPIC_API_KEY,
  RECOGNITION_MODEL = 'claude-haiku-5-5',
  RECOGNITION_DAILY_LIMIT = '40',
  PORT = '8780',
  HOST = '127.0.0.1',
} = process.env;

const app = createApp({
  recognize: ANTHROPIC_API_KEY
    ? createRecognizer(new Anthropic({ apiKey: ANTHROPIC_API_KEY }), RECOGNITION_MODEL)
    : undefined,
  dailyLimit: Number(RECOGNITION_DAILY_LIMIT),
});

// In der Entwicklung liefert Vite die Oberfläche, hier zählt nur der fertige Build.
app.use('*', serveStatic({ root: './dist' }));

serve({ fetch: app.fetch, port: Number(PORT), hostname: HOST }, () => {
  console.log(`Server auf http://${HOST}:${PORT}`);
  console.log(
    ANTHROPIC_API_KEY
      ? `Foto-Erkennung aktiv (${RECOGNITION_MODEL})`
      : 'Foto-Erkennung aus: ANTHROPIC_API_KEY fehlt in .env',
  );
});
