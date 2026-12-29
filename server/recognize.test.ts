import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import { createRecognizer, ServiceUnavailableError } from './recognize';

const JPEG = new Uint8Array([0xff, 0xd8]);

/** Echtes SDK mit nachgestellter Antwort: prüft die Anfrage, ohne Geld auszugeben. */
function setup(respond: () => Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => respond());
  const client = new Anthropic({ apiKey: 'test', maxRetries: 0, fetch });
  return { recognize: createRecognizer(client, 'claude-haiku-5-5'), fetch };
}

const answer = (text: string, stopReason = 'end_turn') =>
  Response.json({
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'claude-haiku-5-5',
    content: [{ type: 'text', text }],
    stop_reason: stopReason,
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  });

const apiError = (status: number) =>
  Response.json({ type: 'error', error: { type: 'error', message: 'x' } }, { status });

describe('createRecognizer', () => {
  it('schickt Foto, Lebensmittelliste und Schema und liest die Antwort', async () => {
    const result = { title: 'Apfel', items: [{ foodId: 378, grams: 150 }] };
    const { recognize, fetch } = setup(() => answer(JSON.stringify(result)));
    expect(await recognize(JPEG)).toEqual(result);

    const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
    expect(body).toMatchObject({
      model: 'claude-haiku-5-5',
      output_config: { effort: 'low', format: { type: 'json_schema' } },
    });
    expect(body.system).toContain('378 Apfel, roh');
    expect(body.messages[0].content[0].source).toEqual({
      type: 'base64',
      media_type: 'image/jpeg',
      data: '/9g=',
    });
  });

  it('verwirft abgelehnte oder abgeschnittene Antworten', async () => {
    const { recognize } = setup(() => answer('{"title":"","items":[]}', 'refusal'));
    await expect(recognize(JPEG)).rejects.toThrow('refusal');
  });

  it.each([401, 429, 500])('meldet HTTP %i als vorübergehend nicht verfügbar', async (status) => {
    const { recognize } = setup(() => apiError(status));
    await expect(recognize(JPEG)).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it('gibt eine ungültige Anfrage als Fehler des Fotos weiter', async () => {
    const { recognize } = setup(() => apiError(400));
    await expect(recognize(JPEG)).rejects.not.toBeInstanceOf(ServiceUnavailableError);
  });
});
