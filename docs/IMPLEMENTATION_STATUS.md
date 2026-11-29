# Status de implementação

Atualizado em 2026-11-29.

## Concluído

- Leitura do prompt e inventário do repositório: havia apenas `prompt.md`.
- Definição inicial dos limites de domínio em `docs/adr/0001-arquitetura-inicial.md`.
- Modelo inicial de ameaças em `docs/security/threat-model.md`.
- Instruções para sessões futuras em `AGENTS.md`.
- Workspace pnpm, serviço NestJS/Fastify de identidade, schema/migration Prisma e Compose inicial para PostgreSQL.
- Repositório Git inicializado; CI com lint, typecheck, build, testes e validação do schema.
- Rotas iniciais de cadastro, login, refresh, logout, criação e listagem de organizações; testes unitários de autenticação e escopo por usuário.
- Gateway com rotas fixas e validação preliminar de JWT; interface web de cadastro, login e organizações sem dados fictícios.
- Dockerfiles e Compose para web, gateway e identidade; Redis e RabbitMQ configurados em perfis opcionais.
- Serviço de descoberta com banco PostgreSQL próprio, importação de lotes de até 100 empresas, proveniência declarada, auditoria inicial do importador, idempotência e deduplicação por identificador. Consulta por cidade/segmento com paginação e verificação de associação à organização em identidade.
- Leitor local de extratos PBF OpenStreetMap que gera NDJSON de candidatos com URL e ID OSM, atribuição ODbL, UF explícita ou associada por nome único de município no cadastro oficial do IBGE, e horário de processamento. Um catálogo separado recebe arquivos validados e expira candidatos após 30 dias; a consulta autenticada existe, mas fica desativada por padrão até a revisão de publicação.
- Exclusão transacional dos dados de descoberta de uma organização por proprietário, com confirmação explícita e evento mínimo de auditoria.
- Retenção por lote de 1 a 365 dias, busca que omite empresas vencidas e rotina separada para expurgo de empresas, lotes e eventos antigos de auditoria. Compose agenda a rotina diariamente. ADR 0004 registra custo e limites.
- Migração dos registros anteriores à retenção com janela excepcional de 30 dias; colunas de vencimento obrigatórias no banco e consulta limitada a registros ativos.
- Gateway com rotas fixas de descoberta e interface web de importação manual/listagem por organização. Clientes Prisma gerados por serviço para evitar sobrescrita.
- ADR 0002 registra custo, segurança e limites da importação autorizada. CI e Compose incluem o novo serviço e banco. Teste HTTP de cadastro, organização, importação, filtro e repetição idempotente passou; fixtures removidas.
- Access tokens novos vinculados ao ID da sessão persistida; identidade recusa tokens de sessões revogadas ou vencidas. Logout, rotação e detecção de reuso bloqueiam novos acessos após confirmação da revogação. ADR 0006 registra custo e limites.
- Listagem paginada de sessões ativas da própria conta e revogação individual com escopo por usuário, expostas pelo gateway e pela interface. ADR 0007 registra privacidade, custo e limites.
- Rotina em lotes para excluir sessões expiradas, com índice de vencimento e execução diária no Compose. ADR 0008 registra a decisão de preservar hashes revogados até o vencimento.
- Eventos persistidos de login, rotação, logout, revogação e reuso efetivo de refresh token, com expurgo após 90 dias. ADR 0009 registra privacidade e limites.
- Consulta paginada da própria atividade de segurança pela identidade e pelo gateway, com apresentação na interface.
- Exportação paginada de perfil, vínculos, histórico de sessões e eventos da própria conta na identidade, com rota fixa no gateway. ADR 0010 documenta limites.
- Exportação paginada de empresas ativas, lotes ativos e eventos de exclusão para proprietários da organização, com rota fixa no gateway. ADR 0011 documenta limites.
- Download JSON por seção na interface para os próprios dados de identidade e, para proprietários, dados de descoberta. O navegador recusa arquivos acima de 10 MB ou 10 mil registros sem entregar resultado parcial.
- Troca autenticada de senha com revogação de todas as sessões e auditoria mínima; login e refresh são serializados com a troca por conta no PostgreSQL.
- Contrato OpenAPI 3.1 das dez rotas de autenticação do gateway, com verificação automática de caminhos e referências no lint.
- Revogação total das sessões próprias, inclusive a atual, pela identidade, gateway e interface, com evento mínimo de auditoria.
- Contrato OpenAPI 3.1 das operações de organizações e descoberta; lint verifica as 18 operações atuais do gateway.
- Importação CSV na interface para até 100 empresas por lote autorizado, com validação local de UTF-8, colunas, identificadores e URLs antes do envio ao contrato existente.
- Link HTTPS opcional da fonte declarado na importação manual ou CSV, persistido por lote e empresa e exposto na listagem e exportação, sem acesso automático ao endereço.
- CNPJ alfanumérico aceito na importação e supressão, com normalização de letras para maiúsculas e preservação dos CNPJs numéricos.
- CRM inicial com banco próprio: leads declarados, pipeline, histórico de estágios, exportação, exclusão individual e total, escopo por organização e retenção.

## Em desenvolvimento

- Endurecimento da identidade: rate limiting distribuído, recuperação de senha, verificação de e-mail, assinatura assimétrica e MFA.

## Pendente

- Evolução de produto V2 descrita na seção 30 de `prompt.md`: a fase 0 foi auditada em `docs/PRODUCT_EVOLUTION_STATUS.md` e o gate ainda não foi aprovado. Perfil comercial, oportunidades fundamentadas, radar, prévias, propostas, créditos, billing e expansão futura permanecem planejados, não implementados.
- Descoberta automática por provedor autorizado, diagnóstico digital completo, propostas do CRM, automação e preparação operacional; completar gateway e interface para produção.
- Definir contratos de eventos e integrações autorizadas quando os fluxos correspondentes forem implementados; detalhar os formatos de exportação de identidade por seção.
- A avaliação inicial de OSM em `docs/integrations/openstreetmap.md` desaconselha instâncias públicas como fonte operacional do SaaS; escolher provedor contratado, instância própria ou importação autorizada.
- Validar juridicamente fontes, termos, base legal e retenção antes de coletar dados reais.

## Limitações e bloqueios externos

- Docker Desktop e WSL 3.0.5.0 estão operacionais neste computador desde 2026-11-29. Após uma reinicialização completa do Windows, o daemon Docker e a distribuição `docker-desktop` no WSL 2 iniciaram. Corepack disponibilizou pnpm 12.23.0. PostgreSQL 17.12 também está ativo localmente. Credenciais locais estão em `.env` e `.env.admin.local`, ignorados pelo Git.
- O Compose padrão foi construído e executado. A orientação por IA pode ser ligada no contêiner digital com `LOCAL_AI_ENABLED=true` e Ollama ativo no host; permanece desligada por padrão. Integrações externas e preparação para produção permanecem pendentes.
- Não foram fornecidas credenciais externas; isso não impede a fundação, mas limita testes de integrações reais.
- O repositório foi publicado no GitHub. Os PRs #1, #2 e #3 integraram a fundação, a retenção e a correção dos registros legados à `main`. A supressão foi integrada diretamente à `main` no commit de merge `4d4768f`.
- O navegador integrado não esteve disponível nesta etapa para validar visualmente a nova tela; build da interface passou.

## Verificações

- Inventário: `rg --files` encontrou somente `prompt.md` antes da fundação documental.
- `corepack pnpm typecheck`: passou.
- `corepack pnpm build`: passou.
- `powershell -ExecutionPolicy Bypass -File scripts/test-integration.ps1`: 14 testes passaram, incluindo 4 testes com `discovery_test` para importação, idempotência, filtro, isolamento, exclusão e retenção. Frontend ainda sem testes automatizados.
- `corepack pnpm lint`: passou.
- `prisma validate`: passou com URL sintaticamente válida; não conecta ao banco.
- Migrations aplicadas em `identity`, `identity_test`, `discovery` e `discovery_test`; `prisma migrate diff` não encontrou diferença após a migration de retenção. A primeira tentativa inicial de identidade falhou por BOM no SQL gerado; arquivo corrigido e migration recuperada.
- Smoke HTTP: gateway respondeu 401 para rota protegida sem token, 503 quando identidade estava indisponível e propagou 400 da validação de identidade. Um erro de injeção de dependências no modo de desenvolvimento foi corrigido.
- Smoke HTTP com PostgreSQL: cadastro, login, criação/listagem de organização, refresh, detecção de reuso e revogação da família passaram. Conta de teste removida depois.
- Fluxo visual no navegador: cadastro, acesso ao painel, criação de organização e logout passaram. Conta de teste removida depois.
- Smoke HTTP de descoberta: importação, filtro, repetição idempotente, bloqueio de segunda conta para leitura/importação (403) e exclusão pelo proprietário passaram. Fixtures removidas.
- A rotina de retenção executou localmente sem registros expirados e reportou zero exclusões. O teste com PostgreSQL verificou expiração, limpeza e registro do evento.
- Migration de registros legados aplicada em `discovery` e `discovery_test`. Duas fixtures sem vencimento, uma empresa e um lote, receberam data entre 29 e 31 dias após a aplicação; ambas foram removidas depois da verificação. Lint, typecheck, build e os 14 testes passaram novamente.

