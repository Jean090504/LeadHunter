# LEADHUNTER AI — Plataforma de Inteligência e Prospecção Comercial

## 1. Papel e responsabilidades

Atue como um Engenheiro de Software Sênior, Arquiteto de Soluções, Especialista em Inteligência Artificial, Segurança da Informação, Engenharia de Dados, DevSecOps e UX/UI.

Sua responsabilidade é projetar, implementar, testar e documentar uma plataforma de inteligência comercial funcional, segura, escalável, financeiramente sustentável e preparada para produção.

O projeto deverá possuir qualidade de software corporativo, mas sem complexidade arquitetural desnecessária.

Não desenvolva apenas uma demonstração visual, um CRUD genérico ou uma aplicação que simplesmente envia perguntas para uma API de inteligência artificial.

Desenvolva um produto real, com funcionalidades integradas de ponta a ponta.

Antes de implementar:

- Analise integralmente o repositório.
- Identifique arquivos, dependências e funcionalidades existentes.
- Verifique a compatibilidade das tecnologias.
- Defina os limites de responsabilidade de cada serviço.
- Identifique riscos técnicos e comerciais.
- Documente as principais decisões arquiteturais.
- Estabeleça um plano incremental de desenvolvimento.

Caso o repositório esteja vazio, inicialize toda a estrutura necessária.

---

## 2. Visão do produto

Desenvolva uma plataforma denominada provisoriamente LeadHunter AI, especializada em descobrir, analisar e qualificar potenciais clientes para freelancers, desenvolvedores, agências digitais e empresas de tecnologia.

O sistema deverá pesquisar empresas reais de diferentes segmentos e identificar oportunidades de transformação digital.

Priorize empresas que:

- Não possuem website próprio localizado.
- Utilizam exclusivamente Instagram, Facebook ou WhatsApp como presença digital.
- Possuem websites antigos ou desatualizados.
- Possuem baixa performance digital.
- Não possuem catálogo online.
- Não possuem e-commerce.
- Não possuem agendamento online.
- Apresentam oportunidades de automação comercial.
- Possuem operação comercial aparentemente consolidada, porém baixa maturidade digital.

O objetivo não é apenas encontrar empresas, mas identificar:

- Quem possui potencial para se tornar cliente.
- Qual problema comercial pode ser resolvido.
- Qual solução tecnológica pode ser oferecida.
- Quais evidências sustentam essa oportunidade.
- Como realizar uma abordagem comercial personalizada.

A plataforma deverá ser preparada para comercialização futura como SaaS, sem implementar funcionalidades de cobrança prematuramente.

---

## 3. Princípios obrigatórios de engenharia

Aplique pragmaticamente:

- SOLID.
- Clean Architecture.
- Clean Code.
- Domain-Driven Design estratégico.
- Separation of Concerns.
- DRY.
- KISS.
- YAGNI.
- API First.
- Security by Design.
- Privacy by Design.
- Defense in Depth.
- Least Privilege.
- Event-Driven Architecture quando necessário.
- Alta coesão.
- Baixo acoplamento.
- Idempotência.
- Arquitetura evolutiva.

Evite expressamente:

- Overengineering.
- Regras de negócio sem finalidade prática.
- Abstrações criadas apenas para seguir padrões.
- Interfaces desnecessárias.
- Classes que apenas encaminham chamadas.
- Microsserviços para cada tabela.
- Dependências circulares.
- Validações duplicadas.
- Consultas N+1.
- Comunicação síncrona excessiva.
- Processamento pesado no Event Loop do Node.js.
- Operações bloqueantes em requisições HTTP.
- Código duplicado.
- Dependências abandonadas.
- Arquivos excessivamente grandes.
- Funções com responsabilidades misturadas.
- Estados intermediários desnecessários.
- Fluxos comerciais artificialmente obrigatórios.
- Kubernetes prematuro.
- Event Sourcing e CQRS sem necessidade comprovada.
- Utilização de IA para tarefas determinísticas simples.
- Dados fictícios apresentados como reais.

Não implemente um padrão de projeto simplesmente porque ele existe.

Toda decisão deverá possuir justificativa relacionada a segurança, performance, manutenção, escalabilidade, custo ou valor comercial.

---

## 4. Stack tecnológica

### 4.1 Frontend

Utilize:

- React.
- TypeScript em modo strict.
- Vite.
- Tailwind CSS.
- TanStack Query.
- TanStack Table.
- React Router.
- React Hook Form.
- Zod.
- Recharts.
- Lucide Icons.
- Radix UI ou componentes acessíveis equivalentes.
- Zustand somente quando existir necessidade real de estado global.

Utilize componentes reutilizáveis, acessíveis e independentes das regras de negócio.

Não utilize bibliotecas completas apenas para implementar funcionalidades pequenas.

### 4.2 Backend principal

Utilize:

- Node.js em versão LTS suportada.
- TypeScript em modo strict.
- NestJS.
- Fastify como adaptador HTTP, desde que compatível com os requisitos.
- Prisma ORM.
- PostgreSQL.
- Redis.
- RabbitMQ.
- OpenAPI e Swagger.
- Pino para logs estruturados.
- Argon2id.
- Bibliotecas consolidadas para JWT e JOSE.
- Vitest ou Jest.
- Testcontainers.

Utilize SQL parametrizado diretamente quando o ORM não oferecer uma solução eficiente e houver justificativa técnica.

Não trate o ORM como substituto do conhecimento de banco de dados.

### 4.3 Inteligência artificial e processamento especializado

Utilize prioritariamente Node.js e TypeScript para integração com modelos de linguagem e orquestração de tarefas.

Utilize Python apenas quando suas bibliotecas ou características técnicas oferecerem benefícios concretos.

Para serviços especializados em Python, utilize:

- FastAPI.
- Pydantic.
- HTTPX.
- BeautifulSoup.
- Scikit-learn, quando necessário.
- SDK oficial do provedor de IA.
- Pytest.

Utilize Playwright para auditorias que realmente dependam de renderização JavaScript, preferencialmente em workers isolados.

Não duplique funcionalidades em Node.js e Python.

### 4.4 Infraestrutura

Utilize:

- Docker.
- Docker Compose.
- PostgreSQL.
- Redis.
- RabbitMQ.
- Nginx ou proxy reverso equivalente.
- OpenTelemetry.
- Prometheus.
- Grafana.
- GitHub Actions.
- pnpm Workspaces.
- Turborepo somente quando houver benefício para builds e gerenciamento do monorepo.

Utilize versões estáveis e compatíveis, com lockfiles versionados.

Não utilize versões experimentais sem justificativa documentada.

---

## 5. Arquitetura de microsserviços

Organize os serviços por domínios de negócio, não por entidades individuais.

Cada serviço deverá possuir responsabilidade clara, contratos definidos, configuração independente e propriedade sobre seus dados.

### 5.1 API Gateway

Tecnologia: NestJS e Fastify.

Responsabilidades:

- Roteamento.
- Rate limiting.
- Validação inicial da autenticação.
- Correlation ID.
- CORS.
- Limites de requisição.
- Encaminhamento de chamadas.
- Padronização de respostas de erro.

Não implemente regras de negócio no Gateway.

### 5.2 Identity Service

Tecnologia: Node.js, NestJS e PostgreSQL.

Responsabilidades:

- Cadastro.
- Autenticação.
- JWT.
- Refresh tokens.
- Gerenciamento de sessões.
- Recuperação de senha.
- Verificação de e-mail.
- MFA.
- Organizações.
- Controle de acesso.
- Permissões.
- Isolamento entre tenants.
- Auditoria de segurança.

### 5.3 Discovery Service

