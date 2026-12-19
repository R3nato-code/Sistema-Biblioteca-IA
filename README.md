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

## Scripts

| Script | Descrição |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento na porta 3000 |
| `npm run typecheck` | verificação de tipos com `tsc --noEmit` |
| `npm run build` | typecheck + build de produção em `dist/` |
| `npm run preview` | pré-visualização do build |

## Estrutura

```
src/
  componentes/   componentes reutilizáveis (layout, modais, estados, capas)
  contextos/     autenticação, notificações e avisos (toasts)
  estilos/       design system em CSS puro (global.css)
  paginas/       telas públicas, autenticadas e administrativas
  rotas/         definição de rotas com code-splitting por página
  servicos/      integração com Supabase (RPCs, Edge Functions, Storage, SELECTs)
  tipos/         tipos do domínio
  utilitarios/   datas (America/Sao_Paulo), erros e texto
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
