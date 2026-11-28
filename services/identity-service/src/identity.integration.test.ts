import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { OrganizationController } from './organization.controller';
import { PrismaService } from './prisma.service';
import { RetentionService } from './retention.service';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const integration = testDatabaseUrl ? describe : describe.skip;

integration('Identity integration with PostgreSQL', () => {
  let prisma: PrismaService;
  let auth: AuthService;
  let organizations: OrganizationController;
  const createdUserIds: string[] = [];

  beforeAll(() => {
    if (!testDatabaseUrl || !new URL(testDatabaseUrl).pathname.endsWith('/identity_test')) throw new Error('TEST_DATABASE_URL deve apontar para identity_test');
    process.env.JWT_SECRET = 'integration-test-secret-with-at-least-32-characters';
    prisma = new PrismaService({ datasources: { db: { url: testDatabaseUrl } } });
    auth = new AuthService(prisma);
    organizations = new OrganizationController(auth, prisma);
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.$disconnect();
  });

  it('isola organizações e revoga a família ao reutilizar refresh token', async () => {
    const suffix = crypto.randomUUID();
    const first = await auth.register(`first-${suffix}@example.test`, 'integration-password-123');
    const second = await auth.register(`second-${suffix}@example.test`, 'integration-password-123');
    createdUserIds.push(first.id, second.id);

    const firstTokens = await auth.login(first.email, 'integration-password-123');
    const secondTokens = await auth.login(second.email, 'integration-password-123');
    const created = await organizations.create(`Bearer ${firstTokens.accessToken}`, { name: 'Empresa de integração' });

    expect((await organizations.list(`Bearer ${firstTokens.accessToken}`)).map((item) => item.id)).toContain(created.id);
    expect(await organizations.list(`Bearer ${secondTokens.accessToken}`)).toEqual([]);

    const rotated = await auth.refresh(firstTokens.refreshToken);
    await expect(organizations.list(`Bearer ${firstTokens.accessToken}`)).rejects.toThrow('Token inválido');
    expect((await organizations.list(`Bearer ${rotated.accessToken}`)).map((item) => item.id)).toContain(created.id);
    await expect(auth.refresh(firstTokens.refreshToken)).rejects.toThrow('Sessão inválida');
    await expect(auth.refresh(rotated.refreshToken)).rejects.toThrow('Sessão inválida');
    await expect(organizations.list(`Bearer ${rotated.accessToken}`)).rejects.toThrow('Token inválido');
    expect((await organizations.list(`Bearer ${secondTokens.accessToken}`))).toEqual([]);
    await auth.logout(secondTokens.refreshToken);
    await expect(organizations.list(`Bearer ${secondTokens.accessToken}`)).rejects.toThrow('Token inválido');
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
    await expect(auth.verifyAccessToken(`Bearer ${otherTokens.accessToken}`)).resolves.toMatchObject({ userId: second.id });
    expect(await controller.revokeSession(`Bearer ${secondTokens.accessToken}`, olderSession.id)).toEqual({ revoked: true });
    await expect(auth.verifyAccessToken(`Bearer ${firstTokens.accessToken}`)).rejects.toThrow('Token inválido');
    expect(await controller.revokeSession(`Bearer ${secondTokens.accessToken}`, olderSession.id)).toEqual({ revoked: false });
    expect(await controller.revokeSession(`Bearer ${secondTokens.accessToken}`, currentSession.id)).toEqual({ revoked: true });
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
    expect(await new RetentionService(prisma).purge(now)).toBe(501);
    expect(await prisma.session.findUnique({ where: { id: expired.id } })).toBeNull();
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(2);
    await expect(auth.verifyAccessToken(`Bearer ${activeTokens.accessToken}`)).resolves.toMatchObject({ userId: user.id });
    await expect(auth.refresh(revokedTokens.refreshToken)).rejects.toThrow('Sessão inválida');
    await expect(auth.verifyAccessToken(`Bearer ${activeTokens.accessToken}`)).resolves.toMatchObject({ userId: user.id });
    expect(await new RetentionService(prisma).purge(now)).toBe(0);
  });
});
