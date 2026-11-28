import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiscoveryProxy } from './discovery-proxy.service';

describe('DiscoveryProxy', () => {
  const previousUrl = process.env.DISCOVERY_URL;
  afterEach(() => {
    if (previousUrl === undefined) delete process.env.DISCOVERY_URL;
    else process.env.DISCOVERY_URL = previousUrl;
    vi.unstubAllGlobals();
  });

  it('encaminha candidatos ao caminho separado e preserva autorização e filtros', async () => {
    process.env.DISCOVERY_URL = 'http://discovery.internal:3002';
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ items: [], total: 0, page: 1 }) });
    vi.stubGlobal('fetch', fetchMock);
    const proxy = new DiscoveryProxy();
    await expect(proxy.forward('GET', 'org-fixture', { state: 'AC', city: 'Rio Branco', page: '1' }, undefined, 'Bearer token-fixture', 'req-1', 'candidates/osm')).resolves.toEqual({ status: 200, body: { items: [], total: 0, page: 1 } });
    const url = fetchMock.mock.calls[0]?.[0] as URL;
    expect(url.pathname).toBe('/api/v1/organizations/org-fixture/candidates/osm');
    expect(url.searchParams.get('state')).toBe('AC');
    expect(url.searchParams.get('city')).toBe('Rio Branco');
    expect(fetchMock.mock.calls[0]?.[1].headers.authorization).toBe('Bearer token-fixture');
    expect(fetchMock.mock.calls[0]?.[1].headers['x-correlation-id']).toBe('req-1');
  });
});
