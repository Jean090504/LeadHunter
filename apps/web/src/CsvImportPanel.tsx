import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import { MAX_COMPANY_CSV_BYTES, parseCompanyCsv } from './company-csv';
import { ImportAttempt } from './import-attempt';

export function CsvImportPanel({ accessToken, organizationId }: { accessToken: string; organizationId: string }): React.JSX.Element {
  const [file, setFile] = useState<File | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [retentionDays, setRetentionDays] = useState(90);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const importAttempt = useRef(new ImportAttempt());
  const queryClient = useQueryClient();

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!file || !rightsConfirmed) { setMessage('Selecione um arquivo e confirme os direitos de uso.'); return; }
    setBusy(true); setMessage('');
    try {
      if (file.size > MAX_COMPANY_CSV_BYTES) throw new Error('O arquivo CSV deve ter no máximo 128 KB.');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      const companies = parseCompanyCsv(text);
      const normalizedSource = sourceName.trim();
      const normalizedSourceUrl = sourceUrl.trim() || undefined;
      const key = importAttempt.current.keyFor(JSON.stringify({ organizationId, sourceName: normalizedSource, sourceUrl: normalizedSourceUrl, retentionDays, companies }));
      const result = await api.importCompanies(accessToken, organizationId, normalizedSource, rightsConfirmed, retentionDays, key, companies, normalizedSourceUrl);
      importAttempt.current.clear();
      setMessage(result.replayed ? `Este lote de ${companies.length} empresas já havia sido processado.` : `${result.insertedCount} de ${companies.length} empresas importadas. As demais já existiam ou estavam suprimidas.`);
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      setRightsConfirmed(false);
      await queryClient.invalidateQueries({ queryKey: ['companies', organizationId] });
    } catch (error) {
      setMessage(error instanceof ApiError || error instanceof Error ? error.message : 'Falha na importação do CSV.');
    } finally { setBusy(false); }
  }

  return <div className="surface csv-import-panel"><h2>Importar arquivo CSV</h2><p className="muted">Até 100 empresas reais de uma fonte autorizada por arquivo. O arquivo é lido no navegador e enviado como lote para esta organização.</p>
    <p className="muted">Cabeçalho obrigatório, em qualquer ordem: <code>name,city,state,segment,cnpj,externalId,website</code>. Use vírgula ou ponto e vírgula como separador. CNPJ ou externalId é obrigatório por empresa; deixe os outros campos opcionais vazios.</p>
    <form onSubmit={(event) => void submit(event)}>
      <label htmlFor="csv-file">Arquivo CSV (UTF-8, até 128 KB)</label><input id="csv-file" ref={fileInput} type="file" accept=".csv,text/csv" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      <label htmlFor="csv-source-name">Nome da fonte</label><input id="csv-source-name" value={sourceName} onChange={(event) => setSourceName(event.target.value)} required minLength={2} maxLength={120} />
      <label htmlFor="csv-source-url">Link da fonte (opcional)</label><input id="csv-source-url" type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://exemplo.com/dados" maxLength={500} /><p className="muted">Use uma página pública de origem sem parâmetros, credenciais ou fragmentos.</p>
      <label htmlFor="csv-retention-days">Retenção dos dados (dias)</label><input id="csv-retention-days" type="number" min={1} max={365} value={retentionDays} onChange={(event) => setRetentionDays(Number(event.target.value))} required />
      <label className="check-label"><input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} /> Confirmo que posso usar estes dados para esta finalidade.</label>
      {message && <div role="status" className="notice">{message}</div>}
      <button className="primary-button" disabled={busy || !file || !rightsConfirmed} type="submit">{busy ? 'Importando...' : 'Importar CSV'}</button>
    </form>
  </div>;
}
