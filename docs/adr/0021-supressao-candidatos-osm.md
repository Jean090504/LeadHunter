# ADR 0021 — Supressão de candidatos OSM

## Contexto

O catálogo interno permite atualizar uma UF a partir de um novo extrato. Uma correção ou solicitação de retirada de um objeto não pode depender da próxima atualização, nem deve ser desfeita por ela. A consulta ao catálogo continua desativada por padrão até revisão jurídica e operacional.

## Decisão

Guardar uma supressão por par UF e ID OSM, sem nome, contato, motivo em texto livre ou organização. Um comando local restrito ao operador registra o par e remove o candidato atual em uma transação. A importação consulta essas supressões dentro da transação de substituição e ignora os IDs bloqueados. As duas operações usam a mesma trava transacional por UF, inclusive quando ainda não há candidato. O comando pode ser repetido e não altera empresas importadas por clientes.

## Consequências

- A supressão não expira automaticamente, pois expirá-la poderia reintroduzir o objeto em uma importação futura. O operador precisa revisar a necessidade de manutenção e corrigir entradas equivocadas diretamente no banco até existir uma ferramenta de reversão auditada.
- Uma importação cujos candidatos estejam todos suprimidos deixa a UF vazia. O retorno do comando informa quantos candidatos foram inseridos, após o filtro.
- A migration cria uma tabela pequena com chave composta e sem dependências novas. Há custo de consulta por UF a cada atualização; o limite atual de 10 mil candidatos restringe o processamento. Não há chamada externa, rota HTTP, nova variável de ambiente ou mudança de limite de serviço.
