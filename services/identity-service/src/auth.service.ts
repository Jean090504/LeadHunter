import { BadRequestException, ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { hash, verify } from 'argon2';
import { SignJWT, jwtVerify } from 'jose';
import { Prisma } from './generated/client';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from './prisma.service';

export interface AccessIdentity { userId: string; sessionId: string }
export interface TokenPair { accessToken: string; refreshToken: string }
export interface ActiveSession { id: string; createdAt: Date; expiresAt: Date; current: boolean }
export interface SecurityActivity { id: string; sessionId: string; kind: 'LOGIN' | 'REFRESH' | 'LOGOUT' | 'SESSION_REVOKED' | 'ALL_SESSIONS_REVOKED' | 'REFRESH_REUSE_DETECTED' | 'PASSWORD_CHANGED'; createdAt: Date }

const REFRESH_LIFETIME_DAYS = 30;
// Hash Argon2id de uma senha fictícia pública; mantém o custo de verificação quando o e-mail não existe.
const UNKNOWN_USER_PASSWORD_HASH = '$argon2id$v=19$m=65536,t=3,p=4$GlGjDu5+K7ItXcYDd/l9dA$i9cEsoztE7pPMV3bHDOnlrj7mcPXVJTCKonltXiyXpk';

function fingerprint(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function newRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

@Injectable()
export class AuthService {
  private readonly key: Uint8Array;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new Error('JWT_SECRET deve ter ao menos 32 caracteres');
    this.key = new TextEncoder().encode(secret);
  }

  async register(email: string, password: string): Promise<{ id: string; email: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } });
    if (existing) throw new ConflictException('E-mail já cadastrado');
    try {
      return await this.prisma.user.create({ data: { email: normalizedEmail, passwordHash: await hash(password, { type: 2 }) }, select: { id: true, email: true } });
    } catch (error) {
      // O índice único resolve a corrida entre cadastros simultâneos do mesmo e-mail.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('E-mail já cadastrado');
      throw error;
    }
  }

  async login(email: string, password: string): Promise<TokenPair> {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    const passwordHash = user?.passwordHash ?? UNKNOWN_USER_PASSWORD_HASH;
    const passwordValid = await verify(passwordHash, password);
    if (!user || !passwordValid) throw new UnauthorizedException('Credenciais inválidas');
    const refreshToken = newRefreshToken();
    const session = await this.prisma.$transaction(async (tx) => {
      // A leitura bloqueante serializa login com ações que revogam todas as sessões da conta.
      const locked = await this.lockUserPassword(tx, user.id);
      if (!locked || locked !== user.passwordHash) throw new UnauthorizedException('Credenciais inválidas');
      const created = await tx.session.create({ data: { userId: user.id, tokenHash: fingerprint(refreshToken), expiresAt: this.refreshExpiry() }, select: { id: true } });
      await tx.securityEvent.create({ data: { userId: user.id, sessionId: created.id, kind: 'LOGIN' } });
      return created;
    });
    return { accessToken: await this.signAccessToken(user.id, session.id), refreshToken };
  }

  /** Consome o token anterior uma única vez; a atualização condicional protege contra refresh simultâneo. */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const tokenHash = fingerprint(refreshToken);
    const replacement = newRefreshToken();
    const now = new Date();
    const outcome = await this.prisma.$transaction(async (tx) => {
      const initial = await tx.session.findUnique({ where: { tokenHash }, select: { userId: true } });
      if (!initial) throw new UnauthorizedException('Sessão inválida');
      await this.lockUserPassword(tx, initial.userId);
      const session = await tx.session.findUnique({ where: { tokenHash }, select: { id: true, userId: true, familyId: true, expiresAt: true, revokedAt: true } });
      if (!session || session.expiresAt <= now) throw new UnauthorizedException('Sessão inválida');
      if (session.revokedAt) return { userId: session.userId, familyId: session.familyId, sessionId: session.id, replay: true } as const;
      const consumed = await tx.session.updateMany({ where: { id: session.id, revokedAt: null }, data: { revokedAt: now } });
      if (consumed.count !== 1) return { userId: session.userId, familyId: session.familyId, sessionId: session.id, replay: true } as const;
      const nextSession = await tx.session.create({ data: { userId: session.userId, familyId: session.familyId, tokenHash: fingerprint(replacement), expiresAt: this.refreshExpiry() }, select: { id: true } });
      await tx.securityEvent.create({ data: { userId: session.userId, sessionId: nextSession.id, kind: 'REFRESH' } });
      return { userId: session.userId, sessionId: nextSession.id, replay: false } as const;
    });
    if (outcome.replay) {
      // Reuso de um token consumido indica possível vazamento; a família inteira perde acesso.
      await this.prisma.$transaction(async (tx) => {
        const result = await tx.session.updateMany({ where: { familyId: outcome.familyId, revokedAt: null }, data: { revokedAt: now } });
        // Registra apenas a primeira revogação efetiva para não criar eventos ilimitados com um token antigo.
        if (result.count) await tx.securityEvent.create({ data: { userId: outcome.userId, sessionId: outcome.sessionId, kind: 'REFRESH_REUSE_DETECTED' } });
      });
      throw new UnauthorizedException('Sessão inválida');
    }
    return { accessToken: await this.signAccessToken(outcome.userId, outcome.sessionId), refreshToken: replacement };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const session = await tx.session.findUnique({ where: { tokenHash: fingerprint(refreshToken) }, select: { id: true, userId: true } });
      if (!session) return;
      const result = await tx.session.updateMany({ where: { id: session.id, revokedAt: null }, data: { revokedAt: new Date() } });
      if (result.count) await tx.securityEvent.create({ data: { userId: session.userId, sessionId: session.id, kind: 'LOGOUT' } });
    });
  }

  async changePassword(userId: string, sessionId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    if (!user || !(await verify(user.passwordHash, currentPassword))) throw new UnauthorizedException('Senha atual inválida');
    if (currentPassword === newPassword) throw new BadRequestException('A nova senha deve ser diferente');
    const passwordHash = await hash(newPassword, { type: 2 });
    await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockUserPassword(tx, userId);
      if (!locked || locked !== user.passwordHash) throw new UnauthorizedException('Senha atual inválida');
      const session = await tx.session.findUnique({ where: { id: sessionId }, select: { userId: true, revokedAt: true, expiresAt: true } });
      if (!session || session.userId !== userId || session.revokedAt || session.expiresAt <= new Date()) throw new UnauthorizedException('Sessão inválida');
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.securityEvent.create({ data: { userId, sessionId, kind: 'PASSWORD_CHANGED' } });
    });
  }

  private async lockUserPassword(tx: Prisma.TransactionClient, userId: string): Promise<string | null> {
    const rows = await tx.$queryRaw<{ passwordHash: string }[]>`SELECT "passwordHash" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    return rows[0]?.passwordHash ?? null;
  }

  async listSessions(userId: string, currentSessionId: string, page: number): Promise<{ items: ActiveSession[]; page: number; total: number }> {
    const where: Prisma.SessionWhereInput = { userId, revokedAt: null, expiresAt: { gt: new Date() } };
    const [sessions, total] = await Promise.all([
      this.prisma.session.findMany({ where, select: { id: true, createdAt: true, expiresAt: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 20, take: 20 }),
      this.prisma.session.count({ where }),
    ]);
    return { items: sessions.map((session) => ({ ...session, current: session.id === currentSessionId })), page, total };
  }

  async listSecurityActivity(userId: string, page: number): Promise<{ items: SecurityActivity[]; page: number; total: number }> {
    const where: Prisma.SecurityEventWhereInput = { userId };
    const [items, total] = await Promise.all([
      this.prisma.securityEvent.findMany({ where, select: { id: true, sessionId: true, kind: true, createdAt: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 20, take: 20 }),
      this.prisma.securityEvent.count({ where }),
    ]);
    return { items, page, total };
  }

  async revokeSession(userId: string, sessionId: string): Promise<{ revoked: boolean }> {
    // O usuário autenticado faz parte do filtro para impedir revogação de sessão de outra conta.
    const revoked = await this.prisma.$transaction(async (tx) => {
      const result = await tx.session.updateMany({ where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date() } });
      if (result.count) await tx.securityEvent.create({ data: { userId, sessionId, kind: 'SESSION_REVOKED' } });
      return result.count === 1;
    });
    return { revoked };
  }

  async revokeAllSessions(userId: string, sessionId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // O mesmo bloqueio usado por login e refresh impede sessões novas entre a conferência e a revogação.
      if (!(await this.lockUserPassword(tx, userId))) throw new UnauthorizedException('Sessão inválida');
      const current = await tx.session.findUnique({ where: { id: sessionId }, select: { userId: true, revokedAt: true, expiresAt: true } });
      if (!current || current.userId !== userId || current.revokedAt || current.expiresAt <= new Date()) throw new UnauthorizedException('Sessão inválida');
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.securityEvent.create({ data: { userId, sessionId, kind: 'ALL_SESSIONS_REVOKED' } });
    });
  }

  private refreshExpiry(): Date {
    return new Date(Date.now() + REFRESH_LIFETIME_DAYS * 24 * 60 * 60 * 1000);
  }

  private signAccessToken(userId: string, sessionId: string): Promise<string> {
    return new SignJWT({ sid: sessionId }).setProtectedHeader({ alg: 'HS256' }).setIssuer('leadhunter-identity').setAudience('leadhunter-api').setSubject(userId).setIssuedAt().setExpirationTime('15m').sign(this.key);
  }

  async verifyAccessToken(header: string | undefined): Promise<AccessIdentity> {
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Autenticação necessária');
    let userId: string;
    let sessionId: string;
    try {
      const { payload } = await jwtVerify(header.slice(7), this.key, { algorithms: ['HS256'], issuer: 'leadhunter-identity', audience: 'leadhunter-api' });
      if (!payload.sub || typeof payload.sid !== 'string') throw new Error('Token sem sessão');
      userId = payload.sub;
      sessionId = payload.sid;
    } catch {
      throw new UnauthorizedException('Token inválido');
    }
    // A verificação no banco faz logout, rotação e revogação da família valerem imediatamente.
    const session = await this.prisma.session.findUnique({ where: { id: sessionId }, select: { userId: true, revokedAt: true, expiresAt: true } });
    if (!session || session.userId !== userId || session.revokedAt || session.expiresAt <= new Date()) throw new UnauthorizedException('Token inválido');
    return { userId, sessionId };
  }
}
