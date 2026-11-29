import { afterEach, describe, expect, it, vi } from 'vitest';
import { CompanySourceService } from './company-source.service';

const organizationId = 'd1f285da-39df-4b67-a354-7d34cfe2d77e';
const companyId = '087bb039-52bd-4424-928e-6b9237aaae1c';

afterEach(() => { vi.unstubAllGlobals(); delete process.env.DISCOVERY_URL; });

describe('CompanySourceService', () => {
  it('obtém somente o website da empresa ativa no caminho fixo', async () => {
    process.env.DISCOVERY_URL = 'http://discovery.internal:3002';
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: companyId, website: 'https://site.com', expiresAt: new Date(Date.now() + 60_000).toISOString() }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(new CompanySourceService().website(organizationId, companyId, 'Bearer token')).resolves.toBe('https://site.com');
    expect(fetchMock.mock.calls[0]?.[0].pathname).toBe(`/api/v1/organizations/${organizationId}/companies/${companyId}`);
    expect(fetchMock.mock.calls[0]?.[1].headers.authorization).toBe('Bearer token');
  });

  it('recusa empresa inexistente ou sem website', async () => {
    process.env.DISCOVERY_URL = 'http://discovery.internal:3002';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('{}', { status: 404 })).mockResolvedValueOnce(new Response(JSON.stringify({ id: companyId, website: null, expiresAt: new Date(Date.now() + 60_000).toISOString() }), { status: 200 })));
    const source = new CompanySourceService();
    await expect(source.website(organizationId, companyId, 'Bearer token')).rejects.toThrow('Empresa não encontrada');
    await expect(source.website(organizationId, companyId, 'Bearer token')).rejects.toThrow('Empresa sem website');
  });
});
