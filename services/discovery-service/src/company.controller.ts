import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, Headers, Inject, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from './generated/client';
import { z } from 'zod';
import { AccessService } from './access.service';
import { PrismaService } from './prisma.service';
import { SuppressionService } from './suppression.service';

const companySchema = z.object({
  name: z.string().trim().min(2).max(160), city: z.string().trim().min(2).max(100),
  state: z.string().trim().regex(/^[A-Z]{2}$/), segment: z.string().trim().min(2).max(100),
  cnpj: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{12}[0-9]{2}$/).optional(), externalId: z.string().trim().min(1).max(120).optional(),
  website: z.url().max(500).refine((value) => /^https?:\/\//.test(value)).optional(),
}).refine((value) => Boolean(value.cnpj || value.externalId));
const importSchema = z.object({
  sourceName: z.string().trim().min(2).max(120),
  // O link é declarado pelo importador; não há acesso de rede ou validação da licença.
  sourceUrl: z.url().max(500).refine((value) => {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash;
  }).optional(),
  rightsConfirmed: z.literal(true),
  retentionDays: z.number().int().min(1).max(365),
  idempotencyKey: z.uuid(),
  companies: z.array(companySchema).min(1).max(100),
});
const listSchema = z.object({ name: z.string().trim().max(160).optional(), city: z.string().trim().max(100).optional(), state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).optional(), segment: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).max(10000).default(1) });
const suppressionSchema = z.object({
  cnpj: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{12}[0-9]{2}$/).optional(),
  sourceName: z.string().trim().min(2).max(120).optional(),
  externalId: z.string().trim().min(1).max(120).optional(),
  retentionDays: z.number().int().min(1).max(365),
}).refine((value) => Boolean(value.cnpj) !== Boolean(value.externalId && value.sourceName));

