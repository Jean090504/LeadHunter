# ADR 0028 — Convites para organizações

## Contexto

O CRM já permite que cada membro assuma um lead, mas a interface só criava organizações com um proprietário. Não há serviço de e-mail, verificação de endereço ou contrato de provedor para enviar convites automaticamente.

## Decisão

O proprietário gera um código aleatório de 32 bytes para uma organização. A resposta mostra o código uma única vez, com `Cache-Control: no-store`; o banco guarda apenas SHA-256 do código. O proprietário entrega o código por um canal de sua escolha. Uma conta autenticada o aceita para ingressar como `MEMBER`. Uma atualização condicional consome o código e cria o vínculo na mesma transação; reutilização, vencimento e associação já existente não concedem novo acesso. O código vence após 24 horas. A rotina diária de retenção remove convites vencidos em lotes de 500, inclusive os já consumidos.

## Custos, segurança e limites

- Uma tabela e dois índices acrescentam armazenamento e consultas ao serviço de identidade. Não há nova dependência, processo ou variável de ambiente. A validação de sessão e o limite global existente do serviço e gateway também abrangem essas rotas.
- O código é uma credencial portadora: qualquer conta autenticada que o receba antes do vencimento pode entrar. A interface avisa o proprietário. Não há confirmação de e-mail do destinatário, revogação de código ainda válido nem limite distribuído de convites por organização; esses controles são necessários antes de abrir o cadastro público em produção.
- `createdById` e `acceptedById` permitem investigação mínima durante as 24 horas de vida do convite. A resposta de listagem de organizações não expõe códigos nem hashes. O código em texto claro não deve aparecer em logs ou telemetria.
- O expurgo diário pode ocorrer depois do vencimento; a validação usa `expiresAt` na transação e impede aceitação nesse intervalo.
