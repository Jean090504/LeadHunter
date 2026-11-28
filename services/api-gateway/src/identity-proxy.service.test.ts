import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignJWT } from 'jose';
import { IdentityProxy } from './identity-proxy.service';

describe('IdentityProxy', () => {
  const previousUrl = process.env.IDENTITY_URL;
  const previousSecret = process.env.JWT_SECRET;
  let proxy: IdentityProxy;

  beforeEach(() => {
    process.env.IDENTITY_URL = 'http://identity.internal:3001';
    process.env.JWT_SECRET = 'a-test-secret-with-at-least-32-characters';
    proxy = new IdentityProxy();
  });

  afterEach(() => {
    process.env.IDENTITY_URL = previousUrl;
    process.env.JWT_SECRET = previousSecret;
    vi.unstubAllGlobals();
  });

  it('exige JWT válido nas rotas protegidas', async () => {
    await expect(proxy.authorize(undefined)).rejects.toThrow('Autenticação necessária');
    await expect(proxy.authorize('Bearer invalid')).rejects.toThrow('Token inválido');
    const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setIssuer('leadhunter-identity').setAudience('leadhunter-api').setSubject('user-1').setExpirationTime('15m').sign(new TextEncoder().encode(process.env.JWT_SECRET));
    await expect(proxy.authorize(`Bearer ${token}`)).resolves.toBeUndefined();
  });

  it('encaminha a rota fixa e preserva status de erro do serviço', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 409, json: async () => ({ message: 'E-mail já cadastrado' }) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(proxy.forward('POST', '/api/v1/auth/register', { email: 'user@example.com' }, undefined, 'req-1')).resolves.toEqual({ status: 409, body: { message: 'E-mail já cadastrado' } });
    expect(fetchMock.mock.calls[0]?.[0].toString()).toBe('http://identity.internal:3001/api/v1/auth/register');
    expect(fetchMock.mock.calls[0]?.[1].headers['x-correlation-id']).toBe('req-1');
  });
});
