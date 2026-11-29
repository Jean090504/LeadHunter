import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Header, Headers, Inject, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { AccessService } from './access.service';
import { LeadStage, Prisma } from './generated/client';
import { PrismaService } from './prisma.service';

const leadInput = z.strictObject({
  name: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
  segment: z.string().trim().min(2).max(100),
  sourceName: z.string().trim().min(2).max(120),
  retentionDays: z.number().int().min(1).max(365),
});
const stageInput = z.strictObject({ stage: z.enum(['NEW', 'CONTACTED', 'QUALIFIED', 'WON', 'LOST']) });
const listInput = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1), stage: stageInput.shape.stage.optional() });
const leadSelect = { id: true, name: true, city: true, state: true, segment: true, sourceName: true, stage: true, createdAt: true, updatedAt: true, expiresAt: true } satisfies Prisma.LeadSelect;
type LeadView = Prisma.LeadGetPayload<{ select: typeof leadSelect }>;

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
    await this.access.requireMembership(id, authorization);
    if (!z.uuid().safeParse(leadId).success) throw new BadRequestException('Lead inválido');
    const parsed = stageInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Estágio inválido');
    const result = await this.prisma.lead.updateMany({ where: { id: leadId, organizationId: id, expiresAt: { gt: new Date() } }, data: { stage: parsed.data.stage as LeadStage } });
    if (!result.count) throw new NotFoundException('Lead não encontrado');
    // A leitura usa novamente a organização para manter o escopo também na resposta.
    const lead = await this.prisma.lead.findFirst({ where: { id: leadId, organizationId: id }, select: leadSelect });
    if (!lead) throw new NotFoundException('Lead não encontrado');
    return lead;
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
