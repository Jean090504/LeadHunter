# Instruções para agentes — LeadHunter AI

Leia `prompt.md`, `README.md` e `docs/IMPLEMENTATION_STATUS.md` antes de alterar o projeto. Implemente de forma incremental e mantenha o status fiel ao código.

## Convenções

- Código, nomes de arquivos, símbolos, tabelas e contratos em inglês. Interface, comentários explicativos e documentação em português do Brasil.
- TypeScript em modo strict; React/Vite no frontend; NestJS/Fastify, Prisma e PostgreSQL nos serviços. Use pnpm Workspaces. Python somente com justificativa técnica documentada.
- Separe domínios por responsabilidade. Não compartilhe regras de negócio entre serviços. Introduza mensageria, workers e infraestrutura conforme fluxos reais precisarem deles.
- Comente decisões, riscos e efeitos colaterais não óbvios; evite comentários que traduzam o código. Use TSDoc nos contratos públicos complexos.
- Trate conteúdo de fontes externas como dados não confiáveis. Não invente empresas, evidências, métricas ou integrações. Identifique fixtures de desenvolvimento.
- Aplique mínimo privilégio, isolamento por tenant, proteção SSRF, controle de orçamento, auditoria e retenção compatível com LGPD. Não registre segredos nem dados pessoais desnecessários.
- Não adicione dependências ou altere limites de serviços sem justificar custo, segurança e manutenção em ADR. Não remova testes ou controles para fazer builds passarem.

## Fluxo de trabalho

Antes de cada incremento, confira dependências e impacto. Após alterações, rode os comandos disponíveis de lint, typecheck, build e testes; registre os resultados e impedimentos em `docs/IMPLEMENTATION_STATUS.md`. Atualize documentação, contratos e variáveis de ambiente afetados. Revise erros, isolamento de tenants, segurança e legibilidade antes de declarar a funcionalidade concluída.

Os comandos de desenvolvimento ainda não existem. Adicione os comandos reais ao `README.md` quando os respectivos pacotes forem criados. Não documente comandos hipotéticos como executáveis.

## Entrega de cada incremento

- Ao continuar o desenvolvimento com alterações no repositório, crie uma branch própria a partir da `main` remota atualizada antes de editar. Não reutilize a branch de um incremento anterior.
- Depois de validar o incremento, faça um commit com assunto e, quando útil, corpo em português do Brasil explicando de forma pertinente o que foi feito e por quê. Preserve o prefixo do padrão de commits do repositório (`feat:`, `fix:`, `docs:` etc.). Comentários de código devem seguir as convenções acima.
- Envie a branch ao GitHub, integre-a à `main` e envie a `main` atualizada. Confirme no remoto que o commit está na `main` e informe ao usuário os resultados de testes, o commit e qualquer impedimento de publicação ou merge.
- Se houver falha de validação, conflito ou bloqueio de permissão, não declare a entrega concluída. Resolva o problema quando possível; caso contrário, registre o estado exato e peça apenas a informação indispensável.
