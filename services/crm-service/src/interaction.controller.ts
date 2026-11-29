import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Header, Headers, Inject, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { AccessService } from './access.service';
import { Prisma } from './generated/client';
import { PrismaService } from './prisma.service';

const input = z.strictObject({
  kind: z.enum(['CALL', 'EMAIL', 'MEETING', 'OTHER']),
  summary: z.string().trim().min(1).max(500),
  occurredAt: z.iso.datetime({ offset: true }),
});
const pageInput = z.strictObject({ page: z.coerce.number().int().min(1).max(1000).default(1) });
const interactionSelect = { id: true, actorUserId: true, kind: true, summary: true, occurredAt: true, createdAt: true } satisfies Prisma.LeadInteractionSelect;
type InteractionView = Prisma.LeadInteractionGetPayload<{ select: typeof interactionSelect }>;

@Controller('organizations/:organizationId/leads')
export class InteractionController {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(PrismaService) private readonly prisma: PrismaService) {}

  private validateId(value: string): string {
    if (!z.uuid().safeParse(value).success) throw new BadRequestException('Identificador inválido');
    return value;
  }

  private async activeLead(organizationId: string, leadId: string): Promise<void> {
    const lead = await this.prisma.lead.findFirst({ where: { id: leadId, organizationId, expiresAt: { gt: new Date() } }, select: { id: true } });
    if (!lead) throw new NotFoundException('Lead não encontrado');
  }

  @Post(':leadId/interactions')
  async create(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<InteractionView> {
    const id = this.validateId(organizationId);
    this.validateId(leadId);
    const actor = await this.access.requireMembership(id, authorization);
    const parsed = input.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Interação inválida');
    const occurredAt = new Date(parsed.data.occurredAt);
    if (occurredAt.getTime() > Date.now()) throw new BadRequestException('A interação não pode ocorrer no futuro');
    await this.activeLead(id, leadId);
    // A exclusão do lead remove a interação; registrar uma interação nunca estende sua retenção.
    return this.prisma.leadInteraction.create({ data: { organizationId: id, leadId, actorUserId: actor.userId, kind: parsed.data.kind, summary: parsed.data.summary, occurredAt }, select: interactionSelect });
  }

  @Get(':leadId/interactions')
  @Header('Cache-Control', 'no-store')
  async list(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: InteractionView[]; page: number; total: number }> {
    const id = this.validateId(organizationId);
    this.validateId(leadId);
    await this.access.requireMembership(id, authorization);
    const parsed = pageInput.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Página inválida');
    await this.activeLead(id, leadId);
    const where = { organizationId: id, leadId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.leadInteraction.findMany({ where, select: interactionSelect, orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }], skip: (parsed.data.page - 1) * 20, take: 20 }),
      this.prisma.leadInteraction.count({ where }),
    ]);
    return { items, page: parsed.data.page, total };
  }

  @Get('export/interactions')
  @Header('Cache-Control', 'no-store')
  async exportPage(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: (InteractionView & { leadId: string })[]; nextCursor: string | null }> {
    const id = this.validateId(organizationId);
    const actor = await this.access.requireMembership(id, authorization);
    if (actor.role !== 'OWNER') throw new ForbiddenException('Somente o proprietário pode exportar interações');
    const parsed = z.strictObject({ after: z.uuid().optional() }).safeParse(query);
    if (!parsed.success) throw new BadRequestException('Consulta de exportação inválida');
    const rows = await this.prisma.leadInteraction.findMany({
      where: { organizationId: id, lead: { organizationId: id, expiresAt: { gt: new Date() } }, ...(parsed.data.after ? { id: { gt: parsed.data.after } } : {}) },
      select: { ...interactionSelect, leadId: true }, orderBy: { id: 'asc' }, take: 101,
    });
    return { items: rows.slice(0, 100), nextCursor: rows.length > 100 ? rows[99]?.id ?? null : null };
  }

  @Delete(':leadId/interactions/:interactionId')
  async remove(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Param('interactionId') interactionId: string, @Headers('authorization') authorization: string | undefined): Promise<{ deleted: boolean }> {
    const id = this.validateId(organizationId);
    this.validateId(leadId);
    this.validateId(interactionId);
    const actor = await this.access.requireMembership(id, authorization);
    await this.activeLead(id, leadId);
    const interaction = await this.prisma.leadInteraction.findFirst({ where: { id: interactionId, leadId, organizationId: id }, select: { actorUserId: true } });
    if (!interaction) throw new NotFoundException('Interação não encontrada');
    if (actor.role !== 'OWNER' && actor.userId !== interaction.actorUserId) throw new ForbiddenException('Somente o autor ou proprietário pode excluir a interação');
    const deleted = await this.prisma.leadInteraction.deleteMany({ where: { id: interactionId, leadId, organizationId: id } });
    return { deleted: deleted.count === 1 };
  }
}
