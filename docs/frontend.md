# Front-end — Contrato de integração com o Supabase

Este documento descreve **exatamente** o que o front-end (`src/`) espera do back-end
(`supabase/`), conforme a Regra de Ouro de `docs/arquitetura.md`: toda alteração de estado
no banco ocorre via RPC ou Edge Function. O front nunca escreve diretamente em tabelas
nem expõe chaves sensíveis.

## 1. Configuração

- Variáveis públicas de build (Vite): `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
  Ver `.env.example`. `service_role`, chaves do Gemini e demais segredos ficam apenas no
  servidor (Edge Functions / secrets do Supabase).
- Autenticação: Supabase Auth com `flowType: 'pkce'`, e-mail/senha e Google OAuth.
  - URLs de redirecionamento a cadastrar no Supabase Auth:
    `http://localhost:3000/auth/callback` (dev) e `<URL_RENDER>/auth/callback` (produção);
    além de `<origem>/redefinir-senha` para recuperação de senha.
- Fuso: todas as datas exibidas usam `Intl` com `America/Sao_Paulo`. O banco deve
  armazenar/retornar `TIMESTAMPTZ` (ISO 8601).
- Storage: bucket público `capas`, com upload permitido apenas a `gestor` e
  `administrador_principal` (caminho `capas/<uuid>.<ext>`). A URL pública é salva em
  `livros.imagem_url`.

## 2. Rotas do front-end

| Rota | Acesso | Observação |
| --- | --- | --- |
| `/`, `/livro/:id` | público | catálogo e detalhe do livro |
| `/login`, `/cadastro`, `/recuperar-senha`, `/redefinir-senha`, `/auth/callback` | público | autenticação |
| `/minha-area`, `/notificacoes`, `/perfil`, `/assistente` | autenticado | dados do próprio usuário |
| `/admin`, `/admin/livros`, `/admin/exemplares`, `/admin/emprestimos`, `/admin/relatorios` | `gestor` ou `administrador_principal` | gestão |
| `/admin/usuarios` | `gestor` ou `administrador_principal` | gestor bloqueia/desbloqueia; administrador principal também altera funções |

A proteção no front é apenas de navegação/UX. A autoridade real é RLS + RPCs + Edge Functions.

## 3. Leitura direta de tabelas (somente `SELECT`, sujeito a RLS)

Colunas e relações consumidas pelo front:

- **`livros`**: `id, titulo, autor, isbn, editora, ano_publicacao, numero_paginas,
  categoria, descricao, imagem_url, ativo, criado_em, atualizado_em`.
  - Leitura pública (anon/authenticated): apenas livros `ativo = true` no catálogo;
    gestores leem todos.
- **`perfis`**: `id (= auth.users.id), nome, telefone, funcao, bloqueado, criado_em,
  atualizado_em`.
  - `bloqueado` é **opcional** no front (`bloqueado?: boolean`); ver seção 7 (lacuna).
  - O usuário lê o próprio perfil; gestores/administrador principal leem todos.
- **`exemplares`**: `id, livro_id, codigo, observacoes, ativo, criado_em`, com embed
  `livros (id, titulo, autor, categoria, imagem_url)`.
  - Leitura de gestão para gestores/admin; o catálogo não lê exemplares diretamente.
- **`emprestimos`**: `id, usuario_id, exemplar_id, situacao, solicitado_em, retirar_ate,
  retirado_em, devolver_ate, devolvido_em, cancelado_em, motivo_cancelamento, criado_em,
  atualizado_em`, com embeds `exemplares (..., livros (...))` e `perfis (id, nome, funcao)`.
  - Usuário lê apenas os próprios registros; gestores leem todos.
  - `situacao` ∈ `aguardando_retirada | emprestado | atrasado | devolvido | cancelado`.
- **`notificacoes`**: `id, usuario_id, tipo, titulo, mensagem, referencia_id,
  referencia_tipo, lida, criado_em`. Usuário lê apenas as destinadas a si.

