# ADR 0024 — Interações comerciais do CRM

## Contexto

O histórico de estágios não registra o trabalho comercial entre transições. O CRM precisa permitir um resumo de ligação, e-mail, reunião ou outra interação, sem importar automaticamente mensagens ou contatos.

## Decisão

Cada interação pertence a um lead e à sua organização, guarda tipo, resumo de até 500 caracteres, data informada e identificador do autor. A API recusa campos extras e datas futuras. A interface usa a data do envio. Membros da organização podem consultar interações de leads ativos; autor e proprietário podem excluir uma interação. O proprietário pode exportar as interações de leads ativos, em páginas de até 100 registros. A exclusão ou expiração do lead remove as interações por cascata no expurgo diário, sem ampliar sua retenção.

## Custos e riscos

- Nova tabela e índice aumentam armazenamento e escrita; nenhuma dependência, variável de ambiente ou processo foi adicionado. O tamanho de 500 caracteres limita volume e exposição de texto livre. Os limites de páginas e download existentes foram mantidos.
- O resumo pode conter dados pessoais inseridos por usuários. A interface orienta a minimização, mas não consegue garantir que o texto não contenha dados sensíveis. A revisão de finalidade, base legal, acesso e direitos individuais é necessária antes de produção.
- A exportação não é um snapshot entre páginas. A checagem de prazo na criação e a inserção não usam uma trava transacional do lead; uma exclusão concorrente é barrada pela chave estrangeira, mas uma expiração exatamente nesse intervalo ainda pode gravar um evento que será removido no próximo expurgo.
