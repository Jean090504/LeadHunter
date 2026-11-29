import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ProxyResult } from './identity-proxy.service';

@Injectable()
export class CrmProxy {
  private readonly baseUrl: URL;
  constructor() {
    const configured = process.env.CRM_URL;
    if (!configured) throw new Error('CRM_URL é obrigatório');
    this.baseUrl = new URL(configured);
    if (!['http:', 'https:'].includes(this.baseUrl.protocol)) throw new Error('CRM_URL deve usar HTTP ou HTTPS');
  }

  async forward(method: 'GET' | 'POST' | 'DELETE', organizationId: string, leadId: string | undefined, stage: boolean, query: { page?: string; stage?: string; after?: string }, body: unknown, authorization: string | undefined, correlationId: string, action?: 'export' | 'export-history' | 'history' | 'interactions' | 'export-interactions' | 'metrics' | 'assignment' | 'assignments' | 'export-assignments', interactionId?: string): Promise<ProxyResult> {
    const suffix = action === 'metrics' ? '/metrics' : action === 'export' ? '/export' : action === 'export-history' ? '/export/history' : action === 'export-interactions' ? '/export/interactions' : action === 'export-assignments' ? '/export/assignments' : leadId ? `/${leadId}${stage ? '/stage' : action === 'history' ? '/history' : action === 'assignment' ? '/assignment' : action === 'assignments' ? '/assignments' : action === 'interactions' ? `/interactions${interactionId ? `/${interactionId}` : ''}` : ''}` : '';
    const path = `/api/v1/organizations/${organizationId}/leads${suffix}`;
    const url = new URL(path, this.baseUrl);
    if (method === 'GET') for (const [key, value] of Object.entries(query)) if (value !== undefined) url.searchParams.set(key, value);
    try {
      const response = await fetch(url, {
        method, headers: { 'content-type': 'application/json', 'x-correlation-id': correlationId, ...(authorization ? { authorization } : {}) },
        body: method === 'POST' || (method === 'DELETE' && body !== undefined) ? JSON.stringify(body ?? {}) : undefined, signal: AbortSignal.timeout(10000),
      });
      return { status: response.status, body: await response.json() as unknown };
    } catch { throw new ServiceUnavailableException('Serviço de CRM indisponível'); }
  }
}