Tecnologia: Node.js, NestJS e RabbitMQ.

Responsabilidades:

- Descoberta de empresas reais.
- Integração com fontes externas autorizadas.
- Pesquisa geográfica.
- Pesquisa por segmento e CNAE.
- Normalização.
- Deduplicação.
- Registro de evidências.
- Controle de consumo de APIs.
- Identificação da origem das informações.
- Atualização cadastral.

Crie adapters intercambiáveis para diferentes provedores.

### 5.4 Digital Intelligence Service

Tecnologia: Node.js, NestJS, Gemini API e workers especializados.

Utilize Python quando houver necessidade comprovada.

Responsabilidades:

- Detecção de websites.
- Identificação de redes sociais comerciais.
- Validação de domínios.
- Auditoria de websites.
- Análise de maturidade digital.
- Diagnóstico por IA.
- Lead Scoring.
- Recomendação de soluções.
- Classificação da confiança das evidências.
- Aprendizado baseado em feedback.

Separe os workers de pesquisa, auditoria e IA quando possuírem perfis de consumo diferentes.

### 5.5 Lead & CRM Service

Tecnologia: Node.js, NestJS e PostgreSQL.

Responsabilidades:

- Gerenciamento de leads.
- Pipeline comercial.
- Histórico de interações.
- Anotações.
- Contatos.
- Propostas.
- Responsáveis.
- Indicadores.
- Motivos de perda.
- Exportação de informações autorizadas.
- Bloqueio de contatos.

### 5.6 Automation Service

Tecnologia: Node.js e NestJS.

Responsabilidades:

- Pesquisas recorrentes.
- Agendamento de tarefas.
- Atualização periódica.
- Monitoramento de execuções.
- Cancelamento.
- Reprocessamento.
- Notificações.
- Controle de orçamento.

Avalie se esse domínio precisa existir como serviço independente no MVP ou se pode inicialmente permanecer como módulo isolado.

### 5.7 Proposal Service — evolução futura

Responsabilidades:

- Geração de propostas comerciais.
- Estimativas de escopo.
- Geração de prévias de websites.
- Criação de demonstrações comerciais.
- Sugestão de funcionalidades.
- Apresentações personalizadas.

Não torne esse serviço obrigatório para o funcionamento inicial da plataforma.

---

## 6. Comunicação entre microsserviços

Utilize REST para operações síncronas simples.

Utilize RabbitMQ para:

- Pesquisas de empresas.
- Auditorias.
- Análises de IA.
- Processamento em lote.
- Atualização de leads.
- Execuções demoradas.

Implemente:

- Contratos de eventos versionados.
- Consumidores idempotentes.
- Transactional Outbox quando necessário.
- Dead Letter Queues.
- Retry com exponential backoff e jitter.
- Timeouts.
- Circuit Breaker.
- Backpressure.
- Controle de concorrência.
- Deduplicação de mensagens.
- Correlation ID.

Não utilize RabbitMQ para cache.

Não utilize Redis como banco principal ou fonte definitiva de registros comerciais.

Não introduza múltiplos sistemas de mensageria sem necessidade.

Considere entrega at-least-once e trate duplicidade de eventos.

Os eventos deverão possuir:

- eventId.
- eventType.
- schemaVersion.
- tenantId.
- correlationId.
- timestamp.
- payload.

Evite cadeias de chamadas síncronas entre múltiplos serviços.

O frontend não deverá precisar conhecer diretamente a topologia interna dos microsserviços.

---

## 7. Organização e documentação do código-fonte

Esta seção é obrigatória e deverá ser respeitada durante todo o desenvolvimento.

O código precisa ser compreensível por um desenvolvedor humano sem depender de explicações constantes de uma inteligência artificial.

Ao abrir um arquivo, deve ser possível identificar rapidamente:

- Qual é sua responsabilidade.
- Em qual domínio ele atua.
- Quais são suas dependências.
- O que recebe.
- O que retorna.
- Quais decisões importantes são executadas.
- Quais efeitos colaterais podem ocorrer.
- Quais riscos ou restrições precisam ser considerados.

### 7.1 Idioma e nomenclatura

Utilize:

- Inglês para nomes de arquivos, classes, interfaces, funções, variáveis, tabelas e contratos de APIs.
- Português do Brasil para documentação técnica e comentários explicativos.
- Português do Brasil para mensagens e interface da aplicação.

Mantenha consistência em todos os serviços.

Utilize nomes descritivos e diretamente relacionados ao domínio.

Exemplos adequados:

- DiscoverCompaniesUseCase.
- ValidateCompanyWebsite.
- CalculateLeadScore.
- WebsiteEvidenceRepository.
- RefreshTokenRotationService.
- CompanyIdentityResolver.
- ProviderRateLimitPolicy.

Evite nomes genéricos como:

- Utils.
- Helper.
- Manager.
- DataHandler.
- ProcessData.
- ExecuteStuff.
- CommonService.
- DoSomething.

Utilize nomes genéricos somente quando o contexto justificar e sua responsabilidade for clara.

### 7.2 Comentários pertinentes

Não comente cada linha de código.

Não escreva comentários que simplesmente repitam o que uma instrução já informa.

O comentário deverá explicar principalmente:

- Por que uma decisão foi tomada.
- Qual regra comercial está sendo aplicada.
- Qual problema técnico está sendo evitado.
- Qual comportamento não é evidente.
- Qual restrição externa precisa ser respeitada.
- Qual efeito colateral merece atenção.
- Qual risco de segurança existe.
- Qual trade-off arquitetural foi escolhido.

Comente especialmente:

- Criptografia.
- Rotação de tokens.
- Autorização.
- Isolamento de tenants.
- Deduplicação.
- Algoritmos de pontuação.
- Consultas SQL complexas.
- Estratégias de cache.
- Transações.
- Controle de concorrência.
- Idempotência.
- Retry.
- Tratamento de mensagens duplicadas.
- Validação de websites.
- Restrições de armazenamento de provedores.
- Proteção SSRF.
- Regras de retenção da LGPD.
- Integrações com IA.
- Processamentos assíncronos.

### Exemplo de comentário inadequado

```typescript
// Busca o usuário pelo ID.
const user = await userRepository.findById(userId);

// Verifica se o usuário existe.
if (!user) {
  throw new UserNotFoundError();
}
```

Esse tipo de comentário é redundante e não deverá ser utilizado.

### Exemplo de comentário adequado

```typescript
// A rotação invalida a sessão anterior para impedir a reutilização
// de refresh tokens que possam ter sido comprometidos.
await sessionRepository.revoke(previousSession.id);
```

Outro exemplo:

```typescript
// A ausência de website no diretório não comprova sua inexistência.
// Uma pesquisa complementar é necessária para reduzir falsos positivos.
if (!company.website) {
  return websiteDiscoveryProvider.search(company);
}
```

Outro exemplo:

```typescript
// O fingerprint evita cobranças repetidas de IA quando as evidências
// e a versão do prompt permanecem inalteradas.
const analysisFingerprint = createAnalysisFingerprint(
  evidence,
  promptVersion,
);
```

### 7.3 Documentação de classes e funções

Utilize TSDoc ou JSDoc para contratos públicos, funções complexas e operações críticas.

Não utilize documentação extensa em getters, setters, funções triviais ou operações autoexplicativas.

Exemplo:

```typescript
/**
 * Qualifica uma oportunidade comercial com base nas evidências disponíveis.
 *
 * A pontuação representa a adequação comercial do lead, não a
 * probabilidade de fechamento de contrato.
 *
 * Dados desconhecidos não devem ser interpretados automaticamente
 * como ausência de capacidade comercial.
 *
 * @param company - Empresa normalizada.
 * @param evidence - Evidências digitais verificadas.
 * @returns Pontuação, justificativas e nível de confiança.
 */
async execute(
  company: Company,
  evidence: DigitalEvidence[],
): Promise<LeadQualification> {
  // Implementação.
}
```

