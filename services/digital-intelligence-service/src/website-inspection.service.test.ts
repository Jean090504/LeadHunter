import { describe, expect, it } from 'vitest';
import { htmlEvidence, isPublicIPv4, parseWebsite } from './website-inspection.service';

describe('inspeção web inicial', () => {
  it('recusa endereços internos, literais, HTTP e portas arbitrárias', () => {
    for (const address of ['127.0.0.1', '10.0.0.1', '100.64.0.1', '169.254.169.254', '172.16.1.1', '192.168.1.1', '198.18.0.1', '203.0.113.1', '224.0.0.1', '::1']) expect(isPublicIPv4(address)).toBe(false);
    expect(isPublicIPv4('8.8.8.8')).toBe(true);
    for (const url of ['http://example.com', 'https://127.0.0.1', 'https://localhost', 'https://site.local', 'https://site.internal', 'https://site.test', 'https://site.example', 'https://user:pass@site.com', 'https://site.com:8443', 'https://site.com/?secret=1']) expect(() => parseWebsite(url)).toThrow();
  });

  it('inspeciona apenas a raiz e extrai sinais sem guardar conteúdo externo', () => {
    expect(parseWebsite('https://www.loja.com.br/produtos').href).toBe('https://www.loja.com.br/');
    expect(htmlEvidence('<html><head><title>Loja</title><meta name="description" content="Produtos"><meta name="viewport" content="width=device-width"><link rel="canonical" href="https://loja.com"></head></html>')).toEqual({ title: true, description: true, viewport: true, canonical: true });
    expect(htmlEvidence('<html><body>Sem metadados</body></html>')).toEqual({ title: false, description: false, viewport: false, canonical: false });
  });
});
