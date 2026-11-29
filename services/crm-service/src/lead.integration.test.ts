import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccessService } from './access.service';
import { LeadController } from './lead.controller';
import { PrismaService } from './prisma.service';

const databaseUrl = process.env.TEST_CRM_DATABASE_URL;
describe.skipIf(!databaseUrl)('CRM no PostgreSQL', () => {
  const firstOrganization = crypto.randomUUID();
  const secondOrganization = crypto.randomUUID();
  const creator = crypto.randomUUID();
  const teammate = crypto.randomUUID();
  const prisma = new PrismaService({ datasources: { db: { url: databaseUrl ?? 'postgresql://unused:unused@localhost:5432/unused' } } });
  const access = { requireMembership: async (organizationId: string, authorization: string | undefined) => {
    if (authorization === `Bearer owner:${organizationId}`) return { userId: teammate, role: 'OWNER' as const };
    if (authorization === `Bearer creator:${organizationId}`) return { userId: creator, role: 'MEMBER' as const };
    if (authorization === `Bearer member:${organizationId}`) return { userId: teammate, role: 'MEMBER' as const };
    throw new ForbiddenException();
  } } as AccessService;
  const controller = new LeadController(access, prisma);
  const input = { name: 'Empresa fixture', city: 'Recife', state: 'PE', segment: 'Serviços', sourceName: 'Fonte fixture de teste', retentionDays: 30 };

  beforeAll(async () => { await prisma.$connect(); });
  afterAll(async () => {
    await prisma.lead.deleteMany({ where: { organizationId: { in: [firstOrganization, secondOrganization] } } });
    await prisma.$disconnect();
  });

  it('isola os leads por organização e preserva a retenção ao mover o estágio', async () => {
    const first = await controller.create(firstOrganization, `Bearer creator:${firstOrganization}`, input);
    const second = await controller.create(secondOrganization, `Bearer creator:${secondOrganization}`, { ...input, name: 'Outra fixture' });
    expect((await controller.list(firstOrganization, `Bearer member:${firstOrganization}`, {})).items.map((lead) => lead.id)).toContain(first.id);
    expect((await controller.list(firstOrganization, `Bearer member:${firstOrganization}`, {})).items.map((lead) => lead.id)).not.toContain(second.id);
    await expect(controller.setStage(secondOrganization, first.id, `Bearer member:${secondOrganization}`, { stage: 'WON' })).rejects.toBeInstanceOf(NotFoundException);
    const moved = await controller.setStage(firstOrganization, first.id, `Bearer member:${firstOrganization}`, { stage: 'CONTACTED' });
    expect(moved.stage).toBe('CONTACTED');
    expect(moved.expiresAt).toEqual(first.expiresAt);
    await expect(controller.remove(firstOrganization, first.id, `Bearer member:${firstOrganization}`)).rejects.toBeInstanceOf(ForbiddenException);
    expect(await controller.remove(firstOrganization, first.id, `Bearer creator:${firstOrganization}`)).toEqual({ deleted: true });
    expect(await controller.remove(secondOrganization, second.id, `Bearer owner:${secondOrganization}`)).toEqual({ deleted: true });
  });

  it('recusa campos arbitrários e omite leads vencidos', async () => {
    await expect(controller.create(firstOrganization, `Bearer creator:${firstOrganization}`, { ...input, email: 'pessoa@example.org' })).rejects.toThrow('Lead inválido');
    const lead = await controller.create(firstOrganization, `Bearer creator:${firstOrganization}`, input);
    await prisma.lead.update({ where: { id: lead.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await controller.list(firstOrganization, `Bearer creator:${firstOrganization}`, {})).items).toHaveLength(0);
    await expect(controller.setStage(firstOrganization, lead.id, `Bearer creator:${firstOrganization}`, { stage: 'WON' })).rejects.toBeInstanceOf(NotFoundException);
  });
});
