# ADR 0025 — Motivo padronizado de perda no CRM

## Contexto

O estágio `LOST` não explica por que a oportunidade foi encerrada. A equipe precisa consultar esse motivo sem coletar justificativas livres que possam conter dados pessoais.

## Decisão

Novas transições para `LOST` exigem um dos códigos `NO_BUDGET`, `NO_INTEREST`, `NO_RESPONSE`, `TIMING`, `COMPETITOR` ou `OTHER`. O motivo é gravado no lead e no evento de mudança de estágio na mesma transação. Ao reabrir ou mover para outro estágio, o motivo atual é limpo; o evento antigo preserva o código até o fim da retenção do lead. O cliente não pode enviar motivo para outros estágios. A interface exige seleção explícita antes da perda.

## Custo e limites

- A migration acrescenta um enum e duas colunas opcionais. Não há dependência, serviço, variável de ambiente ou novo processo. Os limites de paginação e retenção são mantidos.
- Leads marcados como perdidos antes da migration continuam com motivo nulo; não se inventa uma classificação retroativa. Para classificar um desses leads, é preciso reabrir e marcar como perdido novamente. A correção direta de um motivo já gravado não está disponível neste incremento.
- A categoria `OTHER` não guarda texto explicativo. Os códigos são declarações do usuário, não evidência verificada nem métrica de mercado.
