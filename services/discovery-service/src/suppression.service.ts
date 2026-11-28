import { Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { Prisma } from './generated/client';

@Injectable()
export class SuppressionService {
  private readonly secret: string;

  constructor() {
    const secret = process.env.SUPPRESSION_SECRET;
    if (!secret || Buffer.byteLength(secret) < 32) throw new Error('SUPPRESSION_SECRET deve ter ao menos 32 bytes');
    this.secret = secret;
  }

  hash(identifier: string): string {
    // HMAC impede consulta por força bruta de CNPJs e IDs previsíveis no banco.
    return createHmac('sha256', this.secret).update(identifier).digest('hex');
  }

  companyIdentifier(cnpj: string): string { return JSON.stringify(['cnpj', cnpj]); }

  sourceIdentifier(sourceName: string, externalId: string): string {
    // A tupla evita ambiguidades quando o nome da fonte ou o ID contém dois-pontos.
    return JSON.stringify(['source', sourceName, externalId]);
  }

  async lockOrganization(tx: Prisma.TransactionClient, organizationId: string): Promise<void> {
    // Serializa importações e supressões da mesma organização para impedir reimportação concorrente.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${organizationId})) IS NULL AS acquired`;
  }
}
