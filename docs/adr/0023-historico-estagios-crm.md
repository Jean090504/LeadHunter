# ADR 0023 — Histórico de mudanças de estágio no CRM

## Contexto

O estágio atual de um lead não explica como a oportunidade avançou. O CRM precisa mostrar alterações reais sem armazenar anotações livres ou contatos pessoais nesta etapa.

## Decisão

Registrar cada mudança de estágio em uma tabela vinculada ao lead, com organização, usuário que fez a mudança, estágio anterior, novo estágio e data. Uma repetição do estágio atual não gera evento. A atualização e o evento são gravados na mesma transação. A condição no estágio anterior recusa alterações concorrentes que produziriam histórico falso; o usuário deve atualizar a lista e tentar novamente. A leitura exige vínculo com a organização e lead ativo. Excluir o lead remove os eventos por cascata, inclusive na exclusão total ou expurgo por retenção.

## Custos e limites

- A tabela e o índice aumentam armazenamento e escrita por mudança. Não há dependência, processo ou serviço novo.
- O identificador do autor é visível aos membros da organização para responsabilização, mas não é nome nem contato. Ele permanece somente enquanto o lead existir. O proprietário exporta leads e eventos em arquivos separados; ambos omitem registros vencidos e não oferecem snapshot entre páginas.
- Eventos anteriores a esta migration não podem ser reconstruídos. A trilha registra mudanças de estágio, não é um log de todas as ações do CRM.
