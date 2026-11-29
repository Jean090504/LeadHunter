import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ProxyResult } from './identity-proxy.service';

@Injectable()
export class DigitalProxy {
  private readonly baseUrl: URL;
  constructor() {
    const configured = process.env.DIGITAL_INTELLIGENCE_URL;
    if (!configured) throw new Error('DIGITAL_INTELLIGENCE_URL é obrigatório');
    this.baseUrl = new URL(configured);
    if (!['http:', 'https:'].includes(this.baseUrl.protocol)) throw new Error('DIGITAL_INTELLIGENCE_URL deve usar HTTP ou HTTPS');
  }

  async inspect(organizationId: string, companyId: string, body: unknown, authorization: string | undefined, correlationId: string): Promise<ProxyResult> {
    const url = new URL(`/api/v1/organizations/${organizationId}/companies/${companyId}/website-inspections`, this.baseUrl);
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-correlation-id': correlationId, ...(authorization ? { authorization } : {}) }, body: JSON.stringify(body ?? {}), signal: AbortSignal.timeout(10000) });
      return { status: response.status, body: await response.json() as unknown };
    } catch { throw new ServiceUnavailableException('Serviço de inteligência digital indisponível'); }
  }
}
