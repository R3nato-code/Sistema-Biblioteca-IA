# Segurança e RLS

## Modelo de acesso

- **RLS habilitada em todas as tabelas de `public`.** Não há policies de
  escrita para `anon`/`authenticated`; toda escrita ocorre por RPCs
  `SECURITY DEFINER` com validação de sessão/perfil.
- **Privilégios mínimos**: após a criação dos objetos, foi executado
  `REVOKE ALL` de `PUBLIC`, `anon` e `authenticated` em tabelas, sequence e
  funções de `public`, com `GRANT` apenas do necessário:
  - `anon`/`authenticated`: leitura pública de livros ativos e feriados;
    execução do catálogo e disponibilidade; RPCs de operação para
    `authenticated`.
  - `service_role`: rotinas administrativas, fila de e-mail, sincronização de
    feriados, exclusão de conta e consultas usadas pelas Edge Functions.
  - Helpers do schema `private`: `USAGE` para roles necessárias às policies e
    execução apenas pelas funções/policies internas.
- Todas as funções `SECURITY DEFINER` usam `set search_path = ''` e nomes
  totalmente qualificados.
- O schema `private` não é exposto pela API.

## Políticas de leitura (resumo)

| Tabela | Quem lê |
| --- | --- |
| `perfis` | O próprio usuário e gestores/administradores. |
| `livros` | Público: apenas ativos. Gestão: todos. |
| `exemplares` | Gestão; usuário pode ler exemplares/livros vinculados aos próprios empréstimos (necessário aos embeds do front). |
| `emprestimos` | O próprio usuário e gestão. |
| `historico_emprestimos` | Vinculado ao empréstimo que o usuário pode ver, ou gestão. |
| `feriados` | Público (calendário de funcionamento). |
| `notificacoes` | Apenas o destinatário (`usuario_id = auth.uid()`). |
| `convites_gestores` | Apenas administrador principal. |
| `historico_acoes` | Gestão (auditoria administrativa). |

## Históricos e auditoria

- Triggers em `historico_emprestimos` e `historico_acoes` rejeitam qualquer
  `UPDATE` ou `DELETE` (SQLSTATE `42501`), preservando a linha do tempo.
- Ações administrativas registradas: criação/edição/ativação de livros,
  cadastro/desativação/reativação de exemplares, desativação por dano,
  alteração de função, bloqueio/desbloqueio, convites, fechamentos
  excepcionais e exclusão de conta.

## Bloqueio de usuário

- `perfis.bloqueado = true` impede novas solicitações de empréstimo
  (`solicitar_emprestimo`), incluindo enquanto houver atraso.
- O usuário bloqueado continua autenticando e consultando conta/histórico
  (decisão registrada em `docs/frontend.md` e requisitos 3.5).
- Apenas gestor/administrador principal bloqueia; ninguém pode bloquear a si
  mesmo.
- O bloqueio não apaga dados nem encerra sessões.

## Exclusão de conta (anonimização)

- Edge Function `excluir-conta` valida o JWT, chama
  `public.concluir_exclusao_conta(auth.uid())` com service role e finaliza a
  anonimização no Auth (e-mail determinístico
  `usuario-excluido-<uuid>@excluido.invalid`, `user_metadata` vazio e
  `ban_duration` longo).
- A RPC recusa exclusão com operação ativa; anonimiza o perfil, limpa telefone,
  rebaixa para `usuario`, bloqueia, remove o nome antigo de notificações de
  terceiros, apaga sessões/refresh tokens e registra auditoria.
- Históricos de empréstimos e ações administrativas são preservados (com
  referência ao perfil anonimizado).

## Edge Functions

| Função | `verify_jwt` | Autorização |
| --- | --- | --- |
| `assistente-ia` | `true` | JWT do usuário + `auth.getUser()`; perfil carregado no servidor. Ferramentas de gestão só são expostas/executadas para `gestor`/`administrador_principal`. |
| `excluir-conta` | `true` | JWT do usuário + `auth.getUser()`; opera somente sobre o próprio `auth.uid()`. |
| `notificacoes` | `false` | Exige secret key do projeto (`apikey`/`Authorization` comparada em tempo constante) ou `x-cron-secret` igual a `CRON_SECRET`. |
| `atualizar-feriados` | `false` | Aceita chamada de serviço/cron com segredo, ou JWT de usuário gestor/administrador. |

- CORS responde a `OPTIONS` e permite os headers usados pelo front
  (`authorization`, `apikey`, `content-type`, `x-client-info`, além de
  `x-cron-secret`).
- Chaves sensíveis (`service_role`/secret key, `GEMINI_API_KEY`,
  `RESEND_API_KEY`, `CRON_SECRET`) ficam somente nas secrets das Edge
  Functions/banco, nunca no front-end.
- A Edge `notificacoes` escapa HTML de título/mensagem/nome antes de montar o
  e-mail e neutraliza CR/LF em assunto/remetente.

## Secrets e configuração pendente

1. **Supabase Vault** (usado pelo `pg_cron` para chamar Edge Functions):
   cadastrar os secrets `project_url` (URL do projeto), `secret_key`
   (secret key do projeto) e, opcionalmente, `cron_secret`. Sem eles, as
   chamadas agendadas às Edge Functions são ignoradas com aviso.
2. **Edge Functions**: configurar `GEMINI_API_KEY` (e opcionalmente
   `GEMINI_MODEL`), `RESEND_API_KEY` e `EMAIL_FROM`. `CRON_SECRET` é opcional
   se o cron autenticar com a secret key do projeto.
3. **Supabase Auth**: habilitar *Leaked Password Protection* no painel do
   projeto (alerta do advisor ainda ativo) e revisar URLs de redirecionamento
   para produção.
4. **Documentação do contrato**: `docs/frontend.md` foi atualizado para
   refletir que `definir_bloqueio_usuario` é permitido a gestor e
   administrador principal, conforme requisitos 3.5.
