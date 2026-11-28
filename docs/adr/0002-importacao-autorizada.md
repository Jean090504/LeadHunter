# ADR 0002 — Importação autorizada de empresas

Status: aceito em 2026-11-28.

## Contexto

Ainda não há provedor comercial contratado para descoberta. Consultas sistemáticas a serviços OSM públicos não servem como fonte operacional. A plataforma precisa permitir um primeiro fluxo real sem inventar empresas ou atribuir evidências que não foram verificadas.

## Decisão

Um serviço de descoberta independente recebe lotes JSON de até 100 empresas fornecidos pelo usuário. Cada lote exige nome da fonte, confirmação de direitos de uso, UUID de idempotência e CNPJ ou identificador na fonte por empresa. O serviço registra origem e data, deduplica somente por CNPJ dentro da organização ou por par fonte/identificador, e limita a consulta ao tenant. Homônimos não são mesclados. URL informada é armazenada como declaração da fonte; nenhum acesso de rede é feito à URL.
O lote registra também o identificador do usuário autenticado, nome da fonte, hash do payload e quantidade inserida para auditoria inicial.
O proprietário pode excluir todas as empresas e lotes de uma organização mediante confirmação do UUID. A exclusão é transacional e deixa somente um evento com identificadores de organização e usuário, data e contagens para auditoria. Não mantém nomes, CNPJs ou URLs excluídos.

O serviço valida a associação do usuário à organização por uma rota específica da identidade em cada operação. Isso adiciona uma chamada interna e dependência de disponibilidade, mas evita compartilhar banco ou regras de associação entre domínios. O gateway valida JWT e encaminha apenas rotas fixas; descoberta revalida a associação. O banco PostgreSQL é separado para evitar acesso cruzado direto. A implementação reutiliza as versões NestJS, Fastify, Prisma, Zod e Vitest já presentes no workspace; não foi introduzida nova biblioteca. Clientes Prisma são gerados em diretórios distintos para impedir sobrescrita entre serviços.

## Riscos e próximas decisões

- A confirmação de direitos é uma declaração do usuário, não uma verificação jurídica. Fontes externas devem passar por análise de termos, base legal e retenção antes de conectores automáticos.
- Lotes são síncronos e limitados; arquivos grandes precisarão de trabalho assíncrono, orçamento e observabilidade.
- O primeiro registro prevalece quando há identificador duplicado; atualização e múltiplas evidências exigem modelo próprio de proveniência.
- A retenção automática foi adicionada depois no [ADR 0004](./0004-retencao-descoberta.md). Ainda faltam exclusão por titular individual, supressão de reimportações e exportação; isso impede classificar o serviço como pronto para produção LGPD.
- A checagem de associação em identidade usa chamada HTTP interna. Antes de escala, avaliar projeção de permissões por eventos e revogação consistente.
