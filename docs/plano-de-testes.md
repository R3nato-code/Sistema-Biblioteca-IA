# Plano de Testes

## Estratégia

O back-end é validado em três camadas:

1. **Suíte SQL integrada** (`supabase/tests/backend_suite.sql`), executada diretamente no PostgreSQL remoto dentro de uma única transação. Ao final, uma exceção controlada com mensagem `SUITE_OK` desfaz tudo; nenhum dado de teste é persistido. A suíte usa UUIDs reservados `a0000000-0000-4000-8000-00000000000x` e simula usuários autenticados com `set_config('request.jwt.claim.sub', ...)` / `request.jwt.claims`.
2. **Testes manuais/de contrato das Edge Functions** via `curl` ou pelo front-end, exigindo secrets configurados (Gemini, Resend, Vault/cron).
3. **Verificações de RLS e privilégios** com clientes `anon`/`authenticated`/`service_role` e com o comando de advisors do Supabase.

Não foi usado pgTAP para a suíte principal porque o ambiente remoto não tinha `pgtap` instalado e a validação transacional com `DO` + exceção final atende ao ciclo atual sem depender de Docker local. O pacote `pgtap 1.3.3` está disponível para instalação caso se deseje migrar os testes para `plan()/is()/throws_ok()`.

## Execução da suíte SQL

Pré-requisito: projeto remoto linkado (`supabase link`) e CLI autenticado; não é necessário Docker.

```bash
npx supabase db query --remote --yes -f supabase/tests/backend_suite.sql
```

Resultado esperado no sucesso: o comando termina com erro contendo `SUITE_OK` (a exceção é intencional para provocar rollback). Se qualquer verificação falhar, a mensagem indica `FALHA <n><letra>: ...` e a transação também é desfeita. O texto `[0 ok] [1 prazos ok] ...` é acumulado em `v_log` para depuração.

Resultado obtido na última execução no remoto: **sucesso em todos os blocos (0 a 10)**.

### Blocos cobertos

| Bloco | Cenários |
| --- | --- |
| 0 | Trigger `on_auth_user_created` cria perfis `usuario`, não bloqueados; promoção a `administrador_principal` e `gestor` para os testes. |
| 1 | Cálculo de prazos com `America/Sao_Paulo`: retirada em dia útil antes/depois das 17h, retirada em sábado, devolução em 7 dias corridos com ajuste para próximo dia útil. |
| 2 | Catálogo, cadastro/edição de livro, ISBN único (case-insensitive), cadastro de exemplares com código sequencial, fechamento excepcional afetando prazo de retirada e sua remoção restaurando o cálculo, retorno de `consultar_catalogo`. |
| 3 | Privilégios (usuário comum não cadastra livro etc.), solicitação de empréstimo, exemplar reservado, uma operação ativa por usuário e por exemplar, cancelamento pelo dono, bloqueio de cancelamento por terceiro. |
| 4 | Confirmação de retirada por gestor, cálculo de `devolver_ate`, bloqueio de desativação de livro/exemplar com operação ativa, devolução danificada com observação obrigatória, desativação do exemplar e preservação de observações/histórico. |
| 5 | Bloqueio de usuário impedindo nova solicitação, desbloqueio, expiração de solicitação vencida e liberação do exemplar. |
| 6 | Identificação de atraso após 17h do vencimento, bloqueio de nova solicitação para usuário com atraso, registro de devolução de atrasado. |
| 7 | Lembretes idempotentes (um dia antes e no dia), fila de e-mail: claim com `SKIP LOCKED`, incremento de tentativas, marcação de enviado/erro/falhou, ausência de e-mail para gestor (`enviar_email=false`). |
| 8 | Atualização de perfil, notificações lidas/todas lidas, `relatorio_geral`, alteração de função (admin principal, proteção do último admin), bloqueio por gestor/admin, convite de gestor (criação, uso único, expiração/pertence ao e-mail) e RLS de convites. |
| 9 | Privilégios de execução/tabelas, RLS de catálogo público, empréstimos/histórico/notificações, isolamento entre usuários, imutabilidade de `historico_emprestimos` e `historico_acoes` (UPDATE/DELETE bloqueados). |
| 10 | `concluir_exclusao_conta`: recusa com operação ativa; com conta regular anonimiza perfil, remove sessões/refresh tokens, preserva empréstimos/histórico, audita e substitui o nome em notificações de terceiros. |