## Incremento de supressão — 2026-11-28

- Concluído: proprietário pode suprimir CNPJ ou par fonte/ID externo por 1 a 365 dias. A operação remove empresas correspondentes, registra HMAC dos identificadores encontrados e impede reimportação até o vencimento. A interface oferece a ação por empresa; gateway expõe a rota fixa. A exclusão total da organização também elimina suas supressões. ADR 0005 descreve a decisão e seus limites.
- Retenção: supressões vencidas são ignoradas imediatamente e removidas na execução da rotina. `SUPPRESSION_SECRET` é obrigatório, com no mínimo 32 bytes, e foi configurado no `.env` local ignorado pelo Git. A chave precisa permanecer estável durante o prazo das supressões.
- Banco: migration `20261128000005_company_suppression` aplicada em `discovery` e `discovery_test`. A importação, supressão e exclusão total usam bloqueio transacional por organização; o teste cobre isolamento, associação de identificadores, expiração e restrição a proprietário.
- Verificações: lint, typecheck e build passaram; 15 testes passaram com PostgreSQL local. A primeira execução falhou porque Prisma não desserializa o retorno `void` de `pg_advisory_xact_lock`; a consulta passou a retornar booleano e a suíte completa passou. O frontend ainda não tem testes automatizados. Compose não foi executado neste ambiente sem Docker; o fluxo visual da nova ação não foi verificado nesta etapa.
- Pendente: contratos OpenAPI, atendimento individual completo a titulares, revisão jurídica de prazos e fonte para descoberta automática. Supressão não identifica empresas que apareçam com identificadores diferentes dos conhecidos; rotação da chave requer migração coordenada ou perda dos bloqueios.

## Incremento de revogação de acesso — 2026-11-28

- Concluído: access tokens emitidos no login e refresh incluem o ID opaco da sessão. Identidade consulta a sessão por chave primária e recusa token sem sessão, de outro usuário, revogado ou expirado. O gateway continua com validação preliminar; rotas protegidas atuais passam pela identidade para decisão final.
- Verificações: lint, typecheck e build passaram; 17 testes passaram com PostgreSQL local. O teste de integração verificou que o access token antigo falha após rotação, o novo falha após reuso do refresh token e o access token de outra sessão falha após logout. O teste unitário confirma a rejeição de token legado sem ID de sessão.
- Limites: uma consulta ao banco por verificação; tokens antigos sem `sid` serão recusados, mas refresh tokens válidos podem obter novo par. Não houve migration, dependência ou variável de ambiente nova. Assinatura assimétrica, cookies HttpOnly, proteção CSRF, MFA e rate limiting distribuído permanecem pendentes.

## Incremento de gerenciamento de sessões — 2026-11-28

- Concluído: `GET /api/v1/auth/sessions?page=1` lista até 20 sessões ativas por página da conta autenticada, com indicação da sessão atual. `POST /api/v1/auth/sessions/:sessionId/revoke` encerra somente sessão própria e retorna `revoked: false` para sessão alheia, ausente ou inativa. O gateway oferece rotas fixas e a interface permite encerrar sessões com confirmação; encerrar a atual remove o acesso da interface.
- Segurança e privacidade: não há retorno de refresh token ou hash, nem coleta de IP ou dispositivo. A consulta e a atualização incluem o usuário derivado do access token. Sessões revogadas/expiradas não aparecem; limpeza histórica ainda precisa de política de retenção.
- Verificações: lint, typecheck e build passaram; 18 testes passaram com PostgreSQL local, incluindo isolamento entre contas, revogação remota, revogação da sessão atual e idempotência. Não houve nova dependência, migration nem variável de ambiente. A tela ainda não foi validada visualmente e o Compose continua indisponível neste computador.

## Incremento de retenção de sessões — 2026-11-28

- Concluído: rotina separada remove sessões cujo refresh token expirou, em lotes de até 500, com índice de vencimento. Sessões revogadas permanecem até a expiração para manter a detecção de reuso. O Compose agenda a rotina a cada 24 horas; logs contêm apenas contagem. ADR 0008 documenta prazo, custo do índice e dependência operacional do agendamento.
- Banco e verificação: migration `20261128000002_session_retention` aplicada em `identity_test` e `identity`; execução manual em `identity` concluiu com zero sessões vencidas. Lint, typecheck e build passaram; 19 testes passaram com PostgreSQL local, incluindo remoção de 501 sessões em mais de um lote e preservação de hash revogado ainda válido. Não houve dependência nem variável de ambiente nova.
- Limites: o Compose completo não foi executado neste ambiente sem Docker. A base legal do prazo e a operação periódica fora do Compose exigem definição antes da produção. Contratos HTTP, auditoria de segurança e direitos individuais continuam pendentes.

## Incremento de contrato HTTP de sessões — 2026-11-28

- Concluído: teste de integração por HTTP real no Fastify cobre cadastro, login, listagem autenticada, isolamento entre contas, validação de página e ID, revogação própria e bloqueio imediato do access token. A identidade agora rejeita formatos de `page` que o gateway já recusava, como `01`.
- Infraestrutura de teste: o script restaurou `DATABASE_URL` para `identity_test` após migrar `discovery_test`, permitindo testar o módulo Nest completo sem consultar o banco errado. A primeira execução do teste encontrou erro 500 porque o módulo estava conectado ao banco de descoberta; depois da correção, a suíte passou.
- Verificações: lint, typecheck e build passaram; 20 testes passaram com PostgreSQL local. Não houve dependência, migration ou variável de ambiente nova. O contrato gateway→identidade completo, auditoria de segurança e direitos individuais continuam pendentes.

## Incremento de auditoria de sessões — 2026-11-28

- Concluído: a identidade grava eventos mínimos de login, rotação, logout, revogação individual e reuso efetivo de refresh token. Cada evento contém usuário, ID opaco da sessão, tipo e horário; não contém token, hash, e-mail, IP ou dispositivo. A gravação ocorre na transação da ação. Repetições de token antigo que não revogam nova sessão não geram novos eventos.
- Retenção: a rotina existente exclui eventos com mais de 90 dias em lotes de 500; a exclusão do usuário também elimina sua trilha. O prazo é provisório e requer validação jurídica. ADR 0009 registra custo, privacidade e limites.
- Banco e verificação: migration `20261128000003_security_events` aplicada em `identity_test` e `identity`; a execução manual da retenção em `identity` encontrou zero sessões e eventos vencidos. Lint, typecheck e build passaram; 20 testes passaram com PostgreSQL local, incluindo evento de reuso único, isolamento da revogação e limpeza de evento antigo. Não houve dependência nem variável de ambiente nova. Compose completo segue sem teste por ausência de Docker.

## Incremento de consulta da atividade de segurança — 2026-11-28

- Concluído: `GET /api/v1/auth/security-events?page=1` retorna até 20 eventos por página somente da conta autenticada, sem usuário, e-mail, token ou hash na resposta. O gateway expõe rota fixa e a interface mostra tipo, horário e trecho do ID da sessão. A revogação de outra sessão atualiza a consulta na tela.
- Verificações: lint, typecheck e build passaram; 20 testes passaram com PostgreSQL local. O teste HTTP confirma autenticação, isolamento entre contas, paginação inválida e formato mínimo da resposta. Não houve migration, dependência ou variável de ambiente nova. A tela ainda não foi validada visualmente.
- Limites: a consulta não é exportação completa de dados pessoais; direitos individuais, monitoramento de incidentes e contrato gateway→identidade completo continuam pendentes.

## Incremento de exportação de identidade — 2026-11-28

- Concluído: `GET /api/v1/auth/data-export/:section?after=<uuid>` permite recuperar perfil, vínculos, sessões e eventos da própria conta em páginas de até 100 registros, com cursor. Gateway e identidade exigem access token; a identidade filtra pelo usuário verificado e ambas as rotas definem `Cache-Control: no-store`. Senha, tokens e hashes ficam fora das respostas.
- Banco e validação: migration `20261128000004_identity_export_indexes` adiciona índices de usuário e ID a sessões e eventos e foi aplicada em `identity_test` e `identity`. O teste HTTP percorreu 101 eventos sem duplicidade, confirmou isolamento entre contas e omissão de campos sensíveis. Lint, typecheck, build e 20 testes passaram com PostgreSQL local. Não houve dependência nem variável de ambiente nova.
- Limites: exportação apenas do domínio de identidade, sem snapshot entre páginas nem download único na interface. Dados de descoberta, solicitação de exclusão de conta e revisão jurídica seguem pendentes. O Compose completo ainda depende de ambiente com Docker.

