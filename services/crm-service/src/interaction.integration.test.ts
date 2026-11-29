import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccessService } from './access.service';
import { InteractionController } from './interaction.controller';
import { PrismaService } from './prisma.service';

const databaseUrl = process.env.TEST_CRM_DATABASE_URL;
describe.skipIf(!databaseUrl)('Interações do CRM no PostgreSQL', () => {
  const organizationId = crypto.randomUUID();
  const otherOrganizationId = crypto.randomUUID();
  const authorId = crypto.randomUUID();
  const colleagueId = crypto.randomUUID();
  const prisma = new PrismaService({ datasources: { db: { url: databaseUrl ?? 'postgresql://unused:unused@localhost:5432/unused' } } });
  const access = { requireMembership: async (id: string, authorization: string | undefined) => {
    if (authorization === `Bearer owner:${id}`) return { userId: colleagueId, role: 'OWNER' as const };
    if (authorization === `Bearer author:${id}`) return { userId: authorId, role: 'MEMBER' as const };
    if (authorization === `Bearer colleague:${id}`) return { userId: colleagueId, role: 'MEMBER' as const };
    throw new ForbiddenException();
  } } as AccessService;
  const controller = new InteractionController(access, prisma);
  const input = { kind: 'CALL', summary: 'Resumo comercial de fixture', occurredAt: new Date().toISOString() };

  beforeAll(async () => { await prisma.$connect(); });
  afterAll(async () => {
    await prisma.lead.deleteMany({ where: { organizationId: { in: [organizationId, otherOrganizationId] } } });
    await prisma.$disconnect();
  });

  it('isola organizações, restringe exclusão e exporta somente leads ativos', async () => {
    const lead = await prisma.lead.create({ data: { organizationId, createdByUserId: authorId, name: 'Fixture', city: 'Recife', state: 'PE', segment: 'Serviços', sourceName: 'Fixture', expiresAt: new Date(Date.now() + 86_400_000) } });
    const interaction = await controller.create(organizationId, lead.id, `Bearer author:${organizationId}`, input);
    expect(interaction).toMatchObject({ actorUserId: authorId, kind: 'CALL', summary: input.summary });
    expect((await controller.list(organizationId, lead.id, `Bearer colleague:${organizationId}`, {})).total).toBe(1);
    await expect(controller.list(otherOrganizationId, lead.id, `Bearer colleague:${otherOrganizationId}`, {})).rejects.toBeInstanceOf(NotFoundException);
    await expect(controller.create(otherOrganizationId, lead.id, `Bearer colleague:${otherOrganizationId}`, input)).rejects.toBeInstanceOf(NotFoundException);
    await expect(controller.remove(organizationId, lead.id, interaction.id, `Bearer colleague:${organizationId}`)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.exportPage(organizationId, `Bearer author:${organizationId}`, {})).rejects.toBeInstanceOf(ForbiddenException);
    const exported = await controller.exportPage(organizationId, `Bearer owner:${organizationId}`, {});
    expect(exported.items).toMatchObject([{ id: interaction.id, leadId: lead.id }]);
    expect((await controller.exportPage(organizationId, `Bearer owner:${organizationId}`, { after: interaction.id })).items).toHaveLength(0);
    await prisma.lead.update({ where: { id: lead.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(controller.list(organizationId, lead.id, `Bearer author:${organizationId}`, {})).rejects.toBeInstanceOf(NotFoundException);
    expect((await controller.exportPage(organizationId, `Bearer owner:${organizationId}`, {})).items).toHaveLength(0);
    await prisma.lead.delete({ where: { id: lead.id } });
    expect(await prisma.leadInteraction.count({ where: { id: interaction.id } })).toBe(0);
  });

  it('recusa campos extras e data futura; autor pode apagar a própria interação', async () => {
    const lead = await prisma.lead.create({ data: { organizationId, createdByUserId: authorId, name: 'Fixture 2', city: 'Recife', state: 'PE', segment: 'Serviços', sourceName: 'Fixture', expiresAt: new Date(Date.now() + 86_400_000) } });
    await expect(controller.create(organizationId, lead.id, `Bearer author:${organizationId}`, { ...input, email: 'extra@example.org' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.create(organizationId, lead.id, `Bearer author:${organizationId}`, { ...input, occurredAt: new Date(Date.now() + 60_000).toISOString() })).rejects.toBeInstanceOf(BadRequestException);
    const interaction = await controller.create(organizationId, lead.id, `Bearer author:${organizationId}`, input);
    expect(await controller.remove(organizationId, lead.id, interaction.id, `Bearer author:${organizationId}`)).toEqual({ deleted: true });
    expect((await controller.list(organizationId, lead.id, `Bearer author:${organizationId}`, {})).total).toBe(0);
  });
});
