import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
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
    await controller.setStage(firstOrganization, first.id, `Bearer member:${firstOrganization}`, { stage: 'CONTACTED' });
    const history = await controller.history(firstOrganization, first.id, `Bearer creator:${firstOrganization}`, {});
    expect(history.total).toBe(1);
    expect(history.items[0]).toMatchObject({ actorUserId: teammate, fromStage: 'NEW', toStage: 'CONTACTED' });
    await expect(controller.history(secondOrganization, first.id, `Bearer member:${secondOrganization}`, {})).rejects.toBeInstanceOf(NotFoundException);
    await expect(controller.remove(firstOrganization, first.id, `Bearer member:${firstOrganization}`)).rejects.toBeInstanceOf(ForbiddenException);
    expect(await controller.remove(firstOrganization, first.id, `Bearer creator:${firstOrganization}`)).toEqual({ deleted: true });
    expect(await prisma.leadStageEvent.count({ where: { leadId: first.id } })).toBe(0);
    expect(await controller.remove(secondOrganization, second.id, `Bearer owner:${secondOrganization}`)).toEqual({ deleted: true });
  });

  it('recusa campos arbitrários e omite leads vencidos', async () => {
    await expect(controller.create(firstOrganization, `Bearer creator:${firstOrganization}`, { ...input, email: 'pessoa@example.org' })).rejects.toThrow('Lead inválido');
    const lead = await controller.create(firstOrganization, `Bearer creator:${firstOrganization}`, input);
    await prisma.lead.update({ where: { id: lead.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await controller.list(firstOrganization, `Bearer creator:${firstOrganization}`, {})).items).toHaveLength(0);
    await expect(controller.setStage(firstOrganization, lead.id, `Bearer creator:${firstOrganization}`, { stage: 'WON' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(controller.history(firstOrganization, lead.id, `Bearer creator:${firstOrganization}`, {})).rejects.toBeInstanceOf(NotFoundException);
  });

  it('exporta por cursor e exclui todos os leads somente para o proprietário', async () => {
    const first = await controller.create(firstOrganization, `Bearer creator:${firstOrganization}`, input);
    const second = await controller.create(firstOrganization, `Bearer creator:${firstOrganization}`, { ...input, name: 'Segunda fixture' });
    const other = await controller.create(secondOrganization, `Bearer creator:${secondOrganization}`, input);
    await controller.setStage(firstOrganization, first.id, `Bearer creator:${firstOrganization}`, { stage: 'QUALIFIED' });
    await controller.setStage(secondOrganization, other.id, `Bearer creator:${secondOrganization}`, { stage: 'WON' });
    await expect(controller.exportPage(firstOrganization, `Bearer member:${firstOrganization}`, {})).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.erase(firstOrganization, `Bearer member:${firstOrganization}`, { confirmOrganizationId: firstOrganization })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.erase(firstOrganization, `Bearer owner:${firstOrganization}`, { confirmOrganizationId: secondOrganization })).rejects.toThrow('Confirmação');
    const exported = await controller.exportPage(firstOrganization, `Bearer owner:${firstOrganization}`, {});
    expect(exported.items.map(({ id }) => id)).toEqual([first.id, second.id].sort());
    expect(exported.items.every((item) => !('createdByUserId' in item))).toBe(true);
    const after = await controller.exportPage(firstOrganization, `Bearer owner:${firstOrganization}`, { after: exported.items[0]?.id });
    expect(after.items.map(({ id }) => id)).toEqual([exported.items[1]?.id]);
    await expect(controller.exportHistory(firstOrganization, `Bearer member:${firstOrganization}`, {})).rejects.toBeInstanceOf(ForbiddenException);
    const events = await controller.exportHistory(firstOrganization, `Bearer owner:${firstOrganization}`, {});
    expect(events.items).toHaveLength(1);
    expect(events.items[0]).toMatchObject({ leadId: first.id, fromStage: 'NEW', toStage: 'QUALIFIED', actorUserId: creator });
    expect((await controller.exportHistory(firstOrganization, `Bearer owner:${firstOrganization}`, { after: events.items[0]?.id })).items).toHaveLength(0);
    const totalBeforeErase = await prisma.lead.count({ where: { organizationId: firstOrganization } });
    expect(await controller.erase(firstOrganization, `Bearer owner:${firstOrganization}`, { confirmOrganizationId: firstOrganization })).toEqual({ deletedLeads: totalBeforeErase });
    expect((await controller.exportPage(firstOrganization, `Bearer owner:${firstOrganization}`, {})).items).toHaveLength(0);
    expect((await controller.exportHistory(firstOrganization, `Bearer owner:${firstOrganization}`, {})).items).toHaveLength(0);
    expect((await controller.list(secondOrganization, `Bearer member:${secondOrganization}`, {})).items.some(({ id }) => id === other.id)).toBe(true);
  });

  it('exige motivo padronizado na perda e preserva o motivo no histórico após reabrir', async () => {
    const lead = await controller.create(firstOrganization, `Bearer creator:${firstOrganization}`, input);
    await expect(controller.setStage(firstOrganization, lead.id, `Bearer creator:${firstOrganization}`, { stage: 'LOST' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.setStage(firstOrganization, lead.id, `Bearer creator:${firstOrganization}`, { stage: 'WON', lossReason: 'NO_BUDGET' })).rejects.toBeInstanceOf(BadRequestException);
    const lost = await controller.setStage(firstOrganization, lead.id, `Bearer creator:${firstOrganization}`, { stage: 'LOST', lossReason: 'NO_BUDGET' });
    expect(lost.lossReason).toBe('NO_BUDGET');
    expect((await controller.exportPage(firstOrganization, `Bearer owner:${firstOrganization}`, {})).items.find((item) => item.id === lead.id)?.lossReason).toBe('NO_BUDGET');
    expect((await controller.history(firstOrganization, lead.id, `Bearer creator:${firstOrganization}`, {})).items[0]?.lossReason).toBe('NO_BUDGET');
    const reopened = await controller.setStage(firstOrganization, lead.id, `Bearer creator:${firstOrganization}`, { stage: 'CONTACTED' });
    expect(reopened.lossReason).toBeNull();
    const events = (await controller.exportHistory(firstOrganization, `Bearer owner:${firstOrganization}`, {})).items.filter((item) => item.leadId === lead.id);
    expect(events.map((item) => item.lossReason)).toContain('NO_BUDGET');
    await expect(controller.setStage(secondOrganization, lead.id, `Bearer member:${secondOrganization}`, { stage: 'LOST', lossReason: 'OTHER' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('agrega somente leads ativos da organização por estágio e motivo atual', async () => {
    const fresh = crypto.randomUUID();
    const other = crypto.randomUUID();
    try {
      const won = await controller.create(fresh, `Bearer creator:${fresh}`, input);
      const lost = await controller.create(fresh, `Bearer creator:${fresh}`, input);
      const expired = await controller.create(fresh, `Bearer creator:${fresh}`, input);
      await controller.setStage(fresh, won.id, `Bearer creator:${fresh}`, { stage: 'WON' });
      await controller.setStage(fresh, lost.id, `Bearer creator:${fresh}`, { stage: 'LOST', lossReason: 'NO_BUDGET' });
      await prisma.lead.update({ where: { id: expired.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await controller.create(other, `Bearer creator:${other}`, input);
      const result = await controller.metrics(fresh, `Bearer member:${fresh}`);
      expect(result.total).toBe(2);
      expect(result.byStage).toMatchObject({ NEW: 0, WON: 1, LOST: 1 });
      expect(result.byLossReason).toMatchObject({ NO_BUDGET: 1, UNSPECIFIED: 0 });
      expect((await controller.metrics(other, `Bearer member:${other}`)).total).toBe(1);
      await expect(controller.metrics(fresh, `Bearer member:${other}`)).rejects.toBeInstanceOf(ForbiddenException);
    } finally {
      await prisma.lead.deleteMany({ where: { organizationId: { in: [fresh, other] } } });
    }
  });

  it('filtra o pipeline por estágio dentro da organização', async () => {
    const organization = crypto.randomUUID();
    try {
      const qualified = await controller.create(organization, `Bearer creator:${organization}`, input);
      await controller.create(organization, `Bearer creator:${organization}`, input);
      await controller.setStage(organization, qualified.id, `Bearer creator:${organization}`, { stage: 'QUALIFIED' });
      expect((await controller.list(organization, `Bearer member:${organization}`, { stage: 'QUALIFIED' })).items.map((lead) => lead.id)).toEqual([qualified.id]);
      expect((await controller.list(organization, `Bearer member:${organization}`, { stage: 'LOST' })).total).toBe(0);
      await expect(controller.list(organization, `Bearer member:${organization}`, { stage: 'INVALID' })).rejects.toBeInstanceOf(BadRequestException);
      await expect(controller.list(organization, `Bearer member:${firstOrganization}`, { stage: 'QUALIFIED' })).rejects.toBeInstanceOf(ForbiddenException);
    } finally {
      await prisma.lead.deleteMany({ where: { organizationId: organization } });
    }
  });

  it('permite assumir e liberar leads com histórico isolado e exportável', async () => {
    const organization = crypto.randomUUID();
    const foreign = crypto.randomUUID();
    try {
      const lead = await controller.create(organization, `Bearer creator:${organization}`, input);
      await expect(controller.setAssignment(organization, lead.id, `Bearer creator:${organization}`, { assignToMe: true, userId: teammate })).rejects.toBeInstanceOf(BadRequestException);
      expect((await controller.setAssignment(organization, lead.id, `Bearer creator:${organization}`, { assignToMe: true })).assignedToUserId).toBe(creator);
      expect((await controller.setAssignment(organization, lead.id, `Bearer creator:${organization}`, { assignToMe: true })).assignedToUserId).toBe(creator);
      await expect(controller.setAssignment(organization, lead.id, `Bearer member:${organization}`, { assignToMe: true })).rejects.toBeInstanceOf(ConflictException);
      await expect(controller.setAssignment(organization, lead.id, `Bearer member:${organization}`, { assignToMe: false })).rejects.toBeInstanceOf(ForbiddenException);
      await expect(controller.assignments(foreign, lead.id, `Bearer owner:${foreign}`, {})).rejects.toBeInstanceOf(NotFoundException);
      expect((await controller.assignments(organization, lead.id, `Bearer member:${organization}`, {})).total).toBe(1);
      await expect(controller.exportAssignments(organization, `Bearer member:${organization}`, {})).rejects.toBeInstanceOf(ForbiddenException);
      expect((await controller.exportAssignments(organization, `Bearer owner:${organization}`, {})).items).toMatchObject([{ leadId: lead.id, toUserId: creator }]);
      expect((await controller.setAssignment(organization, lead.id, `Bearer owner:${organization}`, { assignToMe: false })).assignedToUserId).toBeNull();
      expect((await controller.assignments(organization, lead.id, `Bearer creator:${organization}`, {})).total).toBe(2);
      expect((await controller.setAssignment(organization, lead.id, `Bearer member:${organization}`, { assignToMe: true })).assignedToUserId).toBe(teammate);
      await expect(controller.setAssignment(foreign, lead.id, `Bearer owner:${foreign}`, { assignToMe: true })).rejects.toBeInstanceOf(NotFoundException);
      await prisma.lead.delete({ where: { id: lead.id } });
      expect(await prisma.leadAssignmentEvent.count({ where: { leadId: lead.id } })).toBe(0);
    } finally {
      await prisma.lead.deleteMany({ where: { organizationId: organization } });
    }
  });
});
