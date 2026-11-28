import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, session } from './api';

afterEach(() => { session.set(null); vi.unstubAllGlobals(); });

describe('requisições autenticadas', () => {
  it('renova o par vencido antes de consultar organizações', async () => {
    const nextAccessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: nextAccessToken, refreshToken: 'novo-refresh' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    session.set({ accessToken: `header.${btoa(JSON.stringify({ exp: 0 }))}.signature`, refreshToken: 'refresh-antigo' });

    expect(await api.organizations(session.current!.accessToken)).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/auth/refresh');
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body as string)).toEqual({ refreshToken: 'refresh-antigo' });
    expect(fetchMock.mock.calls[1]?.[1].headers.get('Authorization')).toBe(`Bearer ${nextAccessToken}`);
    expect(session.current?.refreshToken).toBe('novo-refresh');
  });
});