## Incremento de exportação da descoberta — 2026-11-28

- Concluído: `GET /api/v1/organizations/:organizationId/companies/export/:section?after=<uuid>` expõe páginas de até 100 empresas, lotes ou eventos de exclusão. Somente `OWNER` pode exportar. O serviço valida associação pela identidade e aplica organização em todas as consultas; empresas e lotes vencidos são omitidos. Hashes, chaves de idempotência e IDs dos atores não saem na resposta.
- Banco e verificações: migration `20261128000006_discovery_export_indexes` adiciona índices por organização e ID para o cursor e foi aplicada em `discovery_test` e `discovery`. Lint, typecheck, build e 21 testes passaram com PostgreSQL local. O teste percorre 101 empresas sem duplicidade, nega membro e outra organização, omite vencidos e campos operacionais. A primeira execução falhou por ordem incorreta dos argumentos no teste direto do controlador; o teste foi corrigido e a suíte passou. Não houve dependência nem variável de ambiente nova.
- Limites: a API não fornece snapshot nem download único na interface. A revisão jurídica sobre dados de terceiros e fontes continua pendente; o Compose completo ainda não foi executado sem Docker.

## Incremento de download de exportações — 2026-11-28

- Concluído: a interface percorre páginas de exportação e baixa JSON por seção. Os botões da descoberta aparecem somente para proprietário; o servidor mantém a autorização. Não armazena a exportação no cache de consultas, não inclui identificadores pessoais no nome do arquivo e recusa download parcial quando falha a paginação ou o limite local de 10 MB ou 10 mil registros é excedido.
- Verificações: lint, typecheck e build passaram; 24 testes passaram, incluindo três testes da coleta no navegador (cursores, ciclo e limite) e 21 testes de serviços com PostgreSQL local. Não houve dependência, migration ou variável de ambiente nova.
- Limites: tela ainda sem teste visual automatizado; a API não fornece snapshot, e a interface não cobre arquivos maiores que o limite local. Docker/Compose completo permanece sem validação neste ambiente.

## Pendências gerais

Completar direitos individuais nos dados de descoberta e prosseguir no endurecimento da identidade. Antes da implantação da migration de registros legados em outros ambientes, revisar se o prazo excepcional de 30 dias é permitido para cada conjunto de dados e antecipar a exclusão quando necessário. A descoberta automática ainda depende de catálogo e condições de licença adequadas ao uso comercial. O Compose ainda precisa ser executado em ambiente com Docker.

## Incremento de troca de senha — 2026-11-28

- Concluído: `POST /api/v1/auth/change-password` exige token ativo, senha atual e nova senha diferente. A identidade troca o hash, revoga todas as sessões e grava `PASSWORD_CHANGED` em uma transação. Login e refresh bloqueiam a linha do usuário para impedir sessão criada com credencial antiga após a troca. Gateway e interface expõem o fluxo; a interface encerra a sessão após sucesso.
- Banco e verificações: migration `20261128000005_password_changed_event` aplicada em `identity_test` e `identity`; lint, typecheck, build e 25 testes passaram com PostgreSQL local. O teste HTTP cobre senha errada, senha igual, revogação de duas sessões, rejeição da senha antiga, novo login e isolamento de outra conta. A primeira validação falhou por mock sem `$queryRaw` e assinatura sem tipo no teste; ambos foram corrigidos antes da execução final. Não houve dependência nem variável de ambiente nova.
- Limites: o rate limit ainda é por instância, e recuperação de senha, verificação de e-mail e exclusão de conta permanecem pendentes. A exclusão precisa coordenar vínculos da identidade com dados e IDs de atores na descoberta, evitando organizações órfãs e reimportação indevida. Docker/Compose completo ainda não foi validado neste ambiente.

## Incremento de contrato OpenAPI de autenticação — 2026-11-28

- Concluído: o contrato OpenAPI 3.1 cobre as nove rotas de autenticação expostas pelo gateway, com entrada, autenticação, respostas principais, paginação e limites de exportação. O lint compara métodos e caminhos com os decorators do gateway e verifica referências internas. Não houve alteração de API, dependência, migration ou variável de ambiente.
- Verificações: lint e conferência das nove rotas passaram; typecheck, build e 25 testes passaram com PostgreSQL local. Uma tentativa avulsa de conferir o JSON via `node -e` falhou por aspas interpretadas pelo PowerShell; a checagem foi colocada em script versionado e passou.
- Limites: os itens da exportação têm formato distinto por seção e ainda estão descritos de forma genérica. Contratos de organizações e descoberta continuam pendentes. Docker/Compose completo não foi executado neste ambiente.

## Incremento de revogação total de sessões — 2026-11-28

- Concluído: `POST /api/v1/auth/sessions/revoke-all` exige sessão ativa e revoga todas as sessões da própria conta, inclusive a atual. Login e refresh são serializados pelo bloqueio da linha do usuário. A operação grava apenas um evento `ALL_SESSIONS_REVOKED`; gateway, interface e OpenAPI foram atualizados. ADR 0013 registra efeitos e limites.
- Verificações: migration `20261128000006_all_sessions_revoked_event` aplicada em `identity_test` e `identity`; lint, typecheck, build e 26 testes passaram com PostgreSQL local. O teste HTTP confirmou invalidação dos access tokens e refresh tokens, auditoria única e preservação de outra conta. Não houve dependência nem variável de ambiente nova.
- Limites: quem conhece a senha pode iniciar nova sessão após a revogação; diante de suspeita de comprometimento da senha, use também a troca de senha. O Compose completo permanece sem teste neste ambiente.

## Incremento de contrato OpenAPI de organizações e descoberta — 2026-11-28

- Concluído: especificação OpenAPI 3.1 para as sete operações atuais de organizações e descoberta no gateway. Inclui papéis de acesso, entrada de importação, filtros, supressão, exclusão e exportação. O verificador do lint compara as 17 operações atuais do gateway e resolve referências dos dois contratos.
- Verificações: lint e conferência das 17 rotas passaram; typecheck, build e 26 testes passaram com PostgreSQL local. Não houve alteração de API, dependência, migration ou variável de ambiente.
- Limites: o contrato descreve apenas o fluxo manual existente; pesquisas externas e eventos assíncronos ainda não têm contratos porque não foram implementados. A checagem automática cobre caminhos, métodos e referências, não todos os esquemas de resposta. Docker/Compose completo segue sem validação neste ambiente.

## Incremento de leitura de extratos OpenStreetMap — 2026-11-28

- Concluído: comando local `osm:extract` lê PBF regional da Geofabrik e escreve até 10 mil candidatos NDJSON, sem consultar APIs públicas, websites ou banco. Filtra objetos `shop`/`office` com nome, cidade e UF explícitas; preserva ID/URL OSM, atribuição ODbL, nome do extrato e horário de processamento. ADR 0014 registra dependência, custo, privacidade e limite de uso.
- Fonte real: `norte-261126.osm.pbf` (161.811.744 bytes), checksum MD5 publicado pela Geofabrik `c8eb12989280585c1fb48bcc4a0dc686` e checksum local idêntico. Dos 29.980.361 objetos lidos, 10 candidatos de Rondônia passaram pelo filtro. Diagnóstico do extrato: 10.645 objetos `shop`/`office`, 1.903 com cidade e só 20 com cidade e UF; o filtro estrito limita muito a cobertura. Arquivos PBF e NDJSON de ensaio ficaram no diretório temporário, fora do repositório e do banco.
- Verificações: lint, typecheck e build passaram; 29 testes passaram com PostgreSQL local, incluindo três testes de seleção e proveniência OSM. O processamento completo do extrato real terminou sem erro. Não houve migration nem variável de ambiente nova. A dependência `osm-pbf-parser-node` 1.1.4 é descontinuada e fica restrita ao comando local; substituição ou auditoria é necessária antes de ingestão contínua. `pnpm audit --prod --audit-level high` apontou GHSA-7589-6fvf-x4pw em `effect` 3.21.0, dependência já presente por Prisma e resolvida também como peer opcional do formulário; a correção está no incremento seguinte. Docker/Compose completo e tela visual seguem sem validação neste ambiente.
- Próximo passo: associar cidades a UFs por fonte oficial verificável, manter catálogo OSM separado dos dados de clientes, exibir atribuição e criar atualização/retenção próprias. Revisão jurídica da ODbL e da finalidade comercial é necessária antes de publicar resultados OSM. Permanecem também direitos individuais completos na descoberta, recuperação de senha, verificação de e-mail, proteção distribuída contra abuso, inteligência digital e CRM.

## Incremento de correção da dependência Effect — 2026-11-28

