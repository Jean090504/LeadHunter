# ADR 0005 — Supressão de reimportações

Status: aceito em 2026-11-28 para empresas importadas manualmente.

## Contexto e decisão

A exclusão por organização removia empresas, mas uma nova importação podia recriar o mesmo registro. O proprietário agora pode suprimir CNPJ ou par fonte/ID externo por 1 a 365 dias. A operação remove as empresas correspondentes e também registra os identificadores alternativos presentes nesses registros. A importação consulta as supressões antes de inserir e mantém a contagem de inserção real. Supressões vencidas são ignoradas imediatamente e apagadas pela rotina de retenção.

Os identificadores são armazenados como HMAC-SHA256 com `SUPPRESSION_SECRET`, sem valor original. Uma chave aleatória de pelo menos 32 bytes é obrigatória no serviço e precisa persistir durante a validade das supressões. A rotação requer migração coordenada ou perda deliberada dos bloqueios, pois não é possível recalcular hashes sem os identificadores originais. Não registrar a chave em logs nem no repositório.

Importação e supressão usam transações e bloqueio consultivo por organização no PostgreSQL. O bloqueio evita que uma importação simultânea passe pela verificação antes da criação da supressão. Colisões do hash interno do bloqueio apenas serializam organizações distintas; não misturam seus dados. O gateway expõe uma rota fixa, sem nova dependência nem mudança de limite de serviço.

## Limites e custos

- Só o proprietário pode suprimir. O banco mantém identificador HMAC, organização, ator e prazo para rastreabilidade mínima. A exclusão total da organização elimina também as supressões.
- O prazo deve ser escolhido conforme a obrigação real. Após vencer, uma fonte autorizada pode reimportar a empresa. Backups precisam seguir política de retenção própria.
- Identificadores desconhecidos ou diferentes dos registrados podem escapar da supressão. O mesmo ID externo com outro nome de fonte também é distinto. A API não implementa atendimento individual completo a titulares.
- Há uma consulta adicional por lote e bloqueio transacional por organização. Lotes continuam limitados a 100 empresas; não foi introduzido worker ou serviço novo.
