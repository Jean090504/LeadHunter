import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { WebsiteInspection } from './website-inspection.service';

const model = 'gemma3:4b';
const outputSchema = z.strictObject({ summary: z.string().min(1).max(280) });

function localAiEndpoint(): string {
  // O modo do Compose só alterna entre dois destinos fixos; não aceita uma URL configurável.
  return process.env.LOCAL_AI_RUNTIME === 'docker'
    ? 'http://host.docker.internal:11434/api/chat'
    : 'http://127.0.0.1:11434/api/chat';
}

export interface LocalAiResult {
  status: 'DISABLED' | 'NOT_APPLICABLE' | 'GENERATED' | 'UNAVAILABLE';
  summary: string | null;
}

@Injectable()
export class LocalAiService {
  async summarize(evidence: WebsiteInspection['evidence']): Promise<LocalAiResult> {
    if (!evidence) return { status: 'NOT_APPLICABLE', summary: null };
    if (process.env.LOCAL_AI_ENABLED !== 'true') return { status: 'DISABLED', summary: null };

    // Só os quatro booleanos observados vão ao modelo local. HTML, URL e dados da empresa não entram no prompt.
    const facts = JSON.stringify(evidence);
    try {
      const response = await fetch(localAiEndpoint(), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          keep_alive: '5m',
          options: { temperature: 0, num_ctx: 1024, num_predict: 120 },
          format: { type: 'object', additionalProperties: false, properties: { summary: { type: 'string' } }, required: ['summary'] },
          messages: [
            { role: 'system', content: 'Escreva em português do Brasil uma única orientação curta sobre os metadados da página inicial. Use somente os booleanos recebidos. Não afirme vínculo empresarial, qualidade geral, posição em buscadores ou resultados futuros. Não invente fatos. Responda no JSON solicitado.' },
            { role: 'user', content: facts },
          ],
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (!response.ok) throw new Error('Ollama indisponível');
      const envelope = await response.json() as { message?: { content?: unknown } };
      if (typeof envelope.message?.content !== 'string') throw new Error('Resposta inválida');
      const parsed = outputSchema.safeParse(JSON.parse(envelope.message.content));
      if (!parsed.success) throw new Error('Formato inválido');
      return { status: 'GENERATED', summary: parsed.data.summary };
    } catch {
      return { status: 'UNAVAILABLE', summary: null };
    }
  }
}
