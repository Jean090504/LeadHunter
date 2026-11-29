# ADR 0032 — Orientação local sobre metadados

## Contexto

A inspeção digital retorna quatro sinais objetivos da página inicial. Não há credencial de provedor de IA externo, e o uso local precisa preservar a proveniência limitada desses sinais.

## Decisão

- `LOCAL_AI_ENABLED=true` habilita uma chamada HTTP ao Ollama do PC após uma inspeção HTML bem-sucedida. O processo Windows usa `127.0.0.1:11434`; no Compose, `LOCAL_AI_RUNTIME=docker` seleciona exclusivamente `host.docker.internal:11434`. A ausência de `LOCAL_AI_ENABLED=true` mantém a IA desligada.
- O modelo fixo é `gemma3:4b` no Ollama. Sua distribuição ocupa aproximadamente 3,4 GB em disco. Não se envia HTML, URL, nome, CNPJ ou identificador de empresa; somente os quatro booleanos observados.
- O modelo recebe instrução para produzir uma orientação curta em português, restrita aos sinais. A saída usa JSON Schema e passa por validação Zod de até 280 caracteres. O produto a identifica como texto gerado por IA, sujeito a revisão humana.
- Cada solicitação usa no máximo 120 tokens de saída, contexto de 1024 tokens e prazo de 25 segundos. O rate limit existente do serviço digital é de 10 solicitações por minuto por instância. Não há chamada automática em lote nem persistência da orientação.
- Falha, ausência ou timeout do Ollama resultam em `UNAVAILABLE`, preservando a inspeção objetiva. Não há fallback para serviço externo.

## Custos, segurança e limites

O custo local é armazenamento do modelo, memória e tempo de inferência; não há cobrança de API. A geração pode conter erro ou inferência indevida apesar do prompt, por isso não deve virar evidência nem pontuação comercial. O destino é escolhido entre dois endereços fixos; não há URL livre para evitar SSRF por configuração. O endereço `host.docker.internal` só é usado no modo Docker e permite alcançar o serviço Ollama do computador a partir do contêiner. Em outros ambientes, a disponibilidade dessa rota deve ser verificada; falhas retornam `UNAVAILABLE`. Limite por tenant e orçamento distribuído continuam pendentes para operação pública.

