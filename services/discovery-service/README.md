# Serviço de descoberta

Importa empresas fornecidas por usuários com fonte e direitos de uso declarados. Nenhuma busca externa ou verificação de website é realizada.

## Contrato inicial

`POST /api/v1/organizations/:organizationId/companies/import` recebe JSON com `sourceName`, `rightsConfirmed: true`, `retentionDays` (1 a 365), `idempotencyKey` UUID e `companies` (1 a 100). Cada empresa exige `name`, `city`, `state` (UF), `segment` e ao menos `cnpj` com 14 dígitos ou `externalId` da fonte. `website` HTTP(S) é opcional e não verificado. Resposta: `insertedCount` e `replayed`. Repetir a chave com payload diferente retorna 409.

`GET /api/v1/organizations/:organizationId/companies?city=&segment=&page=1` retorna `items`, `total` e `page`, 20 itens por página. As duas rotas requerem Bearer token com associação à organização. O gateway expõe os mesmos caminhos.
Empresas com expiração vencida não são retornadas. O campo `expiresAt` informa o prazo. Registros antigos podem ter expiração nula até decisão de migração.

`DELETE /api/v1/organizations/:organizationId/companies` recebe `{ "confirmOrganizationId": "UUID da organização" }` e exige papel `OWNER`. Remove transacionalmente empresas e lotes da organização; retorna `deletedCompanies` e `deletedBatches`. Um evento mínimo de exclusão mantém ator, organização, data e contagens. A interface exige que o proprietário digite `EXCLUIR` antes de enviar.

Cada lote registra identificador do usuário que o importou, fonte, hash do payload, contagem inserida e data. Registros anteriores à inclusão da auditoria podem ter esses dois campos vazios.

Desenvolvimento local: configure `DISCOVERY_DATABASE_URL`, `IDENTITY_URL` e `DISCOVERY_PORT` em `.env`; aplique a migration com `DATABASE_URL` apontando para `discovery` e `corepack pnpm --filter @leadhunter/discovery-service exec prisma migrate deploy`. Execute `powershell -ExecutionPolicy Bypass -File scripts/dev.ps1 discovery`. O banco `discovery` deve existir. O script `scripts/test-integration.ps1` usa `discovery_test`.

Para limpeza manual, configure `AUDIT_RETENTION_DAYS` em `.env`, carregue `DATABASE_URL` para o banco `discovery` e execute `corepack pnpm --filter @leadhunter/discovery-service retention:run`. O Compose executa a rotina diariamente. Revise juridicamente os prazos antes de produção.
