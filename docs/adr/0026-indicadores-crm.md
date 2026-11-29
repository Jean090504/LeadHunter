# ADR 0026 — Indicadores agregados do CRM

## Contexto

A lista paginada de leads não mostra o tamanho do pipeline inteiro. O CRM precisa contar os estágios e os motivos atuais de perda sem transferir todos os leads para a interface.

## Decisão

Uma rota autenticada agrega no PostgreSQL os leads ativos da organização por estágio e, entre os perdidos, por motivo atual. Ambas as consultas usam o mesmo instante de referência para excluir leads vencidos. A resposta inclui zeros para categorias sem registros, total e instante da leitura. Perdas anteriores à adoção de motivos aparecem como `UNSPECIFIED`. A interface invalida os indicadores após criar, mover ou excluir leads.

## Custos e limites

- São duas consultas de agregação por solicitação. Não há tabela, migration, dependência, serviço ou limite novo. Os índices de organização, estágio e expiração já existentes servem como base; volume elevado exigirá avaliação de plano de execução.
- As consultas podem observar alterações concorrentes em momentos diferentes, apesar do mesmo limite temporal. Os valores descrevem o estado atual, não uma série histórica nem taxa de conversão. Não há dados individuais na resposta.