O front **não** executa `INSERT`/`UPDATE`/`DELETE` em tabelas.

## 4. RPCs esperadas

Todas devem validar permissão e regras de negócio no servidor (idealmente
`SECURITY DEFINER` com `search_path` fixo, ou funções expostas com grants mínimos).
Nomes de parâmetros são **exatamente** os enviados pelo front (`supabase.rpc(nome, args)`).

### 4.1 Catálogo (público)

```sql
consultar_catalogo(p_busca text, p_categoria text, p_pagina int, p_tamanho int)
```

- Retorno (JSON objeto): `{ "itens": [...], "total": number, "categorias": string[] }`.
  O front também aceita `data` como array puro (fallback), ou os campos `livros`,
  `total_registros`, `disponiveis`, `total_exemplares`, `quantidade_total`.
- Cada item: `id, titulo, autor, isbn, editora, ano_publicacao, numero_paginas, categoria,
  descricao, imagem_url, exemplares_disponiveis, exemplares_total, ativo`.
- Deve considerar somente livros ativos, paginados (`p_pagina` ≥ 1, `p_tamanho` 1–48),
  busca case-insensitive em título/autor/categoria (e ISBN, se desejado), filtro por
  categoria exata. `categorias` deve trazer as categorias distintas disponíveis.
- `GRANT EXECUTE` para `anon` e `authenticated`.

```sql
listar_exemplares_disponiveis(p_livro_id uuid)
-- retorno: [{ id, codigo, observacoes }]
```

- Considera livro ativo, exemplar ativo, sem operação ativa (`aguardando_retirada`,
  `emprestado` ou `atrasado`) vinculada ao exemplar.

### 4.2 Empréstimos (usuário e gestão)

```sql
solicitar_emprestimo(p_exemplar_id uuid)            -- cria situação aguardando_retirada
cancelar_solicitacao(p_emprestimo_id uuid)          -- somente própria, aguardando_retirada
confirmar_retirada(p_emprestimo_id uuid)            -- gestor: aguardando_retirada -> emprestado
registrar_devolucao(p_emprestimo_id uuid,
                    p_exemplar_danificado boolean,
                    p_observacao text)              -- gestor: emprestado/atrasado -> devolvido
```

- `solicitar_emprestimo`: valida usuário não bloqueado, livro/exemplar ativos, ausência de
  operação ativa do usuário e do exemplar (índices únicos parciais), calcula
  `retirar_ate` em 2 dias úteis conforme horário de funcionamento
  (seg.–sex., 08h10–11h45 e 13h–17h, `America/Sao_Paulo`).
- `confirmar_retirada`: grava `retirado_em` e calcula `devolver_ate` em 7 dias corridos,
  ajustando para o próximo dia útil quando cair em fim de semana/feriado.
- `registrar_devolucao`: grava `devolvido_em`; se `p_exemplar_danificado`, desativa o
  exemplar e registra `p_observacao` (motivo do dano). `p_observacao` pode ser `null`.
- `cancelar_solicitacao` deve gravar `cancelado_em` e `motivo_cancelamento` conforme regra.
- A marcação automática de `atrasado` (e notificações decorrentes) é responsabilidade do
  back-end (job/cron ou consulta), não do front.

### 4.3 Perfil do usuário

```sql
atualizar_meu_perfil(p_nome text, p_telefone text)
-- retorno: linha de perfis (ou array com uma linha)
```

- Identifica o usuário pelo `auth.uid()`. Só altera `nome` e `telefone` (demais campos
  ignorados). Valida nome e telefone. Grava `atualizado_em`.

### 4.4 Gestão de livros e exemplares (gestor/admin)

```sql
salvar_livro(p_livro_id uuid, p_dados jsonb)
-- p_livro_id NULL => cadastro; preenchido => atualização
-- retorno: linha de livros (ou array com uma linha)
```

