import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Headers, Inject, Param, Post, Query } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from './generated/client';
import { AuthService } from './auth.service';
import { PrismaService } from './prisma.service';

const createOrganization = z.object({ name: z.string().trim().min(2).max(120) });
const acceptInvitation = z.strictObject({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const INVITATION_LIFETIME_MS = 24 * 60 * 60 * 1000;

@Controller('organizations')
export class OrganizationController {
  constructor(@Inject(AuthService) private readonly auth: AuthService, @Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Post()
  async create(@Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<{ id: string; name: string }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    const parsed = createOrganization.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Nome da organização inválido');
    return this.prisma.organization.create({ data: { name: parsed.data.name, memberships: { create: { userId, role: 'OWNER' } } }, select: { id: true, name: true } });
  }

  @Get()
  async list(@Headers('authorization') authorization: string | undefined): Promise<Array<{ id: string; name: string; role: string }>> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    // A consulta parte da associação autenticada para impedir enumeração entre organizações.
    const memberships = await this.prisma.membership.findMany({ where: { userId }, select: { role: true, organization: { select: { id: true, name: true } } } });
    return memberships.map(({ role, organization }) => ({ ...organization, role }));
  }

  @Get(':organizationId/access')
  async access(@Headers('authorization') authorization: string | undefined, @Param('organizationId') organizationId: string): Promise<{ role: string; userId: string }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    const membership = await this.prisma.membership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } });
    if (!membership) throw new ForbiddenException('Organização sem acesso');
    return { role: membership.role, userId };
  }

  @Post(':organizationId/invitations')
  async createInvitation(@Headers('authorization') authorization: string | undefined, @Param('organizationId') organizationId: string): Promise<{ token: string; expiresAt: Date }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    await this.requireOwner(userId, organizationId);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITATION_LIFETIME_MS);
    await this.prisma.organizationInvitation.create({ data: { organizationId, createdById: userId, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt } });
    // O código em texto claro só aparece nesta resposta; não deve ser registrado em logs.
    return { token, expiresAt };
  }

  @Get(':organizationId/invitations')
  async listInvitations(@Headers('authorization') authorization: string | undefined, @Param('organizationId') organizationId: string, @Query('page') rawPage?: string): Promise<{ items: Array<{ id: string; createdAt: Date; expiresAt: Date }>; page: number; total: number }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    await this.requireOwner(userId, organizationId);
    if (rawPage !== undefined && (typeof rawPage !== 'string' || !/^[1-9]\d{0,4}$/.test(rawPage) || Number(rawPage) > 10000)) throw new BadRequestException('Página inválida');
    const page = Number(rawPage ?? 1);
    const where = { organizationId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.organizationInvitation.findMany({ where, select: { id: true, createdAt: true, expiresAt: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 20, take: 20 }),
      this.prisma.organizationInvitation.count({ where }),
    ]);
    return { items, page, total };
  }

  @Post(':organizationId/invitations/:invitationId/revoke')
  async revokeInvitation(@Headers('authorization') authorization: string | undefined, @Param('organizationId') organizationId: string, @Param('invitationId') invitationId: string): Promise<{ revoked: boolean }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    await this.requireOwner(userId, organizationId);
    if (!z.uuid().safeParse(invitationId).success) throw new BadRequestException('Convite inválido');
    const revoked = await this.prisma.organizationInvitation.updateMany({ where: { id: invitationId, organizationId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date(), revokedById: userId } });
    return { revoked: revoked.count === 1 };
  }

  @Post('invitations/accept')
  async acceptInvitation(@Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<{ organizationId: string }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    const parsed = acceptInvitation.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Convite inválido');
    const tokenHash = createHash('sha256').update(parsed.data.token).digest('hex');
    const now = new Date();
    try {
      return await this.prisma.$transaction(async (tx) => {
        const invitation = await tx.organizationInvitation.findUnique({ where: { tokenHash }, select: { id: true, organizationId: true } });
        if (!invitation) throw new BadRequestException('Convite inválido ou vencido');
        const consumed = await tx.organizationInvitation.updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { acceptedAt: now, acceptedById: userId } });
        if (consumed.count !== 1) throw new BadRequestException('Convite inválido ou vencido');
        // A associação e o consumo são atômicos; uma falha desfaz ambos.
        await tx.membership.create({ data: { userId, organizationId: invitation.organizationId, role: 'MEMBER' } });
        return { organizationId: invitation.organizationId };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Você já participa desta organização');
      throw error;
    }
  }

  private async requireOwner(userId: string, organizationId: string): Promise<void> {
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    const membership = await this.prisma.membership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } });
    if (membership?.role !== 'OWNER') throw new ForbiddenException('Apenas o proprietário pode gerenciar convites');
  }
}
