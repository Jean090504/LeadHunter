import { BadRequestException, Injectable } from '@nestjs/common';
import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';

const MAX_HTML_BYTES = 64 * 1024;
const REQUEST_TIMEOUT_MS = 4000;

export interface WebsiteInspection {
  url: string;
  inspectedAt: string;
  availability: 'REACHABLE' | 'INCONCLUSIVE';
  reason: 'HTML' | 'HTTP_STATUS' | 'NON_HTML' | 'TOO_LARGE' | 'NETWORK_ERROR';
  httpStatus: number | null;
  responseMs: number | null;
  evidence: { title: boolean; description: boolean; viewport: boolean; canonical: boolean } | null;
}

export function isPublicIPv4(address: string): boolean {
  if (isIP(address) !== 4) return false;
  const [a = 0, b = 0, c = 0] = address.split('.').map(Number);
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}

export function parseWebsite(raw: string): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw new BadRequestException('Website inválido'); }
  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash || isIP(hostname) !== 0 || !hostname.includes('.') || /(^|\.)(localhost|local|internal|test|invalid|example)$/.test(hostname)) {
    throw new BadRequestException('Informe um domínio público HTTPS sem credenciais, porta ou parâmetros');
  }
  // A inspeção é apenas da raiz: caminhos informados não viram sondas arbitrárias em terceiros.
  return new URL(`https://${hostname}/`);
}

export function htmlEvidence(html: string): NonNullable<WebsiteInspection['evidence']> {
  return {
    title: /<title\b[^>]*>\s*[^<\s]/i.test(html),
    description: /<meta\b(?=[^>]*\bname\s*=\s*["']?description\b)[^>]*\bcontent\s*=/i.test(html),
    viewport: /<meta\b(?=[^>]*\bname\s*=\s*["']?viewport\b)[^>]*\bcontent\s*=/i.test(html),
    canonical: /<link\b(?=[^>]*\brel\s*=\s*["']?canonical\b)[^>]*\bhref\s*=/i.test(html),
  };
}

@Injectable()
export class WebsiteInspectionService {
  async inspect(raw: string): Promise<WebsiteInspection> {
    const url = parseWebsite(raw);
    const addresses = await lookup(url.hostname, { all: true, verbatim: true }).catch(() => []);
    const ipv4 = addresses.filter((entry) => entry.family === 4);
    // Um registro privado misturado a endereços públicos também é recusado.
    if (!ipv4.length || ipv4.some((entry) => !isPublicIPv4(entry.address))) throw new BadRequestException('Domínio sem endereço IPv4 público seguro');
    const address = ipv4[0]!.address;
    const inspectedAt = new Date().toISOString();
    const started = performance.now();
    const fallback = (reason: WebsiteInspection['reason'], httpStatus: number | null = null): WebsiteInspection => ({ url: url.href, inspectedAt, availability: 'INCONCLUSIVE', reason, httpStatus, responseMs: Math.round(performance.now() - started), evidence: null });
    try {
      return await new Promise<WebsiteInspection>((resolve, reject) => {
        const req = request(url, {
          method: 'GET', agent: false, timeout: REQUEST_TIMEOUT_MS, maxHeaderSize: 8192,
          headers: { 'user-agent': 'LeadHunterAI/0.1', accept: 'text/html', 'accept-encoding': 'identity' },
          // O endereço validado é fixado na conexão; novo DNS não pode apontar para rede interna.
          lookup: (_hostname, options, callback) => {
            if (options.all) callback(null, [{ address, family: 4 }]);
            else callback(null, address, 4);
          },
        }, (response) => {
          const status = response.statusCode ?? 0;
          if (status < 200 || status >= 300) { response.destroy(); resolve(fallback('HTTP_STATUS', status)); return; }
          if (!String(response.headers['content-type'] ?? '').toLowerCase().startsWith('text/html') || (response.headers['content-encoding'] && response.headers['content-encoding'] !== 'identity')) { response.destroy(); resolve(fallback('NON_HTML', status)); return; }
          const chunks: Buffer[] = [];
          let bytes = 0;
          response.on('data', (chunk: Buffer) => {
            bytes += chunk.length;
            if (bytes > MAX_HTML_BYTES) { response.destroy(); resolve(fallback('TOO_LARGE', status)); return; }
            chunks.push(chunk);
          });
          response.on('end', () => resolve({ url: url.href, inspectedAt, availability: 'REACHABLE', reason: 'HTML', httpStatus: status, responseMs: Math.round(performance.now() - started), evidence: htmlEvidence(Buffer.concat(chunks).toString('utf8')) }));
          response.on('error', reject);
        });
        const deadline = setTimeout(() => req.destroy(new Error('deadline')), REQUEST_TIMEOUT_MS);
        req.on('close', () => clearTimeout(deadline));
        req.on('timeout', () => req.destroy(new Error('timeout')));
        req.on('error', reject);
        req.end();
      });
    } catch { return fallback('NETWORK_ERROR'); }
  }
}
