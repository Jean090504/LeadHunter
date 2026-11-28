import { BadRequestException, Body, Controller, Inject, Post } from '@nestjs/common';
import { z } from 'zod';
import { AuthService, TokenPair } from './auth.service';

const credentials = z.object({ email: z.email(), password: z.string().min(12).max(128) });
const refreshRequest = z.object({ refreshToken: z.string().min(32).max(256) });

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
}