@Controller('organizations/:organizationId/companies')
export class CompanyController {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(PrismaService) private readonly prisma: PrismaService, @Inject(SuppressionService) private readonly suppression: SuppressionService) {}

  @Post('import')
  async import(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<{ insertedCount: number; replayed: boolean }> {
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    const { userId: actorUserId } = await this.access.requireMembership(organizationId, authorization);
    const parsed = importSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Lote inválido: confira origem, direitos, retenção de 1 a 365 dias, identificadores e limite de 100 empresas');
    const input = parsed.data;
    const keys = new Set<string>();
    for (const company of input.companies) {
      const candidates = [company.cnpj && this.suppression.companyIdentifier(company.cnpj), company.externalId && this.suppression.sourceIdentifier(input.sourceName, company.externalId)].filter((key): key is string => Boolean(key));
      if (candidates.some((key) => keys.has(key))) throw new BadRequestException('Identificador duplicado no lote');
      candidates.forEach((key) => keys.add(key));
    }
    const payloadHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.suppression.lockOrganization(tx, organizationId);
        const existing = await tx.importBatch.findUnique({ where: { organizationId_idempotencyKey: { organizationId, idempotencyKey: input.idempotencyKey } } });
        if (existing) {
          if (existing.payloadHash !== payloadHash) throw new ConflictException('Chave de idempotência usada com outro lote');
          return { insertedCount: existing.insertedCount, replayed: true };
        }
        const expiresAt = new Date(Date.now() + input.retentionDays * 24 * 60 * 60 * 1000);
        const suppressed = await tx.companySuppression.findMany({ where: { organizationId, identifierHash: { in: [...keys].map((key) => this.suppression.hash(key)) }, expiresAt: { gt: new Date() } }, select: { identifierHash: true } });
        const suppressedHashes = new Set(suppressed.map((item) => item.identifierHash));
        const inserted = await tx.company.createMany({
          data: input.companies.filter((company) => ![company.cnpj && this.suppression.companyIdentifier(company.cnpj), company.externalId && this.suppression.sourceIdentifier(input.sourceName, company.externalId)].filter((key): key is string => Boolean(key)).some((key) => suppressedHashes.has(this.suppression.hash(key)))).map((company) => ({ ...company, organizationId, sourceName: input.sourceName, sourceUrl: input.sourceUrl, expiresAt })),
          skipDuplicates: true,
        });
        await tx.importBatch.create({ data: { organizationId, actorUserId, sourceName: input.sourceName, sourceUrl: input.sourceUrl, idempotencyKey: input.idempotencyKey, payloadHash, insertedCount: inserted.count, expiresAt } });
        return { insertedCount: inserted.count, replayed: false };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const replay = await this.prisma.importBatch.findUnique({ where: { organizationId_idempotencyKey: { organizationId, idempotencyKey: input.idempotencyKey } } });
        if (replay?.payloadHash === payloadHash) return { insertedCount: replay.insertedCount, replayed: true };
        throw new ConflictException('Chave de idempotência usada com outro lote');
      }
      throw error;
    }
  }

  @Post('suppressions')
  async suppress(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<{ deletedCompanies: number; expiresAt: Date }> {
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    const actor = await this.access.requireMembership(organizationId, authorization);
    if (actor.role !== 'OWNER') throw new ForbiddenException('Somente o proprietário pode suprimir empresas');
    const parsed = suppressionSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Informe CNPJ ou fonte e ID externo, com retenção de 1 a 365 dias');
    const { cnpj, sourceName, externalId, retentionDays } = parsed.data;
    const identifier = cnpj ? this.suppression.companyIdentifier(cnpj) : this.suppression.sourceIdentifier(sourceName ?? '', externalId ?? '');
    return this.prisma.$transaction(async (tx) => {
      await this.suppression.lockOrganization(tx, organizationId);
      const expiresAt = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);
      const where: Prisma.CompanyWhereInput = { organizationId, ...(cnpj ? { cnpj } : { sourceName, externalId }) };
      const matches = await tx.company.findMany({ where, select: { cnpj: true, sourceName: true, externalId: true } });
      const identifiers = new Set([identifier]);
      for (const company of matches) {
        if (company.cnpj) identifiers.add(this.suppression.companyIdentifier(company.cnpj));
        if (company.externalId) identifiers.add(this.suppression.sourceIdentifier(company.sourceName, company.externalId));
      }
      const deleted = await tx.company.deleteMany({ where });
      for (const key of identifiers) {
        const identifierHash = this.suppression.hash(key);
        await tx.companySuppression.upsert({
          where: { organizationId_identifierHash: { organizationId, identifierHash } },
          create: { organizationId, identifierHash, actorUserId: actor.userId, expiresAt },
          update: { actorUserId: actor.userId, expiresAt },
        });
      }
      return { deletedCompanies: deleted.count, expiresAt };
    });
  }

  @Get()
  async list(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: Array<{ id: string; name: string; city: string; state: string; segment: string; cnpj: string | null; externalId: string | null; website: string | null; sourceName: string; sourceUrl: string | null; importedAt: Date; expiresAt: Date }>; page: number; total: number }> {
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    await this.access.requireMembership(organizationId, authorization);
    const parsed = listSchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Filtros inválidos');
    const { name, city, state, segment, page } = parsed.data;
    const where: Prisma.CompanyWhereInput = { organizationId, expiresAt: { gt: new Date() }, ...(name ? { name: { contains: name, mode: 'insensitive' } } : {}), ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}), ...(state ? { state } : {}), ...(segment ? { segment: { contains: segment, mode: 'insensitive' } } : {}) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.company.findMany({ where, orderBy: [{ importedAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 20, take: 20 }),
      this.prisma.company.count({ where }),
    ]);
    return { items, page, total };
  }

  // Contrato interno mínimo para a inspeção digital; não revela os demais dados cadastrais.
  @Get(':companyId')
  async websiteForInspection(@Param('organizationId') organizationId: string, @Param('companyId') companyId: string, @Headers('authorization') authorization: string | undefined): Promise<{ id: string; website: string | null; expiresAt: Date }> {
    if (!z.uuid().safeParse(organizationId).success || !z.uuid().safeParse(companyId).success) throw new BadRequestException('Identificador inválido');
    await this.access.requireMembership(organizationId, authorization);
    const company = await this.prisma.company.findFirst({ where: { id: companyId, organizationId, expiresAt: { gt: new Date() } }, select: { id: true, website: true, expiresAt: true } });
    if (!company) throw new NotFoundException('Empresa não encontrada');
    return company;
  }

  @Delete()
  async erase(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<{ deletedCompanies: number; deletedBatches: number }> {
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    const actor = await this.access.requireMembership(organizationId, authorization);
    if (actor.role !== 'OWNER') throw new ForbiddenException('Somente o proprietário pode excluir dados de descoberta');
    const confirmation = z.object({ confirmOrganizationId: z.uuid() }).safeParse(body);
    if (!confirmation.success || confirmation.data.confirmOrganizationId !== organizationId) throw new BadRequestException('Confirme o identificador da organização');
    return this.prisma.$transaction(async (tx) => {
      await this.suppression.lockOrganization(tx, organizationId);
      const batches = await tx.importBatch.deleteMany({ where: { organizationId } });
      const companies = await tx.company.deleteMany({ where: { organizationId } });
      await tx.companySuppression.deleteMany({ where: { organizationId } });
      await tx.erasureEvent.create({ data: { organizationId, actorUserId: actor.userId, deletedCompanies: companies.count, deletedBatches: batches.count } });
      return { deletedCompanies: companies.count, deletedBatches: batches.count };
    });
  }
}