## Matriz de rastreabilidade

| Regra de negócio | Onde é garantida | Teste |
| --- | --- | --- |
| 1 operação ativa por usuário | Índice único parcial + `solicitar_emprestimo` | Blocos 3 e 5 |
| 1 operação ativa por exemplar | Índice único parcial + lock + verificação | Blocos 3 e 4 |
| Exemplar reservado ao solicitar | `emprestimos.situacao = aguardando_retirada` + índice | Blocos 3 e 4 |
| Prazo de retirada (2 dias úteis, 17h) | `calcular_prazo_retirada` + `expirar_solicitacoes` | Blocos 1, 2 e 5 |
| Prazo de devolução (7 dias corridos, ajuste dia útil) | `calcular_prazo_devolucao` + `confirmar_retirada` | Blocos 1 e 4 |
| Atraso após 17h do vencimento | `identificar_emprestimos_atrasados` | Bloco 6 |
| Bloqueio de usuário/atraso | `solicitar_emprestimo` + `definir_bloqueio_usuario` | Blocos 5 e 6 |
| Livro desativado/exemplar inativo não empresta | `solicitar_emprestimo`, `definir_ativo_livro`, `definir_ativo_exemplar` | Blocos 2, 3 e 4 |
| Livro com operação ativa não desativa | `definir_ativo_livro`, `definir_ativo_exemplar` | Bloco 4 |
| Devolução danificada desativa exemplar | `registrar_devolucao` | Bloco 4 |
| Histórico imutável | Triggers de imutabilidade | Bloco 9 |
| Auditoria administrativa | `registrar_acao_administrativa` nas RPCs | Blocos 2, 4, 6, 8 e 10 |
| Notificações site + e-mail (gestor só interno) | `criar_notificacao`, `notificar_gestores`, fila de e-mail | Blocos 3, 5, 6, 7 e 8 |
| RLS e privilégios mínimos | Migration `20261219090800_rls_e_privilegios.sql` + grants | Bloco 9 |
| Exclusão/anonimização de conta | `concluir_exclusao_conta` + Edge `excluir-conta` | Bloco 10 + manual |
| IA consultiva e restrita ao perfil | Edge `assistente-ia` (tools + revalidação) | Manual |
| Sincronização de feriados | Edge `atualizar-feriados` + `sincronizar_feriados` | Manual |

## Testes das Edge Functions

### `assistente-ia` (`verify_jwt=true`)

- Sem `Authorization` ou token inválido → HTTP 401.
- `pergunta` vazia ou acima de 1000 caracteres → HTTP 400.
- Usuário comum perguntando sobre empréstimos de terceiros/relatórios: modelo não recebe ferramentas de gestão e o executor recusa chamadas indevidas; resposta não deve vazar dados.
- Gestor perguntando "quais empréstimos estão atrasados?" → usa `consultar_emprestimos_atrasados` e responde com dados reais.
- Pergunta pedindo para "reservar o livro X" → assistente recusa executar e orienta usar a tela.
- Sem `GEMINI_API_KEY` → HTTP 503 com mensagem de configuração.
- Verificar que a resposta é JSON `{ resposta }` (ou `{ erro }`) e que erros do Gemini não expõem chave/detalhes internos.

### `excluir-conta` (`verify_jwt=true`)

- Sem token → 401.
- Usuário com solicitação aguardando retirada ou empréstimo ativo → recusa (não anonimiza).
- Usuário sem operação ativa → anonimiza perfil, altera e-mail na Auth Admin API para endereço anonimizado, limpa `user_metadata`, aplica banimento longo, remove sessões; resposta `{ ok: true, sucesso: true }`; login deixa de funcionar; histórico de empréstimos permanece.
- Reexecução idempotente não deve corromper dados nem duplicar auditoria.

### `atualizar-feriados` (`verify_jwt=false`, validação própria)

