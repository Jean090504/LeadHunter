import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalAiService } from './local-ai.service';

const evidence = { title: false, description: false, viewport: true, canonical: false };
const previous = process.env.LOCAL_AI_ENABLED;
const previousRuntime = process.env.LOCAL_AI_RUNTIME;

afterEach(() => {
  if (previous === undefined) delete process.env.LOCAL_AI_ENABLED;
  else process.env.LOCAL_AI_ENABLED = previous;
  if (previousRuntime === undefined) delete process.env.LOCAL_AI_RUNTIME;
  else process.env.LOCAL_AI_RUNTIME = previousRuntime;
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

  it('usa somente o endereço interno fixo do host no Compose', async () => {
    process.env.LOCAL_AI_ENABLED = 'true';
    process.env.LOCAL_AI_RUNTIME = 'docker';
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ message: { content: JSON.stringify({ summary: 'Revise o título.' }) } }) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(new LocalAiService().summarize(evidence)).resolves.toEqual({ status: 'GENERATED', summary: 'Revise o título.' });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://host.docker.internal:11434/api/chat');
  });
});
