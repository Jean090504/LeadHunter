import { describe, expect, it, vi } from 'vitest';
import { BrowserSession } from './session';

function token(expiresAt: number): string {
  return `header.${btoa(JSON.stringify({ exp: expiresAt }))}.signature`;
}

describe('sessão do navegador', () => {
  it('serializa pedidos simultâneos e usa somente o refresh token rotacionado', async () => {
    let complete!: (value: { accessToken: string; refreshToken: string }) => void;
    const rotate = vi.fn(() => new Promise<{ accessToken: string; refreshToken: string }>((resolve) => { complete = resolve; }));
    const session = new BrowserSession(rotate, vi.fn());
    session.set({ accessToken: token(0), refreshToken: 'original' });

    const first = session.accessToken();
    const second = session.accessToken();
    expect(rotate).toHaveBeenCalledTimes(1);
    complete({ accessToken: token(Math.ceil(Date.now() / 1000) + 900), refreshToken: 'novo' });
    expect(await Promise.all([first, second])).toEqual([session.current?.accessToken, session.current?.accessToken]);
    expect(session.current?.refreshToken).toBe('novo');
  });

  it('aguarda a rotação para revogar o token novo no logout', async () => {
    let complete!: (value: { accessToken: string; refreshToken: string }) => void;
    const revoke = vi.fn(async () => undefined);
    const session = new BrowserSession(() => new Promise((resolve) => { complete = resolve; }), revoke);
    session.set({ accessToken: token(0), refreshToken: 'antigo' });
    const pending = session.accessToken();
    const signOut = session.signOut();
    complete({ accessToken: token(9999999999), refreshToken: 'rotacionado' });
    await Promise.all([pending, signOut]);
    expect(revoke).toHaveBeenCalledWith('rotacionado');
    expect(session.current).toBeNull();
  });

  it('não rotaciona token válido e encerra sessão quando a rotação falha', async () => {
    const rotate = vi.fn().mockRejectedValue(new Error('Sessão inválida'));
    const session = new BrowserSession(rotate, vi.fn());
    const valid = token(Math.ceil(Date.now() / 1000) + 900);
    session.set({ accessToken: valid, refreshToken: 'atual' });
    expect(await session.accessToken()).toBe(valid);
    expect(rotate).not.toHaveBeenCalled();
    session.set({ accessToken: token(0), refreshToken: 'atual' });
    await expect(session.accessToken()).rejects.toThrow('Sessão inválida');
    expect(session.current).toBeNull();
  });
});