- `p_dados`: `{ titulo, autor, categoria, numero_paginas, isbn, editora, ano_publicacao,
  descricao, imagem_url }` (campos opcionais podem vir `null`; `numero_paginas` é
  obrigatório, inteiro entre 1 e 20000). Cadastro define `ativo = true`.
- Validações de título/autor/categoria/ano/número de páginas e permissão de gestor/admin.

```sql
definir_ativo_livro(p_livro_id uuid, p_ativo boolean)
```

- Impede desativar livro com empréstimos ativos (o front exibe a mensagem de erro da RPC).

```sql
cadastrar_exemplares(p_livro_id uuid, p_quantidade int, p_observacoes text)
-- retorno: array de exemplares criados
```

- Gera códigos únicos no padrão `EX-000001` (ou equivalente sequencial) no servidor;
  valida quantidade 1–100 e livro existente.

```sql
definir_ativo_exemplar(p_exemplar_id uuid, p_ativo boolean, p_observacao text)
```

- Desativação exige motivo (`p_observacao` obrigatório) e é bloqueada se houver operação
  ativa vinculada ao exemplar. Reativação envia `p_observacao = null` e não apaga a
  observação anterior. Registra `atualizado_em` se a coluna existir.

### 4.5 Relatórios e administração de usuários

```sql
relatorio_geral()
-- retorno (JSON objeto):
-- {
--   total_livros_ativos, total_livros_inativos,
--   total_exemplares_ativos, total_exemplares_inativos,
--   total_exemplares_disponiveis, total_exemplares_indisponiveis,   -- opcionais
--   emprestimos: { aguardando_retirada, emprestado, atrasado, devolvido, cancelado },
--   mais_emprestados: [{ livro_id, titulo, autor, total_emprestimos }]
-- }
```

- Restrita a `gestor` e `administrador_principal` (validar no servidor). Números calculados
  em tempo real no banco. O front aceita `total_exemplares_disponiveis` ou
  `exemplares_disponiveis` (idem indisponíveis) e `total`/`quantidade` em `mais_emprestados`.
- Ranking limitado aos mais emprestados (o front exibe os primeiros).

```sql
alterar_funcao_usuario(p_usuario_id uuid, p_funcao text)   -- somente administrador_principal
definir_bloqueio_usuario(p_usuario_id uuid, p_bloqueado boolean) -- gestor ou administrador_principal (requisitos 3.5)
```

- `p_funcao` ∈ `usuario | gestor | administrador_principal`. Protege o último administrador
  principal e impede auto-rebaixamento/auto-bloqueio (o front também desabilita auto-edição).
- Bloqueio deve impedir novas solicitações de empréstimo e, conforme requisitos 3.5,
  impedir acesso/operações indevidas do usuário bloqueado (definir efeito no back-end).

### 4.6 Notificações

```sql
marcar_notificacao_lida(p_notificacao_id uuid)
marcar_todas_notificacoes_lidas()
```

- Restritas ao próprio destinatário (`auth.uid()`).

## 5. Edge Functions

| Função | Chamada | Corpo | Resposta esperada | Regras |
| --- | --- | --- | --- | --- |
| `assistente-ia` | `POST` autenticado | `{ "pergunta": string }` | `{ "resposta": string }` (aceitos também `resposta_texto`, `texto`, `message`, `content`) ou `{ "erro": string }` | Valida JWT, limita tamanho da pergunta, usa Gemini + tool calling **somente leitura** no servidor; nunca expõe chave Gemini; aplica permissões do perfil; não altera estado; respostas informativas (sem aconselhamento de crédito/atendimento legal etc.). |
| `excluir-conta` | `POST` autenticado | vazio | `{ "ok": true }` ou `{ "erro": string }` | Valida vínculos ativos (empréstimos em aberto impedem exclusão), anonimiza dados pessoais em `perfis`/`auth` preservando histórico de empréstimos; o front encerra a sessão em seguida. |

Ambas precisam de CORS habilitado para a origem do front (`Access-Control-Allow-Origin`,
`Access-Control-Allow-Headers: authorization, apikey, content-type, x-client-info`).

