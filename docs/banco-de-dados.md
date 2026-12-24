# Banco de dados

Este documento descreve a implementação do back-end no Supabase/PostgreSQL do
Sistema-Biblioteca-IA. Todas as alterações de estado passam por RPCs ou Edge
Functions; o front-end não escreve diretamente em tabelas.

## Migrations

As migrations ficam em `supabase/migrations/` e são aplicadas em ordem:

| Arquivo | Conteúdo |
| --- | --- |
| `20261219090000_configuracao_inicial.sql` | Schema `private`, extensões (`pg_trgm`, `pg_cron`, `pg_net`), restrições de criação no schema `public`. |
| `20261219090100_tabelas_base.sql` | Tabelas principais, constraints, FKs `on delete restrict`, checks de coerência. |
| `20261219090200_indices_e_restricoes.sql` | Índices únicos parciais de operação ativa, ISBN único, índices de busca/FK e idempotência de notificações. |
| `20261219090300_funcoes_base_e_prazos.sql` | Helpers privados, cálculo de prazos de retirada/devolução, histórico, auditoria e notificações. |
| `20261219090400_trigger_perfis.sql` | Trigger `on_auth_user_created`, backfill de perfis e imutabilidade dos históricos. |
| `20261219090500_funcoes_catalogo_livros_exemplares.sql` | Catálogo, disponibilidade, gestão de livros e exemplares. |
| `20261219090600_funcoes_emprestimos.sql` | Solicitação, cancelamento, retirada, devolução, expiração, atraso e lembretes. |
| `20261219090700_funcoes_perfil_notificacoes_relatorios_feriados.sql` | Perfil, notificações, relatório, usuários, feriados, convites, fila de e-mail, sincronização e exclusão de conta. |
| `20261219090800_rls_e_privilegios.sql` | RLS das tabelas, revogação de privilégios amplos e grants mínimos. |
| `20261219090900_storage_capas.sql` | Bucket público `capas` e policies de `storage.objects`. |
| `20261219091000_rotinas_automaticas.sql` | Função de chamada às Edge Functions via Vault e jobs do `pg_cron`. |
| `20261219091100_privilegios_service_role_consultas.sql` | Grants de execução de consultas para `service_role` (usadas pelas Edge Functions). |
| `20261219091200_corrige_funcao_usuario.sql` | Ajuste da validação de funções em `alterar_funcao_usuario`. |
| `20261219091300_corrige_marcar_notificacoes_lidas.sql` | Corrige funções de leitura de notificações (tabela não possui `lida_em`). |
| `20261219091400_corrige_exclusao_conta_refresh_tokens.sql` | Corrige exclusão de `auth.refresh_tokens` (`user_id` é `varchar`). |
| `20261219120000_limite_assistente_ia.sql` | Limite de uso do assistente de IA por usuário. |
| `20261223120000_numero_paginas_livros.sql` | Adiciona `livros.numero_paginas` (obrigatório via `salvar_livro`) e o expõe no catálogo e à IA. |

## Tabelas

Todas as tabelas ficam no schema `public` e possuem RLS habilitada.

- **`perfis`**: `id` (= `auth.users.id`), `nome`, `telefone`, `funcao`
  (`usuario | gestor | administrador_principal`), `bloqueado`, `criado_em`,
  `atualizado_em`. Criado automaticamente pelo trigger em `auth.users`.
- **`livros`**: dados bibliográficos, `numero_paginas` (obrigatório no cadastro/edição via
  `salvar_livro`, inteiro de 1 a 20000; anulável apenas para registros legados),
  `descricao`, `imagem_url`, `ativo`, `criado_em`, `atualizado_em`. ISBN único
  (parcial, sem diferenciar maiúsculas/espaços) quando informado.
- **`exemplares`**: `livro_id`, `codigo` único (`EX-000001` via sequence),
  `observacoes`, `ativo`, `criado_em`, `atualizado_em`. `on delete restrict`.
- **`emprestimos`**: `usuario_id`, `exemplar_id`, situação
  (`aguardando_retirada | emprestado | atrasado | devolvido | cancelado`),
  `solicitado_em`, `retirar_ate`, `retirado_em`, `devolver_ate`,
  `devolvido_em`, `cancelado_em`, `motivo_cancelamento`, `atualizado_em`.
  Checks garantem coerência entre situação e datas.
- **`historico_emprestimos`**: linha do tempo imutável por empréstimo
  (`emprestimo_id`, `usuario_id`, `acao`, `responsavel_id`, `detalhes`,
  `criado_em`). `UPDATE`/`DELETE` bloqueados por trigger.
- **`historico_acoes`**: auditoria administrativa imutável (`acao`,
  `entidade`, `entidade_id`, `responsavel_id`, `detalhes`, `criado_em`).
- **`feriados`**: `data`, `nome`, `abrangencia`
  (`nacional | estadual | municipal | excepcional`), `uf`, `municipio`,
  `origem` (`date-holidays | manual`). Unique index considera data, nome,
  abrangência e localidade.
- **`notificacoes`**: dados exibidos no site (`usuario_id`, `tipo`, `titulo`,
  `mensagem`, `referencia_id`, `referencia_tipo`, `lida`, `criado_em`) e
  colunas da fila de e-mail (`enviar_email`, `email_status`,
  `email_tentativas`, `email_tentado_em`, `email_enviado_em`, `email_erro`).
  Índice único `(usuario_id, tipo, referencia_id)` para eventos idempotentes;
  gestores recebem notificações internas com `enviar_email = false`.
