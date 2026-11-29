# ADR 0030 — Inspeção leve de websites informados

## Contexto

Empresas importadas podem trazer um website declarado, mas a aplicação ainda não observa sua disponibilidade. O prompt separa inteligência digital de descoberta. Não há autorização para buscas amplas nem credenciais de provedor de pesquisa ou IA.

## Decisão

Criar um serviço NestJS/Fastify de inteligência digital sem banco nesta etapa. Um membro da organização solicita explicitamente a inspeção de um site informado, confirmando uma única requisição leve. O serviço consulta apenas a raiz HTTPS, retorna status HTTP e presença de título, descrição, viewport e canonical. O resultado é transitório, sem cache no gateway. Disponibilidade de HTML não confirma associação entre domínio e empresa e não produz pontuação.

## Custo, segurança e limites

- A consulta aceita apenas domínio público HTTPS sem credenciais, porta personalizada ou parâmetros. Resolve DNS, recusa endereços IPv4 não públicos e fixa o IPv4 validado na conexão TLS para bloquear troca de DNS entre validação e conexão. Não usa IPv6 nesta etapa, não segue redirecionamentos nem consulta caminhos arbitrários. A checagem exige vínculo válido com a organização no serviço de identidade.
- O corpo HTML tem limite de 64 KiB e a requisição, 4 segundos; cabeçalhos, 8 KiB. São extraídos somente quatro sinais booleanos; o HTML e seus textos não são persistidos nem retornados. O serviço aceita no máximo 10 requisições por minuto por instância. O gateway mantém seu limite existente. Não há navegador headless, script de terceiros, execução de JavaScript nem teste invasivo.
- O novo processo aumenta memória, imagem e tráfego. Reutiliza versões já presentes das dependências Nest/Fastify; não adiciona provedor pago, banco, fila ou variável secreta. `DIGITAL_INTELLIGENCE_URL` e `DIGITAL_INTELLIGENCE_PORT` configuram serviço e gateway.
- A proteção de orçamento ainda não é distribuída. A consulta DNS pode ser lenta e o serviço não oferece garantia de identidade do domínio, diagnóstico de IA, evidência persistida nem aferição de performance. Uma fonte autorizada e revisão jurídica ainda são necessárias para descoberta automática em produção.
