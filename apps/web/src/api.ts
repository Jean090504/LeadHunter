import { BrowserSession } from './session';

export interface Tokens { accessToken: string; refreshToken: string }
export interface Organization { id: string; name: string; role: 'OWNER' | 'MEMBER' }
export interface ActiveSession { id: string; createdAt: string; expiresAt: string; current: boolean }
export interface SecurityActivity { id: string; sessionId: string; kind: 'LOGIN' | 'REFRESH' | 'LOGOUT' | 'SESSION_REVOKED' | 'ALL_SESSIONS_REVOKED' | 'REFRESH_REUSE_DETECTED' | 'PASSWORD_CHANGED'; createdAt: string }
export interface Company { id: string; name: string; city: string; state: string; segment: string; cnpj: string | null; externalId: string | null; website: string | null; sourceName: string; sourceUrl: string | null; importedAt: string; expiresAt: string }
export interface WebsiteInspection { url: string; inspectedAt: string; availability: 'REACHABLE' | 'INCONCLUSIVE'; reason: 'HTML' | 'HTTP_STATUS' | 'NON_HTML' | 'TOO_LARGE' | 'NETWORK_ERROR'; httpStatus: number | null; responseMs: number | null; evidence: { title: boolean; description: boolean; viewport: boolean; canonical: boolean } | null; ai: { status: 'DISABLED' | 'NOT_APPLICABLE' | 'GENERATED' | 'UNAVAILABLE'; summary: string | null } }
export interface CompanyInput { name: string; city: string; state: string; segment: string; cnpj?: string; externalId?: string; website?: string }
export interface OsmCandidate { externalId: string; name: string; city: string; state: string; segment: string; website: string | null; sourceUrl: string; attribution: string; locationEvidence: string; locationSourceUrl: string | null; extractFile: string; processedAt: string; expiresAt: string }
export type LeadStage = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'WON' | 'LOST';
export type LossReason = 'NO_BUDGET' | 'NO_INTEREST' | 'NO_RESPONSE' | 'TIMING' | 'COMPETITOR' | 'OTHER';
export interface Lead { id: string; name: string; city: string; state: string; segment: string; sourceName: string; stage: LeadStage; lossReason: LossReason | null; assignedToUserId: string | null; createdAt: string; updatedAt: string; expiresAt: string }
export interface LeadInput { name: string; city: string; state: string; segment: string; sourceName: string; retentionDays: number }
export interface LeadStageEvent { id: string; actorUserId: string; fromStage: LeadStage; toStage: LeadStage; lossReason: LossReason | null; createdAt: string }
export interface LeadAssignmentEvent { id: string; actorUserId: string; fromUserId: string | null; toUserId: string | null; createdAt: string }
export type InteractionKind = 'CALL' | 'EMAIL' | 'MEETING' | 'OTHER';
export interface LeadInteraction { id: string; actorUserId: string; kind: InteractionKind; summary: string; occurredAt: string; createdAt: string }
export interface LeadMetrics { asOf: string; total: number; byStage: Record<LeadStage, number>; byLossReason: Record<LossReason | 'UNSPECIFIED', number> }
export type IdentityExportSection = 'profile' | 'memberships' | 'sessions' | 'security-events';
export type DiscoveryExportSection = 'companies' | 'batches' | 'erasures';
export interface ExportPage { items: Record<string, unknown>[]; nextCursor: string | null }

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

async function request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(options.headers);
  const authenticated = headers.has('Authorization');
  const sentToken = authenticated ? await session.accessToken() : null;
  if (sentToken) headers.set('Authorization', `Bearer ${sentToken}`);
  headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.');
  }
  if (response.status === 401 && sentToken && retry) {
    const replacement = await session.afterUnauthorized(sentToken);
    if (replacement) return request<T>(path, options, false);
  }
  const body: unknown = await response.json();
  if (!response.ok) {
    const message = typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string' ? body.message : 'Não foi possível concluir a solicitação.';
    throw new ApiError(response.status, message);
  }
  return body as T;
}

