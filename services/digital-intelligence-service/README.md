# Serviço de inteligência digital

Primeiro fluxo: `POST /api/v1/organizations/:organizationId/websites/inspect` recebe `{ "website": "https://dominio-publico.com", "confirmed": true }` e Bearer token de membro da organização. A resposta indica se a página inicial HTML foi alcançada e quatro metadados observados, sem afirmar que o domínio pertence à empresa. O resultado não é salvo.

Configure `IDENTITY_URL` e, opcionalmente, `DIGITAL_INTELLIGENCE_PORT` (padrão 3004). Na raiz, use `corepack pnpm --filter @leadhunter/digital-intelligence-service dev` para desenvolvimento e `corepack pnpm --filter @leadhunter/digital-intelligence-service test` para os testes. O [ADR 0030](../../docs/adr/0030-inspecao-web-inicial.md) explica os limites de rede, custo e privacidade.
