# ADR 0027 — Responsável pelo lead no CRM

## Contexto

O pipeline não indica quem está conduzindo um lead. A identidade ainda não oferece uma lista de membros que permita selecionar outro usuário com validação de vínculo.

## Decisão

Um membro autenticado pode assumir um lead livre para si mesmo. O responsável pode liberar sua atribuição; o proprietário pode liberar qualquer atribuição. O cliente envia apenas `assignToMe`, sem identificador de usuário arbitrário. Cada mudança grava o autor, o responsável anterior e o novo na mesma transação do lead. Uma condição no responsável anterior rejeita mudanças concorrentes. Leituras do histórico exigem vínculo com a organização e lead ativo. O proprietário pode exportar os eventos por cursor. A exclusão ou expiração do lead remove o histórico por cascata.

## Custos e limites

- Uma coluna opcional, uma tabela e um índice acrescentam armazenamento. Não há dependência, processo, variável de ambiente ou limite novo.
- A atribuição não concede nem altera acesso: membros da organização continuam podendo consultar os leads. Nomes e contatos não são armazenados; IDs de usuário aparecem aos membros enquanto o lead existir.
- A remoção de um membro na identidade não limpa automaticamente uma atribuição antiga. Nesse caso, o proprietário deve liberá-la. Atribuir diretamente a um colega depende de uma futura consulta segura de membros.
- A exportação paginada não fornece snapshot entre páginas. Eventos anteriores à migration não existem retroativamente.
