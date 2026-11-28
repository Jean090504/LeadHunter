# Serviço de descoberta

Importa empresas fornecidas por usuários com fonte e direitos de uso declarados. Nenhuma busca externa ou verificação de website é realizada.

## Candidatos OpenStreetMap em extrato local

Baixe um extrato regional `.osm.pbf` da [Geofabrik](https://download.geofabrik.de/south-america/brazil/) fora do repositório e confira o checksum publicado. Para gerar até 1000 candidatos de Rondônia em um arquivo novo, execute `corepack pnpm --filter @leadhunter/discovery-service osm:extract --input C:/dados/norte-latest.osm.pbf --state RO --output C:/dados/ro-candidatos.ndjson --limit 1000`. O diretório de saída deve existir e o arquivo de saída não pode existir. O limite aceito é de 1 a 10000.

Cada linha traz nome, cidade, UF, segmento, ID externo, URL do objeto OSM, atribuição, nome do extrato e horário de processamento. Apenas estabelecimentos com endereço e UF declarados no próprio OSM entram na saída. O comando não insere empresas no banco; candidatos requerem revisão de qualidade e das obrigações ODbL antes de exposição no produto. Consulte [ADR 0014](../../docs/adr/0014-leitura-extratos-osm.md).

## Contrato inicial

O [OpenAPI de organizações e descoberta](../../docs/api/organizations.openapi.json) descreve as rotas do gateway. Os detalhes abaixo explicam os limites de importação e retenção.

`POST /api/v1/organizations/:organizationId/companies/import` recebe JSON com `sourceName`, `rightsConfirmed: true`, `retentionDays` (1 a 365), `idempotencyKey` UUID e `companies` (1 a 100). Cada empresa exige `name`, `city`, `state` (UF), `segment` e ao menos `cnpj` com 14 dígitos ou `externalId` da fonte. `website` HTTP(S) é opcional e não verificado. Resposta: `insertedCount` e `replayed`. Repetir a chave com payload diferente retorna 409.

`GET /api/v1/organizations/:organizationId/companies?city=&segment=&page=1` retorna `items`, `total` e `page`, 20 itens por página. As duas rotas requerem Bearer token com associação à organização. O gateway expõe os mesmos caminhos.
Empresas com expiração vencida não são retornadas. O campo `expiresAt` informa o prazo.

`GET /api/v1/organizations/:organizationId/companies/export/:section?after=<uuid>` permite ao `OWNER` exportar `companies`, `batches` ou `erasures` em páginas de até 100 registros. A resposta é `{ items, nextCursor }`; envie `after=<nextCursor>` até receber `null`. Empresas e lotes vencidos são omitidos. Hashes, chaves de idempotência e IDs dos atores não são retornados. A rota exige Bearer token e define `Cache-Control: no-store`. Consulte o [ADR 0011](../../docs/adr/0011-exportacao-descoberta.md).

`POST /api/v1/organizations/:organizationId/companies/suppressions` exige papel `OWNER` e recebe `{ "cnpj": "14 dígitos", "retentionDays": 90 }` ou `{ "sourceName": "Fonte", "externalId": "ID", "retentionDays": 90 }`. Remove empresas que correspondem ao identificador e bloqueia sua reimportação durante 1 a 365 dias. Também suprime os demais identificadores encontrados nos registros removidos. A resposta contém `deletedCompanies` e `expiresAt`. Importações bloqueadas contam como zero inserções. Não há listagem pública de supressões; a exclusão total da organização apaga as supressões dela.

`DELETE /api/v1/organizations/:organizationId/companies` recebe `{ "confirmOrganizationId": "UUID da organização" }` e exige papel `OWNER`. Remove transacionalmente empresas e lotes da organização; retorna `deletedCompanies` e `deletedBatches`. Um evento mínimo de exclusão mantém ator, organização, data e contagens. A interface exige que o proprietário digite `EXCLUIR` antes de enviar.

Cada lote registra identificador do usuário que o importou, fonte, hash do payload, contagem inserida e data. Registros anteriores à inclusão da auditoria podem ter esses dois campos vazios.

Desenvolvimento local: configure `DISCOVERY_DATABASE_URL`, `IDENTITY_URL`, `DISCOVERY_PORT` e `SUPPRESSION_SECRET` (ao menos 32 bytes aleatórios, estável entre reinícios) em `.env`; aplique a migration com `DATABASE_URL` apontando para `discovery` e `corepack pnpm --filter @leadhunter/discovery-service exec prisma migrate deploy`. Execute `powershell -ExecutionPolicy Bypass -File scripts/dev.ps1 discovery`. O banco `discovery` deve existir. O script `scripts/test-integration.ps1` usa `discovery_test`.

Para limpeza manual, configure `AUDIT_RETENTION_DAYS` em `.env`, carregue `DATABASE_URL` para o banco `discovery` e execute `corepack pnpm --filter @leadhunter/discovery-service retention:run`. O Compose executa a rotina diariamente. Revise juridicamente os prazos antes de produção.