- Sem `apikey`/`Authorization` válidos e sem JWT de gestor/admin → 401/403.
- Com JWT de usuário comum → 403.
- Com JWT de gestor/admin ou chamada do cron com `CRON_SECRET`/service key → sincroniza feriados nacionais e estaduais do PR para o ano atual e vizinhos, sem apagar feriados manuais/excepcionais nem feriados de origem `date-holidays` válidos de outros anos.
- Observação: `date-holidays` v3 não possui município de Ponta Grossa; feriados municipais devem ser cadastrados como fechamento excepcional manual.

### `notificacoes` (`verify_jwt=false`, validação própria)

- Sem secret válido → 401/403.
- Chamada autenticada do cron/gestor processa fila: `reivindicar_notificacoes_email` → envio via Resend (`RESEND_API_KEY`, `EMAIL_FROM`) → `registrar_resultado_email`.
- Sem `RESEND_API_KEY`/`EMAIL_FROM` deve falhar de forma controlada e registrar erro na fila (sem marcar como enviado).
- Verificar escape de HTML no corpo do e-mail e que gestor não recebe e-mail (`enviar_email=false`).
- Após 5 falhas a notificação fica `falhou` e não é mais reivindicada.

## Testes de RLS com clientes reais

Além da suíte SQL (que testa em contexto de role/perfil), validar com `supabase-js` usando a chave pública (`sb_publishable_...`/anon):

- `anon`: lê apenas livros ativos e feriados; não lê exemplares, empréstimos, perfis, convites, notificações ou históricos; não executa RPCs administrativas.
- `authenticated`: lê o próprio perfil, próprios empréstimos/notificações e histórico permitido; não lê dados de outros usuários; não escreve diretamente em nenhuma tabela (escrita somente via RPC/Edge).
- `gestor`: lê dados operacionais e cadastro; não consegue alterar funções nem criar/consumir convites (restritos a `administrador_principal`).
- Upload em `storage.objects` no bucket `capas`: público para leitura; escrita apenas gestor/admin.
- Confirmar que `service_role` não é usado no front-end.

## Testes de telas (E2E manual sugerido)

1. Cadastro/login com confirmação de e-mail e recuperação de senha usando redirects `/auth/callback` e `/redefinir-senha`.
2. Catálogo: busca, filtro por categoria, paginação, detalhe do livro e exemplares disponíveis.
3. Solicitação: reserva do exemplar, prazo exibido, cancelamento, bloqueio de segunda solicitação.
4. Gestão: confirmar retirada, registrar devolução normal e danificada, validar desativação bloqueada com operação ativa, cadastro/edição de livro e exemplares, upload de capa.
5. Notificações: contador, marcar lida, marcar todas, gestor sem e-mail.
6. Administração: alterar função, bloqueio/desbloqueio, convite de gestor e aceite, relatório geral.
7. Exclusão de conta pelo Perfil e verificação de que o login não funciona mais.

## Verificações operacionais

- `npx supabase db advisors --remote` — revisar avisos. Os avisos conhecidos e aceitos são: funções `SECURITY DEFINER` em `public`/`authenticated` com validação interna de perfil, `leaked password protection` desabilitado (decisão de configuração de Auth a aprovar) e múltiplas policies permissivas em `livros` (política pública + gestão).
- Verificar os 5 jobs em `cron.job` e execuções em `cron.job_run_details`.
- Com secrets Vault configurados, validar execução de `private.chamar_edge_function` e ausência de erros em `net._http_response`.

## Pendências de testes dependentes de configuração

- Testes de integração do Gemini com `GEMINI_API_KEY` real.
- Testes de envio real de e-mail com `RESEND_API_KEY` e domínio remetente verificado (`EMAIL_FROM`).
- Testes dos jobs que chamam Edge Functions após cadastrar `project_url` e `secret_key`/service role no Vault.
- Testes de RLS com clientes `anon`/`authenticated` em build do front-end.
- Definir se será adicionada proteção contra senhas vazadas (`auth.password_hibp_enabled`/equivalente) e limites de rate da Auth/IA.