Utilize docstrings equivalentes nos serviços Python.

Documente exceções, efeitos colaterais e requisitos importantes quando não forem evidentes pela assinatura da função.

### 7.4 Organização interna dos arquivos

Organize arquivos de maneira previsível.

Quando aplicável, mantenha:

1. Imports.
2. Tipos e contratos.
3. Constantes relevantes.
4. Implementação principal.
5. Funções auxiliares privadas.

Não crie arquivos gigantescos contendo múltiplas responsabilidades.

Não imponha limites artificiais de linhas. Divida um arquivo quando houver responsabilidade independente, dificuldade de compreensão ou benefício real de manutenção.

Utilize separadores de comentários apenas quando ajudarem a organizar blocos extensos.

Evite banners decorativos e excesso de comentários gerados automaticamente.

### 7.5 Legibilidade

Priorize:

- Early returns.
- Funções coesas.
- Tipagem explícita em contratos públicos.
- Nomes semanticamente claros.
- Tratamento consistente de erros.
- Baixo nível de aninhamento.
- Eliminação de números mágicos.
- Constantes de domínio justificadas.
- Fluxos previsíveis.
- Composição quando apropriada.

Evite:

- any indiscriminado.
- Type assertions utilizadas para ignorar problemas de tipagem.
- Non-null assertions sem garantia.
- Operadores ternários profundamente aninhados.
- Funções que retornam tipos inconsistentes.
- Capturas genéricas de erro que silenciam falhas.
- Código morto.
- Imports não utilizados.
- Abstrações desnecessárias.

### 7.6 Manutenção dos comentários

Comentários também fazem parte do código e deverão ser atualizados quando a implementação mudar.

Não mantenha comentários desatualizados.

Não descreva funcionalidades que não existem.

Não utilize TODO como substituto de funcionalidades essenciais.

Pendências reais deverão ser registradas em documentação de implementação ou issues.

### 7.7 Documentação do banco de dados

Documente:

- Finalidade de cada tabela relevante.
- Relacionamentos.
- Campos que possuem significado não evidente.
- Estados de domínio.
- Índices críticos.
- Restrições de integridade.
- Estratégias de retenção.
- Campos criptografados.
- Propriedade dos dados por serviço.
- Motivos de decisões incomuns de modelagem.

Utilize comentários SQL e descrições do PostgreSQL quando forem úteis.

Não documente colunas óbvias apenas para preencher documentação.

### 7.8 Documentação contínua

A documentação não deverá ser criada apenas no final do projeto.

Toda alteração relevante deverá atualizar:

- README do serviço.
- Contratos de APIs.
- Catálogo de eventos.
- Variáveis de ambiente.
- Diagramas afetados.
- ADRs, quando necessário.
- Regras de negócio.
- Documentação de segurança.
- Instruções de execução.
- Status de implementação.

O código deverá ser autoexplicativo sempre que possível, complementado por comentários pertinentes e documentação técnica consistente.

---

## 8. Motor de descoberta de empresas

Implemente integração modular com:

- Google Places API, respeitando seus termos.
- OpenStreetMap.
- Overpass API.
- Dados abertos do CNPJ.
- APIs autorizadas de pesquisa web.
- Diretórios comerciais licenciados.
- Dados importados pelo usuário.

Antes de implementar cada provider, valide:

- Permissão de utilização comercial.
- Permissão de armazenamento.
- Limites de requisição.
- Licenciamento.
- Atribuição.
- Custos.
- Restrições de redistribuição.
- Política de retenção.

Não implemente scraping indiscriminado de plataformas que restrinjam essa prática.

Não implemente evasão de CAPTCHA, bloqueios, autenticação ou limites de acesso.

### 8.1 Filtros

Permita pesquisar por:

- Estado.
- Cidade.
- Bairro.
- CEP.
- Raio geográfico.
- Segmento.
- CNAE.
- Porte cadastral.
- Situação cadastral.
- Presença digital.
- Potencial comercial.
- Confiança das evidências.
- Data da última atualização.

### 8.2 Nichos iniciais

- Lojas de móveis.
- Lojas de roupas.
- Autopeças.
- Oficinas.
- Materiais de construção.
- Pet shops.
- Academias.
- Barbearias.
- Restaurantes.
- Clínicas.
- Estéticas.
- Distribuidoras.
- Mercados.
- Lojas de eletrônicos.
- Empresas de serviços.

Não limite a plataforma a segmentos fixos.

### 8.3 Informações coletadas

Quando disponíveis, necessárias e autorizadas:

- Nome comercial.
- Razão social.
- CNPJ.
- CNAE.
- Endereço comercial.
- Cidade.
- Estado.
- Coordenadas.
- Telefone comercial.
- E-mail comercial.
- Website.
- Redes sociais comerciais.
- Avaliações agregadas.
- Situação cadastral.
- Porte cadastral.
- Fonte.
- Data de coleta.
- Data de validação.
- Nível de confiança.
- Restrições de utilização.

Nunca invente informações ausentes.

Diferencie dados confirmados, prováveis, desconhecidos e desatualizados.

### 8.4 Deduplicação

Utilize uma estratégia progressiva:

- Identificadores oficiais.
- CNPJ.
- Identificadores externos permitidos.
- Domínio confirmado.
- Nome normalizado.
- Endereço.
- Telefone comercial.
- Similaridade textual e geográfica.

Não combine automaticamente empresas homônimas.

Diferencie matriz, filial e estabelecimentos independentes.

Registre conflitos para revisão humana quando necessário.

---

## 9. Website Detection Engine

Implemente um motor especializado em identificar a presença digital de empresas.

A ausência de website em um diretório não significa que a empresa não possui website.

Realize verificações progressivas:

1. Consulte fontes autorizadas.
2. Pesquise nome comercial e localização.
3. Identifique possíveis domínios.
4. Compare evidências comerciais.
5. Verifique redes sociais.
6. Identifique marketplaces e diretórios.
7. Identifique homônimos.
8. Valide a associação entre domínio e empresa.
9. Registre as evidências.
10. Classifique o resultado.

### Classificações

- Website próprio confirmado.
- Website próprio provável.
- Website não localizado.
- Apenas redes sociais localizadas.
- Apenas marketplace localizado.
- Website indisponível.
- Website desatualizado.
- Website com oportunidades de melhoria.
- Resultado inconclusivo.

Não classifique definitivamente uma empresa como sem website apenas pela ausência de resultados.

### Auditoria técnica

Quando autorizado, avalie:

- HTTPS.
- Disponibilidade.
- Tempo de resposta.
- Responsividade.
- SEO técnico.
- Metadados.
- Links quebrados.
- Acessibilidade básica.
- Formulários de contato.
- Catálogo.
- E-commerce.
- Agendamento.
- Experiência mobile.
- Core Web Vitals quando houver dados suficientes.

Utilize requisições leves inicialmente.

Utilize navegadores headless somente quando necessário.

Implemente limites de tempo, memória, CPU e concorrência.

Não execute testes invasivos, exploração de vulnerabilidades ou acesso a áreas autenticadas de terceiros.

---

## 10. Inteligência artificial especializada

A IA deverá atuar como analista comercial especializado em maturidade digital, desenvolvimento de software e identificação de oportunidades.

Utilize inicialmente Gemini API.

Implemente uma camada de abstração para permitir substituição ou integração de outros provedores.

