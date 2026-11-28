# ADR 0013 — Revogação de todas as sessões

## Contexto

O usuário já consegue encerrar uma sessão por vez e a troca de senha revoga todas. Diante de uma sessão desconhecida, é útil encerrar todos os acessos imediatamente sem exigir uma troca de senha.

## Decisão

Expor uma operação autenticada que revoga todas as sessões da própria conta, inclusive a atual. A identidade confere a sessão atual e atualiza as sessões em uma transação. O bloqueio da linha do usuário serializa a operação com login e refresh. Um único evento `ALL_SESSIONS_REVOKED`, vinculado à sessão que solicitou a ação, registra a operação; permanece sujeito ao prazo atual de 90 dias da auditoria.

## Consequências e limites

O filtro por `userId` impede atingir outra conta. A operação não retorna hashes, tokens nem dados de dispositivo. O navegador descarta seus tokens depois do sucesso. Um login iniciado depois da revogação pode criar uma nova sessão se alguém ainda conhecer a senha; diante de suspeita de comprometimento da senha, o usuário também deve trocá-la. Não há dependência, variável de ambiente ou limite novo; a enumeração de auditoria exige migration no banco de identidade.
