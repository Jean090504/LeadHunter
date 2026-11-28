# ADR 0001 — Arquitetura inicial

Status: aceita para a fundação; revisar conforme evidências de carga e operação.

## Contexto

O produto exige identidade multi-tenant, descoberta com fontes licenciadas, processamento assíncrono, análise digital e CRM. O repositório inicial contém apenas `prompt.md`. O MVP precisa ser verificável sem custo operacional desnecessário.

## Decisão

Usar monorepo pnpm com aplicações TypeScript. Separar gateway, identidade, descoberta, inteligência digital e CRM por propriedade dos dados e regras. Manter automação inicialmente como módulo. PostgreSQL é a fonte definitiva; RabbitMQ transportará trabalhos demorados com entrega ao menos uma vez; Redis servirá apenas para dados transitórios. REST versionado atenderá operações síncronas. Eventos terão versão, tenant e correlation ID. Cada serviço será introduzido quando seu primeiro fluxo de ponta a ponta estiver implementado.

## Consequências

Os limites de domínio favorecem manutenção e escala independente, mas aumentam o custo de contratos e operação. A primeira implementação deve evitar chamadas síncronas em cadeia. Idempotência e deduplicação são obrigatórias para consumidores e operações com custo. O frontend acessará apenas o gateway. Não há justificativa para Kubernetes, event sourcing, CQRS ou serviço autônomo de automação nesta etapa.

## Riscos a validar

- Termos de uso, armazenamento, atribuição e custo do primeiro provedor de dados.
- Custo de IA por análise e risco de repetir cobranças em retries.
- Falsos positivos em detecção de website e deduplicação.
- Vazamento entre organizações em consultas, filas e cache.
- SSRF em auditorias de domínios informados por terceiros.