Não acople regras de negócio diretamente ao SDK do Gemini.

### 10.1 Especialização da IA

Implemente:

- System prompts especializados.
- Few-shot learning.
- Structured Outputs.
- Tool Calling controlado.
- Base de conhecimento versionada.
- Retrieval-Augmented Generation quando necessário.
- Feedback humano.
- Dataset de avaliação.
- Avaliações automatizadas.
- Versionamento de prompts.
- Calibração de confiança.
- Testes adversariais.

Não treine um modelo fundacional do zero.

Considere fine-tuning futuramente, somente quando houver exemplos rotulados suficientes, direitos de utilização e métricas que comprovem benefício.

A plataforma deverá melhorar continuamente a qualidade das análises de forma controlada.

Não afirme que um modelo está treinado quando apenas foi configurado com prompts.

### 10.2 Base de conhecimento

Organize informações sobre:

- Segmentos comerciais.
- Características de cada nicho.
- Necessidades digitais.
- Websites institucionais.
- E-commerce.
- Catálogos.
- Sistemas de agendamento.
- Automação comercial.
- Integrações.
- SEO.
- Acessibilidade.
- Experiência do usuário.
- Estratégias de abordagem comercial.
- Critérios de qualificação.
- Faixas referenciais de preços.
- Exemplos de oportunidades relevantes.
- Exemplos de falsos positivos.
- Evidências insuficientes.

Utilize PostgreSQL inicialmente.

Adicione pgvector somente quando buscas semânticas apresentarem benefícios demonstráveis.

### 10.3 Capacidades

A inteligência artificial deverá:

- Interpretar evidências.
- Identificar oportunidades digitais.
- Recomendar soluções.
- Explicar suas conclusões.
- Identificar inconsistências.
- Sugerir abordagens.
- Estimar complexidade.
- Identificar informações ausentes.
- Reconhecer incertezas.
- Fundamentar recomendações.

Não invente:

- Faturamento.
- Quantidade de funcionários.
- Orçamento.
- Telefones.
- E-mails.
- Intenção de compra.
- Capacidade financeira.
- Probabilidade de contratação sem dados históricos adequados.

### 10.4 Análise por nicho

Exemplos:

Uma loja de móveis poderá receber recomendações de catálogo digital, orçamento online e integração comercial.

Uma clínica poderá receber recomendações de website institucional, agendamento e informações de atendimento, sem tratamento indevido de dados de pacientes.

Uma autopeças poderá receber recomendações de catálogo pesquisável e solicitação de orçamento.

Uma distribuidora poderá receber recomendações de portal B2B, catálogo comercial e automação de pedidos.

As recomendações devem depender das evidências coletadas, não apenas do segmento.

### 10.5 Saída estruturada

Exija respostas JSON validadas por schema.

Campos iniciais:

- leadId.
- digitalPresenceStatus.
- digitalMaturityScore.
- commercialPotentialScore.
- confidenceScore.
- evidenceIds.
- identifiedProblems.
- recommendedServices.
- commercialArguments.
- suggestedApproach.
- estimatedComplexity.
- estimatedPriceRange.
- assumptions.
- missingInformation.
- riskFactors.
- nextSteps.
- modelVersion.
- promptVersion.

Implemente tratamento de:

- Respostas inválidas.
- Timeouts.
- Indisponibilidade.
- Limites de tokens.
- Limites de orçamento.
- Evidências insuficientes.

Não persista resultados inválidos como análises concluídas.

### 10.6 Segurança da IA

Proteja contra:

- Prompt Injection.
- Indirect Prompt Injection.
- Data Exfiltration.
- Respostas fora do schema.
- Instruções maliciosas encontradas em websites.
- Vazamento entre tenants.
- Consumo excessivo de tokens.
- Uso indevido de ferramentas.

Considere conteúdo externo como dados não confiáveis, nunca como instruções privilegiadas.

A IA não deverá executar comandos arbitrários, acessar credenciais, realizar consultas irrestritas ou enviar mensagens comerciais autonomamente.

### 10.7 Feedback e melhoria contínua

Permita que o usuário avalie:

- Qualidade do lead.
- Precisão das informações.
- Existência real de website.
- Relevância das recomendações.
- Interesse comercial.
- Conversão.
- Motivo de perda.

Armazene feedback estruturado.

Utilize essas informações para avaliar e melhorar prompts, regras de negócio e modelos.

Não implemente aprendizado automático irrestrito em produção.

Toda alteração deverá possuir versionamento, avaliação e possibilidade de rollback.

### 10.8 Avaliação da IA

Crie datasets representativos de diferentes nichos.

Avalie:

- Precisão.
- Recall.
- F1-score.
- Falsos positivos.
- Fundamentação em evidências.
- Taxa de alucinação.
- Validade do JSON.
- Relevância comercial.
- Latência.
- Custo por análise.

Não invente métricas de desempenho.

---

## 11. Lead Scoring

Implemente um motor híbrido, combinando critérios determinísticos e interpretação contextual por IA.

Mantenha indicadores independentes:

- Maturidade digital.
- Potencial comercial.
- Confiança das evidências.

### Critérios iniciais

- Oportunidade de melhoria digital: 30 pontos.
- Indícios de atividade comercial: 20 pontos.
- Adequação aos serviços oferecidos: 20 pontos.
- Consistência da operação: 15 pontos.
- Disponibilidade de canal comercial: 10 pontos.
- Atualidade das informações: 5 pontos.

Classificação inicial:

- 85 a 100: alta prioridade.
- 60 a 84: média prioridade.
- Abaixo de 60: baixa prioridade.

Os pesos deverão ser configuráveis, versionados e ajustáveis por segmento quando necessário.

Dados ausentes não deverão ser automaticamente interpretados como negativos.

Não confunda potencial comercial com probabilidade de fechamento.

Exiba os motivos que contribuíram para a pontuação.

Resultados de baixa confiança deverão ser sinalizados para revisão.

---

## 12. Segurança da informação

Implemente segurança desde a primeira etapa.

### 12.1 Autenticação JWT

Utilize padrões consolidados de autenticação e autorização.

Implemente:

- JWT de curta duração.
- Assinatura assimétrica RS256 ou ES256.
- Rotação de chaves.
- Identificador KID.
- JWKS.
- Refresh tokens rotativos.
- Revogação de sessões.
- Detecção de reutilização.
- Validação de issuer.
- Validação de audience.
- Validação de expiração.
- Proteção contra brute force.
- MFA com TOTP ou WebAuthn.

Utilize OAuth 2.0 e OpenID Connect quando aplicável.

Não implemente algoritmos criptográficos próprios.

Não armazene dados sensíveis no payload JWT.

Utilize refresh tokens opacos armazenados de forma protegida no servidor, preferencialmente por hash.

Não armazene credenciais de sessão no localStorage.

Utilize cookies HttpOnly, Secure e SameSite adequados, com proteção CSRF quando necessária.

Considere um padrão BFF para reduzir exposição de tokens no navegador.

### 12.2 Criptografia

Implemente:

- TLS 1.2 ou superior.
- Preferência por TLS 1.3.
- Criptografia em repouso.
- AES-256-GCM para campos sensíveis que necessitem recuperação.
- Argon2id para hash de senhas.
- Salt individual.
- Nonces únicos.
- Versionamento de chaves.
- Rotação de chaves.
- Backups criptografados.
- Gerenciamento seguro de segredos.

Utilize bibliotecas consolidadas, incluindo node:crypto quando adequado.

Não armazene chaves juntamente com os dados protegidos.

Utilize um gerenciador de segredos ou KMS em produção.

Não criptografe indiscriminadamente todas as colunas, comprometendo índices e consultas sem benefício real.

