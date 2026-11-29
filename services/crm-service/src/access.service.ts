import { ForbiddenException, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { z } from 'zod';

const accessResponse = z.object({ userId: z.uuid(), role: z.enum(['OWNER', 'MEMBER']) });

@Injectable()
export class AccessService {
  private readonly identityUrl: URL;

  constructor() {
    const configured = process.env.IDENTITY_URL;
    if (!configured) throw new Error('IDENTITY_URL é obrigatório');
    this.identityUrl = new URL(configured);
    if (!['http:', 'https:'].includes(this.identityUrl.protocol)) throw new Error('IDENTITY_URL deve usar HTTP ou HTTPS');
  }

  async requireMembership(organizationId: string, authorization: string | undefined): Promise<{ userId: string; role: 'OWNER' | 'MEMBER' }> {
    if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException('Autenticação necessária');
    let response: Response;
    try {
      response = await fetch(new URL(`/api/v1/organizations/${organizationId}/access`, this.identityUrl), {
        headers: { authorization }, signal: AbortSignal.timeout(5000),
      });
    } catch { throw new ServiceUnavailableException('Serviço de identidade indisponível'); }
    if (response.status === 401) throw new UnauthorizedException('Token inválido');
    if (response.status === 403) throw new ForbiddenException('Organização sem acesso');
    if (!response.ok) throw new ServiceUnavailableException('Falha ao validar organização');
    let raw: unknown;
    try { raw = await response.json(); }
    catch { throw new ServiceUnavailableException('Resposta de identidade inválida'); }
    const parsed = accessResponse.safeParse(raw);
    if (!parsed.success) throw new ServiceUnavailableException('Resposta de identidade inválida');
    return parsed.data;
  }
}