## 6. Cálculo de prazos e exibição

- Regras de negócio (dias úteis, feriados, horários) devem ser aplicadas no **servidor**.
  O front apenas exibe os prazos retornados (`retirar_ate`, `devolver_ate`) com hora em
  `America/Sao_Paulo` e textos derivados (`descreverPrazo`, `descreverRetirada`) para
  orientação visual.
- Situação `atrasado` exibida com destaque; a transição para atrasado não é feita pelo front.

## 7. Lacuna conhecida nos requisitos

`requisitos.md` seção 3.5 (bloqueio de usuário) não define um campo correspondente na
tabela `perfis` (seção 12.1). O front assume, de forma **opcional**:

- coluna `perfis.bloqueado boolean not null default false` (ou apenas ausente, sem quebra
  de leitura);
- RPC `definir_bloqueio_usuario(p_usuario_id uuid, p_bloqueado boolean)`.

Se o back-end adotar outro mecanismo (ex.: `auth.users.banned_until` combinado com RLS),
a tela `/admin/usuarios` pode ler um campo alternativo, mas a RPC deve manter o nome
acima ou o contrato precisa ser atualizado neste documento.

## 8. Variáveis de ambiente para publicação (Render)

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Rewrite SPA: todas as rotas → `/index.html` (status 200), preservando os arquivos
  estáticos existentes (`/sw.js`, `/manifest.webmanifest`, `/icones/*`, `/assets/*`).
- Definir `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no painel do Render no momento do build.
- `supabase/config.jsonc` está com `site_url = "http://127.0.0.1:3000"` e
  `additional_redirect_urls = ["https://127.0.0.1:3000"]`. Ao rodar o front em
  `http://localhost:3000`, cadastrar também `http://localhost:3000/**` (ou trocar para o
  mesmo host); ao publicar, atualizar `site_url` e `additional_redirect_urls` com o domínio
  do Render (ex.: `https://<app>.onrender.com/**`).

## 9. PWA (instalação, service worker e cache)

- `public/manifest.webmanifest` define nome, `short_name`, `start_url`, `display:
  standalone`, cores, atalhos (`/`, `/minha-area`, `/assistente`) e ícones 192/512 +
  maskable. `index.html` inclui manifest, favicon, `apple-touch-icon` e metadados iOS.
- O service worker `dist/sw.js` é gerado no `vite build` por um plugin em `vite.config.ts`,
  a partir do modelo `src/pwa/service-worker.js`. O build injeta a lista real de arquivos
  de `dist/` e um hash de versão no nome do cache.
- Estratégias de rede:
  - navegação: network-first com fallback para `index.html` pré-cacheado;
  - estáticos da mesma origem (`/assets/**`, ícones, manifest): cache-first;
  - imagens de capas (Supabase Storage ou URLs externas): cache-first com limite de 80
    entradas;
  - Auth, REST, RPCs, Edge Functions e demais chamadas ao Supabase: network-only — nunca
    são cacheadas.
- Atualização: o service worker novo permanece em `waiting`; o app exibe **Nova versão
  disponível** e só envia `{ tipo: 'ATUALIZAR' }` (`skipWaiting`) após a confirmação do
  usuário. Ao trocar o controlador, a página recarrega e o cache estático antigo é
  removido no `activate`.
- Instalação: `beforeinstallprompt` é capturado em `index.html` e em
  `src/contextos/PwaContexto.tsx`. O botão **Instalar aplicativo** aparece no cabeçalho
  (desktop), no menu móvel e nas telas de autenticação quando `podeInstalar` é verdadeiro
  (convite disponível ou iOS fora do modo standalone). No iOS, abre instruções de
  Compartilhar → Adicionar à Tela de Início.
- O registro do service worker ocorre apenas em produção (`import.meta.env.PROD`), com
  escopo `/`, e exige HTTPS ou `localhost`. Teste com `npm run build && npm run preview`.
