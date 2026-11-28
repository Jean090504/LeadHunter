import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { jwtVerify } from 'jose';

export interface ProxyResult { status: number; body: unknown }

@Injectable()
export class IdentityProxy {
  private readonly identityUrl: URL;
  private readonly key: Uint8Array;

  constructor() {
    const url = process.env.IDENTITY_URL;
    const secret = process.env.JWT_SECRET;
    if (!url || !secret || secret.length < 32) throw new Error('IDENTITY_URL e JWT_SECRET são obrigatórios');
    this.identityUrl = new URL(url);
    if (!['http:', 'https:'].includes(this.identityUrl.protocol)) throw new Error('IDENTITY_URL deve usar HTTP ou HTTPS');
    this.key = new TextEncoder().encode(secret);
  }

  async authorize(authorization: string | undefined): Promise<void> {
    if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException('Autenticação necessária');
    try {
      await jwtVerify(authorization.slice(7), this.key, { algorithms: ['HS256'], issuer: 'leadhunter-identity', audience: 'leadhunter-api' });
    } catch {
      throw new UnauthorizedException('Token inválido');
    }
  }

  async forward(method: 'GET' | 'POST', path: string, body: unknown, authorization: string | undefined, correlationId: string): Promise<ProxyResult> {
    // Rotas fixas impedem que entrada do cliente controle o destino da requisição.
    const url = new URL(path, this.identityUrl);
    try {
      const response = await fetch(url, {
        method,
        headers: { 'content-type': 'application/json', 'x-correlation-id': correlationId, ...(authorization ? { authorization } : {}) },
        body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
        signal: AbortSignal.timeout(5000),
      });
      const responseBody: unknown = await response.json();
      return { status: response.status, body: responseBody };
    } catch {
      throw new ServiceUnavailableException('Serviço de identidade indisponível');
    }
  }
}
