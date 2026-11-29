import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, Header, Headers, Inject, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { AccessService } from './access.service';
import { LeadStage, LossReason, Prisma } from './generated/client';
import { PrismaService } from './prisma.service';

const leadInput = z.strictObject({
  name: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
  segment: z.string().trim().min(2).max(100),
  sourceName: z.string().trim().min(2).max(120),
  retentionDays: z.number().int().min(1).max(365),
});
const leadStage = z.enum(['NEW', 'CONTACTED', 'QUALIFIED', 'WON', 'LOST']);
const stageInput = z.strictObject({
  stage: leadStage,
  lossReason: z.enum(['NO_BUDGET', 'NO_INTEREST', 'NO_RESPONSE', 'TIMING', 'COMPETITOR', 'OTHER']).optional(),
}).refine(({ stage, lossReason }) => stage === 'LOST' ? lossReason !== undefined : lossReason === undefined);
const listInput = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1), stage: leadStage.optional() });
const leadSelect = { id: true, name: true, city: true, state: true, segment: true, sourceName: true, stage: true, lossReason: true, assignedToUserId: true, createdAt: true, updatedAt: true, expiresAt: true } satisfies Prisma.LeadSelect;
type LeadView = Prisma.LeadGetPayload<{ select: typeof leadSelect }>;
const stageEventSelect = { id: true, actorUserId: true, fromStage: true, toStage: true, lossReason: true, createdAt: true } satisfies Prisma.LeadStageEventSelect;
type StageEventView = Prisma.LeadStageEventGetPayload<{ select: typeof stageEventSelect }>;
const assignmentSelect = { id: true, actorUserId: true, fromUserId: true, toUserId: true, createdAt: true } satisfies Prisma.LeadAssignmentEventSelect;
type AssignmentView = Prisma.LeadAssignmentEventGetPayload<{ select: typeof assignmentSelect }>;

