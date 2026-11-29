import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, session } from './api';

describe('CRM', () => {
  it('envia lead declarado e estágio ao caminho da organização', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ id: 'lead-fixture' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    const input = { name: 'Loja fixture', city: 'Recife', state: 'PE', segment: 'Comércio', sourceName: 'Fonte fixture', retentionDays: 30 };
    await api.createLead(accessToken, 'org-fixture', input);
    await api.setLeadStage(accessToken, 'org-fixture', 'lead-fixture', 'CONTACTED');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/org-fixture/leads');
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body as string)).toEqual(input);
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/organizations/org-fixture/leads/lead-fixture/stage');
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1].body as string)).toEqual({ stage: 'CONTACTED' });
  });

  it('envia cursor de exportação e confirma a organização na exclusão total', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ items: [], nextCursor: null, deletedLeads: 0 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.exportLeads(accessToken, 'org-fixture', 'cursor-fixture');
    await api.eraseLeads(accessToken, 'org-fixture');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/org-fixture/leads/export?after=cursor-fixture');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/organizations/org-fixture/leads');
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1].body as string)).toEqual({ confirmOrganizationId: 'org-fixture' });
  });

  it('consulta o histórico do lead na organização selecionada', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [], page: 2, total: 0 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.leadHistory(accessToken, 'org-fixture', 'lead-fixture', 2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/org-fixture/leads/lead-fixture/history?page=2');
  });

  it('solicita a exportação separada do histórico do CRM', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [], nextCursor: null }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.exportLeadHistory(accessToken, 'org-fixture', 'cursor-fixture');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/org-fixture/leads/export/history?after=cursor-fixture');
  });
});

describe('convites de organização', () => {
  it('envia criação e aceitação pelas rotas fixas', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ token: 'fixture', organizationId: 'org-fixture' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.createOrganizationInvitation(accessToken, 'org-fixture');
    await api.organizationInvitations(accessToken, 'org-fixture', 2);
    await api.revokeOrganizationInvitation(accessToken, 'org-fixture', 'invitation-fixture');
    await api.acceptOrganizationInvitation(accessToken, 'invitation-fixture');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/org-fixture/invitations');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/organizations/org-fixture/invitations?page=2');
    expect(fetchMock.mock.calls[2]?.[0]).toBe('/api/v1/organizations/org-fixture/invitations/invitation-fixture/revoke');
    expect(fetchMock.mock.calls[3]?.[0]).toBe('/api/v1/organizations/invitations/accept');
    expect(JSON.parse(fetchMock.mock.calls[3]?.[1].body as string)).toEqual({ token: 'invitation-fixture' });
  });
});

describe('inspeção digital', () => {
  it('envia site informado e confirmação explícita à organização', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ availability: 'INCONCLUSIVE' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.inspectWebsite(accessToken, 'org-fixture', 'https://loja.example.com');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/org-fixture/websites/inspect');
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body as string)).toEqual({ website: 'https://loja.example.com', confirmed: true });
  });
});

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

describe('importação de empresas', () => {
  const company = { name: 'Empresa fixture', city: 'Recife', state: 'PE', segment: 'Comércio', externalId: 'fixture-1' };

  it('não envia a importação sem confirmação de direitos', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(api.importCompanies('token', 'organization-id', 'Fonte fixture', false, 30, crypto.randomUUID(), [company])).rejects.toThrow('Confirme os direitos');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('envia a confirmação explícita com o lote autorizado', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ insertedCount: 1, replayed: false }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    const idempotencyKey = crypto.randomUUID();
    await api.importCompanies('token', 'organization-id', 'Fonte fixture', true, 30, idempotencyKey, [company], 'https://example.org/fonte');
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body as string)).toMatchObject({
      sourceName: 'Fonte fixture', sourceUrl: 'https://example.org/fonte', rightsConfirmed: true, retentionDays: 30, idempotencyKey, companies: [company],
    });
  });
});