- Concluído: override do pnpm fixa `effect` em 3.22.1, corrigindo GHSA-7589-6fvf-x4pw na árvore de dependências transitivas. ADR 0015 documenta o alcance do override e o cuidado de reavaliá-lo em atualizações de Prisma.
- Verificações: `pnpm why effect -r` mostrou somente 3.22.1; `pnpm audit --prod --audit-level high` retornou sem vulnerabilidades conhecidas. Lint, typecheck, build e 29 testes passaram com PostgreSQL local; o script aplicou `prisma migrate deploy` aos bancos de teste sem migrations pendentes. Não houve alteração de API, migration ou variável de ambiente. O Compose completo ainda não foi executado sem Docker.

## Incremento de correção dos testes HTTP no CI — 2026-11-28

- Causa: na execução `46166572544` do GitHub Actions, três testes HTTP de identidade retornaram 500 ao cadastrar usuários. O CI fornecia `TEST_DATABASE_URL`, mas o `AppModule` criava outro PrismaClient que consultava `DATABASE_URL`, ausente no passo de testes. O script local já definia as duas variáveis e ocultava a falha.
- Correção: o setup da suíte de integração define `DATABASE_URL` para `identity_test` antes de criar o módulo HTTP e restaura o valor anterior ao terminar. Isso mantém os clientes Prisma diretos e os criados pelo Nest no mesmo banco de teste; não muda a configuração de produção.
- Verificações locais: a suíte de identidade passou com `DATABASE_URL` removida do ambiente (15 testes). Lint, typecheck e build passaram; a suíte completa passou com 29 testes usando apenas `TEST_DATABASE_URL` e `TEST_DISCOVERY_DATABASE_URL`, como no CI. Não houve dependência, migration, contrato HTTP ou variável de produção nova.

## Incremento de associação de municípios OSM ao IBGE — 2026-11-28

- Concluído: cadastro local gerado da API oficial de localidades do IBGE com 5.571 municípios, 5.290 nomes normalizados e 27 UFs. O script de atualização valida a estrutura e registra data, fonte e SHA-256 da resposta. O leitor OSM associa `addr:city` sem `addr:state` apenas quando o nome completo pertence a uma única UF; rejeita nomes homônimos e conflitos entre cidade conhecida e UF explícita. A saída registra `locationEvidence` e URL da fonte IBGE quando usada.
- Fonte real: no mesmo `norte-261126.osm.pbf`, 29.980.361 objetos foram examinados; Rondônia passou de 10 para 174 candidatos, sendo 164 associados por nome único de município no IBGE e 10 com UF explícita no OSM. O PBF e a saída continuam fora do repositório e do banco.
- Verificações: lint, typecheck e build passaram; os 31 testes do workspace passaram com PostgreSQL local, incluindo cinco testes da seleção OSM. O extrato completo foi lido sem erro. O build web exibiu apenas avisos do Rollup sobre comentários em dependência Zod, sem falha.
- Limites: coincidência de nome de município e UF não confirma que o estabelecimento existe, que o endereço OSM está correto nem que há direito de publicação comercial. A saída permanece local; catálogo isolado, atribuição visível no produto, revisão jurídica da ODbL, atualização e retenção próprias continuam pendentes. Não houve dependência, migration ou variável de ambiente nova.

## Incremento de renovação da sessão web — 2026-11-28

- Concluído: antes de cada requisição autenticada, a interface verifica o vencimento do access token e rotaciona o refresh token quando faltam até 30 segundos. Requisições simultâneas compartilham uma rotação; uma resposta 401 causada por token vencido recebe uma única nova tentativa. O logout aguarda rotação pendente e revoga o token mais recente. Falha na rotação encerra a sessão em memória.
- Verificações: lint, typecheck e build passaram; 35 testes passaram com PostgreSQL local, incluindo quatro testes novos de rotação simultânea, logout durante rotação, falha na renovação e uso do token novo na requisição HTTP. As migrations de teste estavam atualizadas. O primeiro typecheck no worktree falhou porque os clientes Prisma gerados não estavam presentes; após `db:generate` nos dois serviços, passou. O build exibiu apenas avisos Rollup sobre comentários em Zod. Não houve dependência, migration, contrato HTTP ou variável de ambiente nova.
- Limites: tokens continuam somente em memória e recarregar a página exige novo login. A renovação depende de atividade na interface e não estende a sessão durante inatividade. Refresh token ainda precisa migrar para cookie HttpOnly com proteção CSRF antes de produção. Fluxo visual completo não foi automatizado.

## Incremento de catálogo OSM interno — 2026-11-28

- Concluído: tabela `OsmCatalogCandidate` separada dos dados de organizações, sem rota HTTP. Comando local `osm:catalog:import` valida arquivo NDJSON de até 10 MB e 10 mil candidatos, incluindo UTF-8, ID/URL OSM, atribuição, evidência de localização, UF e data. Substitui uma UF em transação com bloqueio para importações concorrentes. A rotina diária expurga registros 30 dias após o processamento. ADR 0016 registra custo, segurança e limites; não houve dependência ou variável de ambiente nova.
- Verificações: migration `20261128000007_osm_catalog` aplicada nos bancos locais `discovery_test` e `discovery`; lint, typecheck, build e 39 testes passaram com PostgreSQL local, incluindo quatro testes novos de validação, substituição atômica, concorrência, preservação de empresa de cliente e descarte de caracteres de controle. A primeira suíte falhou por teste que comparava a contagem global de empresas enquanto outra suíte criava fixtures; o teste passou a verificar uma empresa fixture própria e a suíte completa passou. O build web emitiu apenas avisos Rollup sobre comentários em Zod.
- Limites: o arquivo e o processamento ainda dependem do operador. O catálogo não atende buscas de clientes, não verifica existência das empresas e não oferece atribuição visível. Revisão jurídica da ODbL, política de retenção definitiva e qualidade da fonte precedem a publicação comercial. O Compose completo continua sem validação neste computador.

## Incremento de uniformização do login — 2026-11-28

- Concluído: tentativa de login com e-mail inexistente agora verifica a senha contra um hash Argon2id fictício, com os mesmos parâmetros usados no cadastro. E-mail ausente e senha incorreta continuam retornando 401 e não criam sessão ou evento. O hash fictício não representa uma conta e não concede acesso mesmo se a senha correspondente for conhecida.
- Limites: a medida reduz a diferença de custo de CPU, mas não garante tempo constante por causa do banco, escalonamento e rede. O cadastro ainda revela e-mail já utilizado por 409. Rate limiting permanece local por instância; proteção distribuída e política contra enumeração continuam pendentes. Não houve dependência, migration, contrato ou variável de ambiente nova.
- Verificações: lint, typecheck e build passaram; 40 testes passaram com PostgreSQL local, incluindo o caso em que a senha enviada corresponde ao hash fictício e ainda assim não concede sessão. As migrations de teste já estavam atualizadas. O build web exibiu apenas avisos do Rollup sobre comentários em Zod. O Compose completo permanece sem validação neste computador.

## Incremento de confirmação de direitos na importação web — 2026-11-28

- Concluído: a camada de API web recebe a confirmação explícita da tela e recusa a importação quando a caixa não está marcada. A confirmação é desmarcada após cada lote bem-sucedido; ao trocar de organização, o formulário é recriado. O serviço de descoberta continua exigindo `rightsConfirmed: true` no contrato HTTP.
- Limites: a declaração do usuário não verifica os termos da fonte nem substitui revisão jurídica. Não houve dependência, migration, contrato HTTP ou variável de ambiente nova.
- Verificações: lint, typecheck e build passaram; 42 testes passaram com PostgreSQL local, incluindo dois testes novos da camada de API web para bloqueio sem confirmação e envio do lote confirmado. A primeira execução da suíte falhou porque a fixture do teste autenticado não criava uma sessão web; a fixture foi corrigida e a suíte completa passou. O build web exibiu apenas avisos do Rollup sobre comentários em Zod. Compose completo e fluxo visual seguem sem validação neste computador.

## Incremento de filtro por UF na descoberta — 2026-11-28

- Concluído: listagem de empresas importadas aceita `state` como UF exata, normaliza letras minúsculas e combina o filtro com cidade e segmento. Gateway, contrato OpenAPI e interface web encaminham a UF; a interface retorna à primeira página ao trocar de filtro.
- Verificações: lint, typecheck, build e 43 testes passaram com PostgreSQL local. O teste de integração cobre UF correta, UF sem resultados e entrada inválida; a camada web verifica o envio conjunto dos parâmetros. O build exibiu somente os avisos existentes do Rollup sobre comentários em Zod. Não houve dependência, migration ou variável de ambiente nova.
- Limites: a lista ainda inclui apenas empresas fornecidas pelo usuário; não há busca automática nem validação da presença digital. Compose completo e fluxo visual não foram executados neste computador sem Docker/WSL.

## Incremento de repetição segura da importação web — 2026-11-28

