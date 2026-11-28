import { ForbiddenException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccessService } from './access.service';
import { CompanyController } from './company.controller';
import { PrismaService } from './prisma.service';
import { RetentionService } from './retention.service';
import { SuppressionService } from './suppression.service';

process.env.SUPPRESSION_SECRET = 'fixture-only-suppression-secret-32-bytes';
const databaseUrl = process.env.TEST_DISCOVERY_DATABASE_URL;
describe.skipIf(!databaseUrl)('importação com PostgreSQL real', () => {
  const firstOrganization = crypto.randomUUID();
  const secondOrganization = crypto.randomUUID();
  const thirdOrganization = crypto.randomUUID();
  const prisma = new PrismaService({ datasources: { db: { url: databaseUrl ?? 'postgresql://unused:unused@localhost:5432/unused' } } });
  const access = { requireMembership: async (organizationId: string, authorization: string | undefined) => {
    if (authorization !== `Bearer ${organizationId}` && authorization !== `Bearer member:${organizationId}`) throw new ForbiddenException();
    return { userId: crypto.randomUUID(), role: authorization === `Bearer member:${organizationId}` ? 'MEMBER' as const : 'OWNER' as const };
  } } as AccessService;
  const controller = new CompanyController(access, prisma, new SuppressionService());
  const company = { name: 'Empresa fixture', city: 'Recife', state: 'PE', segment: 'Serviços', externalId: 'fixture-1' };
  const batch = { sourceName: 'Fonte fixture de teste', rightsConfirmed: true, retentionDays: 90, idempotencyKey: crypto.randomUUID(), companies: [company] };

  beforeAll(async () => { await prisma.$connect(); });
  afterAll(async () => {
    await prisma.erasureEvent.deleteMany({ where: { organizationId: { in: [firstOrganization, secondOrganization, thirdOrganization] } } });
    await prisma.companySuppression.deleteMany({ where: { organizationId: { in: [firstOrganization, secondOrganization, thirdOrganization] } } });
    await prisma.importBatch.deleteMany({ where: { organizationId: { in: [firstOrganization, secondOrganization, thirdOrganization] } } });
    await prisma.company.deleteMany({ where: { organizationId: { in: [firstOrganization, secondOrganization, thirdOrganization] } } });
    await prisma.$disconnect();
  });

  it('importa, filtra, deduplica e limita acesso por organização', async () => {
    expect(await controller.import(firstOrganization, `Bearer ${firstOrganization}`, batch)).toEqual({ insertedCount: 1, replayed: false });
    expect(await controller.import(firstOrganization, `Bearer ${firstOrganization}`, batch)).toEqual({ insertedCount: 1, replayed: true });
    expect(await controller.import(firstOrganization, `Bearer ${firstOrganization}`, { ...batch, idempotencyKey: crypto.randomUUID() })).toEqual({ insertedCount: 0, replayed: false });
    const listed = await controller.list(firstOrganization, `Bearer ${firstOrganization}`, { city: 'rec', segment: 'serv' });
    expect(listed.total).toBe(1);
    expect(listed.items[0]?.sourceName).toBe(batch.sourceName);
    expect(listed.items[0]?.expiresAt).toBeInstanceOf(Date);
    const audit = await prisma.importBatch.findUniqueOrThrow({ where: { organizationId_idempotencyKey: { organizationId: firstOrganization, idempotencyKey: batch.idempotencyKey } } });
    expect(audit.actorUserId).toMatch(/^[0-9a-f-]{36}$/);
    expect(audit.sourceName).toBe(batch.sourceName);
    expect((await controller.list(secondOrganization, `Bearer ${secondOrganization}`, {})).total).toBe(0);
    await expect(controller.list(firstOrganization, `Bearer ${secondOrganization}`, {})).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejeita lote com identificador duplicado', async () => {
    await expect(controller.import(secondOrganization, `Bearer ${secondOrganization}`, { ...batch, companies: [company, company] })).rejects.toThrow();
    await expect(controller.import(secondOrganization, `Bearer ${secondOrganization}`, { ...batch, retentionDays: 0 })).rejects.toThrow();
  });

  it('exclui dados da organização sem alcançar outra', async () => {
    await expect(controller.erase(firstOrganization, `Bearer member:${firstOrganization}`, { confirmOrganizationId: firstOrganization })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.erase(firstOrganization, `Bearer ${firstOrganization}`, { confirmOrganizationId: secondOrganization })).rejects.toThrow();
    const result = await controller.erase(firstOrganization, `Bearer ${firstOrganization}`, { confirmOrganizationId: firstOrganization });
    expect(result.deletedCompanies).toBe(1);
    expect((await controller.list(firstOrganization, `Bearer ${firstOrganization}`, {})).total).toBe(0);
    expect(await prisma.erasureEvent.count({ where: { organizationId: firstOrganization } })).toBe(1);
  });

  it('remove somente dados vencidos e registra exclusão por retenção', async () => {
    const expiredBatch = { ...batch, idempotencyKey: crypto.randomUUID(), companies: [{ ...company, externalId: 'expired-fixture' }] };
    const activeBatch = { ...batch, idempotencyKey: crypto.randomUUID(), companies: [{ ...company, externalId: 'active-fixture' }] };
    await controller.import(thirdOrganization, `Bearer ${thirdOrganization}`, expiredBatch);
    await controller.import(thirdOrganization, `Bearer ${thirdOrganization}`, activeBatch);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await prisma.company.updateMany({ where: { organizationId: thirdOrganization, externalId: 'expired-fixture' }, data: { expiresAt: yesterday } });
    await prisma.importBatch.update({ where: { organizationId_idempotencyKey: { organizationId: thirdOrganization, idempotencyKey: expiredBatch.idempotencyKey } }, data: { expiresAt: yesterday } });
    expect((await controller.list(thirdOrganization, `Bearer ${thirdOrganization}`, {})).total).toBe(1);
    const result = await new RetentionService(prisma).purge(new Date(), 365);
    expect(result.deletedCompanies).toBe(1);
    expect(result.deletedBatches).toBe(1);
    expect((await controller.list(thirdOrganization, `Bearer ${thirdOrganization}`, {})).items[0]?.externalId).toBe('active-fixture');
    expect(await prisma.erasureEvent.count({ where: { organizationId: thirdOrganization, reason: 'RETENTION' } })).toBe(1);
    await prisma.erasureEvent.updateMany({ where: { organizationId: thirdOrganization }, data: { createdAt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000) } });
    expect((await new RetentionService(prisma).purge(new Date(), 365)).deletedAuditEvents).toBe(1);
  });

  it('suprime reimportação por organização e expira o bloqueio', async () => {
    const fourthOrganization = crypto.randomUUID();
    const externalId = crypto.randomUUID();
    const fixture = { ...company, externalId, cnpj: '12345678000199' };
    const newBatch = (): Omit<typeof batch, 'companies'> & { companies: Array<{ name: string; city: string; state: string; segment: string; cnpj?: string; externalId?: string }> } => ({ ...batch, idempotencyKey: crypto.randomUUID(), companies: [fixture] });
    try {
      expect((await controller.import(secondOrganization, `Bearer ${secondOrganization}`, newBatch())).insertedCount).toBe(1);
      await expect(controller.suppress(secondOrganization, `Bearer member:${secondOrganization}`, { sourceName: batch.sourceName, externalId, retentionDays: 30 })).rejects.toBeInstanceOf(ForbiddenException);
      const suppressed = await controller.suppress(secondOrganization, `Bearer ${secondOrganization}`, { cnpj: fixture.cnpj, retentionDays: 30 });
      expect(suppressed.deletedCompanies).toBe(1);
      expect((await controller.import(secondOrganization, `Bearer ${secondOrganization}`, newBatch())).insertedCount).toBe(0);
      expect((await controller.import(fourthOrganization, `Bearer ${fourthOrganization}`, newBatch())).insertedCount).toBe(1);
      expect((await controller.list(secondOrganization, `Bearer ${secondOrganization}`, {})).total).toBe(0);
      expect((await controller.list(fourthOrganization, `Bearer ${fourthOrganization}`, {})).total).toBe(1);
      await prisma.companySuppression.updateMany({ where: { organizationId: secondOrganization }, data: { expiresAt: new Date(Date.now() - 1000) } });
      expect((await new RetentionService(prisma).purge(new Date(), 365)).deletedSuppressions).toBe(2);
      expect((await controller.import(secondOrganization, `Bearer ${secondOrganization}`, newBatch())).insertedCount).toBe(1);
      expect((await controller.suppress(secondOrganization, `Bearer ${secondOrganization}`, { sourceName: batch.sourceName, externalId, retentionDays: 30 })).deletedCompanies).toBe(1);
      expect((await controller.import(secondOrganization, `Bearer ${secondOrganization}`, { ...newBatch(), companies: [{ ...fixture, externalId: undefined }] })).insertedCount).toBe(0);
    } finally {
      await prisma.company.deleteMany({ where: { organizationId: fourthOrganization } });
      await prisma.importBatch.deleteMany({ where: { organizationId: fourthOrganization } });
    }
  });
});
