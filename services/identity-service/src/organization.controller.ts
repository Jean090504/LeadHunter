import { BadRequestException, Body, Controller, ForbiddenException, Get, Headers, Inject, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { PrismaService } from './prisma.service';

const createOrganization = z.object({ name: z.string().trim().min(2).max(120) });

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
}
