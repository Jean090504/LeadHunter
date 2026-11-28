import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { OrganizationController } from './organization.controller';
import { PrismaService } from './prisma.service';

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
});