- Concluído: a interface guarda em memória a chave de idempotência do lote enviado. Uma nova tentativa do mesmo lote reutiliza a chave; alteração de organização, fonte, prazo ou empresa gera outra. Após resposta bem-sucedida, a chave é descartada. Resposta de replay informa que a importação já havia terminado.
- Verificações: lint, typecheck, build e 44 testes passaram com PostgreSQL local, incluindo reutilização e troca de chave e envio explícito pelo cliente HTTP. O build exibiu somente os avisos existentes do Rollup sobre comentários em Zod. Não houve dependência, migration, contrato HTTP ou variável de ambiente nova.
- Limites: a chave existe apenas durante a vida da página; recarregar a página após falha de rede não preserva a tentativa. O fluxo visual e o Compose completo seguem sem validação neste computador.

## Incremento de importação CSV na interface — 2026-11-28

- Concluído: a interface lê arquivos CSV UTF-8 de até 128 KB e 100 empresas, aceita cabeçalho reordenado e separador vírgula ou ponto e vírgula, valida identificadores, campos e URLs, e envia um único lote à API existente. A confirmação de direitos é exigida a cada envio; nova tentativa do mesmo lote na mesma página preserva a chave de idempotência. Nenhum dado é enviado quando o arquivo é inválido.
- Verificações: lint, typecheck, build e 48 testes do workspace passaram com PostgreSQL local, sem migration pendente. Os quatro testes novos cobrem separadores, cabeçalho, aspas, duplicatas, URL insegura, limite e CSV inválido. A primeira execução dos testes web falhou apenas porque a asserção esperava outra redação da mensagem do limite; a asserção foi corrigida. O build exibiu somente os avisos anteriores do Rollup sobre comentários em Zod. Não houve dependência, migration, variável de ambiente ou contrato HTTP novo.
- Limites: a confirmação do usuário não comprova direitos sobre a fonte. O arquivo é processado no navegador e não fica salvo após sucesso; a chave de repetição só existe durante a vida da página. O fluxo visual e o Compose completo ainda não foram validados neste computador.

## Incremento de link da fonte na importação — 2026-11-28

- Concluído: importações manuais e CSV aceitam `sourceUrl` HTTPS opcional, sem credenciais, parâmetros ou fragmentos. O serviço armazena o link com o lote e cada empresa nova; a listagem e exportação o retornam, e a interface permite abrir o endereço informado. Registros antigos têm valor nulo. ADR 0017 documenta privacidade, custo e limites. A confirmação de direitos continua obrigatória e o link não é acessado nem verificado automaticamente.
- Verificações: migration `20261128000008_import_source_url` aplicada em `discovery_test` e `discovery`; lint, typecheck, build e 48 testes passaram com PostgreSQL local. O teste de integração cobre persistência, exportação, ausência opcional do link e recusa de URL HTTP, credenciais, parâmetros e fragmentos. Uma execução intermediária da suíte falhou porque a fixture de link opcional compartilhou tenant com outro teste; a fixture foi isolada e a suíte completa passou. O build exibiu apenas os avisos já conhecidos do Rollup sobre comentários em Zod. Não houve dependência ou variável de ambiente nova.
- Limites: o link declarado não comprova existência da empresa, licença ou direitos de publicação. Links externos podem apontar para conteúdo malicioso. Revisão jurídica das fontes e do uso comercial ainda é necessária. Compose completo e fluxo visual não foram validados neste computador sem Docker/WSL.

## Incremento de CNPJ alfanumérico — 2026-11-28

- Concluído: importação por API, formulário manual e CSV aceita 12 posições alfanuméricas seguidas de dois dígitos numéricos. Letras minúsculas são normalizadas para maiúsculas antes da deduplicação, persistência e supressão. CNPJs numéricos existentes permanecem iguais; não houve migration. ADR 0018 registra a decisão com referência à Receita Federal.
- Verificações: lint, typecheck, build e 50 testes passaram com PostgreSQL local. Os testes novos cobrem CSV com letras e pontuação, duplicata com diferença de caixa, dígitos finais inválidos, importação, deduplicação e supressão pela API. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod. Não houve dependência, variável de ambiente ou limite de serviço novo.
- Limites: a regra verifica formato, não dígitos verificadores nem existência ou situação cadastral na Receita Federal. CNPJ informado continua sendo dado declarado pelo usuário. Compose completo e fluxo visual seguem sem validação neste computador sem Docker/WSL.

## Incremento de filtro por nome na descoberta — 2026-11-28

- Concluído: a listagem de empresas importadas aceita um trecho do nome com até 160 caracteres, sem distinguir maiúsculas e minúsculas. O filtro combina com UF, cidade e segmento, mantém o escopo da organização autenticada e reinicia a paginação na interface quando alterado. Gateway, OpenAPI e READMEs descrevem o novo parâmetro.
- Verificações: lint, typecheck e build passaram; 50 testes passaram com PostgreSQL local e sem migrations pendentes. A integração cobriu nome com caixa diferente, combinação com outros filtros, ausência de resultados, limite de tamanho e isolamento entre organizações; o cliente web confirmou o envio do parâmetro. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: busca parcial no banco atual, sem índice específico para texto; conjuntos muito grandes exigirão avaliação de desempenho. Não houve dependência, migration, variável de ambiente ou limite de serviço novo. Compose completo e fluxo visual seguem sem validação neste computador sem Docker/WSL.

## Incremento de consulta controlada do catálogo OSM — 2026-11-28

- Concluído: rota autenticada de consulta ao catálogo separado de candidatos OSM, com UF obrigatória, filtros opcionais de cidade/categoria, paginação de 20 itens até a página 100, exclusão de registros vencidos e resposta com proveniência. O gateway aplica `Cache-Control: no-store`. A interface apresenta candidatos como dados não verificados, links de origem e atribuição visível à ODbL. Não há cópia para empresas dos clientes, consulta a servidores públicos OSM nem verificação de websites.
- Publicação: `OSM_CATALOG_SEARCH_ENABLED=false` por padrão, inclusive no Compose. A rota só responde com o valor literal `true` no serviço de descoberta. ADR 0019 documenta custo, segurança e obrigações ainda pendentes. A ativação exige revisão jurídica da ODbL, da base derivada, da finalidade comercial e da LGPD, além de rotina operacional de atualização e remoção.
- Verificações: lint, typecheck e build passaram; 53 testes passaram com PostgreSQL local, sem migrations pendentes. Testes novos cobrem bloqueio por padrão, autorização por organização, filtros, proveniência, expiração, caminho de encaminhamento do gateway e chamada da interface. O primeiro lint apontou falta de tipo de retorno no novo controlador; corrigido antes da execução final. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: não há extrato atualizado automaticamente nem catálogo populado pela aplicação; a busca só usa arquivos importados pelo operador. O Compose completo e o fluxo visual ainda não foram executados neste computador sem Docker/WSL. Não houve dependência, migration ou mudança dos limites de serviços existentes.

## Incremento de atualização segura do catálogo OSM — 2026-11-28

- Concluído: `osm:catalog:refresh` lê um PBF local inteiro para uma UF, valida a proveniência e os limites existentes de 10 mil candidatos e 10 MB antes de substituir o catálogo em transação. Extrato vazio, leitura interrompida e recorte acima do limite preservam o catálogo anterior. O importador manual NDJSON continua disponível, com a limitação de não reconhecer extração cortada. ADR 0020 documenta a decisão.
- Verificações: lint, typecheck e build passaram; 56 testes passaram com PostgreSQL local, sem migrations pendentes. Três testes novos cobrem preparação completa, ausência de candidatos, excesso de registros, erro de leitura e nome de extrato inválido. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod. Não houve dependência, migration, variável de ambiente nem alteração dos limites de serviço.
- Limites: a atualização ainda é manual e requer PBF confiável com checksum conferido pelo operador. Não foi executada contra um PBF real neste incremento. A consulta continua desativada por padrão até revisão jurídica da ODbL, LGPD e operação de atualização e remoção. Compose completo e fluxo visual seguem sem validação neste computador sem Docker/WSL.

## Incremento de supressão de candidatos OSM — 2026-11-28

- Concluído: comando local `osm:catalog:suppress` registra UF e ID OSM em tabela separada, remove o candidato atual e impede sua reinclusão nas atualizações futuras da mesma UF. A importação e a supressão usam a mesma trava transacional por UF. A supressão pode ser repetida e não toca nas empresas dos clientes. ADR 0021 registra custo, privacidade e a necessidade de revisão operacional.
- Verificações: migration `20261128000010_osm_catalog_suppression` aplicada em `discovery_test` e `discovery`; lint, typecheck e build passaram; 57 testes passaram com PostgreSQL local. O teste novo cobre retirada imediata, repetição, recusa de ID ou UF inválidos e bloqueio na importação seguinte. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod. Não houve dependência, variável de ambiente ou alteração de limite de serviço.
- Limites: supressões não expiram automaticamente para evitar reinserção; uma correção equivocada ainda exige operação direta no banco, até existir reversão auditada. A consulta OSM continua desativada por padrão e depende de revisão jurídica da ODbL, LGPD e finalidade comercial. Compose completo e fluxo visual seguem sem validação neste computador sem Docker/WSL.

