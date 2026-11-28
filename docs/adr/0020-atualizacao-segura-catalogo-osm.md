# ADR 0020 — Atualização segura do catálogo OSM

## Contexto

O extrator manual permite limitar a saída NDJSON. O importador valida cada linha, mas não sabe se outras linhas elegíveis ficaram de fora. Importar um arquivo cortado substituiria o catálogo completo da UF por uma amostra. A consulta de candidatos continua desativada por padrão até revisão jurídica e operacional.

## Decisão

Adicionar `osm:catalog:refresh` ao serviço de descoberta. O operador fornece um PBF local e uma UF. O comando percorre o arquivo inteiro, prepara os candidatos na memória, aplica os limites existentes de 10 mil registros e 10 MB e valida o NDJSON antes de conectar ao banco. Apenas um conjunto completo e não vazio entra na substituição transacional já existente. Falha de leitura, candidato duplicado, nome de extrato incompatível ou limite excedido impede a troca. Não há download, agendamento, nova dependência, migration, variável de ambiente ou alteração de limites.

## Consequências

- O processo usa até 10 MB para o NDJSON, além da memória do parser e da validação. Um recorte maior precisa ser dividido antes da execução; a UF não é atualizada parcialmente.
- O comando manual `osm:catalog:import` permanece para arquivos revisados, mas não identifica cortes feitos durante extração. O fluxo direto é recomendado para atualizações.
- A operação continua a exigir PBF de origem confiável, conferência de checksum, execução periódica e revisão jurídica da ODbL, da LGPD e da finalidade comercial antes de habilitar a consulta no produto.
