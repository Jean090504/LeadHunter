# ADR 0022 — CRM inicial com leads declarados

## Contexto

O produto já recebe empresas fornecidas por organizações, mas não permite acompanhar oportunidades comerciais. O domínio de CRM precisa manter seus próprios dados e regras, sem compartilhar tabelas com descoberta. A ligação automática entre uma empresa importada e um lead exigiria sincronização de exclusão e retenção entre bancos, ainda não implementada.

## Decisão

Criar um serviço NestJS/Fastify com banco PostgreSQL e schema Prisma próprios. O primeiro fluxo permite criar leads declarados, listar por organização, mudar estágio e excluir. O serviço consulta a identidade para confirmar o vínculo antes de acessar o banco e filtra cada leitura e escrita por `organizationId`. A tela pode copiar campos comerciais de uma importação para um formulário, mas requer confirmação de fonte e retenção antes de criar um registro independente. Não copia CNPJ, website, contatos ou dados de candidatos OSM. O prazo é fixado na criação, limitado a 365 dias, ocultado após vencimento e expurgado diariamente.

## Custo, segurança e manutenção

- O novo processo e banco aumentam consumo de memória, conexões e custo operacional. Reutiliza as versões já presentes de NestJS, Fastify, Prisma, Zod e Vitest; não adiciona bibliotecas distintas. O CI gera o cliente Prisma, aplica a migration, testa e constrói a imagem.
- O gateway mantém apenas o encaminhamento com autenticação inicial; o CRM revalida vínculo e escopo. A API limita payload, página, taxa e tempo de chamadas internas. Campos externos são validados e não são usados para requisições de rede.
- Não há sincronização transacional entre descoberta e CRM. O usuário pode excluir o lead separadamente, mas uma exclusão na descoberta ainda não propaga a remoção. Direitos individuais completos, histórico de estágio, contatos e propostas exigem incrementos posteriores.
