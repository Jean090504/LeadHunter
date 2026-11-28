import { useState } from 'react';
import { api, ApiError, type DiscoveryExportSection, type IdentityExportSection } from './api';
import { collectExport, downloadExport } from './export';

const identitySections: { id: IdentityExportSection; label: string }[] = [
  { id: 'profile', label: 'Perfil' }, { id: 'memberships', label: 'Vínculos' },
  { id: 'sessions', label: 'Sessões' }, { id: 'security-events', label: 'Atividade de segurança' },
];
const discoverySections: { id: DiscoveryExportSection; label: string }[] = [
  { id: 'companies', label: 'Empresas' }, { id: 'batches', label: 'Lotes' }, { id: 'erasures', label: 'Exclusões' },
];

export function ExportPanel({ accessToken, organizationId }: { accessToken: string; organizationId?: string }): React.JSX.Element {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function start(section: IdentityExportSection | DiscoveryExportSection): Promise<void> {
    setBusy(section); setError('');
    try {
      const content = organizationId
        ? await collectExport((after) => api.discoveryExport(accessToken, organizationId, section as DiscoveryExportSection, after))
        : await collectExport((after) => api.identityExport(accessToken, section as IdentityExportSection, after));
      downloadExport(content, `leadhunter-${organizationId ? 'descoberta' : 'identidade'}-${section}.json`);
    } catch (cause) {
      setError(cause instanceof ApiError || cause instanceof Error ? cause.message : 'Não foi possível exportar os dados.');
    } finally { setBusy(null); }
  }

  return <section className="surface export-panel"><h2>{organizationId ? 'Exportar dados de descoberta' : 'Exportar dados da conta'}</h2>
    <p className="muted">Baixe uma seção por vez em JSON. Arquivos podem conter dados pessoais; guarde-os em local seguro. Limite do navegador: 10 MB ou 10 mil registros por seção.</p>
    <div className="export-actions">{(organizationId ? discoverySections : identitySections).map(({ id, label }) =>
      <button key={id} type="button" disabled={busy !== null} onClick={() => void start(id)}>{busy === id ? 'Preparando...' : `Baixar ${label}`}</button>)}</div>
    {error && <div role="alert" className="notice error">{error}</div>}
  </section>;
}
