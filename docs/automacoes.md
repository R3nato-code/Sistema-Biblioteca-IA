# Automações

## Jobs do pg_cron

Criados na migration `20261219091000_rotinas_automaticas.sql` (horários em
UTC; São Paulo é UTC-3):

| Job | Expressão UTC | Horário em São Paulo | Ação |
| --- | --- | --- | --- |
| `biblioteca_expirar_solicitacoes` | `*/5 * * * *` | a cada 5 min | `public.expirar_solicitacoes()` — cancela solicitações cujo prazo de retirada (17h) passou, libera exemplar, registra histórico e notifica. |
| `biblioteca_identificar_atrasados` | `*/5 * * * *` | a cada 5 min | `public.identificar_emprestimos_atrasados()` — muda `emprestado` para `atrasado` após 17h do dia `devolver_ate`, notifica e bloqueia novas solicitações. |
| `biblioteca_gerar_lembretes` | `0 11 * * *` | 08:00 | `public.gerar_lembretes_devolucao()` — lembrete 1 dia antes e no dia do vencimento (idempotente). |
| `biblioteca_enviar_emails` | `*/5 * * * *` | a cada 5 min | `private.chamar_edge_function('notificacoes')` — processa fila de e-mails. |
| `biblioteca_atualizar_feriados` | `15 4 * * *` | 01:15 | `private.chamar_edge_function('atualizar-feriados')` — sincroniza feriados oficiais. |

Os jobs de banco usam funções `SECURITY DEFINER` com `search_path = ''` e
`FOR UPDATE SKIP LOCKED`, evitando processamento duplicado em execuções
concorrentes.
