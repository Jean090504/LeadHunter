import { ForbiddenException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccessService } from './access.service';
import { CompanyController } from './company.controller';
import { PrismaService } from './prisma.service';

const databaseUrl = process.env.TEST_DISCOVERY_DATABASE_URL;
describe.skipIf(!databaseUrl)('importação com PostgreSQL real', () => {
  const firstOrganization = crypto.randomUUID();
  const secondOrganization = crypto.randomUUID();
  const prisma = new PrismaService({ datasources: { db: { url: databaseUrl ?? 'postgresql://unused:unused@localhost:5432/unused' } } });
  const access = { requireMembership: async (organizationId: string, authorization: string | undefined) => {
    if (authorization !== `Bearer ${organizationId}` && authorization !== `Bearer member:${organizationId}`) throw new ForbiddenException();
    return { userId: crypto.randomUUID(), role: authorization === `Bearer member:${organizationId}` ? 'MEMBER' as const : 'OWNER' as const };
  } } as AccessService;
  const controller = new CompanyController(access, prisma);
  const company = { name: 'Empresa fixture', city: 'Recife', state: 'PE', segment: 'Serviços', externalId: 'fixture-1' };
  const batch = { sourceName: 'Fonte fixture de teste', rightsConfirmed: true, idempotencyKey: crypto.randomUUID(), companies: [company] };

  beforeAll(async () => { await prisma.$connect(); });
  afterAll(async () => {
    await prisma.erasureEvent.deleteMany({ where: { organizationId: { in: [firstOrganization, secondOrganization] } } });
    await prisma.importBatch.deleteMany({ where: { organizationId: { in: [firstOrganization, secondOrganization] } } });
    await prisma.company.deleteMany({ where: { organizationId: { in: [firstOrganization, secondOrganization] } } });
    await prisma.$disconnect();
  });

  it('importa, filtra, deduplica e limita acesso por organização', async () => {
    expect(await controller.import(firstOrganization, `Bearer ${firstOrganization}`, batch)).toEqual({ insertedCount: 1, replayed: false });
    expect(await controller.import(firstOrganization, `Bearer ${firstOrganization}`, batch)).toEqual({ insertedCount: 1, replayed: true });
    expect(await controller.import(firstOrganization, `Bearer ${firstOrganization}`, { ...batch, idempotencyKey: crypto.randomUUID() })).toEqual({ insertedCount: 0, replayed: false });
    const listed = await controller.list(firstOrganization, `Bearer ${firstOrganization}`, { city: 'rec', segment: 'serv' });
    expect(listed.total).toBe(1);
    expect(listed.items[0]?.sourceName).toBe(batch.sourceName);
    const audit = await prisma.importBatch.findUniqueOrThrow({ where: { organizationId_idempotencyKey: { organizationId: firstOrganization, idempotencyKey: batch.idempotencyKey } } });
    expect(audit.actorUserId).toMatch(/^[0-9a-f-]{36}$/);
    expect(audit.sourceName).toBe(batch.sourceName);
    expect((await controller.list(secondOrganization, `Bearer ${secondOrganization}`, {})).total).toBe(0);
    await expect(controller.list(firstOrganization, `Bearer ${secondOrganization}`, {})).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejeita lote com identificador duplicado', async () => {
    await expect(controller.import(secondOrganization, `Bearer ${secondOrganization}`, { ...batch, companies: [company, company] })).rejects.toThrow();
  });

  it('exclui dados da organização sem alcançar outra', async () => {
    await expect(controller.erase(firstOrganization, `Bearer member:${firstOrganization}`, { confirmOrganizationId: firstOrganization })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.erase(firstOrganization, `Bearer ${firstOrganization}`, { confirmOrganizationId: secondOrganization })).rejects.toThrow();
    const result = await controller.erase(firstOrganization, `Bearer ${firstOrganization}`, { confirmOrganizationId: firstOrganization });
    expect(result.deletedCompanies).toBe(1);
    expect((await controller.list(firstOrganization, `Bearer ${firstOrganization}`, {})).total).toBe(0);
    expect(await prisma.erasureEvent.count({ where: { organizationId: firstOrganization } })).toBe(1);
  });
});
