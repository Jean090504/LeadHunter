# ADR 0011 — Exportação dos dados de descoberta por organização

Status: aceito em 2026-11-28 para dados importados pelo usuário.

## Contexto e decisão

O proprietário podia consultar empresas em páginas e excluir os dados da organização, mas não percorrer um conjunto exportável com proveniência e eventos de exclusão. A descoberta agora oferece três seções: `companies`, `batches` e `erasures`. Cada resposta retorna até 100 registros e `nextCursor`; o cliente repete com `after` até receber `null`. O gateway encaminha somente seções fixas. A identidade valida o access token e a associação à organização; a descoberta exige papel `OWNER` e inclui o ID da organização em todas as consultas.

Empresas e lotes vencidos são omitidos imediatamente, inclusive antes do expurgo diário. Empresas incluem fonte e prazo, sem afirmar que o website foi verificado. Lotes omitem hash do payload, chave de idempotência e ator. Eventos de exclusão omitem ator. Hashes de supressão não são exportados: não revelam o identificador original e sua divulgação pode facilitar correlação. As rotas definem `Cache-Control: no-store`.

Índices por organização e ID dão suporte ao cursor sem offset profundo. O limite de 100 registros protege memória e custo por resposta. Não há dependência nem variável de ambiente nova.

## Limites

- A exportação cobre apenas dados ainda retidos pela descoberta. Dados já apagados por solicitação ou retenção não podem ser reconstruídos.
- A paginação não é um snapshot; importações, exclusões e expurgos simultâneos podem mudar o conjunto entre páginas. Um pedido formal exige conferência posterior.
- Esta rota é de portabilidade da organização, não uma resposta completa aos direitos individuais de cada contato ou membro. A licença da fonte e os direitos de terceiros continuam a limitar o uso do arquivo exportado.
- A interface permite baixar cada seção em JSON até 10 MB ou 10 mil registros, somente para proprietários. Acima disso, é necessário percorrer a API; nenhum arquivo parcial é entregue. O Compose completo permanece sem validação neste ambiente sem Docker.
