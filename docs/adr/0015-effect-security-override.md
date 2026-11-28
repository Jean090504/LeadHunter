# ADR 0015 — Correção da dependência transitiva Effect

## Contexto

A auditoria de dependências encontrou GHSA-7589-6fvf-x4pw em `effect` 3.21.0. O pacote entra por `@prisma/config` e é resolvido também como peer opcional de `@hookform/resolvers`. A falha pode causar consumo excessivo de CPU ao decodificar entradas não confiáveis com certos templates.

## Decisão

Fixar `effect` em 3.22.1 por override do workspace pnpm, que corrige o aviso. A mudança alcança as dependências transitivas de Prisma e os peers resolvidos no lockfile sem introduzir uma dependência direta nova. Usar a menor versão corrigida reduz a diferença em relação à versão anterior, mas ainda é uma atualização menor sobre a versão exigida por `@prisma/config`.

## Efeitos e verificação

O override afeta todos os pacotes do workspace que resolvem `effect`; futuras atualizações do Prisma devem reavaliar se ele ainda é necessário. Lint, typecheck, build, testes com PostgreSQL e `prisma migrate deploy` verificam compatibilidade dos fluxos existentes. `pnpm audit --prod --audit-level high` deve retornar sem avisos de gravidade alta. A auditoria só cobre avisos conhecidos e não substitui revisão do código.