## Incremento de CRM inicial — 2026-11-28

- Concluído: serviço de CRM com banco PostgreSQL próprio, migration, retenção diária e rotas para criar, listar, mudar estágio e excluir leads declarados. Cada operação confirma o vínculo no serviço de identidade e delimita o acesso por organização. O prazo de 1 a 365 dias não é renovado ao mudar estágio; registros vencidos ficam fora da listagem e não podem avançar no pipeline. Membros excluem apenas registros próprios; proprietários podem excluir os da organização. O gateway, OpenAPI, Compose e interface foram integrados. A tela pode preparar um formulário com dados comerciais de empresa importada mediante confirmação, sem copiar CNPJ ou contato. ADR 0022 registra o custo do novo serviço e banco e os riscos da cópia independente.
- Verificações: lint e conferência das 22 rotas OpenAPI, typecheck e build passaram. A primeira execução de testes falhou por reutilizar uma mesma `Response` em duas chamadas no novo teste web; a fixture foi corrigida e a suíte final passou com 61 testes, incluindo isolamento por organização, retenção, permissão de exclusão, encaminhamento do gateway e payload da interface. Migration aplicada em `crm` e `crm_test` no PostgreSQL local. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod. Nenhuma dependência nova foi adicionada; `CRM_URL`, `CRM_PORT` e `CRM_DATABASE_URL` foram documentadas.
- Limites: não há sincronização automática de exclusão ou supressão entre descoberta e CRM, histórico de mudanças de estágio, contatos ou propostas. Pedidos de remoção devem considerar os dois registros. O prazo sugerido na interface respeita os dias completos restantes da importação, mas o usuário ainda pode alterá-lo. O Compose completo e o fluxo visual não foram executados neste computador sem Docker/WSL. Antes de produção, implementar direitos individuais completos e revisar a base legal e a retenção para cada fonte.

## Incremento de exportação e exclusão total do CRM — 2026-11-28

- Concluído: proprietário pode exportar os leads ativos da organização por cursor de até 100 registros, sem identificador do criador, e excluir todos os leads mediante confirmação do ID da organização. A exclusão inclui vencidos ainda não expurgados; a interface exige digitar `EXCLUIR` e oferece download JSON com limite de 10 MB ou 10 mil registros. Contrato OpenAPI e READMEs atualizados. Não houve dependência, migration ou variável de ambiente nova.
- Verificações: lint com 24 rotas OpenAPI, typecheck e build passaram; 64 testes passaram com PostgreSQL local e sem migrations pendentes. Os testes novos verificam acesso exclusivo do proprietário, isolamento entre organizações, confirmação da exclusão, cursor, encaminhamento pelo gateway e chamadas da interface. O build exibiu os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: a exportação paginada não é um snapshot; alterações durante o download podem mudar o conjunto. A exclusão de descoberta continua independente da exclusão de CRM. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL.

## Incremento de histórico de estágios do CRM — 2026-11-28

- Concluído: cada mudança real de estágio grava autor, estágio anterior, novo estágio e data na mesma transação da atualização. Repetir o estágio atual não cria evento; mudança concorrente com estágio já alterado retorna conflito. A listagem paginada de 20 eventos exige vínculo com a organização e lead não vencido. Eventos são excluídos em cascata com o lead. Interface, gateway e OpenAPI expõem o histórico. ADR 0023 documenta custo, retenção e privacidade. Nenhuma dependência, variável de ambiente ou serviço novo.
- Verificações: migration `20261128000002_stage_history` aplicada em `crm` e `crm_test`; lint com 25 rotas OpenAPI, typecheck, build e 66 testes passaram com PostgreSQL local. Testes cobrem evento único, autor, isolamento, indisponibilidade após vencimento, cascata, gateway e interface. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: estágios anteriores à migration não têm histórico reconstruído. O ID do autor é visível aos membros da organização enquanto o lead existir. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL.

## Incremento de exportação do histórico de CRM — 2026-11-28

- Concluído: proprietário pode exportar eventos de estágio de leads ativos em páginas de até 100 itens, por cursor UUID, com `leadId`, autor, estágios e data. O gateway marca a resposta como `no-store`, e a interface oferece download JSON separado do arquivo de leads, sujeito aos limites existentes de 10 MB e 10 mil registros. Eventos de outros tenants, leads vencidos ou excluídos não entram na exportação. Nenhuma migration, dependência, variável de ambiente ou limite de serviço foi acrescentado.
- Verificações: lint com 26 rotas OpenAPI, typecheck e build passaram; 68 testes passaram com PostgreSQL local e sem migrations pendentes. Os testes verificam permissão do proprietário, escopo, cursor, remoção de eventos com lead, encaminhamento do gateway e chamada da interface. O build exibiu somente os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: os arquivos de leads e eventos são separados e a exportação não fornece snapshot entre páginas. Exportações de volumes superiores ao limite do navegador exigem o uso direto da API paginada. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL.

## Incremento de interações comerciais do CRM — 2026-11-28

- Concluído: membros registram tipo, resumo de até 500 caracteres e data de interação em leads ativos da própria organização. A API recusa campos extras e datas futuras. A consulta paginada fica restrita à organização; autor e proprietário podem excluir uma interação. O proprietário exporta interações de leads ativos por cursor, em páginas de 100. A interface oferece registro, listagem, exclusão e download JSON separado. A exclusão ou o expurgo do lead remove interações em cascata, sem prolongar a retenção. Gateway, OpenAPI, README e ADR 0024 atualizados. Nenhuma dependência, variável de ambiente ou processo novo.
- Verificações: migration `20261128000003_lead_interactions` aplicada em `crm` e `crm_test`; lint com 30 rotas OpenAPI, typecheck, build e 72 testes passaram, incluindo a suíte de integração com PostgreSQL. Os testes novos verificam isolamento entre organizações, permissão de exclusão e exportação, retenção, cascata, validação de entrada, caminho do gateway e payload web. O build exibiu somente os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: resumos livres podem conter dados pessoais indevidos; a interface orienta minimização, mas não faz classificação automática. A criação e a checagem de expiração do lead não têm trava transacional entre si; uma interação criada no instante da expiração será removida no próximo expurgo. Exportação não é snapshot entre páginas. Compose completo e fluxo visual seguem sem execução neste computador sem Docker/WSL. Direitos individuais, base legal e sincronização de exclusão entre descoberta e CRM permanecem pendentes antes de produção.

## Incremento de motivos de perda do CRM — 2026-11-28

- Concluído: novas transições para `LOST` exigem um motivo padronizado, sem texto livre. O motivo atual aparece no lead e na exportação; o histórico registra o motivo da transição. Ao reabrir, o motivo atual é limpo e o evento permanece até a retenção do lead terminar. A interface exige escolha explícita e mostra o motivo atual e os anteriores. OpenAPI, READMEs e ADR 0025 atualizados. Nenhuma dependência, variável de ambiente, serviço ou limite de paginação foi alterado.
- Verificações: migration `20261128000004_loss_reason` aplicada em `crm` e `crm_test`; lint com 30 rotas OpenAPI, typecheck, build e 74 testes passaram com PostgreSQL local. Os testes cobrem ausência de motivo, recusa de motivo em outro estágio, persistência, exportação, reabertura, histórico, isolamento e payload web. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: leads já perdidos antes da migration têm motivo nulo, sem classificação retroativa. Corrigir diretamente um motivo existente não está disponível; é preciso reabrir e marcar como perdido novamente. Os códigos são declarações do usuário, não evidência verificada. Compose completo e fluxo visual seguem sem execução neste computador sem Docker/WSL. Direitos individuais, base legal e sincronização de exclusão entre descoberta e CRM permanecem pendentes antes de produção.

## Incremento de indicadores atuais do CRM — 2026-11-28

- Concluído: rota autenticada conta leads ativos da organização por estágio e motivo atual dos perdidos, incluindo registros antigos sem motivo. A resposta contém total e instante de referência, sem dados individuais. A interface mostra essas contagens e as atualiza após criar, mover ou excluir leads. Gateway, OpenAPI, READMEs e ADR 0026 atualizados. Nenhuma migration, dependência, variável de ambiente, serviço ou limite novo.
- Verificações: lint com 31 rotas OpenAPI, typecheck, build e 77 testes passaram com PostgreSQL local, sem migrations pendentes. Os testes novos cobrem isolamento entre organizações, exclusão de vencidos, estágios, motivos e caminhos do gateway e cliente web. A primeira checagem de tipos exigiu explicitar a ordenação na agregação Prisma e preservar a inferência de retorno; corrigido antes da validação final. O build exibiu os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: as duas agregações compartilham o instante de referência, mas podem observar alterações concorrentes em momentos distintos. As contagens descrevem o estado atual, não taxa de conversão nem série histórica. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL. Direitos individuais, base legal e sincronização de exclusão entre descoberta e CRM permanecem pendentes antes de produção.

