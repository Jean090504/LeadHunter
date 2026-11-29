import { BadRequestException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { z } from 'zod';

const companySchema = z.strictObject({ id: z.uuid(), website: z.url().max(500).nullable(), expiresAt: z.iso.datetime() });

@Injectable()
export class CompanySourceService {
  private readonly discoveryUrl: URL;
  constructor() {
    const configured = process.env.DISCOVERY_URL;
    if (!configured) throw new Error('DISCOVERY_URL é obrigatório');
    this.discoveryUrl = new URL(configured);
    if (!['http:', 'https:'].includes(this.discoveryUrl.protocol)) throw new Error('DISCOVERY_URL deve usar HTTP ou HTTPS');
  }

  async website(organizationId: string, companyId: string, authorization: string): Promise<string> {
    let response: Response;
    try {
      response = await fetch(new URL(`/api/v1/organizations/${organizationId}/companies/${companyId}`, this.discoveryUrl), { headers: { authorization }, signal: AbortSignal.timeout(5000) });
    } catch { throw new ServiceUnavailableException('Serviço de descoberta indisponível'); }
    if (response.status === 401) throw new UnauthorizedException('Token inválido');
    if (response.status === 403) throw new ForbiddenException('Organização sem acesso');
    if (response.status === 404) throw new NotFoundException('Empresa não encontrada');
    if (!response.ok) throw new ServiceUnavailableException('Falha ao consultar empresa');
    let body: unknown;
    try { body = await response.json(); } catch { throw new ServiceUnavailableException('Resposta de descoberta inválida'); }
    const company = companySchema.safeParse(body);
    if (!company.success || company.data.id !== companyId || new Date(company.data.expiresAt) <= new Date()) throw new ServiceUnavailableException('Resposta de descoberta inválida');
    if (!company.data.website) throw new BadRequestException('Empresa sem website informado');
    return company.data.website;
  }
}
