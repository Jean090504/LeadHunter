import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { PrismaService } from './prisma.service';
import { hash } from 'argon2';

describe('AuthService', () => {
  const previousSecret = process.env.JWT_SECRET;
  const prisma = { user: { findUnique: vi.fn(), create: vi.fn() }, session: { create: vi.fn(), updateMany: vi.fn() }, $transaction: vi.fn() };
  let auth: AuthService;

  beforeEach(() => {
    process.env.JWT_SECRET = 'a-test-secret-with-at-least-32-characters';
    vi.resetAllMocks();
    prisma.session.create.mockResolvedValue({ id: 'session-1' });
    auth = new AuthService(prisma as unknown as PrismaService);
  });

  afterEach(() => { process.env.JWT_SECRET = previousSecret; });

  it('normaliza e-mail e jamais retorna o hash no cadastro', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }: { data: { email: string; passwordHash: string } }) => {
      expect(data.email).toBe('user@example.com');
      expect(data.passwordHash).not.toBe('a-strong-password');
      return { id: 'user-1', email: data.email };
    });
    await expect(auth.register(' User@Example.com ', 'a-strong-password')).resolves.toEqual({ id: 'user-1', email: 'user@example.com' });
  });

  it('emite token verificável somente após validar a senha', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', passwordHash: await hash('correct-password') });
    await expect(auth.login('user@example.com', 'wrong-password')).rejects.toThrow('Credenciais inválidas');
    const { accessToken } = await auth.login('user@example.com', 'correct-password');
    await expect(auth.verifyAccessToken(`Bearer ${accessToken}`)).resolves.toEqual({ userId: 'user-1' });
    expect(prisma.session.create).toHaveBeenCalledOnce();
  });

  it('recusa refresh já consumido sem criar outra sessão', async () => {
    const transactionSession = { findUnique: vi.fn().mockResolvedValue({ id: 'session-1', userId: 'user-1', familyId: 'family-1', revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }), updateMany: vi.fn().mockResolvedValue({ count: 0 }), create: vi.fn() };
    prisma.$transaction.mockImplementation((callback: (tx: { session: typeof transactionSession }) => Promise<unknown>) => callback({ session: transactionSession }));
    await expect(auth.refresh('a-refresh-token-with-at-least-32-chars')).rejects.toThrow('Sessão inválida');
    expect(transactionSession.create).not.toHaveBeenCalled();
    expect(prisma.session.updateMany).toHaveBeenCalledWith({ where: { familyId: 'family-1', revokedAt: null }, data: { revokedAt: expect.any(Date) } });
  });

  it('rotaciona refresh token e invalida o anterior', async () => {
    const transactionSession = { findUnique: vi.fn().mockResolvedValue({ id: 'session-1', userId: 'user-1', familyId: 'family-1', revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }), updateMany: vi.fn().mockResolvedValue({ count: 1 }), create: vi.fn().mockResolvedValue({ id: 'session-2' }) };
    prisma.$transaction.mockImplementation((callback: (tx: { session: typeof transactionSession }) => Promise<unknown>) => callback({ session: transactionSession }));
    const previous = 'a-refresh-token-with-at-least-32-chars';
    const tokens = await auth.refresh(previous);
    expect(tokens.refreshToken).not.toBe(previous);
    expect(transactionSession.updateMany).toHaveBeenCalledWith({ where: { id: 'session-1', revokedAt: null }, data: { revokedAt: expect.any(Date) } });
    expect(transactionSession.create).toHaveBeenCalledOnce();
    expect(transactionSession.create).toHaveBeenCalledWith({ data: { userId: 'user-1', familyId: 'family-1', tokenHash: expect.any(String), expiresAt: expect.any(Date) } });
    await expect(auth.verifyAccessToken(`Bearer ${tokens.accessToken}`)).resolves.toEqual({ userId: 'user-1' });
  });

  it('recusa token inválido', async () => {
    await expect(auth.verifyAccessToken('Bearer invalid')).rejects.toThrow('Token inválido');
  });
});
