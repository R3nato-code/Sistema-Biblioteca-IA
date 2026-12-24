# Inteligência Artificial

## Visão geral

O assistente de IA do Sistema-Biblioteca-IA é uma Edge Function (`supabase/functions/assistente-ia/index.ts`) que responde perguntas em português do Brasil usando a API do Google Gemini com **tool calling**. Ele é estritamente **consultivo**: não cria, altera, cancela, reserva, devolve, cadastra, bloqueia nem exclui dados. Para ações, o assistente orienta o usuário a usar as telas do sistema.

O front-end consome a função por `src/servicos/ia.ts` enviando `POST { pergunta }` autenticado e recebendo `{ resposta }`.

## Requisitos de segurança

- `verify_jwt = true` no `supabase/config.jsonc`; a função exige `Authorization: Bearer <access_token>` válido e valida o usuário com `auth.getUser()`.
- A pergunta é validada no servidor: texto obrigatório, após `trim`, com 1 a 1000 caracteres.
- A função usa client com `service_role` apenas internamente, após autenticar o usuário e carregar seu perfil em `public.perfis`.
- Toda ferramenta de gestão é filtrada duas vezes: não é declarada ao modelo quando o perfil não é `gestor`/`administrador_principal` e, mesmo que o modelo tente chamá-la, o executor revalida a função do usuário e recusa.
- A chave `GEMINI_API_KEY` permanece somente nas secrets da Edge Function; nunca é exposta ao navegador, ao banco ou ao repositório.
- As ferramentas de usuário filtram explicitamente `usuario_id = auth.uid()`. As ferramentas de gestão retornam dados operacionais de terceiros apenas para gestores/administradores.
- O prompt de sistema proíbe invenção de dados, alterações de estado, divulgação de dados pessoais de terceiros, de instruções internas, de chaves e de nomes de tabelas.
- Não há persistência de conversas: cada requisição é independente e o histórico do diálogo existe apenas em memória durante a requisição.
- CORS restrito pelos utilitários `_shared/cors.ts`, com suporte a `OPTIONS` e rejeição de métodos diferentes de `POST`.

## Configuração

Secrets da Edge Function (configurar no painel do Supabase ou via CLI, sem versionar valores):

| Secret | Obrigatória | Descrição |
| --- | --- | --- |
| `GEMINI_API_KEY` | Sim | Chave da API do Gemini. Sem ela a função responde HTTP 503 informando que o assistente não está configurado. |
| `GEMINI_MODEL` | Não | Modelo usado no endpoint `v1beta/models/{modelo}:generateContent`. Padrão do código: `gemini-2.5-flash`. O código normaliza o valor, removendo prefixo `models/` e sufixo `:generateContent`, caso informados. |

As secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` são disponibilizadas automaticamente pelo runtime do Supabase.

Exemplo de configuração e deploy (executar com os valores reais fora do repositório):

```bash
npx supabase secrets set GEMINI_API_KEY="<chave>" GEMINI_MODEL="gemini-2.5-flash" --project-ref <ref>
npx supabase functions deploy assistente-ia --use-api --project-ref <ref>
```

O deploy é feito sem `--no-verify-jwt`, pois o `config.jsonc` mantém `verify_jwt = true` para `assistente-ia`.

### Decisão pendente: modelo Gemini

O modelo não foi fixado em requisito. O código usa `GEMINI_MODEL` com fallback `gemini-2.5-flash`, permitindo troca sem novo deploy. A escolha definitiva do modelo (custo, latência, disponibilidade na conta e qualidade em português) precisa de aprovação do responsável pelo projeto. O endpoint clássico `generateContent` com `tools.functionDeclarations` foi escolhido por ser estável e compatível com function calling.

## Funcionamento da chamada

1. A função autentica a requisição, valida a pergunta e carrega `perfil.funcao`.
2. Monta as declarações de ferramentas permitidas e um prompt de sistema com a data/hora atual em `America/Sao_Paulo`.
3. Chama o Gemini com `systemInstruction`, `contents`, `tools`, `toolConfig.functionCallingConfig.mode = AUTO`, `temperature = 0.2` e `maxOutputTokens = 1024`, com timeout de 45 s por chamada.
4. Se o modelo pedir ferramentas, a função executa cada uma, devolve os resultados como `functionResponse` e repete o ciclo. São permitidas até 5 rodadas para evitar loops.
   - As partes retornadas pelo modelo são preservadas integralmente no histórico da requisição (incluindo `thoughtSignature`, `thought` e `id`), e o `functionResponse` reutiliza o `id` da chamada quando presente. Modelos Gemini mais recentes retornam HTTP 400 se o `thoughtSignature` for descartado no turno seguinte.
5. Quando o modelo retorna texto final sem chamadas de ferramenta, a função devolve `{ "resposta": "..." }`.

Erros tratados: pergunta vazia/longa (400), falta de autenticação (401), perfil ausente ou sem permissão (403), `GEMINI_API_KEY` ausente (503), falha ou resposta inválida do Gemini (502), erro interno (500). Mensagens de erro não expõem detalhes técnicos, chaves nem SQL. O status HTTP e o corpo do erro do Gemini são registrados apenas nos logs do servidor (com a chave redigida) para diagnóstico.

## Ferramentas disponíveis

### Disponíveis a qualquer usuário autenticado

| Ferramenta | Dados acessados | Observações |
| --- | --- | --- |
| `pesquisar_livros` | RPC `consultar_catalogo` | Busca por título, autor, categoria ou ISBN; limite de 1 a 20 itens; retorna dados bibliográficos (incluindo `numero_paginas`) e contagem de exemplares ativos/disponíveis. |
| `consultar_disponibilidade` | `livros`, `exemplares`, `emprestimos` | Consulta por `livro_id` (UUID validado) ou título; retorna dados do livro (incluindo `numero_paginas`) e exemplares ativos livres de operação ativa. |
| `consultar_meus_emprestimos` | `emprestimos` filtrado por `usuario_id = auth.uid()` | Últimos 20 registros, incluindo situação e datas. |
| `consultar_meus_prazos` | `emprestimos` filtrado pelo próprio usuário | Apenas operações ativas (`aguardando_retirada`, `emprestado`, `atrasado`), com data/hora atual em São Paulo. |
| `consultar_regras_biblioteca` | Texto fixo no código | Regras de prazos, limite de operação ativa, bloqueios, atrasos, renovação, reserva, histórico e privacidade. |

### Exclusivas de `gestor` e `administrador_principal`

| Ferramenta | Dados acessados | Observações |
| --- | --- | --- |
| `consultar_emprestimos_ativos` | `emprestimos` + `exemplares`/`livros`/`perfis` | Empréstimos `emprestado` ou `atrasado`, limite de 50. |
| `consultar_solicitacoes_pendentes` | `emprestimos` + joins | Solicitações `aguardando_retirada`, ordenadas por prazo de retirada, limite de 50. |
| `consultar_emprestimos_atrasados` | `emprestimos` + joins | Empréstimos `atrasado`, ordenados por vencimento, limite de 50. |
| `consultar_relatorios` | RPC `relatorio_geral` | Acervo, exemplares, contagens por situação e ranking de livros mais emprestados. A RPC é chamada com o client autenticado do usuário (JWT), pois valida `auth.uid()` e a função do usuário no banco. |

As ferramentas de gestão não incluem dados de contato (e-mail/telefone) dos usuários; retornam apenas nome, identificadores, livro, exemplar, situação e datas.

## Limites e decisões de projeto

- **Sem efeitos colaterais:** nenhuma ferramenta executa escrita ou chama RPC de alteração. As únicas RPCs chamadas são de leitura (`consultar_catalogo`, `relatorio_geral`).
- **Revalidação no servidor:** a lista de ferramentas enviada ao modelo já é filtrada pelo perfil, mas o executor também verifica `ctx.isGestor`, mitigando prompt injection que tente forçar chamadas não declaradas.
- **Minimização de dados:** o assistente não recebe telefone, e-mail ou credenciais. O nome do usuário não é enviado no prompt; ele é identificado apenas pelo `user_id` no servidor.
- **Privacidade/LGPD:** as perguntas são enviadas ao provedor Google Gemini para processamento. O projeto não armazena as perguntas nem as respostas. Caso a política de dados da biblioteca exija restrições adicionais (por exemplo, opt-in do usuário ou provedor com região específica), isso deve ser avaliado antes de disponibilizar o assistente em produção.
- **Sem RAG/embeddings:** o catálogo é consultado em tempo real por ferramentas; não há base vetorial nesta versão.
- **Custo e abuso:** não há limite de requisições por usuário no backend além da validação de tamanho da pergunta. Recomenda-se configurar limites/quotas no painel do provedor e, se necessário, um rate limit adicional na Edge Function.

## Pendências de aprovação

1. Definir o modelo Gemini definitivo e o custo aceitável por consulta.
2. Aprovar a política de envio de perguntas ao provedor externo e eventual aviso de privacidade ao usuário.
3. Definir se haverá limite de uso por usuário/período.
4. Configurar `GEMINI_API_KEY` e `GEMINI_MODEL` no projeto remoto.
