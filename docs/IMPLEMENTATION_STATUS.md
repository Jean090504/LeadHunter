# Status de implementação

Atualizado em 2026-11-28.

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
- Exclusão transacional dos dados de descoberta de uma organização por proprietário, com confirmação explícita e evento mínimo de auditoria.
- Retenção por lote de 1 a 365 dias, busca que omite empresas vencidas e rotina separada para expurgo de empresas, lotes e eventos antigos de auditoria. Compose agenda a rotina diariamente. ADR 0004 registra custo e limites.
- Migração dos registros anteriores à retenção com janela excepcional de 30 dias; colunas de vencimento obrigatórias no banco e consulta limitada a registros ativos.
- Gateway com rotas fixas de descoberta e interface web de importação manual/listagem por organização. Clientes Prisma gerados por serviço para evitar sobrescrita.
- ADR 0002 registra custo, segurança e limites da importação autorizada. CI e Compose incluem o novo serviço e banco. Teste HTTP de cadastro, organização, importação, filtro e repetição idempotente passou; fixtures removidas.

## Em desenvolvimento

- Endurecimento da identidade: rate limiting distribuído, revogação imediata de access token, recuperação de senha, verificação de e-mail e MFA.

## Pendente

- Descoberta automática por provedor autorizado, inteligência digital, CRM, automação e preparação operacional; completar gateway e interface para produção.
- Definir contratos OpenAPI, eventos, supressão de reimportações e integrações autorizadas quando os fluxos correspondentes forem implementados.
- A avaliação inicial de OSM em `docs/integrations/openstreetmap.md` desaconselha instâncias públicas como fonte operacional do SaaS; escolher provedor contratado, instância própria ou importação autorizada.
- Validar juridicamente fontes, termos, base legal e retenção antes de coletar dados reais.

## Limitações e bloqueios externos

- `docker` não está disponível no PATH; Corepack disponibilizou pnpm 12.23.0. PostgreSQL 17.12 instalado e ativo localmente. Credenciais locais estão em `.env` e `.env.admin.local`, ignorados pelo Git.
- WSL também não está instalado; o Compose completo não pôde ser executado neste computador.
- Não foram fornecidas credenciais externas; isso não impede a fundação, mas limita testes de integrações reais.
- O repositório foi publicado no GitHub. Os PRs #1 e #2 integraram a fundação e a retenção à `main` por merge. A correção dos registros legados está na branch `fix/discovery-legacy-retention`.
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

## Próxima etapa

Validar contratos HTTP e auditoria, implementar supressão e endurecer sessão. Antes da implantação da migration de registros legados, revisar se o prazo excepcional de 30 dias é permitido para cada conjunto de dados e antecipar a exclusão quando necessário. Depois integrar descoberta automática somente com provedor cuja licença e capacidade sejam adequadas ao uso comercial. O Compose ainda precisa ser executado em ambiente com Docker.
