# Serviço de inteligência digital

Primeiro fluxo: `POST /api/v1/organizations/:organizationId/companies/:companyId/website-inspections` recebe `{ "confirmed": true }` e Bearer token de membro da organização. O serviço consulta o website registrado na empresa importada ainda ativa por uma rota interna da descoberta. A resposta indica se a página inicial HTML foi alcançada e quatro metadados observados, sem afirmar que o domínio pertence à empresa. O resultado não é salvo.

Configure `IDENTITY_URL`, `DISCOVERY_URL` e, opcionalmente, `DIGITAL_INTELLIGENCE_PORT` (padrão 3004). Na raiz, use `corepack pnpm --filter @leadhunter/digital-intelligence-service dev` para desenvolvimento e `corepack pnpm --filter @leadhunter/digital-intelligence-service test` para os testes. Os [ADRs 0030](../../docs/adr/0030-inspecao-web-inicial.md) e [0031](../../docs/adr/0031-inspecao-vinculada-empresa.md) explicam limites de rede, custo e associação ao registro importado.
