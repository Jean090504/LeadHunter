import { afterEach, describe, expect, it, vi } from 'vitest';
import { DigitalProxy } from './digital-proxy.service';

afterEach(() => { vi.unstubAllGlobals(); delete process.env.DIGITAL_INTELLIGENCE_URL; });

describe('DigitalProxy', () => {
  it('encaminha inspeção a rota fixa do serviço digital', async () => {
    process.env.DIGITAL_INTELLIGENCE_URL = 'http://digital.internal:3004';
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ availability: 'REACHABLE' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await new DigitalProxy().inspect('org-fixture', 'company-fixture', { confirmed: true }, 'Bearer token', 'request-fixture');
    expect(result).toEqual({ status: 201, body: { availability: 'REACHABLE' } });
    expect(fetchMock.mock.calls[0]?.[0].pathname).toBe('/api/v1/organizations/org-fixture/companies/company-fixture/website-inspections');
    expect(fetchMock.mock.calls[0]?.[1].headers.authorization).toBe('Bearer token');
  });
});
