import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ProxyResult } from './identity-proxy.service';

@Injectable()
export class DiscoveryProxy {
  private readonly baseUrl: URL;
  constructor() {
    const configured = process.env.DISCOVERY_URL;
    if (!configured) throw new Error('DISCOVERY_URL é obrigatório');
    this.baseUrl = new URL(configured);
    if (!['http:', 'https:'].includes(this.baseUrl.protocol)) throw new Error('DISCOVERY_URL deve usar HTTP ou HTTPS');
  }
  async forward(method: 'GET' | 'POST' | 'DELETE', organizationId: string, query: { name?: string; city?: string; state?: string; segment?: string; page?: string; after?: string }, body: unknown, authorization: string | undefined, correlationId: string, action?: 'import' | 'suppressions' | 'export/companies' | 'export/batches' | 'export/erasures' | 'candidates/osm'): Promise<ProxyResult> {
    const path = action === 'candidates/osm' ? 'candidates/osm' : `companies${action ? `/${action}` : ''}`;
    const url = new URL(`/api/v1/organizations/${organizationId}/${path}`, this.baseUrl);
    if (method === 'GET') for (const [key, value] of Object.entries(query)) if (value !== undefined) url.searchParams.set(key, value);
    try {
      const response = await fetch(url, {
        method, headers: { 'content-type': 'application/json', 'x-correlation-id': correlationId, ...(authorization ? { authorization } : {}) },
        body: method !== 'GET' ? JSON.stringify(body ?? {}) : undefined, signal: AbortSignal.timeout(10000),
      });
      return { status: response.status, body: await response.json() as unknown };
    } catch {
      throw new ServiceUnavailableException('Serviço de descoberta indisponível');
    }
  }
}