## Incremento de filtro por estágio na interface do CRM — 2026-11-28

- Concluído: a interface permite escolher um estágio ou mostrar todos os leads. O filtro é enviado à rota paginada existente, abrangendo todos os leads ativos da organização; a troca de filtro reinicia a página e fecha o histórico selecionado. O serviço mantém a validação dos estágios e o isolamento entre organizações. README da interface atualizado. Nenhuma migration, dependência, variável de ambiente, rota ou limite novo.
- Verificações: lint com 31 rotas OpenAPI, typecheck, build e 79 testes passaram com PostgreSQL local, sem migrations pendentes. Os testes novos verificam consulta por estágio, ausência de resultados, rejeição de estágio inválido, isolamento e parâmetros enviados pelo cliente. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: o filtro usa apenas o estágio atual do lead; não consulta transições antigas. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL. Direitos individuais, base legal e sincronização de exclusão entre descoberta e CRM permanecem pendentes antes de produção.

## Incremento de responsável pelo lead no CRM — 2026-11-28

- Concluído: membro autenticado pode assumir um lead livre para si mesmo; o responsável ou proprietário pode liberar a atribuição. IDs arbitrários de usuário não são aceitos. Mudanças concorrentes são recusadas, e cada alteração registra autor, origem, destino e data na mesma transação. A leitura de eventos exige vínculo com a organização e lead ativo; o proprietário exporta eventos por cursor. Exclusão e expurgo do lead removem o histórico. Interface, gateway, OpenAPI, READMEs e ADR 0027 atualizados. Nenhuma dependência, variável de ambiente, serviço ou limite novo.
- Verificações: migration `20261128000005_lead_assignment` aplicada em `crm` e `crm_test`; lint com 34 rotas OpenAPI, typecheck, build e 82 testes passaram com PostgreSQL local. Os testes novos cobrem reivindicação repetida, conflito, permissão de liberação, isolamento, histórico, exportação, cascata, encaminhamento e payload web. O build exibiu apenas os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: a atribuição não restringe a leitura dos demais membros. Não é possível atribuir diretamente a um colega sem consulta segura dos membros. Se o responsável perder o vínculo na identidade, o proprietário precisa liberar a atribuição manualmente. Eventos anteriores à migration não existem. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL. Direitos individuais, base legal e sincronização de exclusão entre descoberta e CRM permanecem pendentes antes de produção.

## Incremento de convites para organizações — 2026-11-28

- Concluído: proprietário gera código aleatório de uso único para ingresso de outro usuário autenticado como `MEMBER`. O código aparece uma vez, vence em 24 horas e só seu hash é persistido. A aceitação consome o código e cria o vínculo na mesma transação. Gateway, interface, OpenAPI, migration, rotina de retenção, READMEs e ADR 0028 atualizados. Sem nova dependência, variável de ambiente ou processo.
- Verificações: migration `20261128000007_organization_invitations` aplicada em `identity_test`; lint com 36 rotas OpenAPI, typecheck, build e 84 testes passaram com PostgreSQL local. Os testes cobrem autorização do proprietário, hash, aceitação, reutilização, vencimento, expurgo e caminhos do cliente web. A primeira execução da suíte exigiu atualizar expectativas antigas da contagem de retenção; uma segunda execução revelou um mock HTTP reutilizado e a expectativa restante; ambos corrigidos antes da execução completa aprovada. O build exibiu os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: o código não é vinculado a um destinatário específico; não há revogação antes do vencimento nem verificação de e-mail. A proteção contra abuso ainda é local por instância. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL. Direitos individuais, base legal e sincronização de exclusão entre descoberta e CRM permanecem pendentes antes de produção.

## Incremento de revogação de convites — 2026-11-28

- Concluído: proprietário lista convites ainda pendentes da própria organização em páginas de 20, sem códigos nem hashes, e pode revogá-los antes do vencimento. A aceitação passa a verificar a revogação na mesma atualização condicional usada para consumir o código. O registro guarda data e ID de quem revogou até o expurgo pelo vencimento. Gateway, interface, OpenAPI, READMEs e ADR 0029 atualizados; não há dependência, processo ou variável de ambiente nova.
- Verificações: migration `20261128000008_revoke_organization_invitations` aplicada em `identity_test`; lint com 38 rotas OpenAPI, typecheck, build e 85 testes passaram com PostgreSQL local. O teste novo cobre escopo entre organizações, papel OWNER, ausência do código na listagem, revogação repetida e bloqueio da aceitação. O build exibiu os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: o convite continua sem destinatário específico e não há limite distribuído de criação por organização. A paginação tem máximo de 10000 páginas. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL. Direitos individuais, base legal e sincronização de exclusão entre descoberta e CRM permanecem pendentes antes de produção.

## Incremento de inspeção inicial de websites — 2026-11-29

- Concluído: novo serviço de inteligência digital recebe solicitação explícita de membro autenticado para consultar apenas a página inicial HTTPS de um site informado na empresa importada. Retorna disponibilidade e presença de quatro metadados, sem texto externo nem afirmação de vínculo com a empresa. Validação DNS com endereço IPv4 público fixado na conexão, limite de 64 KiB, quatro segundos, ausência de redirecionamento e rate limiting local de 10/minuto. Interface, gateway, contrato OpenAPI, Compose, CI, configuração e ADR 0030 atualizados. O resultado é transitório e não usa banco, fila ou IA.
- Verificações: lint com 39 rotas OpenAPI, typecheck, build e 90 testes passaram; as migrations existentes não tinham pendências. Testes novos cobrem bloqueio de endereços internos e URL inadequada, extração de sinais HTML, autorização e confirmação no controller, encaminhamento do gateway e confirmação enviada pela interface. Um smoke real contra `https://example.org/` retornou HTTP 200 e sinais de HTML após corrigir o callback DNS para o formato requisitado pelo Node. O build exibiu os avisos anteriores do Rollup sobre comentários em Zod.
- Limites: não há evidência persistida, confirmação de domínio, busca autorizada em fontes externas, pontuação comercial, diagnóstico por IA ou orçamento distribuído. IPv6 não é consultado. O Compose completo e o fluxo visual seguem sem execução neste computador sem Docker/WSL. A revisão jurídica das fontes e direitos individuais permanece pendente antes de produção.

## Incremento de inspeção vinculada à empresa — 2026-11-29

- Concluído: a rota pública de inspeção recebe ID da empresa e confirmação, sem URL livre. O serviço digital obtém o website e vencimento pela descoberta, que filtra por organização, exige sessão válida e omite demais dados cadastrais. Empresa vencida, excluída, de outro tenant ou sem website não gera acesso ao site. Gateway, interface, contrato OpenAPI, Compose e READMEs atualizados. O ADR 0031 registra o novo fluxo e seus limites. Não há dependência, migration ou serviço novo.
- Verificações: lint com 39 rotas OpenAPI, typecheck, build e 93 testes passaram com PostgreSQL local e migrations sem pendências. Testes novos verificam isolamento entre organizações, exclusão por vencimento, resposta mínima da descoberta, tratamento de empresa sem website e corpo sem URL no cliente. Os avisos anteriores do Rollup sobre comentários em Zod persistem.
- Limites: a URL é declarada na importação; a associação com a empresa não foi confirmada por fonte independente. O resultado ainda é transitório. A exclusão após a consulta não desfaz uma requisição já iniciada; o fluxo não persiste evidências. Compose completo e fluxo visual seguem sem execução sem Docker/WSL. Descoberta automática, IA, orçamento distribuído e revisão jurídica permanecem pendentes.

## Incremento de operação local — 2026-11-29

- Concluído: `scripts/local.ps1` compila, aplica migrations e inicia gateway, quatro serviços e interface em processos identificados; `status` consulta os seis endpoints e `stop` encerra apenas os PIDs registrados com o horário de início correspondente. O script exige URLs dos três bancos locais, segredos mínimos e portas livres. Logs ficam em `.local-run/`, ignorado pelo Git. O serviço digital recebeu endpoint de saúde próprio. O build dos serviços Prisma agora copia os clientes gerados para `dist`; os Dockerfiles de identidade, descoberta e CRM incluem o script de cópia. Não houve nova dependência, migration ou variável de ambiente.
- Verificações: primeira inicialização encontrou ausência dos clientes Prisma em `dist` apesar do build aprovado; corrigida. Segunda execução iniciou os seis processos, e `status` retornou `pronto` em todos. Lint com 39 rotas OpenAPI, typecheck, build e 93 testes passaram com PostgreSQL local; as três bases não tinham migrations pendentes. O build manteve os avisos anteriores do Rollup sobre comentários em Zod.
- Ambiente: Ollama 0.40.19 e Docker Desktop 4.100.1 foram instalados. O daemon Docker permanece indisponível porque WSL não está instalado; a tentativa de instalar `Microsoft.WSL` terminou em `0x80073d28`, exigindo administrador. A execução local usa PostgreSQL já instalado e não depende do Docker. O Compose e a inferência de IA ainda não foram validados neste incremento.

