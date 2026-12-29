import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { sanitize } from './recognize';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const result = { title: 'Apfel', items: [{ foodId: 378, grams: 150 }] };

const post = (app: ReturnType<typeof createApp>, body: Uint8Array<ArrayBuffer> = JPEG) =>
  app.request('/api/recognize', { method: 'POST', body });

describe('POST /api/recognize', () => {
  it('gibt das Ergebnis weiter', async () => {
    const response = await post(createApp({ recognize: async () => result, dailyLimit: 5 }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(result);
  });

  it('meldet einen fehlenden Schlüssel', async () => {
    const app = createApp({ dailyLimit: 5 });
    expect((await post(app)).status).toBe(503);
    expect(await (await app.request('/api/status')).json()).toEqual({ recognition: false });
  });

  it('lehnt andere Dateien ab, ohne die KI aufzurufen', async () => {
    const recognize = vi.fn(async () => result);
    const response = await post(createApp({ recognize, dailyLimit: 5 }), new Uint8Array([1, 2]));
    expect(response.status).toBe(400);
    expect(recognize).not.toHaveBeenCalled();
  });

  it('hält das Tageslimit ein und beginnt am nächsten Tag neu', async () => {
    let day = 'Montag';
    const app = createApp({ recognize: async () => result, dailyLimit: 1, today: () => day });
    expect((await post(app)).status).toBe(200);
    expect((await post(app)).status).toBe(429);
    day = 'Dienstag';
    expect((await post(app)).status).toBe(200);
  });

  it('verrät bei Fehlern keine Details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const recognize = async () => {
      throw new Error('geheim');
    };
    const response = await post(createApp({ recognize, dailyLimit: 5 }));
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('geheim');
  });
});

it('sanitize verwirft erfundene IDs und begrenzt Mengen', () => {
  const items = [
    { foodId: 378, grams: 99_999 },
    { foodId: 1_000_000, grams: 100 },
    { foodId: 378, grams: 0 },
  ];
  expect(sanitize({ title: ' Apfel ', items })).toEqual({
    title: 'Apfel',
    items: [{ foodId: 378, grams: 2000 }],
  });
});
