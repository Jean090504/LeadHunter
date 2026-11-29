import { afterEach, describe, expect, it, vi } from 'vitest';
import { CrmProxy } from './crm-proxy.service';

describe('CrmProxy', () => {
  const previousUrl = process.env.CRM_URL;
  afterEach(() => {
    if (previousUrl === undefined) delete process.env.CRM_URL;
    else process.env.CRM_URL = previousUrl;
    vi.unstubAllGlobals();
  });

  it('encaminha criação e mudança de estágio com escopo e autorização', async () => {
    process.env.CRM_URL = 'http://crm.internal:3003';
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ id: 'lead-fixture' }) });
    vi.stubGlobal('fetch', fetchMock);
    const proxy = new CrmProxy();
    await proxy.forward('POST', 'org-fixture', undefined, false, {}, { name: 'Loja fixture' }, 'Bearer token-fixture', 'req-1');
    await proxy.forward('POST', 'org-fixture', 'lead-fixture', true, {}, { stage: 'CONTACTED' }, 'Bearer token-fixture', 'req-2');
    expect((fetchMock.mock.calls[0]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads');
    expect((fetchMock.mock.calls[1]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/lead-fixture/stage');
    expect(fetchMock.mock.calls[1]?.[1].headers.authorization).toBe('Bearer token-fixture');
    expect(fetchMock.mock.calls[1]?.[1].headers['x-correlation-id']).toBe('req-2');
  });

  it('encaminha exportação por cursor e confirmação da exclusão total', async () => {
    process.env.CRM_URL = 'http://crm.internal:3003';
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ items: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    const proxy = new CrmProxy();
    await proxy.forward('GET', 'org-fixture', undefined, false, { after: 'cursor-fixture' }, undefined, 'Bearer token-fixture', 'req-1', 'export');
    await proxy.forward('DELETE', 'org-fixture', undefined, false, {}, { confirmOrganizationId: 'org-fixture' }, 'Bearer token-fixture', 'req-2');
    expect((fetchMock.mock.calls[0]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/export');
    expect((fetchMock.mock.calls[0]?.[0] as URL).searchParams.get('after')).toBe('cursor-fixture');
    expect((fetchMock.mock.calls[1]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads');
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1].body as string)).toEqual({ confirmOrganizationId: 'org-fixture' });
  });

  it('encaminha histórico somente para o lead indicado', async () => {
    process.env.CRM_URL = 'http://crm.internal:3003';
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ items: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    await new CrmProxy().forward('GET', 'org-fixture', 'lead-fixture', false, { page: '2' }, undefined, 'Bearer token-fixture', 'req-3', 'history');
    expect((fetchMock.mock.calls[0]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/lead-fixture/history');
    expect((fetchMock.mock.calls[0]?.[0] as URL).searchParams.get('page')).toBe('2');
  });

  it('encaminha exportação do histórico sem ID de lead no caminho', async () => {
    process.env.CRM_URL = 'http://crm.internal:3003';
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ items: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    await new CrmProxy().forward('GET', 'org-fixture', undefined, false, { after: 'cursor-fixture' }, undefined, 'Bearer token-fixture', 'req-4', 'export-history');
    expect((fetchMock.mock.calls[0]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/export/history');
  });

  it('encaminha interações e exportação ao caminho correto', async () => {
    process.env.CRM_URL = 'http://crm.internal:3003';
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ items: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    const proxy = new CrmProxy();
    await proxy.forward('POST', 'org-fixture', 'lead-fixture', false, {}, { kind: 'CALL' }, 'Bearer token', 'req-5', 'interactions');
    await proxy.forward('DELETE', 'org-fixture', 'lead-fixture', false, {}, undefined, 'Bearer token', 'req-6', 'interactions', 'interaction-fixture');
    await proxy.forward('GET', 'org-fixture', undefined, false, {}, undefined, 'Bearer token', 'req-7', 'export-interactions');
    expect((fetchMock.mock.calls[0]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/lead-fixture/interactions');
    expect((fetchMock.mock.calls[1]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/lead-fixture/interactions/interaction-fixture');
    expect((fetchMock.mock.calls[2]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/export/interactions');
  });

  it('encaminha indicadores ao CRM da organização', async () => {
    process.env.CRM_URL = 'http://crm.internal:3003';
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ total: 0 }) });
    vi.stubGlobal('fetch', fetchMock);
    await new CrmProxy().forward('GET', 'org-fixture', undefined, false, {}, undefined, 'Bearer token', 'req-metrics', 'metrics');
    expect((fetchMock.mock.calls[0]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/metrics');
  });

  it('encaminha atribuição, histórico e exportação ao CRM', async () => {
    process.env.CRM_URL = 'http://crm.internal:3003';
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ items: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    const proxy = new CrmProxy();
    await proxy.forward('POST', 'org-fixture', 'lead-fixture', false, {}, { assignToMe: true }, 'Bearer token', 'req-1', 'assignment');
    await proxy.forward('GET', 'org-fixture', 'lead-fixture', false, { page: '2' }, undefined, 'Bearer token', 'req-2', 'assignments');
    await proxy.forward('GET', 'org-fixture', undefined, false, {}, undefined, 'Bearer token', 'req-3', 'export-assignments');
    expect((fetchMock.mock.calls[0]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/lead-fixture/assignment');
    expect((fetchMock.mock.calls[1]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/lead-fixture/assignments');
    expect((fetchMock.mock.calls[1]?.[0] as URL).searchParams.get('page')).toBe('2');
    expect((fetchMock.mock.calls[2]?.[0] as URL).pathname).toBe('/api/v1/organizations/org-fixture/leads/export/assignments');
  });
});
