import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalAiService } from './local-ai.service';

const evidence = { title: false, description: false, viewport: true, canonical: false };
const previous = process.env.LOCAL_AI_ENABLED;

afterEach(() => {
  process.env.LOCAL_AI_ENABLED = previous;
  vi.unstubAllGlobals();
});

describe('orientação por IA local', () => {
  it('envia apenas sinais booleanos para o modelo local quando habilitado', async () => {
    process.env.LOCAL_AI_ENABLED = 'true';
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ message: { content: JSON.stringify({ summary: 'Inclua título e descrição.' }) } }) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(new LocalAiService().summarize(evidence)).resolves.toEqual({ status: 'GENERATED', summary: 'Inclua título e descrição.' });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://127.0.0.1:11434/api/chat');
    const body = JSON.parse((fetchMock.mock.calls[0]?.[1] as RequestInit).body as string);
    expect(body.messages[1].content).toBe(JSON.stringify(evidence));
    expect(body.options.num_predict).toBe(120);
  });

  it('mantém a inspeção disponível sem modelo ou sem HTML', async () => {
    process.env.LOCAL_AI_ENABLED = 'true';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const ai = new LocalAiService();
    await expect(ai.summarize(evidence)).resolves.toEqual({ status: 'UNAVAILABLE', summary: null });
    await expect(ai.summarize(null)).resolves.toEqual({ status: 'NOT_APPLICABLE', summary: null });
    process.env.LOCAL_AI_ENABLED = 'false';
    await expect(ai.summarize(evidence)).resolves.toEqual({ status: 'DISABLED', summary: null });
  });
});