describe('filtro de empresas', () => {
  it('envia a UF junto aos demais filtros', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [], total: 0, page: 1 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });

    await api.companies(accessToken, 'organization-id', { name: 'Empresa', city: 'Recife', state: 'PE', segment: 'Serviços', page: 1 });

    const requestUrl = new URL(fetchMock.mock.calls[0]?.[0] as string, 'http://localhost');
    expect(requestUrl.searchParams.get('state')).toBe('PE');
    expect(requestUrl.searchParams.get('name')).toBe('Empresa');
    expect(requestUrl.searchParams.get('city')).toBe('Recife');
    expect(requestUrl.searchParams.get('segment')).toBe('Serviços');
  });
});

describe('consulta OSM', () => {
  it('envia a UF e os filtros ao endpoint separado de candidatos', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [], total: 0, page: 1 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.osmCandidates(accessToken, 'organization-id', { state: 'AC', city: 'Rio Branco', segment: 'shop:books', page: 1 });
    const requestUrl = new URL(fetchMock.mock.calls[0]?.[0] as string, 'http://localhost');
    expect(requestUrl.pathname).toBe('/api/v1/organizations/organization-id/candidates/osm');
    expect(requestUrl.searchParams.get('state')).toBe('AC');
    expect(requestUrl.searchParams.get('city')).toBe('Rio Branco');
    expect(requestUrl.searchParams.get('segment')).toBe('shop:books');
  });
});

describe('interações do CRM', () => {
  it('envia resumo e data ao lead escolhido e consulta sua página', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ items: [], total: 0, page: 2 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.createLeadInteraction(accessToken, 'organization-id', 'lead-id', 'CALL', 'Resumo fixture', '2026-11-28T10:00:00.000Z');
    await api.leadInteractions(accessToken, 'organization-id', 'lead-id', 2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/organization-id/leads/lead-id/interactions');
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body as string)).toEqual({ kind: 'CALL', summary: 'Resumo fixture', occurredAt: '2026-11-28T10:00:00.000Z' });
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/organizations/organization-id/leads/lead-id/interactions?page=2');
  });
});

describe('motivo de perda do CRM', () => {
  it('envia motivo apenas na transição para perdido', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ stage: 'LOST', lossReason: 'NO_BUDGET' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.setLeadStage(accessToken, 'organization-id', 'lead-id', 'LOST', 'NO_BUDGET');
    await api.setLeadStage(accessToken, 'organization-id', 'lead-id', 'CONTACTED');
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body as string)).toEqual({ stage: 'LOST', lossReason: 'NO_BUDGET' });
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1].body as string)).toEqual({ stage: 'CONTACTED' });
  });
});

describe('indicadores do CRM', () => {
  it('consulta os agregados da organização sem cache', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ total: 0, byStage: {}, byLossReason: {} }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.leadMetrics(accessToken, 'organization-id');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/organization-id/leads/metrics');
    expect(fetchMock.mock.calls[0]?.[1].cache).toBe('no-store');
  });
});

describe('filtro de estágio do CRM', () => {
  it('envia o estágio selecionado e mantém a opção sem filtro', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ items: [], total: 0, page: 1 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.leads(accessToken, 'organization-id', 2, 'QUALIFIED');
    await api.leads(accessToken, 'organization-id', 1);
    const filtered = new URL(fetchMock.mock.calls[0]?.[0] as string, 'http://localhost');
    const all = new URL(fetchMock.mock.calls[1]?.[0] as string, 'http://localhost');
    expect(filtered.searchParams.get('stage')).toBe('QUALIFIED');
    expect(filtered.searchParams.get('page')).toBe('2');
    expect(all.searchParams.has('stage')).toBe(false);
  });
});

describe('responsável pelo lead', () => {
  it('envia a escolha do próprio usuário sem aceitar ID arbitrário no corpo', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ assignedToUserId: 'user-fixture' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const accessToken = `header.${btoa(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 900 }))}.signature`;
    session.set({ accessToken, refreshToken: 'refresh-fixture' });
    await api.setLeadAssignment(accessToken, 'organization-id', 'lead-id', true);
    await api.leadAssignments(accessToken, 'organization-id', 'lead-id', 1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/organizations/organization-id/leads/lead-id/assignment');
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body as string)).toEqual({ assignToMe: true });
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/organizations/organization-id/leads/lead-id/assignments?page=1');
  });
});