export const session = new BrowserSession(
  (refreshToken) => request<Tokens>('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
  (refreshToken) => request('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
);

export const api = {
  register: (email: string, password: string): Promise<{ id: string; email: string }> => request('/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) }),
  login: (email: string, password: string): Promise<Tokens> => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: (refreshToken: string): Promise<{ success: true }> => request('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
  changePassword: (accessToken: string, currentPassword: string, newPassword: string): Promise<{ success: true }> => request('/auth/change-password', { method: 'POST', cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ currentPassword, newPassword }) }),
  sessions: (accessToken: string, page: number): Promise<{ items: ActiveSession[]; page: number; total: number }> => request(`/auth/sessions?page=${page}`, { headers: { Authorization: `Bearer ${accessToken}` } }),
  revokeSession: (accessToken: string, sessionId: string): Promise<{ revoked: boolean }> => request(`/auth/sessions/${sessionId}/revoke`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } }),
  revokeAllSessions: (accessToken: string): Promise<{ success: true }> => request('/auth/sessions/revoke-all', { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } }),
  securityActivity: (accessToken: string, page: number): Promise<{ items: SecurityActivity[]; page: number; total: number }> => request(`/auth/security-events?page=${page}`, { headers: { Authorization: `Bearer ${accessToken}` } }),
  identityExport: (accessToken: string, section: IdentityExportSection, after?: string): Promise<ExportPage> => request(`/auth/data-export/${section}${after ? `?${new URLSearchParams({ after })}` : ''}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  discoveryExport: (accessToken: string, organizationId: string, section: DiscoveryExportSection, after?: string): Promise<ExportPage> => request(`/organizations/${organizationId}/companies/export/${section}${after ? `?${new URLSearchParams({ after })}` : ''}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  organizations: (accessToken: string): Promise<Organization[]> => request('/organizations', { headers: { Authorization: `Bearer ${accessToken}` } }),
  inspectWebsite: (accessToken: string, organizationId: string, companyId: string): Promise<WebsiteInspection> => request(`/organizations/${organizationId}/companies/${companyId}/website-inspections`, { method: 'POST', cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ confirmed: true }) }),
  createOrganization: (accessToken: string, name: string): Promise<Organization> => request('/organizations', { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ name }) }),
  createOrganizationInvitation: (accessToken: string, organizationId: string): Promise<{ token: string; expiresAt: string }> => request(`/organizations/${organizationId}/invitations`, { method: 'POST', cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  organizationInvitations: (accessToken: string, organizationId: string, page: number): Promise<{ items: Array<{ id: string; createdAt: string; expiresAt: string }>; page: number; total: number }> => request(`/organizations/${organizationId}/invitations?page=${page}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  revokeOrganizationInvitation: (accessToken: string, organizationId: string, invitationId: string): Promise<{ revoked: boolean }> => request(`/organizations/${organizationId}/invitations/${invitationId}/revoke`, { method: 'POST', cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  acceptOrganizationInvitation: (accessToken: string, token: string): Promise<{ organizationId: string }> => request('/organizations/invitations/accept', { method: 'POST', cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ token }) }),
  companies: (accessToken: string, organizationId: string, filters: { name?: string; city?: string; state?: string; segment?: string; page?: number }): Promise<{ items: Company[]; total: number; page: number }> => request(`/organizations/${organizationId}/companies?${new URLSearchParams(Object.entries(filters).filter(([, value]) => Boolean(value)).map(([key, value]) => [key, String(value)])).toString()}`, { headers: { Authorization: `Bearer ${accessToken}` } }),
  osmCandidates: (accessToken: string, organizationId: string, filters: { state: string; city?: string; segment?: string; page: number }): Promise<{ items: OsmCandidate[]; total: number; page: number }> => request(`/organizations/${organizationId}/candidates/osm?${new URLSearchParams(Object.entries(filters).filter(([, value]) => Boolean(value)).map(([key, value]) => [key, String(value)])).toString()}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  importCompanies: (accessToken: string, organizationId: string, sourceName: string, rightsConfirmed: boolean, retentionDays: number, idempotencyKey: string, companies: CompanyInput[], sourceUrl?: string): Promise<{ insertedCount: number; replayed: boolean }> => {
    if (!rightsConfirmed) return Promise.reject(new ApiError(400, 'Confirme os direitos de uso dos dados antes de importar.'));
    return request(`/organizations/${organizationId}/companies/import`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ sourceName, sourceUrl, rightsConfirmed, retentionDays, idempotencyKey, companies }) });
  },
  suppressCompany: (accessToken: string, organizationId: string, company: Company, retentionDays: number): Promise<{ deletedCompanies: number; expiresAt: string }> => request(`/organizations/${organizationId}/companies/suppressions`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(company.cnpj ? { cnpj: company.cnpj, retentionDays } : { sourceName: company.sourceName, externalId: company.externalId, retentionDays }) }),
  eraseCompanies: (accessToken: string, organizationId: string): Promise<{ deletedCompanies: number; deletedBatches: number }> => request(`/organizations/${organizationId}/companies`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ confirmOrganizationId: organizationId }) }),
  leads: (accessToken: string, organizationId: string, page: number, stage?: LeadStage): Promise<{ items: Lead[]; page: number; total: number }> => request(`/organizations/${organizationId}/leads?${new URLSearchParams({ page: String(page), ...(stage ? { stage } : {}) })}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  leadMetrics: (accessToken: string, organizationId: string): Promise<LeadMetrics> => request(`/organizations/${organizationId}/leads/metrics`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  createLead: (accessToken: string, organizationId: string, input: LeadInput): Promise<Lead> => request(`/organizations/${organizationId}/leads`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(input) }),
  setLeadStage: (accessToken: string, organizationId: string, leadId: string, stage: LeadStage, lossReason?: LossReason): Promise<Lead> => request(`/organizations/${organizationId}/leads/${leadId}/stage`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ stage, ...(lossReason ? { lossReason } : {}) }) }),
  leadHistory: (accessToken: string, organizationId: string, leadId: string, page: number): Promise<{ items: LeadStageEvent[]; page: number; total: number }> => request(`/organizations/${organizationId}/leads/${leadId}/history?page=${page}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  setLeadAssignment: (accessToken: string, organizationId: string, leadId: string, assignToMe: boolean): Promise<Lead> => request(`/organizations/${organizationId}/leads/${leadId}/assignment`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ assignToMe }) }),
  leadAssignments: (accessToken: string, organizationId: string, leadId: string, page: number): Promise<{ items: LeadAssignmentEvent[]; page: number; total: number }> => request(`/organizations/${organizationId}/leads/${leadId}/assignments?page=${page}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  leadInteractions: (accessToken: string, organizationId: string, leadId: string, page: number): Promise<{ items: LeadInteraction[]; page: number; total: number }> => request(`/organizations/${organizationId}/leads/${leadId}/interactions?page=${page}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  createLeadInteraction: (accessToken: string, organizationId: string, leadId: string, kind: InteractionKind, summary: string, occurredAt: string): Promise<LeadInteraction> => request(`/organizations/${organizationId}/leads/${leadId}/interactions`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ kind, summary, occurredAt }) }),
  removeLeadInteraction: (accessToken: string, organizationId: string, leadId: string, interactionId: string): Promise<{ deleted: boolean }> => request(`/organizations/${organizationId}/leads/${leadId}/interactions/${interactionId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }),
  removeLead: (accessToken: string, organizationId: string, leadId: string): Promise<{ deleted: boolean }> => request(`/organizations/${organizationId}/leads/${leadId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }),
  exportLeads: (accessToken: string, organizationId: string, after?: string): Promise<ExportPage> => request(`/organizations/${organizationId}/leads/export${after ? `?${new URLSearchParams({ after })}` : ''}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  exportLeadHistory: (accessToken: string, organizationId: string, after?: string): Promise<ExportPage> => request(`/organizations/${organizationId}/leads/export/history${after ? `?${new URLSearchParams({ after })}` : ''}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  exportLeadAssignments: (accessToken: string, organizationId: string, after?: string): Promise<ExportPage> => request(`/organizations/${organizationId}/leads/export/assignments${after ? `?${new URLSearchParams({ after })}` : ''}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  exportLeadInteractions: (accessToken: string, organizationId: string, after?: string): Promise<ExportPage> => request(`/organizations/${organizationId}/leads/export/interactions${after ? `?${new URLSearchParams({ after })}` : ''}`, { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } }),
  eraseLeads: (accessToken: string, organizationId: string): Promise<{ deletedLeads: number }> => request(`/organizations/${organizationId}/leads`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ confirmOrganizationId: organizationId }) }),
};
