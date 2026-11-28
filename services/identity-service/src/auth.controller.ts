import { BadRequestException, Body, Controller, Get, Headers, Inject, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { ActiveSession, AuthService, SecurityActivity, TokenPair } from './auth.service';

const credentials = z.object({ email: z.email(), password: z.string().min(12).max(128) });
const refreshRequest = z.object({ refreshToken: z.string().min(32).max(256) });
const changePasswordRequest = z.object({ currentPassword: z.string().min(12).max(128), newPassword: z.string().min(12).max(128) });
const sessionListQuery = z.object({ page: z.string().regex(/^[1-9]\d{0,4}$/).transform(Number).refine((page) => page <= 10000).default(1) });

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() body: unknown): Promise<{ id: string; email: string }> {
    const parsed = credentials.safeParse(body);
    if (!parsed.success) throw new BadRequestException('E-mail ou senha inválidos');
    return this.auth.register(parsed.data.email, parsed.data.password);
  }

  @Post('login')
  login(@Body() body: unknown): Promise<TokenPair> {
    const parsed = credentials.safeParse(body);
    if (!parsed.success) throw new BadRequestException('E-mail ou senha inválidos');
    return this.auth.login(parsed.data.email, parsed.data.password);
  }

  @Post('refresh')
  refresh(@Body() body: unknown): Promise<TokenPair> {
    const parsed = refreshRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Refresh token inválido');
    return this.auth.refresh(parsed.data.refreshToken);
  }

  @Post('logout')
  async logout(@Body() body: unknown): Promise<{ success: true }> {
    const parsed = refreshRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Refresh token inválido');
    await this.auth.logout(parsed.data.refreshToken);
    return { success: true };
  }

  @Post('change-password')
  async changePassword(@Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<{ success: true }> {
    const { userId, sessionId } = await this.auth.verifyAccessToken(authorization);
    const parsed = changePasswordRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Senha inválida');
    await this.auth.changePassword(userId, sessionId, parsed.data.currentPassword, parsed.data.newPassword);
    return { success: true };
  }

  @Get('sessions')
  async listSessions(@Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: ActiveSession[]; page: number; total: number }> {
    const { userId, sessionId } = await this.auth.verifyAccessToken(authorization);
    const parsed = sessionListQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Página inválida');
    return this.auth.listSessions(userId, sessionId, parsed.data.page);
  }

  @Post('sessions/:sessionId/revoke')
  async revokeSession(@Headers('authorization') authorization: string | undefined, @Param('sessionId') sessionId: string): Promise<{ revoked: boolean }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    if (!z.uuid().safeParse(sessionId).success) throw new BadRequestException('Sessão inválida');
    return this.auth.revokeSession(userId, sessionId);
  }

  @Post('sessions/revoke-all')
  async revokeAllSessions(@Headers('authorization') authorization: string | undefined): Promise<{ success: true }> {
    const { userId, sessionId } = await this.auth.verifyAccessToken(authorization);
    await this.auth.revokeAllSessions(userId, sessionId);
    return { success: true };
  }

  @Get('security-events')
  async listSecurityActivity(@Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: SecurityActivity[]; page: number; total: number }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    const parsed = sessionListQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Página inválida');
    return this.auth.listSecurityActivity(userId, parsed.data.page);
  }
}
