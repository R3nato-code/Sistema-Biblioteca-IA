# Sistema-Biblioteca-IA

Aplicação web de gestão de biblioteca: catálogo público, solicitação e acompanhamento de
empréstimos, gestão de livros/exemplares/usuários, relatórios e assistente de IA
(consultivo). Front-end em **React 18 + TypeScript + Vite** integrado ao **Supabase**
(Auth, PostgreSQL com RLS, Storage e Edge Functions).

## Documentação

- [`requisitos.md`](requisitos.md) — requisitos de negócio e critérios de aceitação.
- [`docs/arquitetura.md`](docs/arquitetura.md) — princípios arquiteturais.
- [`docs/frontend.md`](docs/frontend.md) — **contrato de integração**: tabelas lidas,
  RPCs, Edge Functions, Storage, rotas e lacunas esperadas do back-end.

## Pré-requisitos

- Node.js 20+ e npm.
- Projeto Supabase com as migrations, RPCs e Edge Functions descritas em `docs/frontend.md`.

## Configuração local

```bash
npm install
cp .env.example .env   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev
```

Acesse `http://localhost:3000`.

> Nunca coloque `service_role` ou chaves do Gemini no `.env` do front-end. Apenas as
> variáveis `VITE_*` públicas são embutidas no bundle.

### URLs de autenticação

Cadastre no Supabase Auth (ou ajuste `supabase/config.jsonc`):

- `http://localhost:3000/auth/callback` (login com Google / confirmação de e-mail)
- `http://localhost:3000/redefinir-senha` (recuperação de senha)
- equivalentes com o domínio de produção no Render.

## Aplicativo instalável (PWA)

O front-end é um PWA instalável em computadores, celulares e tablets:

- `public/manifest.webmanifest` — nome, ícones (192/512 e maskable), cores, atalhos e modo
  `standalone`.
- `public/icones/` — ícones do manifest, favicon e `apple-touch-icon` (iOS).
- `src/pwa/service-worker.js` — modelo do service worker. No build, o plugin de
  `vite.config.ts` gera `dist/sw.js` com o pré-cache de todos os arquivos versionados e um
  hash de versão.
- `src/contextos/PwaContexto.tsx` — registra o service worker, captura o convite de
  instalação, controla o botão **Instalar aplicativo**, as instruções manuais no iOS e o
  aviso de nova versão.
- `src/componentes/IndicadorOffline.tsx` — faixa exibida quando o dispositivo fica sem
  conexão.

Comportamento offline:

- O shell do aplicativo (HTML, JS, CSS, ícones e manifest) é pré-cacheado e continua abrindo
  sem internet.
- Capas de livros são armazenadas em cache com limite de 80 imagens.
- Requisições ao Supabase (Auth, REST, RPCs e Edge Functions) **não são cacheadas**; dados e
  ações continuam exigindo conexão e respeitando RLS/permissões do servidor.

Como testar:

1. `npm run build && npm run preview`
2. Abra `http://localhost:3000` no Chrome/Edge e use o ícone de instalação na barra de
   endereço (ou o botão **Instalar aplicativo** no cabeçalho).
3. No Android: Chrome → menu → **Instalar aplicativo**.
4. No iPhone/iPad (Safari): **Compartilhar → Adicionar à Tela de Início**; o botão no app
   mostra essas instruções.

> O service worker só é registrado no build de produção (`import.meta.env.PROD`). Em
> produção o PWA exige HTTPS (o Render fornece TLS automaticamente); `localhost` é aceito
> para testes. Cada novo build gera um hash diferente, o service worker detecta a
> atualização e o app exibe o aviso **Nova versão disponível**.

## Scripts

| Script | Descrição |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento na porta 3000 |
| `npm run typecheck` | verificação de tipos com `tsc --noEmit` |
| `npm run build` | typecheck + build de produção em `dist/` (gera também `dist/sw.js`) |
| `npm run preview` | pré-visualização do build (teste do PWA e do modo offline) |

## Estrutura

```
src/
  componentes/   componentes reutilizáveis (layout, modais, estados, capas, instalação PWA)
  contextos/     autenticação, notificações, avisos e estado do PWA
  estilos/       design system em CSS puro (global.css)
  paginas/       telas públicas, autenticadas e administrativas
  pwa/           registro do service worker e modelo do service worker
  rotas/         definição de rotas com code-splitting por página
  servicos/      integração com Supabase (RPCs, Edge Functions, Storage, SELECTs)
  tipos/         tipos do domínio
  utilitarios/   datas (America/Sao_Paulo), erros e texto
public/          manifest, ícones e favicon do PWA
docs/            documentação técnica
supabase/        back-end (migrations, functions, tests)
```

## Perfis e acesso

- **Visitante**: catálogo e detalhe do livro.
- **Usuário**: solicita empréstimo de um exemplar disponível, acompanha prazos, cancela
  solicitações aguardando retirada, recebe notificações, usa o assistente de IA e gerencia
  nome/telefone ou exclusão da conta.
- **Gestor**: tudo do usuário + cadastro/edição de livros e exemplares, gestão de capas,
  confirmação de retiradas, registro de devoluções, relatórios, consulta de usuários e
  bloqueio/desbloqueio de usuários.
- **Administrador principal**: tudo do gestor + alteração de funções de acesso e gestão de
  convites de gestores.

Todas as regras críticas (prazos em dias úteis, unicidade de operações ativas, permissões,
bloqueio) são aplicadas no servidor. O front apresenta carregamento, erros traduzidos e
estados vazios, com layout responsivo para celulares, tablets e computadores.

## Deploy (Render)

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Variáveis de ambiente do build: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Rewrite SPA: todas as rotas para `/index.html` (status 200).
- Atualize as URLs de redirecionamento do Supabase Auth para o domínio publicado.

Detalhes em [`docs/frontend.md`](docs/frontend.md#8-variáveis-de-ambiente-para-publicação-render).
