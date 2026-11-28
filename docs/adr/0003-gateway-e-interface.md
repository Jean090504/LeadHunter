# ADR 0003 — Gateway e interface inicial

Status: aceita para a fundação.

## Contexto

O frontend precisa de um único ponto de entrada, sem conhecer a topologia dos serviços. A identidade já expõe rotas iniciais. Não há ainda fontes de descoberta autorizadas nem dados comerciais reais.

## Decisão

Criar gateway NestJS/Fastify com rotas explicitamente permitidas, encaminhamento HTTP com timeout e validação prévia de JWT para organizações. A identidade valida novamente o token e aplica o escopo do usuário. Criar interface React/Vite para os fluxos que existem: cadastro, login e organizações. O estado de sessão da interface fica somente em memória nesta etapa.

## Consequências

O gateway acrescenta um salto HTTP, mas evita que o frontend acesse serviços internos. O segredo simétrico compartilhado e os limites em memória são provisórios e devem ser substituídos antes de implantação com múltiplas instâncias. O frontend exige novo login após atualização da página até a implementação de sessão por cookie. Nenhum dado de descoberta é exibido sem integração real.
