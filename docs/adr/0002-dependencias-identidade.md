# ADR 0002 — Dependências do primeiro fluxo de identidade

Status: aceita para o incremento inicial.

## Decisão

NestJS com adaptador Fastify fornece rotas HTTP e injeção de dependências; Prisma mantém schema e migrations PostgreSQL; Argon2id protege senhas; JOSE assina e valida JWT; Zod valida corpos recebidos. Helmet aplica cabeçalhos de segurança e o plugin Fastify Rate Limit impõe um limite inicial por IP. Vitest testa regras sem depender do banco. As dependências foram fixadas em faixas compatíveis e o lockfile é versionado.

## Limites

O limite em memória não é suficiente para várias instâncias. Os testes com mocks verificam comportamento da aplicação e um teste de integração cobre os fluxos centrais em PostgreSQL; ainda faltam testes HTTP automatizados. Refresh tokens são armazenados como hash e substituídos em transação. O reuso após rotação revoga a família de sessões; access tokens já emitidos ainda valem até expirar.

## Consequências

Esse conjunto viabiliza o primeiro fluxo seguro sem introduzir Redis ou RabbitMQ antes de haver uso concreto. A adoção de um armazenamento distribuído para rate limit exigirá medição de carga e integração operacional.
