import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ServiceUnavailableError, type Recognize } from './recognize';

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

interface AppOptions {
  /** Fehlt, wenn kein API-Schlüssel hinterlegt ist. */
  recognize?: Recognize;
  dailyLimit: number;
  today?: () => string;
}

const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8;

export function createApp({
  recognize,
  dailyLimit,
  today = () => new Date().toDateString(),
}: AppOptions) {
  const usage = { day: today(), count: 0 };

  const reserveSlot = () => {
    if (usage.day !== today()) Object.assign(usage, { day: today(), count: 0 });
    if (usage.count >= dailyLimit) return false;
    usage.count += 1;
    return true;
  };

  const app = new Hono();

  app.get('/api/status', (c) => c.json({ recognition: Boolean(recognize) }));

  app.post('/api/recognize', bodyLimit({ maxSize: MAX_IMAGE_BYTES }), async (c) => {
    if (!recognize) return c.json({ error: 'not-configured' }, 503);
    const image = new Uint8Array(await c.req.arrayBuffer());
    if (!isJpeg(image)) return c.json({ error: 'invalid-image' }, 400);
    if (!reserveSlot()) return c.json({ error: 'daily-limit' }, 429);
    try {
      return c.json(await recognize(image));
    } catch (error) {
      console.error('Erkennung fehlgeschlagen:', error instanceof Error ? error.message : error);
      return error instanceof ServiceUnavailableError
        ? c.json({ error: 'unavailable' }, 503)
        : c.json({ error: 'recognition-failed' }, 502);
    }
  });

  return app;
}