@Controller('organizations/:organizationId/leads')
export class LeadController {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(PrismaService) private readonly prisma: PrismaService) {}

  private organizationId(value: string): string {
    if (!z.uuid().safeParse(value).success) throw new BadRequestException('Organização inválida');
    return value;
  }

  @Post()
  async create(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<LeadView> {
    const id = this.organizationId(organizationId);
    const actor = await this.access.requireMembership(id, authorization);
    const parsed = leadInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Lead inválido: confira origem e retenção de 1 a 365 dias');
    const { retentionDays, ...fields } = parsed.data;
    // O prazo é definido na criação e nunca se renova ao mover o estágio.
    const expiresAt = new Date(Date.now() + retentionDays * 86_400_000);
    return this.prisma.lead.create({ data: { ...fields, organizationId: id, createdByUserId: actor.userId, expiresAt }, select: leadSelect });
  }

  @Get()
  async list(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: LeadView[]; page: number; total: number }> {
    const id = this.organizationId(organizationId);
    await this.access.requireMembership(id, authorization);
    const parsed = listInput.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Filtros inválidos');
    const { page, stage } = parsed.data;
    const where: Prisma.LeadWhereInput = { organizationId: id, expiresAt: { gt: new Date() }, ...(stage ? { stage } : {}) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({ where, select: leadSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 20, take: 20 }),
      this.prisma.lead.count({ where }),
    ]);
    return { items, page, total };
  }

  @Get('metrics')
  @Header('Cache-Control', 'no-store')
  async metrics(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined): Promise<{ asOf: Date; total: number; byStage: Record<LeadStage, number>; byLossReason: Record<LossReason | 'UNSPECIFIED', number> }> {
    const id = this.organizationId(organizationId);
    await this.access.requireMembership(id, authorization);
    const asOf = new Date();
    const where: Prisma.LeadWhereInput = { organizationId: id, expiresAt: { gt: asOf } };
    // As duas agregações usam o mesmo instante para excluir leads vencidos sem carregar registros individuais.
    const [stages, reasons] = await Promise.all([
      this.prisma.lead.groupBy({ by: ['stage'], where, orderBy: { stage: 'asc' }, _count: { _all: true } }),
      this.prisma.lead.groupBy({ by: ['lossReason'], where: { ...where, stage: 'LOST' }, orderBy: { lossReason: 'asc' }, _count: { _all: true } }),
    ]);
    const byStage = Object.fromEntries(Object.values(LeadStage).map((stage) => [stage, 0])) as Record<LeadStage, number>;
    const byLossReason = Object.fromEntries([...Object.values(LossReason), 'UNSPECIFIED'].map((reason) => [reason, 0])) as Record<LossReason | 'UNSPECIFIED', number>;
    for (const row of stages) byStage[row.stage] = row._count._all;
    for (const row of reasons) byLossReason[row.lossReason ?? 'UNSPECIFIED'] = row._count._all;
    return { asOf, total: Object.values(byStage).reduce((sum, count) => sum + count, 0), byStage, byLossReason };
  }

  @Get('export')
  @Header('Cache-Control', 'no-store')
  async exportPage(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: LeadView[]; nextCursor: string | null }> {
    const id = this.organizationId(organizationId);
    const actor = await this.access.requireMembership(id, authorization);
    if (actor.role !== 'OWNER') throw new ForbiddenException('Somente o proprietário pode exportar leads');
    const parsed = z.strictObject({ after: z.uuid().optional() }).safeParse(query);
    if (!parsed.success) throw new BadRequestException('Consulta de exportação inválida');
    const rows = await this.prisma.lead.findMany({
      where: { organizationId: id, expiresAt: { gt: new Date() }, ...(parsed.data.after ? { id: { gt: parsed.data.after } } : {}) },
      select: leadSelect, orderBy: { id: 'asc' }, take: 101,
    });
    return { items: rows.slice(0, 100), nextCursor: rows.length > 100 ? rows[99]?.id ?? null : null };
  }

  @Get('export/history')
  @Header('Cache-Control', 'no-store')
  async exportHistory(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: (StageEventView & { leadId: string })[]; nextCursor: string | null }> {
    const id = this.organizationId(organizationId);
    const actor = await this.access.requireMembership(id, authorization);
    if (actor.role !== 'OWNER') throw new ForbiddenException('Somente o proprietário pode exportar histórico');
    const parsed = z.strictObject({ after: z.uuid().optional() }).safeParse(query);
    if (!parsed.success) throw new BadRequestException('Consulta de exportação inválida');
    const rows = await this.prisma.leadStageEvent.findMany({
      where: { organizationId: id, lead: { organizationId: id, expiresAt: { gt: new Date() } }, ...(parsed.data.after ? { id: { gt: parsed.data.after } } : {}) },
      select: { ...stageEventSelect, leadId: true }, orderBy: { id: 'asc' }, take: 101,
    });
    return { items: rows.slice(0, 100), nextCursor: rows.length > 100 ? rows[99]?.id ?? null : null };
  }

  @Get('export/assignments')
  @Header('Cache-Control', 'no-store')
  async exportAssignments(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: (AssignmentView & { leadId: string })[]; nextCursor: string | null }> {
    const id = this.organizationId(organizationId);
    const actor = await this.access.requireMembership(id, authorization);
    if (actor.role !== 'OWNER') throw new ForbiddenException('Somente o proprietário pode exportar atribuições');
    const parsed = z.strictObject({ after: z.uuid().optional() }).safeParse(query);
    if (!parsed.success) throw new BadRequestException('Consulta de exportação inválida');
    const rows = await this.prisma.leadAssignmentEvent.findMany({ where: { organizationId: id, lead: { organizationId: id, expiresAt: { gt: new Date() } }, ...(parsed.data.after ? { id: { gt: parsed.data.after } } : {}) }, select: { ...assignmentSelect, leadId: true }, orderBy: { id: 'asc' }, take: 101 });
    return { items: rows.slice(0, 100), nextCursor: rows.length > 100 ? rows[99]?.id ?? null : null };
  }

  @Delete()
  async erase(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<{ deletedLeads: number }> {
    const id = this.organizationId(organizationId);
    const actor = await this.access.requireMembership(id, authorization);
    if (actor.role !== 'OWNER') throw new ForbiddenException('Somente o proprietário pode excluir todos os leads');
    const parsed = z.strictObject({ confirmOrganizationId: z.uuid() }).safeParse(body);
    if (!parsed.success || parsed.data.confirmOrganizationId !== id) throw new BadRequestException('Confirmação da organização inválida');
    const deleted = await this.prisma.lead.deleteMany({ where: { organizationId: id } });
    return { deletedLeads: deleted.count };
  }

  @Post(':leadId/stage')
  async setStage(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<LeadView> {
    const id = this.organizationId(organizationId);
    const actor = await this.access.requireMembership(id, authorization);
    if (!z.uuid().safeParse(leadId).success) throw new BadRequestException('Lead inválido');
    const parsed = stageInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Estágio inválido');
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.lead.findFirst({ where: { id: leadId, organizationId: id, expiresAt: { gt: new Date() } }, select: leadSelect });
      if (!current) throw new NotFoundException('Lead não encontrado');
      if (current.stage === parsed.data.stage) {
        if (current.stage === 'LOST' && current.lossReason !== parsed.data.lossReason) throw new ConflictException('Motivo de perda já registrado; atualize a lista');
        return current;
      }
      // A condição no estágio evita registrar uma transição falsa quando duas pessoas alteram o lead ao mesmo tempo.
      const updated = await tx.lead.updateMany({ where: { id: leadId, organizationId: id, stage: current.stage, expiresAt: { gt: new Date() } }, data: { stage: parsed.data.stage as LeadStage, lossReason: parsed.data.lossReason ?? null } });
      if (!updated.count) throw new ConflictException('Estágio alterado por outra pessoa; atualize a lista');
      await tx.leadStageEvent.create({ data: { organizationId: id, leadId, actorUserId: actor.userId, fromStage: current.stage, toStage: parsed.data.stage as LeadStage, lossReason: parsed.data.lossReason ?? null } });
      const lead = await tx.lead.findFirst({ where: { id: leadId, organizationId: id }, select: leadSelect });
      if (!lead) throw new NotFoundException('Lead não encontrado');
      return lead;
    });
  }

  @Get(':leadId/history')
  @Header('Cache-Control', 'no-store')
  async history(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: StageEventView[]; page: number; total: number }> {
    const id = this.organizationId(organizationId);
    await this.access.requireMembership(id, authorization);
    if (!z.uuid().safeParse(leadId).success) throw new BadRequestException('Lead inválido');
    const parsed = z.strictObject({ page: z.coerce.number().int().min(1).max(1000).default(1) }).safeParse(query);
    if (!parsed.success) throw new BadRequestException('Página inválida');
    const lead = await this.prisma.lead.findFirst({ where: { id: leadId, organizationId: id, expiresAt: { gt: new Date() } }, select: { id: true } });
    if (!lead) throw new NotFoundException('Lead não encontrado');
    const where = { organizationId: id, leadId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.leadStageEvent.findMany({ where, select: stageEventSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (parsed.data.page - 1) * 20, take: 20 }),
      this.prisma.leadStageEvent.count({ where }),
    ]);
    return { items, page: parsed.data.page, total };
  }

  @Post(':leadId/assignment')
  async setAssignment(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<LeadView> {
    const id = this.organizationId(organizationId);
    if (!z.uuid().safeParse(leadId).success) throw new BadRequestException('Lead inválido');
    const actor = await this.access.requireMembership(id, authorization);
    const parsed = z.strictObject({ assignToMe: z.boolean() }).safeParse(body);
    if (!parsed.success) throw new BadRequestException('Atribuição inválida');
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.lead.findFirst({ where: { id: leadId, organizationId: id, expiresAt: { gt: new Date() } }, select: leadSelect });
      if (!current) throw new NotFoundException('Lead não encontrado');
      if (parsed.data.assignToMe && current.assignedToUserId === actor.userId) return current;
      if (parsed.data.assignToMe && current.assignedToUserId !== null) throw new ConflictException('Lead já possui responsável');
      if (!parsed.data.assignToMe && current.assignedToUserId === null) return current;
      if (!parsed.data.assignToMe && actor.role !== 'OWNER' && current.assignedToUserId !== actor.userId) throw new ForbiddenException('Somente o responsável ou proprietário pode liberar o lead');
      const nextUserId = parsed.data.assignToMe ? actor.userId : null;
      // A condição no responsável impede duas reivindicações ou liberações concorrentes com histórico incorreto.
      const updated = await tx.lead.updateMany({ where: { id: leadId, organizationId: id, assignedToUserId: current.assignedToUserId, expiresAt: { gt: new Date() } }, data: { assignedToUserId: nextUserId } });
      if (!updated.count) throw new ConflictException('Responsável alterado por outra pessoa; atualize a lista');
      await tx.leadAssignmentEvent.create({ data: { organizationId: id, leadId, actorUserId: actor.userId, fromUserId: current.assignedToUserId, toUserId: nextUserId } });
      const lead = await tx.lead.findFirst({ where: { id: leadId, organizationId: id }, select: leadSelect });
      if (!lead) throw new NotFoundException('Lead não encontrado');
      return lead;
    });
  }

  @Get(':leadId/assignments')
  @Header('Cache-Control', 'no-store')
  async assignments(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: AssignmentView[]; page: number; total: number }> {
    const id = this.organizationId(organizationId);
    if (!z.uuid().safeParse(leadId).success) throw new BadRequestException('Lead inválido');
    await this.access.requireMembership(id, authorization);
    const parsed = z.strictObject({ page: z.coerce.number().int().min(1).max(1000).default(1) }).safeParse(query);
    if (!parsed.success) throw new BadRequestException('Página inválida');
    const lead = await this.prisma.lead.findFirst({ where: { id: leadId, organizationId: id, expiresAt: { gt: new Date() } }, select: { id: true } });
    if (!lead) throw new NotFoundException('Lead não encontrado');
    const where = { organizationId: id, leadId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.leadAssignmentEvent.findMany({ where, select: assignmentSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (parsed.data.page - 1) * 20, take: 20 }),
      this.prisma.leadAssignmentEvent.count({ where }),
    ]);
    return { items, page: parsed.data.page, total };
  }

  @Delete(':leadId')
  async remove(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Headers('authorization') authorization: string | undefined): Promise<{ deleted: boolean }> {
    const id = this.organizationId(organizationId);
    const actor = await this.access.requireMembership(id, authorization);
    if (!z.uuid().safeParse(leadId).success) throw new BadRequestException('Lead inválido');
    if (actor.role !== 'OWNER') {
      const lead = await this.prisma.lead.findFirst({ where: { id: leadId, organizationId: id }, select: { createdByUserId: true } });
      if (!lead) throw new NotFoundException('Lead não encontrado');
      if (lead.createdByUserId !== actor.userId) throw new ForbiddenException('Somente o criador ou proprietário pode excluir este lead');
    }
    const deleted = await this.prisma.lead.deleteMany({ where: { id: leadId, organizationId: id } });
    return { deleted: deleted.count === 1 };
  }
}
