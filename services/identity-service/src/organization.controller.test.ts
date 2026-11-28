import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { OrganizationController } from './organization.controller';
import { PrismaService } from './prisma.service';

describe('OrganizationController', () => {
  const auth = { verifyAccessToken: vi.fn() };
  const prisma = { membership: { findMany: vi.fn() }, organization: { create: vi.fn() } };
  const controller = new OrganizationController(auth as unknown as AuthService, prisma as unknown as PrismaService);

  beforeEach(() => {
    vi.resetAllMocks();
    auth.verifyAccessToken.mockResolvedValue({ userId: 'user-1' });
  });

  it('filtra organizações pelo usuário autenticado', async () => {
    prisma.membership.findMany.mockResolvedValue([{ role: 'OWNER', organization: { id: 'org-1', name: 'Minha empresa' } }]);
    await expect(controller.list('Bearer token')).resolves.toEqual([{ id: 'org-1', name: 'Minha empresa', role: 'OWNER' }]);
    expect(prisma.membership.findMany).toHaveBeenCalledWith({ where: { userId: 'user-1' }, select: { role: true, organization: { select: { id: true, name: true } } } });
  });

  it('atribui a nova organização ao usuário autenticado', async () => {
    prisma.organization.create.mockResolvedValue({ id: 'org-1', name: 'Minha empresa' });
    await controller.create('Bearer token', { name: 'Minha empresa' });
    expect(prisma.organization.create).toHaveBeenCalledWith({ data: { name: 'Minha empresa', memberships: { create: { userId: 'user-1', role: 'OWNER' } } }, select: { id: true, name: true } });
  });
});
