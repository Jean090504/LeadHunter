import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { OrganizationController } from './organization.controller';
import { PrismaService } from './prisma.service';
import { RetentionService } from './retention.service';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const originalDatabaseUrl = process.env.DATABASE_URL;
const integration = testDatabaseUrl ? describe : describe.skip;

integration('Identity integration with PostgreSQL', () => {
  let prisma: PrismaService;
  let auth: AuthService;
  let organizations: OrganizationController;
  const createdUserIds: string[] = [];
  const createdOrganizationIds: string[] = [];

  beforeAll(() => {
    if (!testDatabaseUrl || !new URL(testDatabaseUrl).pathname.endsWith('/identity_test')) throw new Error('TEST_DATABASE_URL deve apontar para identity_test');
    // O módulo HTTP cria outro PrismaClient; ele deve usar o mesmo banco de teste dos casos diretos.
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.JWT_SECRET = 'integration-test-secret-with-at-least-32-characters';
    prisma = new PrismaService({ datasources: { db: { url: testDatabaseUrl } } });
    auth = new AuthService(prisma);
    organizations = new OrganizationController(auth, prisma);
  });

  afterAll(async () => {
    try {
      if (!prisma) return;
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      await prisma.organization.deleteMany({ where: { id: { in: createdOrganizationIds } } });
      await prisma.$disconnect();
    } finally {
      if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  it('aceita convite uma vez, limita criação ao proprietário e remove convite vencido', async () => {
    const suffix = crypto.randomUUID();
    const owner = await auth.register(`invite-owner-${suffix}@example.test`, 'integration-password-123');
    const member = await auth.register(`invite-member-${suffix}@example.test`, 'integration-password-123');
    const outsider = await auth.register(`invite-outsider-${suffix}@example.test`, 'integration-password-123');
    createdUserIds.push(owner.id, member.id, outsider.id);
    const ownerToken = (await auth.login(owner.email, 'integration-password-123')).accessToken;
    const memberToken = (await auth.login(member.email, 'integration-password-123')).accessToken;
    const outsiderToken = (await auth.login(outsider.email, 'integration-password-123')).accessToken;
    const organization = await organizations.create(`Bearer ${ownerToken}`, { name: 'Organização fixture de convites' });
    createdOrganizationIds.push(organization.id);
    await expect(organizations.createInvitation(`Bearer ${memberToken}`, organization.id)).rejects.toThrow('Apenas o proprietário');
    const invitation = await organizations.createInvitation(`Bearer ${ownerToken}`, organization.id);
    expect(invitation.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await prisma.organizationInvitation.count({ where: { organizationId: organization.id, tokenHash: invitation.token } })).toBe(0);
    expect(await organizations.acceptInvitation(`Bearer ${memberToken}`, { token: invitation.token })).toEqual({ organizationId: organization.id });
    expect(await organizations.access(`Bearer ${memberToken}`, organization.id)).toEqual({ role: 'MEMBER', userId: member.id });
    await expect(organizations.acceptInvitation(`Bearer ${outsiderToken}`, { token: invitation.token })).rejects.toThrow('Convite inválido');
    const expiring = await organizations.createInvitation(`Bearer ${ownerToken}`, organization.id);
    await prisma.organizationInvitation.updateMany({ where: { organizationId: organization.id, acceptedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(organizations.acceptInvitation(`Bearer ${outsiderToken}`, { token: expiring.token })).rejects.toThrow('Convite inválido');
    const purged = await new RetentionService(prisma).purge(new Date());
    expect(purged.deletedInvitations).toBeGreaterThanOrEqual(1);
    expect(await prisma.organizationInvitation.count({ where: { organizationId: organization.id } })).toBe(1);
  });

  it('lista e revoga apenas convites pendentes da própria organização', async () => {
    const suffix = crypto.randomUUID();
    const owner = await auth.register(`revoke-owner-${suffix}@example.test`, 'integration-password-123');
    const otherOwner = await auth.register(`revoke-other-${suffix}@example.test`, 'integration-password-123');
    const member = await auth.register(`revoke-member-${suffix}@example.test`, 'integration-password-123');
    createdUserIds.push(owner.id, otherOwner.id, member.id);
    const ownerToken = (await auth.login(owner.email, 'integration-password-123')).accessToken;
    const otherToken = (await auth.login(otherOwner.email, 'integration-password-123')).accessToken;
    const memberToken = (await auth.login(member.email, 'integration-password-123')).accessToken;
    const organization = await organizations.create(`Bearer ${ownerToken}`, { name: 'Organização fixture de revogação' });
    const otherOrganization = await organizations.create(`Bearer ${otherToken}`, { name: 'Outra organização fixture' });
    createdOrganizationIds.push(organization.id, otherOrganization.id);
    const invitation = await organizations.createInvitation(`Bearer ${ownerToken}`, organization.id);
    const listed = await organizations.listInvitations(`Bearer ${ownerToken}`, organization.id);
    expect(listed).toMatchObject({ page: 1, total: 1, items: [{ id: expect.any(String) }] });
    expect(JSON.stringify(listed)).not.toContain(invitation.token);
    const invitationId = listed.items[0]!.id;
    await expect(organizations.listInvitations(`Bearer ${otherToken}`, organization.id)).rejects.toThrow('Apenas o proprietário');
    await expect(organizations.revokeInvitation(`Bearer ${otherToken}`, organization.id, invitationId)).rejects.toThrow('Apenas o proprietário');
    expect(await organizations.revokeInvitation(`Bearer ${otherToken}`, otherOrganization.id, invitationId)).toEqual({ revoked: false });
    expect(await organizations.revokeInvitation(`Bearer ${ownerToken}`, organization.id, invitationId)).toEqual({ revoked: true });
    expect(await organizations.revokeInvitation(`Bearer ${ownerToken}`, organization.id, invitationId)).toEqual({ revoked: false });
    expect((await organizations.listInvitations(`Bearer ${ownerToken}`, organization.id)).total).toBe(0);
    await expect(organizations.acceptInvitation(`Bearer ${memberToken}`, { token: invitation.token })).rejects.toThrow('Convite inválido');
  });

  it('isola organizações e revoga a família ao reutilizar refresh token', async () => {
    const suffix = crypto.randomUUID();
    const first = await auth.register(`first-${suffix}@example.test`, 'integration-password-123');
    const second = await auth.register(`second-${suffix}@example.test`, 'integration-password-123');
    createdUserIds.push(first.id, second.id);

    const firstTokens = await auth.login(first.email, 'integration-password-123');
    const secondTokens = await auth.login(second.email, 'integration-password-123');
    const created = await organizations.create(`Bearer ${firstTokens.accessToken}`, { name: 'Empresa de integração' });
    createdOrganizationIds.push(created.id);

    expect((await organizations.list(`Bearer ${firstTokens.accessToken}`)).map((item) => item.id)).toContain(created.id);
    expect(await organizations.list(`Bearer ${secondTokens.accessToken}`)).toEqual([]);

    const rotated = await auth.refresh(firstTokens.refreshToken);
    await expect(organizations.list(`Bearer ${firstTokens.accessToken}`)).rejects.toThrow('Token inválido');
    expect((await organizations.list(`Bearer ${rotated.accessToken}`)).map((item) => item.id)).toContain(created.id);
    await expect(auth.refresh(firstTokens.refreshToken)).rejects.toThrow('Sessão inválida');
    await expect(auth.refresh(firstTokens.refreshToken)).rejects.toThrow('Sessão inválida');
    await expect(auth.refresh(rotated.refreshToken)).rejects.toThrow('Sessão inválida');
    await expect(organizations.list(`Bearer ${rotated.accessToken}`)).rejects.toThrow('Token inválido');
    expect((await organizations.list(`Bearer ${secondTokens.accessToken}`))).toEqual([]);
    await auth.logout(secondTokens.refreshToken);
    await expect(organizations.list(`Bearer ${secondTokens.accessToken}`)).rejects.toThrow('Token inválido');
    const events = await prisma.securityEvent.findMany({ where: { userId: first.id }, select: { kind: true } });
    expect(events.map((event) => event.kind)).toEqual(expect.arrayContaining(['LOGIN', 'REFRESH', 'REFRESH_REUSE_DETECTED']));
    expect(events.filter((event) => event.kind === 'REFRESH_REUSE_DETECTED')).toHaveLength(1);
    expect(await prisma.securityEvent.count({ where: { userId: second.id, kind: 'LOGOUT' } })).toBe(1);
  });

  it('lista apenas sessões próprias e revoga acesso por sessão', async () => {
    const suffix = crypto.randomUUID();
    const first = await auth.register(`sessions-first-${suffix}@example.test`, 'integration-password-123');
    const second = await auth.register(`sessions-second-${suffix}@example.test`, 'integration-password-123');
    createdUserIds.push(first.id, second.id);
    const firstTokens = await auth.login(first.email, 'integration-password-123');
    const secondTokens = await auth.login(first.email, 'integration-password-123');
    const otherTokens = await auth.login(second.email, 'integration-password-123');
    const controller = new AuthController(auth);
    const ownSessions = await controller.listSessions(`Bearer ${secondTokens.accessToken}`, { page: '1' });
    const otherSessions = await controller.listSessions(`Bearer ${otherTokens.accessToken}`, {});
    expect(ownSessions.total).toBe(2);
    expect(ownSessions.items).toHaveLength(2);
    expect(ownSessions.items.filter((session) => session.current)).toHaveLength(1);
    expect(otherSessions.total).toBe(1);
    expect(ownSessions.items.map((session) => session.id)).not.toContain(otherSessions.items[0]?.id);
    expect(JSON.stringify(ownSessions)).not.toContain('tokenHash');
    const otherSessionId = otherSessions.items[0]?.id;
    const olderSession = ownSessions.items.find((session) => !session.current);
    const currentSession = ownSessions.items.find((session) => session.current);
    if (!otherSessionId || !olderSession || !currentSession) throw new Error('Sessões de teste ausentes');
    await expect(controller.revokeSession(`Bearer ${secondTokens.accessToken}`, 'invalid')).rejects.toThrow('Sessão inválida');
    expect(await controller.revokeSession(`Bearer ${secondTokens.accessToken}`, otherSessionId)).toEqual({ revoked: false });
    expect(await prisma.securityEvent.count({ where: { userId: first.id, kind: 'SESSION_REVOKED' } })).toBe(0);
    await expect(auth.verifyAccessToken(`Bearer ${otherTokens.accessToken}`)).resolves.toMatchObject({ userId: second.id });
    expect(await controller.revokeSession(`Bearer ${secondTokens.accessToken}`, olderSession.id)).toEqual({ revoked: true });
    await expect(auth.verifyAccessToken(`Bearer ${firstTokens.accessToken}`)).rejects.toThrow('Token inválido');
    expect(await controller.revokeSession(`Bearer ${secondTokens.accessToken}`, olderSession.id)).toEqual({ revoked: false });
    expect(await controller.revokeSession(`Bearer ${secondTokens.accessToken}`, currentSession.id)).toEqual({ revoked: true });
    expect(await prisma.securityEvent.count({ where: { userId: first.id, kind: 'SESSION_REVOKED' } })).toBe(2);
    await expect(auth.verifyAccessToken(`Bearer ${secondTokens.accessToken}`)).rejects.toThrow('Token inválido');
  });

  it('remove sessões vencidas e preserva hashes revogados ainda válidos', async () => {
    const suffix = crypto.randomUUID();
    const user = await auth.register(`retention-${suffix}@example.test`, 'integration-password-123');
    createdUserIds.push(user.id);
    const activeTokens = await auth.login(user.email, 'integration-password-123');
    const revokedTokens = await auth.login(user.email, 'integration-password-123');
    await auth.logout(revokedTokens.refreshToken);
    const expired = await prisma.session.create({ data: {
      userId: user.id,
      tokenHash: `expired-${suffix}`,
      expiresAt: new Date(Date.now() - 60_000),
      revokedAt: new Date(Date.now() - 120_000),
    } });
    await prisma.session.createMany({ data: Array.from({ length: 500 }, (_, index) => ({
      userId: user.id,
      tokenHash: `expired-${suffix}-${index}`,
      expiresAt: new Date(Date.now() - 60_000),
    })) });
    const now = new Date();
    await prisma.securityEvent.create({ data: { userId: user.id, sessionId: expired.id, kind: 'LOGOUT', createdAt: new Date(now.getTime() - 91 * 24 * 60 * 60 * 1000) } });
    expect(await new RetentionService(prisma).purge(now)).toEqual({ deletedSessions: 501, deletedSecurityEvents: 1, deletedInvitations: 0 });
    expect(await prisma.session.findUnique({ where: { id: expired.id } })).toBeNull();
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(2);
    await expect(auth.verifyAccessToken(`Bearer ${activeTokens.accessToken}`)).resolves.toMatchObject({ userId: user.id });
    await expect(auth.refresh(revokedTokens.refreshToken)).rejects.toThrow('Sessão inválida');
    await expect(auth.verifyAccessToken(`Bearer ${activeTokens.accessToken}`)).resolves.toMatchObject({ userId: user.id });
    expect(await new RetentionService(prisma).purge(now)).toEqual({ deletedSessions: 0, deletedSecurityEvents: 0, deletedInvitations: 0 });
  });

  it('mantém o contrato HTTP de sessões e bloqueia acesso após revogação', async () => {
    const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
    try {
      const suffix = crypto.randomUUID();
      const firstEmail = `http-first-${suffix}@example.test`;
      const secondEmail = `http-second-${suffix}@example.test`;
      for (const email of [firstEmail, secondEmail]) {
        const response = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { email, password: 'integration-password-123' } });
        expect(response.statusCode, response.body).toBe(201);
        createdUserIds.push(response.json<{ id: string }>().id);
      }
      const login = async (email: string): Promise<{ accessToken: string }> => {
        const response = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email, password: 'integration-password-123' } });
        expect(response.statusCode).toBe(201);
        return response.json<{ accessToken: string }>();
      };
      const first = await login(firstEmail);
      const second = await login(secondEmail);
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions' })).statusCode).toBe(401);
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/security-events' })).statusCode).toBe(401);
      const firstList = await app.inject({ method: 'GET', url: '/api/v1/auth/sessions?page=1', headers: { authorization: `Bearer ${first.accessToken}` } });
      const secondList = await app.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: { authorization: `Bearer ${second.accessToken}` } });
      expect(firstList.statusCode).toBe(200);
      expect(secondList.statusCode).toBe(200);
      const firstBody = firstList.json<{ items: { id: string; current: boolean }[]; total: number; page: number }>();
      const secondBody = secondList.json<{ items: { id: string }[]; total: number }>();
      expect(firstBody).toMatchObject({ page: 1, total: 1, items: [{ current: true }] });
      expect(secondBody.total).toBe(1);
      expect(JSON.stringify(firstBody)).not.toContain('tokenHash');
      const firstId = firstBody.items[0]?.id;
      const secondId = secondBody.items[0]?.id;
      if (!firstId || !secondId) throw new Error('Sessões de teste ausentes');
      const activity = await app.inject({ method: 'GET', url: '/api/v1/auth/security-events?page=1', headers: { authorization: `Bearer ${first.accessToken}` } });
      expect(activity.statusCode).toBe(200);
      const activityBody = activity.json<{ items: { sessionId: string; kind: string }[]; total: number; page: number }>();
      expect(activityBody).toMatchObject({ page: 1, total: 1, items: [{ sessionId: firstId, kind: 'LOGIN' }] });
      expect(JSON.stringify(activityBody)).not.toContain(firstEmail);
      expect(JSON.stringify(activityBody)).not.toContain('tokenHash');
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/security-events?page=01', headers: { authorization: `Bearer ${first.accessToken}` } })).statusCode).toBe(400);
      const otherActivity = await app.inject({ method: 'GET', url: '/api/v1/auth/security-events', headers: { authorization: `Bearer ${second.accessToken}` } });
      expect(otherActivity.json<{ items: { sessionId: string }[] }>().items.map((item) => item.sessionId)).not.toContain(firstId);
      const exportUrl = (section: string, after?: string): string => `/api/v1/auth/data-export/${section}${after ? `?after=${after}` : ''}`;
      expect((await app.inject({ method: 'GET', url: exportUrl('profile') })).statusCode).toBe(401);
      const profile = await app.inject({ method: 'GET', url: exportUrl('profile'), headers: { authorization: `Bearer ${first.accessToken}` } });
      expect(profile.statusCode).toBe(200);
      expect(profile.headers['cache-control']).toBe('no-store');
      expect(profile.json()).toMatchObject({ items: [{ email: firstEmail }], nextCursor: null });
      expect(JSON.stringify(profile.json())).not.toContain('passwordHash');
      const firstUserId = profile.json<{ items: { id: string }[] }>().items[0]?.id;
      if (!firstUserId) throw new Error('Usuário de teste ausente');
      const organization = await app.inject({ method: 'POST', url: '/api/v1/organizations', headers: { authorization: `Bearer ${first.accessToken}` }, payload: { name: 'Organização fixture de exportação' } });
      expect(organization.statusCode).toBe(201);
      createdOrganizationIds.push(organization.json<{ id: string }>().id);
      const memberships = await app.inject({ method: 'GET', url: exportUrl('memberships'), headers: { authorization: `Bearer ${first.accessToken}` } });
      expect(memberships.json()).toMatchObject({ items: [{ organizationId: organization.json<{ id: string }>().id, role: 'OWNER' }], nextCursor: null });
      const foreignMemberships = await app.inject({ method: 'GET', url: exportUrl('memberships'), headers: { authorization: `Bearer ${second.accessToken}` } });
      expect(foreignMemberships.json()).toEqual({ items: [], nextCursor: null });
      const exportedSessions = await app.inject({ method: 'GET', url: exportUrl('sessions'), headers: { authorization: `Bearer ${first.accessToken}` } });
      expect(exportedSessions.json()).toMatchObject({ items: [{ id: firstId }], nextCursor: null });
      expect(JSON.stringify(exportedSessions.json())).not.toContain('tokenHash');
      await prisma.securityEvent.createMany({ data: Array.from({ length: 100 }, (_, index) => ({ userId: firstUserId, sessionId: firstId, kind: 'LOGIN' as const, createdAt: new Date(Date.now() - (index + 1) * 1000) })) });
      const eventPage = await app.inject({ method: 'GET', url: exportUrl('security-events'), headers: { authorization: `Bearer ${first.accessToken}` } });
      const eventBody = eventPage.json<{ items: { id: string }[]; nextCursor: string | null }>();
      expect(eventBody.items).toHaveLength(100);
      expect(eventBody.nextCursor).toBe(eventBody.items[99]?.id);
      if (!eventBody.nextCursor) throw new Error('Cursor de exportação ausente');
      const lastPage = await app.inject({ method: 'GET', url: exportUrl('security-events', eventBody.nextCursor), headers: { authorization: `Bearer ${first.accessToken}` } });
      const lastBody = lastPage.json<{ items: { id: string }[]; nextCursor: string | null }>();
      expect(lastBody.items).toHaveLength(1);
      expect(lastBody.nextCursor).toBeNull();
      expect(new Set([...eventBody.items, ...lastBody.items].map((item) => item.id)).size).toBe(101);
      expect((await app.inject({ method: 'GET', url: exportUrl('unknown'), headers: { authorization: `Bearer ${first.accessToken}` } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'GET', url: exportUrl('sessions', 'invalid'), headers: { authorization: `Bearer ${first.accessToken}` } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions?page=0', headers: { authorization: `Bearer ${first.accessToken}` } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions?page=01', headers: { authorization: `Bearer ${first.accessToken}` } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url: '/api/v1/auth/sessions/invalid/revoke', headers: { authorization: `Bearer ${first.accessToken}` } })).statusCode).toBe(400);
      const foreign = await app.inject({ method: 'POST', url: `/api/v1/auth/sessions/${secondId}/revoke`, headers: { authorization: `Bearer ${first.accessToken}` } });
      expect(foreign.statusCode).toBe(201);
      expect(foreign.json()).toEqual({ revoked: false });
      const own = await app.inject({ method: 'POST', url: `/api/v1/auth/sessions/${firstId}/revoke`, headers: { authorization: `Bearer ${first.accessToken}` } });
      expect(own.statusCode).toBe(201);
      expect(own.json()).toEqual({ revoked: true });
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: { authorization: `Bearer ${first.accessToken}` } })).statusCode).toBe(401);
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: { authorization: `Bearer ${second.accessToken}` } })).statusCode).toBe(200);
    } finally { await app.close(); }
  });

  it('troca a senha por HTTP e revoga todas as sessões da conta', async () => {
    const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
    try {
      const suffix = crypto.randomUUID();
      const email = `password-${suffix}@example.test`;
      const otherEmail = `other-password-${suffix}@example.test`;
      const oldPassword = 'integration-password-123';
      const newPassword = 'replacement-password-456';
      for (const address of [email, otherEmail]) {
        const registered = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { email: address, password: oldPassword } });
        expect(registered.statusCode).toBe(201);
        createdUserIds.push(registered.json<{ id: string }>().id);
      }
      const login = (address: string, password: string): ReturnType<typeof app.inject> => app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: address, password } });
      const first = (await login(email, oldPassword)).json<{ accessToken: string; refreshToken: string }>();
      const second = (await login(email, oldPassword)).json<{ accessToken: string; refreshToken: string }>();
      const other = (await login(otherEmail, oldPassword)).json<{ accessToken: string }>();
      const url = '/api/v1/auth/change-password';
      expect((await app.inject({ method: 'POST', url, payload: { currentPassword: oldPassword, newPassword } })).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url, headers: { authorization: `Bearer ${first.accessToken}` }, payload: { currentPassword: 'incorrect-password-123', newPassword } })).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url, headers: { authorization: `Bearer ${first.accessToken}` }, payload: { currentPassword: oldPassword, newPassword: oldPassword } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url, headers: { authorization: `Bearer ${first.accessToken}` }, payload: { currentPassword: oldPassword, newPassword } })).statusCode).toBe(201);
      for (const token of [first.accessToken, second.accessToken]) {
        expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: { authorization: `Bearer ${token}` } })).statusCode).toBe(401);
      }
      expect((await app.inject({ method: 'POST', url: '/api/v1/auth/refresh', payload: { refreshToken: second.refreshToken } })).statusCode).toBe(401);
      expect((await login(email, oldPassword)).statusCode).toBe(401);
      const renewed = await login(email, newPassword);
      expect(renewed.statusCode).toBe(201);
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/security-events', headers: { authorization: `Bearer ${renewed.json<{ accessToken: string }>().accessToken}` } })).json<{ items: { kind: string }[] }>().items.map((item) => item.kind)).toContain('PASSWORD_CHANGED');
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: { authorization: `Bearer ${other.accessToken}` } })).statusCode).toBe(200);
    } finally { await app.close(); }
  });

  it('encerra todas as sessões próprias por HTTP sem afetar outra conta', async () => {
    const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
    try {
      const suffix = crypto.randomUUID();
      const email = `revoke-all-${suffix}@example.test`;
      const otherEmail = `revoke-all-other-${suffix}@example.test`;
      for (const address of [email, otherEmail]) {
        const registered = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { email: address, password: 'integration-password-123' } });
        expect(registered.statusCode).toBe(201);
        createdUserIds.push(registered.json<{ id: string }>().id);
      }
      const login = async (address: string): Promise<{ accessToken: string; refreshToken: string }> => {
        const response = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: address, password: 'integration-password-123' } });
        expect(response.statusCode).toBe(201);
        return response.json<{ accessToken: string; refreshToken: string }>();
      };
      const first = await login(email);
      const second = await login(email);
      const other = await login(otherEmail);
      const url = '/api/v1/auth/sessions/revoke-all';
      expect((await app.inject({ method: 'POST', url })).statusCode).toBe(401);
      const result = await app.inject({ method: 'POST', url, headers: { authorization: `Bearer ${first.accessToken}` } });
      expect(result.statusCode).toBe(201);
      expect(result.json()).toEqual({ success: true });
      for (const token of [first.accessToken, second.accessToken]) {
        expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: { authorization: `Bearer ${token}` } })).statusCode).toBe(401);
      }
      expect((await app.inject({ method: 'POST', url: '/api/v1/auth/refresh', payload: { refreshToken: second.refreshToken } })).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url, headers: { authorization: `Bearer ${first.accessToken}` } })).statusCode).toBe(401);
      expect((await app.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: { authorization: `Bearer ${other.accessToken}` } })).statusCode).toBe(200);
      const renewed = await login(email);
      const events = await app.inject({ method: 'GET', url: '/api/v1/auth/security-events', headers: { authorization: `Bearer ${renewed.accessToken}` } });
      expect(events.json<{ items: { kind: string }[] }>().items.filter((item) => item.kind === 'ALL_SESSIONS_REVOKED')).toHaveLength(1);
    } finally { await app.close(); }
  });
});
