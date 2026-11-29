# LeadHunter AI

Plataforma em desenvolvimento para descobrir empresas reais, registrar evidências de presença digital, qualificar oportunidades e organizar o trabalho comercial. O [prompt de produto](./prompt.md) define o escopo completo; a [situação de implementação](./docs/IMPLEMENTATION_STATUS.md) distingue o que existe do que está planejado.

## Estado atual

A fundação arquitetural foi iniciada. O [serviço de identidade](./services/identity-service/README.md), o [gateway](./services/api-gateway/README.md), o [serviço de descoberta](./services/discovery-service/README.md) e a [interface web](./apps/web/README.md) permitem cadastro, login, gestão de sessões, consulta da atividade de segurança da própria conta, exportação paginada dos dados de identidade, organizações e importação de empresas fornecidas pelo usuário. A listagem de empresas permite filtrar nome, UF, cidade e segmento. A interface permite baixar dados da conta e, para proprietários, da descoberta por seção em JSON; volumes maiores usam a API paginada. Proprietários também podem remover e suprimir identificadores. Logout, rotação de refresh token e revogação individual ou total de sessões bloqueiam novos acessos após confirmação no banco; eventos mínimos dessas ações são auditados. As migrations foram validadas com PostgreSQL local. O Compose executa a limpeza periódica de sessões expiradas, eventos antigos, empresas, lotes e supressões. Há um [leitor local de extratos OpenStreetMap](./services/discovery-service/README.md) para preparar candidatos reais com proveniência. O [serviço de inteligência digital](./services/digital-intelligence-service/README.md) faz inspeção transitória e leve de sites explicitamente informados, sem confirmar vínculo com empresas. Uma orientação opcional por IA local resume apenas os quatro metadados observados. Não há busca externa automática na aplicação nem diagnóstico comercial completo por IA. Nenhum dado de empresa deve ser apresentado como resultado real sem fonte autorizada, data de coleta e restrições de uso.

O [CRM inicial](./services/crm-service/README.md) permite registrar leads declarados pela organização, acompanhar estágio, responsável, motivo de perda, indicadores atuais, histórico e interações comerciais, exportar os dados ativos e excluir registros individualmente ou em conjunto. A preparação a partir de uma empresa importada exige confirmação e cria um registro independente, com retenção própria. Não há sincronização automática de exclusões entre descoberta e CRM.

Além da importação individual, a interface aceita CSV UTF-8 com até 100 empresas autorizadas por lote. O arquivo é validado no navegador e enviado à rota de importação já existente; veja o [formato do CSV](./apps/web/README.md). Ambas as formas aceitam CNPJ numérico ou alfanumérico e um link HTTPS opcional da fonte, exibido junto à empresa e incluído na exportação; o sistema não verifica o cadastro da empresa, o conteúdo do link nem os direitos declarados.

## Arquitetura inicial

O proprietário pode gerar na tela um convite de uso único para cada organização. O código vence em 24 horas e deve ser entregue pelo próprio proprietário a um colega que já tenha conta; a aceitação cria um vínculo `MEMBER`. Consulte o [ADR 0028](./docs/adr/0028-convites-organizacao.md) para os limites de segurança.
Convites ainda pendentes podem ser listados e revogados pelo proprietário; veja o [ADR 0029](./docs/adr/0029-revogacao-convites.md).

Os contratos OpenAPI de [autenticação](./docs/api/auth.openapi.json), [organizações e descoberta](./docs/api/organizations.openapi.json), [CRM](./docs/api/crm.openapi.json) e [inspeção digital](./docs/api/digital.openapi.json) descrevem as rotas já expostas pelo gateway.

A inspeção digital usa o website registrado em uma empresa importada ainda ativa e não aceita uma URL livre no pedido. Consulte o [ADR 0031](./docs/adr/0031-inspecao-vinculada-empresa.md).

No ambiente local, a orientação opcional por IA usa Ollama com `gemma3:4b` e recebe somente os quatro indicadores booleanos da inspeção. Ative com `LOCAL_AI_ENABLED=true` no `.env` após baixar o modelo. O [ADR 0032](./docs/adr/0032-orientacao-ia-local.md) registra o custo e os limites; o resultado gerado precisa de revisão humana.

Monorepo com `pnpm` e TypeScript estrito. A separação prevista é: frontend React; gateway NestJS/Fastify; serviços de identidade, descoberta, inteligência digital e CRM; PostgreSQL por domínio; RabbitMQ para trabalho demorado; Redis para dados transitórios. A automação começa como módulo isolado até justificar serviço próprio. As decisões estão em [ADR 0001](./docs/adr/0001-arquitetura-inicial.md).

## Pré-requisitos e execução

Para desenvolver localmente: Node.js LTS, Corepack/pnpm e PostgreSQL 17. Docker Compose é opcional para a execução em contêineres. Consulte os READMEs de cada aplicação para execução local. Na raiz, `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build` e `corepack pnpm test` verificam o código atual. Não configure chaves reais no repositório.

Para desenvolvimento local no Windows, crie `.env` a partir de `.env.example`, configure PostgreSQL 17 e os bancos `identity`, `discovery` e `crm`, e defina `JWT_SECRET` e `SUPPRESSION_SECRET` com pelo menos 32 caracteres aleatórios cada. Execute `powershell -ExecutionPolicy Bypass -File scripts/local.ps1 start` para compilar, aplicar as migrations e iniciar os seis processos. `powershell -ExecutionPolicy Bypass -File scripts/local.ps1 status` verifica os endpoints; `powershell -ExecutionPolicy Bypass -File scripts/local.ps1 stop` encerra somente os processos registrados por esse script. Pare a instância antes de executar outro build no Windows, pois o cliente Prisma em `dist` pode estar em uso. A interface estará em `http://localhost:5173`. Logs e IDs dos processos ficam em `.local-run/`, ignorado pelo Git. O script não instala PostgreSQL nem configura os bancos e recusa portas ocupadas; use somente em máquina local de desenvolvimento. Para execução separada, `scripts/dev.ps1` continua disponível para cada serviço e para `web`. O script `powershell -ExecutionPolicy Bypass -File scripts/test-integration.ps1` usa bancos separados `identity_test`, `discovery_test` e `crm_test`.

Com Docker e WSL 2 operacionais, defina senhas próprias em `.env` e execute `docker compose up --build`. A interface ficará em `http://localhost:8080`; o PostgreSQL de identidade fica exposto somente em `127.0.0.1:5433` para não colidir com a instalação local. Redis e RabbitMQ estão configurados como perfis opcionais (`--profile cache` e `--profile messaging`) e ainda não são usados pelos fluxos implementados. O Docker Desktop foi instalado neste computador, mas o WSL ainda exige instalação com privilégios de administrador; o Compose completo não foi executado aqui.

## Próximo incremento

Concluir a revisão jurídica da ODbL e a operação de atualização antes de habilitar a consulta OSM comercial. A rota e a tela de candidatos já exibem atribuição, mas permanecem desativadas por padrão. Prosseguir com direitos individuais, recuperação de senha, verificação de e-mail e proteção distribuída contra abuso.