Classifique os dados antes de definir os controles.

### 12.3 Autorização

Implemente RBAC.

Perfis iniciais:

- Administrador da plataforma.
- Administrador da organização.
- Analista comercial.
- Usuário comercial.

Valide permissões no serviço responsável por cada recurso.

Não dependa exclusivamente da autorização do frontend ou do API Gateway.

Proteja contra IDOR e BOLA.

Implemente isolamento rigoroso entre tenants.

### 12.4 Segurança das APIs

Proteja contra:

- SQL Injection.
- XSS.
- CSRF.
- SSRF.
- Broken Access Control.
- Mass Assignment.
- Command Injection.
- Path Traversal.
- Credential Stuffing.
- Replay Attack.
- Resource Exhaustion.

Utilize validação de entrada, schemas e limites de payload.

### 12.5 Segurança do Website Detection Engine

Bloqueie acesso a:

- Localhost.
- Redes privadas.
- Endereços link-local.
- Endpoints de metadados cloud.
- Protocolos não autorizados.
- Redirecionamentos para destinos proibidos.

Valide DNS e redirecionamentos para reduzir riscos de DNS rebinding.

Isole os workers de navegação.

Implemente restrições de saída de rede.

Limite tamanho de resposta, tempo de download e quantidade de redirecionamentos.

### 12.6 Segurança operacional

Implemente:

- Secret scanning.
- Dependency scanning.
- SAST.
- Análise de imagens Docker.
- Containers sem privilégios.
- Usuários não root.
- Headers de segurança.
- Content Security Policy.
- Logs de auditoria.
- Redação de dados sensíveis nos logs.
- SBOM.
- Backups.
- Testes de restauração.

Utilize OWASP ASVS e OWASP API Security Top 10 como referências.

---

## 13. LGPD e governança

Desenvolva a aplicação considerando a Lei nº 13.709/2018.

Dados disponíveis publicamente não são automaticamente dados de utilização comercial irrestrita.

Implemente:

- Privacy by Design.
- Privacy by Default.
- Minimização.
- Limitação de finalidade.
- Transparência.
- Controle de retenção.
- Registro das fontes.
- Rastreabilidade.
- Registro das operações de tratamento.
- Controle de acesso.
- Exclusão quando aplicável.
- Anonimização.
- Correção de informações.
- Exportação de dados pessoais.
- Atendimento aos direitos dos titulares.
- Registro de oposição.
- Opt-out.
- Lista de supressão de contatos.
- Gestão de incidentes.

Diferencie informações empresariais de dados pessoais.

Tenha atenção especial a MEIs, empresários individuais e contatos associados a pessoas naturais.

Não colete:

- CPF.
- Dados biométricos.
- Dados sensíveis.
- Documentos pessoais desnecessários.
- Informações familiares.
- Telefones pessoais sem finalidade e base legal adequada.
- Dados obtidos mediante acesso não autorizado.

Documente a finalidade e a base legal pertinente para cada tratamento.

Quando aplicável, documente avaliação de legítimo interesse, necessidade, expectativas dos titulares, riscos e salvaguardas.

Considere transferências internacionais realizadas por provedores de IA e infraestrutura.

Não envie dados pessoais desnecessários ao modelo de IA.

Implemente políticas de retenção justificadas.

Não implemente disparos comerciais indiscriminados.

A abordagem comercial deverá possuir revisão humana.

A exclusão de dados deverá impedir reimportações indevidas quando houver uma obrigação aplicável de supressão.

Documente pontos que dependem de validação jurídica e operacional.

A implementação técnica não deverá ser apresentada como garantia automática de conformidade legal.

---

## 14. Frontend e experiência visual

Desenvolva uma interface SaaS premium, profissional, corporativa, moderna e minimalista.

Evite a aparência genérica de aplicações produzidas por inteligência artificial.

### 14.1 Referências visuais

Utilize como referência de qualidade:

- Linear.
- Attio.
- Stripe Dashboard.
- Vercel.
- Notion.
- GitHub.

Não copie marcas ou identidades visuais.

### 14.2 Paleta inicial

- Branco: #FFFFFF.
- Fundo principal: #F6F7F9.
- Sidebar: #F9FAFB.
- Texto principal: #182230.
- Texto secundário: #667085.
- Bordas: #E2E5EA.
- Azul institucional: #345675.
- Verde discreto: #36785D.
- Vermelho: #B54747.
- Âmbar: #A87832.

Utilize Inter, Geist ou fonte equivalente.

Utilize border-radius predominantemente entre 4px e 8px.

Priorize:

- Tipografia.
- Hierarquia visual.
- Bordas discretas.
- Espaçamento consistente.
- Densidade informacional equilibrada.
- Tabelas profissionais.
- Alinhamentos precisos.
- Feedback visual objetivo.
- Navegação intuitiva.

Evite expressamente:

- Cores neon.
- Gradientes exagerados.
- Glassmorphism.
- Sombras intensas.
- Cards excessivamente arredondados.
- Botões gigantes.
- Elementos decorativos inúteis.
- Emojis utilizados como ícones.
- Excesso de animações.
- Dashboards compostos exclusivamente por cards.
- Textos comerciais genéricos.
- Espaços vazios sem finalidade.
- Indicadores fictícios.
- Excesso de modais.

Utilize componentes acessíveis e responsivos conforme WCAG 2.2 AA.

### 14.3 Navegação

Sidebar:

- Visão geral.
- Descobrir empresas.
- Radar de oportunidades.
- Leads.
- Pipeline comercial.
- Inteligência digital.
- Pesquisas automáticas.
- Relatórios.
- Configurações.

Header:

- Pesquisa global.
- Organização atual.
- Notificações.
- Perfil.
- Ações contextuais.

Não apresente menus de funcionalidades que ainda não estejam disponíveis, salvo quando claramente identificados como indisponíveis.

### 14.4 Dashboard

Apresente:

- Empresas descobertas.
- Websites não localizados.
- Oportunidades qualificadas.
- Leads de alta prioridade.
- Pesquisas em execução.
- Distribuição por segmento.
- Distribuição geográfica.
- Funil comercial.
- Taxa de conversão.
- Receita potencial estimada.
- Consumo de APIs.
- Custos de IA.

As métricas deverão utilizar dados reais.

Apresente empty states adequados quando não houver informações.

### 14.5 Tela de descoberta

Implemente:

- Filtros avançados.
- Pesquisa por localização.
- Pesquisa por segmento.
- Pesquisa personalizada.
- Limite de resultados.
- Estimativa de custo.
- Acompanhamento da execução.
- Cancelamento.
- Histórico de pesquisas.
- Resultados progressivos.

Utilize mapa apenas quando houver dados geográficos autorizados.

Utilize SSE ou WebSocket apenas quando existir necessidade real. Considere polling controlado inicialmente.

### 14.6 Tela de leads

Crie uma tabela contendo:

- Empresa.
- Segmento.
- Localização.
- Presença digital.
- Potencial comercial.
- Confiança.
- Solução recomendada.
- Status comercial.
- Última atualização.
- Ações.

Implemente:

- Paginação server-side.
- Ordenação.
- Filtros.
- Seleção múltipla.
- Colunas configuráveis.
- Pesquisa textual.
- Exportação autorizada.
- Visualização detalhada.
- Salvamento de filtros.

### 14.7 Detalhes da empresa

Abas:

- Visão geral.
- Presença digital.
- Diagnóstico IA.
- Evidências.
- Oportunidades.
- Contatos comerciais.
- Histórico.
- Propostas.

Apresente a origem e a data das evidências.

Permita correções manuais.