## Incremento de orientação por IA local — 2026-11-29

- Concluído: após a inspeção HTML autorizada, o serviço digital pode pedir ao Ollama `gemma3:4b` uma orientação curta sobre quatro indicadores booleanos. A opção `LOCAL_AI_ENABLED` é desligada por padrão e foi ativada apenas no `.env` local ignorado pelo Git. O prompt não leva HTML, URL, nome ou identificador da empresa. Saída JSON validada, limite de 120 tokens e 25 segundos; falha do modelo retorna `UNAVAILABLE` sem perder a inspeção objetiva. Interface, contrato OpenAPI, READMEs e ADR 0032 atualizados. Sem nova dependência npm, migration ou processo no Compose.
- Verificações: lint com 39 rotas, typecheck, build e 95 testes passaram. Testes novos verificam payload restrito, resposta válida, falha do Ollama e ausência de HTML. Uma inferência real com `gemma3:4b` retornou `GENERATED` em aproximadamente 14 segundos para sinais de teste; essa resposta é apenas ensaio, não evidência de empresa. `qwen3:4b` foi avaliado antes, mas gerou texto de raciocínio truncado e a validação o rejeitou. Um build no Windows falhou enquanto os serviços usavam o cliente Prisma em `dist`; após `local.ps1 stop`, o build passou.
- Limites: modelo e Ollama precisam estar instalados separadamente no host; a opção permanece desligada no Compose. A orientação pode conter erro ou omitir algum sinal e deve ser revisada. Não há diagnóstico completo, score de leads, orçamento distribuído nem publicação automática. Docker continua sem daemon até instalar WSL 2 como administrador.

## Preparação do Docker após nova autorização — 2026-11-29

- O instalador WSL foi repetido com elevação confirmada pelo usuário e terminou com código `0`. `wsl --version` informa 3.0.5.0. A habilitação dos componentes `VirtualMachinePlatform` e `Microsoft-Windows-Subsystem-Linux` com privilégios de administrador terminou com código `3010`, que exige reinicialização.
- `docker compose config --quiet` passou e os seis processos da execução local continuaram saudáveis. Lint, typecheck, build e 95 testes passaram novamente; as migrations de teste não tinham pendências. O daemon Docker ainda não responde, então imagens e contêineres não foram validados. Depois da reinicialização, conferir `wsl --status`, `docker version` e então executar o Compose completo.
- As seções anteriores registram os bloqueios encontrados à época. Esta seção descreve o estado mais recente do computador.

## Validação do Compose completo — 2026-11-29

- Após a reinicialização completa do Windows, `wsl --status` deixou de apresentar erro de virtualização, `wsl --list --verbose` mostrou `docker-desktop` em execução no WSL 2 e `docker version` apresentou cliente e servidor 29.9.3.
- `docker compose up --build -d` construiu as imagens e iniciou os 12 serviços do perfil padrão. Os três PostgreSQL ficaram saudáveis; identidade, descoberta e CRM aplicaram todas as migrations. O gateway e os quatro serviços responderam HTTP 200 nas rotas de saúde a partir da rede do Compose. A interface e seu arquivo JavaScript responderam HTTP 200 em `http://localhost:8080`; uma rota protegida sem token respondeu 401.
- Não foram criadas empresas nem leads de teste no banco do Compose. Redis e RabbitMQ opcionais não foram ativados. A opção de IA local do host permanece desligada dentro dos contêineres. O smoke verifica inicialização e roteamento, não todos os fluxos comerciais nem a interface visual.
- Após atualizar a documentação, lint, typecheck, build e 95 testes passaram no workspace local; as migrations dos bancos de teste não tinham pendências. O build manteve apenas os avisos anteriores do Rollup sobre comentários em Zod.

## Recuperação da execução local após reinício — 2026-11-29

- `scripts/local.ps1 start` descarta o arquivo de PIDs anterior somente quando nenhum processo registrado com o mesmo horário de início continua ativo. A verificação de PID e horário impede que o script reutilize ou encerre um processo diferente após o reinício. Uma instância ativa ainda bloqueia outro `start`.
- O registro deixado pela reinicialização foi recuperado no teste real; os seis serviços locais voltaram a responder `pronto` em `localhost:5173`. Uma segunda tentativa de `start` foi recusada como esperado. A inferência direta via Ollama após o reinício retornou `GENERATED`; os 12 contêineres do Compose continuaram em execução em paralelo.
- Os dois modos usam bancos separados e não sincronizam cadastros. O Compose mantém a IA local desligada; a instância Windows em `localhost:5173` usa o modelo do host. Não houve nova dependência, variável de ambiente ou migration.
- Verificações: o `start` compilou o workspace e aplicou migrations sem pendências; lint, typecheck e 95 testes passaram. O build manteve os avisos anteriores do Rollup sobre comentários em Zod.

## Orientação por IA no Compose — 2026-11-29

- O serviço digital dentro do Compose aceita `LOCAL_AI_ENABLED=true` e usa exclusivamente `host.docker.internal:11434` para acessar o Ollama do Windows. Fora do contêiner, mantém `127.0.0.1:11434`. Nenhum endereço arbitrário pode ser configurado. O modelo, o prompt restrito aos quatro booleanos, o timeout e a validação da resposta são os mesmos nos dois modos. ADR 0032 e READMEs atualizados; nenhuma dependência, migration ou limite de serviço novo.
- Verificações: o contêiner alcançou `/api/version` do Ollama no host com HTTP 200. Lint com 39 rotas, typecheck, build, `docker compose config --quiet` e 96 testes passaram. Após reconstruir o serviço digital, uma inferência real iniciada dentro do contêiner retornou `GENERATED` em aproximadamente 12 segundos. Trata-se de sinais de teste, não de evidência de empresa. O Compose padrão continua com 12 contêineres; a configuração local ignorada pelo Git habilita a IA neste computador.
- Limites: a geração ainda depende do Ollama no PC estar ativo e do modelo `gemma3:4b` baixado. Em outro computador, sem essa instalação ou com `LOCAL_AI_ENABLED=false`, a inspeção objetiva funciona sem orientação por IA. O resultado gerado requer revisão humana e não comprova vínculo com a empresa.

## Incorporação do roadmap V2 ao prompt — 2026-11-29

- A seção 30 de `prompt.md` incorpora o documento de evolução fornecido pelo proprietário: gate de validação do MVP, perfil comercial, Opportunity Engine, radar, AI Studio, propostas, aprendizagem por feedback, planos e créditos hipotéticos, billing futuro, economia unitária, segurança, UX, roadmap e expansão condicionada. O texto preserva o MVP e identifica funcionalidades e preços como planejados, sem afirmar que existem no produto.
- Três trechos foram conciliados com o estado do código: correções do MVP continuam permitidas, a orientação local atual usa Ollama e Lead Scoring ainda não foi implementado. O README aponta para a nova seção. Não houve alteração de código, dependência, contrato, migration ou variável de ambiente; nenhuma fase V2 começou.
- Verificações: `git diff --check`, lint com 39 rotas OpenAPI, typecheck, build e 96 testes passaram. O build manteve os avisos anteriores do Rollup sobre comentários em Zod. Para executar o build no Windows, os seis processos locais foram parados e iniciados novamente; `localhost:5173` voltou a responder. O Compose em `localhost:8080` não foi alterado.

## Auditoria de entrada da V2, fase 0 — 2026-11-29

- O proprietário autorizou iniciar a V2. `docs/PRODUCT_EVOLUTION_STATUS.md` avalia os dez critérios de entrada da seção 30.2 do prompt com estado, evidência e limite: quatro aprovados, cinco reprovados e um bloqueado. A aprovação cobre apenas os fluxos existentes, sem atestar prontidão de produção.
- O gate não passou: descoberta automática autorizada, detecção independente de website, diagnóstico estruturado, jobs assíncronos e medição de custo por oportunidade não existem. Não há piloto comercial documentado ou dispensa explícita desse requisito. O plano identifica os domínios, possíveis migrations, riscos, custos e dependências antes da fase 1. Nenhum código, contrato, migration, dependência ou variável de ambiente foi alterado nesta fase.
- Verificações: `git diff --check`, lint com 39 rotas OpenAPI, typecheck, build e 96 testes passaram; migrations dos três bancos de teste sem pendências. O build apresentou apenas os avisos já conhecidos do Rollup sobre comentários em Zod. Os seis processos locais foram reiniciados após o build e `localhost:5173` voltou a responder.