- **`convites_gestores`**: `email`, `criado_por`, `token_hash` (SHA-256),
  `expira_em`, `utilizado_em`, `utilizado_por`. O token em texto puro é
  retornado apenas na criação e nunca armazenado.

### Fuso horário e prazos

- Todas as marcações temporais usam `TIMESTAMPTZ`, com regras de negócio no
  fuso `America/Sao_Paulo`.
- **Retirada**: 2 dias úteis a partir da solicitação, considerando sábados,
  domingos, feriados e fechamentos excepcionais. Se a solicitação ocorrer em
  dia útil antes das 17h, o dia atual conta como primeiro dia útil; limites
  sempre às 17h de São Paulo.
- **Devolução**: data da retirada + 6 dias corridos; se cair em dia não útil,
  prorroga para o próximo dia útil. O limite é às 17h do dia `devolver_ate`.
- O empréstimo só passa a `atrasado` após as 17h do dia `devolver_ate`.

## RPCs públicas

Assinaturas consumidas pelo front-end (`docs/frontend.md`):

- Catálogo: `consultar_catalogo(p_busca, p_categoria, p_pagina, p_tamanho)`,
  `listar_exemplares_disponiveis(p_livro_id)`.
- Empréstimos: `solicitar_emprestimo(p_exemplar_id)`,
  `cancelar_solicitacao(p_emprestimo_id)`,
  `confirmar_retirada(p_emprestimo_id)`,
  `registrar_devolucao(p_emprestimo_id, p_exemplar_danificado, p_observacao)`.
- Perfil/notificações: `atualizar_meu_perfil(p_nome, p_telefone)`,
  `marcar_notificacao_lida(p_notificacao_id)`,
  `marcar_todas_notificacoes_lidas()`.
- Gestão: `salvar_livro(p_livro_id, p_dados)`,
  `definir_ativo_livro(p_livro_id, p_ativo)`,
  `cadastrar_exemplares(p_livro_id, p_quantidade, p_observacoes)`,
  `definir_ativo_exemplar(p_exemplar_id, p_ativo, p_observacao)`,
  `relatorio_geral()`, `alterar_funcao_usuario(p_usuario_id, p_funcao)`,
  `definir_bloqueio_usuario(p_usuario_id, p_bloqueado)`.
- Administração/automação: `cadastrar_fechamento_excepcional`,
  `remover_fechamento_excepcional`, `criar_convite_gestor`,
  `conceder_acesso_gestor`, `expirar_solicitacoes`,
  `identificar_emprestimos_atrasados`, `gerar_lembretes_devolucao`,
  `reivindicar_notificacoes_email`, `registrar_resultado_email`,
  `sincronizar_feriados`, `concluir_exclusao_conta`,
  `calcular_prazo_retirada`, `calcular_prazo_devolucao`.

## Regras garantidas no servidor

- Índices únicos parciais impedem mais de uma operação ativa por usuário e por
  exemplar, mesmo sob concorrência; as RPCs usam bloqueios (`for update`/`for
  share`) para evitar corridas com desativação de livro/exemplar.
- Livro ou exemplar com operação ativa não pode ser desativado. Exemplar
  danificado na devolução exige observação (mínimo 3 caracteres), é desativado
  e recebe o registro na observação; a reativação preserva as observações.
- Toda transição de empréstimo gera histórico imutável e notificação.
- Ações administrativas relevantes geram auditoria em `historico_acoes`.
- A exclusão de conta exige ausência de operação ativa, anonimiza o perfil
  (`nome = 'Usuário excluído'`, telefone nulo, função `usuario`, bloqueado),
  remove o nome antigo de notificações de terceiros, exclui sessões/refresh
  tokens e preserva históricos. O e-mail no Auth é anonimizado pela Edge
  Function `excluir-conta`.

## Storage

- Bucket público `capas`, limite de 5 MB, tipos `image/jpeg`, `image/png` e
  `image/webp`.
- Leitura pública; upload/atualização/remoção apenas para `gestor` ou
  `administrador_principal`.
- O front envia o caminho `capas/<uuid>.<ext>` dentro do bucket e salva a URL
  pública em `livros.imagem_url` via `salvar_livro`.

## Primeiro administrador principal

O trigger cria todo novo usuário como `usuario`. A promoção inicial do
administrador principal é manual (feita por operador com acesso ao banco/SQL
editor), por exemplo:

```sql
update public.perfis
set funcao = 'administrador_principal'
where id = '<uuid-do-usuario>';
```

## Decisões e suposições

- `perfis.bloqueado` foi adicionado conforme lacuna documentada em
  `docs/frontend.md` (requisitos 3.5). O bloqueio impede novas solicitações,
  mas mantém acesso à conta/histórico.
- `definir_bloqueio_usuario` permite `gestor` e `administrador_principal`
  (requisitos 3.5 e tela `UsuariosAdmin`); apenas o administrador principal
  altera funções (`alterar_funcao_usuario`).
- `criar_convite_gestor` recusa e-mail que já possua conta; nesse caso o
  administrador principal deve usar `alterar_funcao_usuario`. O convite é
  destinado ao fluxo de cadastro de um novo gestor e deve ser validado por
  `conceder_acesso_gestor` após a criação da conta.
- A estratégia de anonimização preserva históricos e auditoria; recomenda-se
  validação jurídica/LGPD antes da produção.