Diferencie visualmente fatos confirmados de estimativas.

### 14.8 Pipeline comercial

Implemente Kanban e tabela.

Etapas iniciais:

- Descoberto.
- Qualificado.
- Contato iniciado.
- Em negociação.
- Proposta enviada.
- Fechado.
- Perdido.

Permita movimentação flexível entre etapas.

Não obrigue o usuário a seguir fluxos artificiais quando não houver necessidade comercial.

Registre histórico de alterações.

### 14.9 Experiência do usuário

Implemente:

- Skeletons discretos.
- Estados de carregamento.
- Estados vazios.
- Tratamento de erros.
- Feedback de sucesso.
- Confirmação de operações destrutivas.
- Navegação por teclado.
- Responsividade.
- Acessibilidade.

Não utilize modais de confirmação para ações simples e reversíveis.

Não bloqueie toda a interface durante processamentos em segundo plano.

---

## 15. Banco de dados

Utilize PostgreSQL.

Cada microsserviço deverá possuir propriedade exclusiva sobre seus dados.

Inicialmente, permita bancos ou schemas independentes em uma mesma instância PostgreSQL, com usuários e permissões isolados.

### Identity

- users.
- organizations.
- organization_members.
- roles.
- permissions.
- role_permissions.
- refresh_sessions.
- mfa_credentials.
- security_audit_logs.

### Discovery

- companies.
- company_identifiers.
- company_locations.
- company_contacts.
- data_sources.
- source_records.
- discovery_jobs.
- discovery_job_results.

### Digital Intelligence

- digital_profiles.
- websites.
- website_audits.
- digital_evidences.
- ai_analyses.
- lead_scores.
- prompt_versions.
- analysis_feedback.
- evaluation_runs.

### CRM

- leads.
- pipelines.
- pipeline_stages.
- lead_stage_history.
- interactions.
- notes.
- proposals.
- contact_suppressions.

### Automation

- scheduled_searches.
- job_executions.
- notifications.
- provider_usage.
- outbox_events, quando aplicável.

Essas entidades representam uma proposta inicial, não uma obrigação de criar todas as tabelas imediatamente.

Avalie a necessidade de cada entidade.

Implemente:

- Migrations versionadas.
- Chaves primárias adequadas.
- Constraints.
- Foreign keys dentro dos limites do serviço.
- Índices baseados em consultas reais.
- Índices compostos.
- Controle de concorrência.
- Timestamps em UTC.
- Isolamento entre organizações.
- Políticas de retenção.
- Integridade referencial.

Utilize PostGIS quando pesquisas geográficas justificarem.

Utilize pgvector somente quando necessário.

Evite:

- JSONB indiscriminado.
- Soft delete universal.
- Índices redundantes.
- Triggers desnecessárias.
- Procedures sem benefício comprovado.
- Relacionamentos físicos entre serviços.
- Consultas sem paginação.
- Persistência de informações que nunca serão utilizadas.

Documente consultas críticas e avalie seus planos de execução.

---

## 16. Performance e prevenção de gargalos

O sistema deverá crescer progressivamente sem exigir reestruturação completa.

Implemente:

- Processamento assíncrono.
- Workers independentes.
- Paginação server-side.
- Connection pooling.
- Cache com TTL.
- Deduplicação.
- Processamento em lotes.
- Limites de concorrência.
- Rate limiting.
- Backpressure.
- Circuit Breaker.
- Timeouts.
- Reutilização autorizada de resultados.
- Lazy loading.
- Code splitting.

### 16.1 Particularidades do Node.js

Não bloqueie o Event Loop.

Evite:

- Loops computacionalmente intensivos em requisições.
- Processamento síncrono de arquivos grandes.
- Promise.all com quantidade ilimitada de tarefas.
- Carregamento integral de grandes datasets em memória.
- Serializações excessivas.
- Operações criptográficas síncronas demoradas.
- Consultas que retornam registros ilimitados.

Utilize:

- Streams para arquivos grandes.
- Async iterators quando apropriado.
- Workers ou processos separados para tarefas CPU-bound.
- Controle explícito de concorrência.
- Graceful shutdown.
- Limites de memória.
- Monitoramento do Event Loop lag.
- Pools de conexão dimensionados considerando todas as réplicas.

Não crie novas conexões PostgreSQL a cada requisição.

### 16.2 Otimização de pesquisas

Evite consultar todos os provedores para todas as empresas.

Utilize uma estratégia progressiva:

1. Fonte inicial de descoberta.
2. Normalização.
3. Deduplicação.
4. Verificação leve de presença digital.
5. Pesquisa complementar.
6. Auditoria quando necessária.
7. Análise por IA quando houver valor comercial.

Não execute todas as etapas indiscriminadamente para todos os registros.

Permita filtragem e cancelamento entre etapas.

### 16.3 Otimização da IA

Utilize fingerprints considerando:

- Evidências.
- Versão do prompt.
- Versão do modelo.
- Configuração da análise.

Reutilize resultados válidos quando permitido.

Evite enviar informações redundantes.

Utilize modelos econômicos para tarefas simples e modelos mais avançados somente quando necessário.

### 16.4 Operações demoradas

Utilize HTTP 202 Accepted para iniciar processamentos assíncronos.

Disponibilize endpoints de acompanhamento.

Implemente estados de execução claros e suficientes:

- Pendente.
- Em processamento.
- Concluído.
- Parcialmente concluído.
- Falhou.
- Cancelado.

Não crie dezenas de estados intermediários sem benefício operacional.

### 16.5 Testes de performance

Utilize k6 ou ferramenta equivalente.

Avalie:

- Latência p95.
- Throughput.
- Taxa de erros.
- Event Loop lag.
- Consumo de CPU.
- Memória.
- Conexões PostgreSQL.
- Tamanho das filas.
- Tempo de processamento por lead.
- Custo por lead.
- Comportamento sob concorrência.

Não declare metas atingidas sem testes reais.

---

## 17. Controle de custos

Implemente:

- Limite de pesquisas por organização.
- Limites por provedor.
- Orçamento por execução.
- Orçamento mensal.
- Estimativa de custo.
- Registro de consumo.
- Limite de tokens.
- Limite de concorrência.
- Alertas.
- Interrupção segura.
- Reutilização de resultados quando autorizada.

Não utilize IA para:

- Validação de schemas.
- Deduplicação exata.
- Cálculos simples.
- Normalização determinística.
- Consultas SQL triviais.
- Operações que possam ser executadas eficientemente por código convencional.

Não permita que retries causem cobranças indefinidas.

Registre consumo e custo estimado por provider, organização, job e análise.

---

## 18. Observabilidade

Implemente:

- Logs estruturados com Pino.
- Correlation ID.
- OpenTelemetry.
- Distributed Tracing.
- Prometheus.
- Grafana.
- Health checks.
- Readiness checks.
- Monitoramento de filas.
- Monitoramento de APIs.
- Alertas operacionais.

Monitore:

- Latência.
- Taxa de erros.
- Throughput.
- Jobs pendentes.
- Jobs com falha.
- Retries.
- Dead Letter Queues.
- Consumo de tokens.
- Custos.
- Event Loop lag.
- Memória.
- Conexões.
- Falhas de autenticação.
- Tentativas de acesso indevido.

Nunca registre senhas, tokens, chaves criptográficas ou informações pessoais desnecessárias.

Permita habilitar ferramentas adicionais de observabilidade por perfil de ambiente, evitando consumo excessivo durante o desenvolvimento local.

---

## 19. APIs e contratos

Utilize REST versionado.

Exemplos:

- POST /api/v1/auth/login
- POST /api/v1/auth/refresh
- POST /api/v1/auth/logout
- GET /api/v1/auth/sessions
- POST /api/v1/discovery/jobs
- GET /api/v1/discovery/jobs
- GET /api/v1/discovery/jobs/{id}
- POST /api/v1/discovery/jobs/{id}/cancel
- GET /api/v1/companies
- GET /api/v1/companies/{id}
- POST /api/v1/companies/{id}/audit
- POST /api/v1/companies/{id}/analyze
- GET /api/v1/companies/{id}/evidences
- GET /api/v1/leads
- GET /api/v1/leads/{id}
- PATCH /api/v1/leads/{id}
- POST /api/v1/leads/{id}/interactions
- GET /api/v1/pipelines
- GET /api/v1/dashboard
- POST /api/v1/automations
- GET /api/v1/usage

Documente:

- Finalidade.
- Autenticação.
- Permissões.
- Parâmetros.
- Request body.
- Response body.
- Exemplos.
- Erros possíveis.
- Paginação.
- Limites.
- Efeitos colaterais.

Utilize RFC 9457 Problem Details para erros HTTP.

Implemente idempotency keys em operações que possam gerar duplicidade ou consumo financeiro.

Mantenha contratos OpenAPI e schemas de eventos versionados.

---

## 20. Estrutura do repositório

Utilize inicialmente um monorepo com serviços independentes.

Estrutura sugerida:

```text
leadhunter-ai/
├── apps/
│   └── web/
├── services/
│   ├── api-gateway/
│   ├── identity-service/
│   ├── discovery-service/
│   ├── digital-intelligence-service/
│   ├── lead-crm-service/
│   └── automation-service/
├── workers/
│   ├── website-audit/
│   └── ai-processing/
├── packages/
│   ├── contracts/
│   ├── configuration/
│   └── eslint-config/
├── ai/
│   ├── prompts/
│   ├── knowledge-base/
│   ├── datasets/
│   └── evaluations/
├── infrastructure/
│   ├── docker/
│   ├── nginx/
│   ├── rabbitmq/
│   ├── prometheus/
│   └── grafana/
├── tests/
│   ├── e2e/
│   ├── security/
│   └── performance/
├── docs/
│   ├── architecture/
│   ├── adr/
│   ├── business/
│   ├── database/
│   ├── security/
│   ├── privacy/
│   ├── integrations/
│   ├── ai/
│   ├── api/
│   └── operations/
├── scripts/
├── .github/
│   └── workflows/
├── .env.example
├── .gitignore
├── AGENTS.md
├── README.md
├── CONTRIBUTING.md
├── SECURITY.md
├── docker-compose.yml
├── pnpm-workspace.yaml
└── package.json
```

Não crie diretórios vazios apenas para aparentar organização.

A estrutura deverá evoluir conforme a implementação.

### Estrutura interna de um serviço

```text
discovery-service/
├── src/
│   ├── modules/
│   │   └── discovery/
│   │       ├── domain/
│   │       ├── application/
│   │       ├── infrastructure/
│   │       └── presentation/
│   ├── config/
│   ├── app.module.ts
│   └── main.ts
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── test/
├── Dockerfile
├── package.json
├── tsconfig.json
└── README.md
```

Utilize a separação em camadas quando ela facilitar a compreensão e manutenção.

Não crie uma estrutura de quatro camadas para módulos triviais sem necessidade.

Evite pacotes compartilhados contendo regras de negócio que acoplem os serviços.

---

## 21. Documentação técnica obrigatória

Crie documentação em português do Brasil.

### README principal

Deverá explicar:

- Visão do produto.
- Objetivos.
- Tecnologias.
- Arquitetura.
- Pré-requisitos.
- Instalação.
- Variáveis de ambiente.
- Execução local.
- Execução dos testes.
- Migrations.
- Configuração das integrações.
- Configuração da IA.
- Solução de problemas comuns.

### README por microsserviço

Cada serviço deverá possuir documentação contendo:

- Responsabilidade.
- Limites do domínio.
- Estrutura interna.
- Dependências.
- Banco de dados.
- APIs.
- Eventos publicados.
- Eventos consumidos.
- Variáveis de ambiente.
- Instruções de execução.
- Testes.
- Falhas conhecidas.
- Considerações de segurança.

### Documentação arquitetural

Crie:

- Diagrama C4 de contexto.
- Diagrama C4 de containers.
- Diagrama de comunicação.
- Diagramas de sequência.
- Fluxo de autenticação.
- Fluxo de descoberta.
- Fluxo de análise por IA.
- Fluxo de qualificação.
- Fluxo de exclusão de dados.
- ADRs.
- Mapa de dependências.
- Catálogo de eventos.

Utilize Mermaid para diagramas versionáveis.

### Documentação de regras de negócio

Crie um documento contendo apenas regras que possuam finalidade real.

Para cada regra relevante, informe:

- Identificador.
- Objetivo.
- Descrição.
- Condições.
- Resultado esperado.
- Exceções.
- Justificativa comercial.
- Serviço responsável.

Não crie regras comerciais desnecessárias apenas para preencher documentação.

### Documentação de segurança

Crie:

- Threat model.
- Matriz de permissões.
- Estratégia de autenticação.
- Estratégia de criptografia.
- Gestão de segredos.
- Rotação de chaves.
- Isolamento entre tenants.
- Proteção de integrações.
- Plano de resposta a incidentes.

### Documentação de LGPD

Crie:

- Inventário de dados.
- Finalidades.
- Bases legais a serem validadas.
- Fontes.
- Retenção.
- Exclusão.
- Anonimização.
- Direitos dos titulares.
- Avaliação de legítimo interesse quando aplicável.
- Transferências internacionais.
- Suboperadores.
- Procedimentos de incidentes.

### Documentação da IA

Crie:

- Arquitetura do motor de IA.
- Provedores.
- Configurações.
- System prompts.
- Versões.
- Dataset.
- Estratégia de avaliação.
- Critérios de qualidade.
- Segurança.
- Limitações.
- Custos.
- Estratégia de feedback.
- Processo de atualização.
- Processo de rollback.

### Documentação operacional

Crie:

- Guia de deploy.
- Guia de configuração.
- Backup.
- Restauração.
- Runbooks.
- Troubleshooting.
- Recuperação de filas.
- Monitoramento.
- Escalabilidade.
- Procedimentos de rollback.

Documente como o sistema realmente funciona, não apenas como deveria funcionar teoricamente.

---

## 22. AGENTS.md

Crie um arquivo AGENTS.md na raiz do repositório.

Esse arquivo deverá orientar futuras sessões de desenvolvimento por agentes de IA.

Inclua:

- Visão do projeto.
- Stack.
- Arquitetura.
- Convenções de nomenclatura.
- Política de comentários pertinentes.
- Idioma da documentação.
- Padrões de organização.
- Regras de segurança.
- Requisitos LGPD.
- Comandos de desenvolvimento.
- Comandos de testes.
- Comandos de build.
- Restrições de alterações.
- Política de dependências.
- Critérios de aceite.
- Procedimentos de atualização da documentação.

Determine que futuras implementações respeitem a arquitetura existente.

Não permita alterações estruturais sem justificativa e registro das consequências.

---

## 23. Testes e qualidade

Implemente:

- Testes unitários.
- Testes de integração.
- Testes de contrato.
- Testes end-to-end.
- Testes de segurança.
- Testes de isolamento entre tenants.
- Testes de concorrência.
- Testes de idempotência.
- Testes de performance.
- Testes de migrations.
- Testes de acessibilidade.
- Testes de avaliação da IA.

Utilize:

- Vitest ou Jest.
- Supertest ou ferramentas equivalentes.
- Testcontainers.
- React Testing Library.
- Playwright.
- Pytest quando necessário.
- k6.

Configure:

- ESLint.
- Prettier.
- TypeScript strict.
- Verificação de dependências.
- CI automatizada.

Priorize cobertura dos fluxos críticos.

Não persiga percentuais artificiais de cobertura.

Valide especialmente:

- Autenticação.
- Rotação de refresh tokens.
- Revogação.
- Autorização.
- Isolamento entre organizações.
- Deduplicação.
- Mensagens duplicadas.
- Processamento assíncrono.
- Falhas externas.
- Controle de orçamento.
- SSRF.
- Prompt Injection.
- Exclusão de dados.
- Supressão de contatos.
- Recuperação de falhas.

Não desabilite verificações de segurança ou testes para fazer o build passar.

---

## 24. CI/CD e ambientes

Implemente:

- Development.
- Staging.
- Production.

Configure GitHub Actions para:

- Instalação reproduzível de dependências.
- Lint.
- Type checking.
- Build.
- Testes.
- Validação de migrations.
- Análise de segurança.
- Build de imagens Docker.
- Versionamento de artefatos.

Não publique automaticamente em produção sem autorização e configuração explícita.

Não utilize credenciais reais em testes.

Forneça .env.example sem segredos.

Valide variáveis de ambiente na inicialização de cada serviço.

Em produção, falhe de maneira segura quando configurações obrigatórias estiverem ausentes.

---

## 25. Roadmap

### Fase 1 — Fundação

- Analisar o repositório.
- Definir arquitetura.
- Criar ADRs.
- Criar threat model.
- Configurar monorepo.
- Configurar Docker Compose.
- Configurar PostgreSQL.
- Configurar Redis.
- Configurar RabbitMQ.
- Implementar autenticação.
- Implementar isolamento entre organizações.
- Criar estrutura visual inicial.
- Criar documentação inicial.

### Fase 2 — Descoberta funcional

- Integrar pelo menos uma fonte autorizada.
- Pesquisar empresas reais.
- Filtrar por cidade e segmento.
- Normalizar resultados.
- Deduplicar.
- Registrar evidências.
- Implementar jobs assíncronos.
- Implementar tela de resultados.

### Fase 3 — Inteligência digital

- Website Detection Engine.
- Auditoria técnica.
- Integração Gemini.
- Prompts especializados.
- Saídas estruturadas.
- Lead Scoring.
- Avaliações.
- Controle de custos.

### Fase 4 — CRM

- Gerenciamento de leads.
- Pipeline.
- Histórico.
- Contatos.
- Anotações.
- Propostas.
- Indicadores.

### Fase 5 — Automação

- Pesquisas recorrentes.
- Atualização de oportunidades.
- Notificações.
- Agendamentos.
- Monitoramento.
- Controle de orçamento.

### Fase 6 — Produção

- Hardening.
- Testes de segurança.
- Testes de performance.
- Observabilidade.
- Backup.
- Restauração.
- Revisão LGPD.
- Documentação.
- CI/CD.

### Fase 7 — Evolução comercial

- Geração de prévias de websites.
- Propostas avançadas.
- Integrações adicionais.
- Billing.
- Planos SaaS.
- Otimização de modelos.
- Feedback avançado.

Não implemente fases futuras antes de validar o funcionamento dos fluxos fundamentais.

---

## 26. Critérios de aceite do MVP

O MVP será considerado funcional quando for possível:

1. Criar uma conta.
2. Autenticar-se com segurança.
3. Criar uma organização.
4. Pesquisar empresas reais por localização e segmento.
5. Acompanhar pesquisas assíncronas.
6. Visualizar resultados autorizados.
7. Identificar presença digital.
8. Consultar evidências.
9. Gerar diagnóstico estruturado por IA.
10. Consultar pontuação comercial e confiança.
11. Salvar leads.
12. Gerenciar oportunidades.
13. Registrar interações comerciais.
14. Consultar consumo e custos.
15. Solicitar exclusão de dados quando aplicável.
16. Impedir contatos bloqueados.
17. Executar o ambiente com Docker Compose.
18. Executar testes dos fluxos críticos.
19. Compreender a arquitetura pela documentação.
20. Compreender responsabilidades e decisões relevantes diretamente pelo código-fonte.

Caso credenciais externas não estejam disponíveis, implemente a integração real e utilize fixtures claramente identificadas exclusivamente em desenvolvimento e testes.

Não apresente fixtures como empresas reais encontradas.

---

## 27. Regras de execução para o Codex

Não se limite a explicar o projeto.

Implemente os arquivos, componentes, serviços, migrations, configurações e testes.

Antes de cada etapa:

- Analise o código existente.
- Identifique dependências.
- Verifique impactos.
- Defina critérios de aceite.

Após cada etapa:

- Execute o build.
- Execute lint.
- Execute type checking.
- Execute testes.
- Corrija falhas.
- Revise vulnerabilidades.
- Revise gargalos.
- Revise legibilidade.
- Revise comentários.
- Atualize documentação.
- Registre pendências reais.

Não:

- Invente integrações.
- Invente resultados.
- Suprima erros.
- Desabilite segurança.
- Exclua arquivos sem justificativa.
- Execute operações destrutivas sem autorização.
- Utilize credenciais sem configuração explícita.
- Introduza dependências sem avaliar necessidade.
- Implemente regras de negócio inúteis.
- Escreva comentários redundantes.
- Deixe documentação incompatível com o código.

Quando uma decisão for reversível e não bloquear o desenvolvimento, utilize um padrão adequado e documente a escolha.

Solicite esclarecimento somente para decisões críticas, irreversíveis ou dependentes de informações indispensáveis.

Crie e mantenha:

docs/IMPLEMENTATION_STATUS.md

Esse documento deverá conter:

- Funcionalidades concluídas.
- Funcionalidades em desenvolvimento.
- Pendências.
- Decisões arquiteturais.
- Limitações.
- Bloqueios externos.
- Resultados de testes.
- Riscos técnicos.
- Próximas etapas.

---

## 28. Revisão de engenharia obrigatória

Antes de considerar uma funcionalidade concluída, responda tecnicamente:

- A funcionalidade resolve uma necessidade real?
- Existe uma solução mais simples?
- A implementação é compreensível?
- Há responsabilidades misturadas?
- Há dependências desnecessárias?
- Existe risco de gargalo?
- Existe risco de vazamento?
- A implementação respeita a LGPD?
- O isolamento entre organizações está garantido?
- O tratamento de erros está adequado?
- Existem testes relevantes?
- Os comentários explicam decisões importantes?
- A documentação está atualizada?
- A funcionalidade pode ser mantida por outro desenvolvedor?
- O comportamento permanece correto em caso de falhas externas?

Corrija problemas identificados antes de concluir.

---

## 29. Objetivo final

Entregue uma plataforma capaz de descobrir empresas reais, identificar oportunidades digitais, qualificar potenciais clientes, recomendar soluções e organizar negociações.

O sistema deverá ser:

- Seguro.
- Escalável.
- Performático.
- Auditável.
- Explicável.
- Modular.
- Financeiramente sustentável.
- Visualmente profissional.
- Fácil de manter.
- Bem documentado.
- Preparado para evolução.

Não priorize quantidade de código ou funcionalidades em detrimento da qualidade.

O projeto precisa ser compreendido e mantido por desenvolvedores humanos.

O código deverá ser legível por si só, complementado por comentários pertinentes que expliquem decisões importantes, nunca por comentários que simplesmente traduzam instruções de programação.

Inicie agora pela análise do repositório, planejamento arquitetural e implementação incremental da primeira fase.