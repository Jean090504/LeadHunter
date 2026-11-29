import { useState } from 'react';
import { api, ApiError, WebsiteInspection } from './api';

export function WebsiteInspectionPanel({ accessToken, organizationId, companyId }: { accessToken: string; organizationId: string; companyId: string }): React.JSX.Element {
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WebsiteInspection | null>(null);
  const [error, setError] = useState('');

  async function inspect(): Promise<void> {
    if (!confirmed) return;
    setBusy(true); setError(''); setResult(null);
    try { setResult(await api.inspectWebsite(accessToken, organizationId, companyId)); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Não foi possível inspecionar o site.'); }
    finally { setBusy(false); }
  }

  return <div><label className="check-label"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Autorizo uma consulta leve à página inicial deste site informado.</label>
    <button type="button" disabled={!confirmed || busy} onClick={() => void inspect()}>{busy ? 'Inspecionando...' : 'Inspecionar site informado'}</button>
    {error && <p role="alert">{error}</p>}
    {result && <div role="status"><strong>{result.availability === 'REACHABLE' ? 'Página HTML acessível' : 'Inspeção inconclusiva'}</strong><span> · HTTP {result.httpStatus ?? 'sem resposta'} · {new Date(result.inspectedAt).toLocaleString('pt-BR')}</span>
      {result.evidence && <p>Metadados observados: título {result.evidence.title ? 'sim' : 'não'}, descrição {result.evidence.description ? 'sim' : 'não'}, viewport {result.evidence.viewport ? 'sim' : 'não'}, canonical {result.evidence.canonical ? 'sim' : 'não'}.</p>}
      {result.ai.status === 'GENERATED' && <p>Orientação por IA local: {result.ai.summary} <span className="muted">Revise antes de usar.</span></p>}
      {result.ai.status === 'UNAVAILABLE' && <p className="muted">A orientação por IA local não ficou disponível nesta consulta.</p>}
      <p className="muted">A inspeção da página inicial não confirma que o domínio pertence à empresa nem avalia a qualidade do site.</p>
    </div>}
  </div>;
}
