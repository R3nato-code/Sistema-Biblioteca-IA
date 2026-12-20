/*
 * Service Worker do Sistema-Biblioteca-IA.
 *
 * Este arquivo é um modelo: o plugin em vite.config.ts substitui __VERSAO__ e
 * __PRECACHE__ durante o build e grava o resultado em dist/sw.js.
 *
 * Estratégia:
 * - App shell (HTML, JS, CSS, ícones e manifest): pré-cache no install e
 *   cache-first para os arquivos estáticos versionados.
 * - Navegação: network-first com fallback para o index.html salvo.
 * - Capas de livros (imagens): cache-first com limite de entradas.
 * - API do Supabase (Auth, REST, RPCs, Edge Functions): nunca é cacheada.
 */

const VERSAO = '__VERSAO__';
const PRECACHE = __PRECACHE__;

const CACHE_ESTATICO = 'biblioteca-estatico-' + VERSAO;
const CACHE_IMAGENS = 'biblioteca-capas-v1';
const CACHES_ATUAIS = [CACHE_ESTATICO, CACHE_IMAGENS];
const LIMITE_IMAGENS = 80;

const ESCOPO = self.registration.scope;
const HTML_PRINCIPAL = new URL('index.html', ESCOPO).pathname;
const CAMINHO_ASSETS = new URL('assets/', ESCOPO).pathname;
const CAMINHO_SW = new URL('sw.js', ESCOPO).pathname;

const PAGINA_OFFLINE = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sem conexão — Biblioteca</title>
    <style>
      :root { color-scheme: light; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 1.5rem;
        background: #f6f3ea;
        color: #16241f;
        font-family: 'Segoe UI', system-ui, -apple-system, Arial, sans-serif;
      }
      main {
        max-width: 30rem;
        background: #fffdf8;
        border: 1px solid #e2ddcf;
        border-radius: 16px;
        padding: 2rem;
        text-align: center;
        box-shadow: 0 18px 40px -26px rgba(20, 37, 35, 0.45);
      }
      h1 { font-family: Georgia, 'Times New Roman', serif; font-size: 1.6rem; margin: 0 0 0.6rem; }
      p { color: #66756f; line-height: 1.6; margin: 0 0 1.25rem; }
      a {
        display: inline-block;
        background: #0d5c4d;
        color: #fff;
        text-decoration: none;
        font-weight: 600;
        padding: 0.65rem 1.1rem;
        border-radius: 999px;
      }
      a:hover { background: #0a463c; }
    </style>
  </head>
  <body>
    <main>
      <h1>Você está sem conexão</h1>
      <p>O aplicativo da Biblioteca precisa de internet para carregar o catálogo e os empréstimos. Verifique sua conexão e tente novamente.</p>
      <a href="/">Tentar novamente</a>
    </main>
  </body>
</html>`;

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE_ESTATICO).then((cache) => cache.addAll(PRECACHE)),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      const chaves = await caches.keys();
      await Promise.all(
        chaves
          .filter((chave) => chave.startsWith('biblioteca-') && !CACHES_ATUAIS.includes(chave))
          .map((chave) => caches.delete(chave)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (evento) => {
  if (evento.data && evento.data.tipo === 'ATUALIZAR') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (evento) => {
  const requisicao = evento.request;
  if (requisicao.method !== 'GET') return;
  if (requisicao.headers.has('range')) return;

  const url = new URL(requisicao.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (requisicao.mode === 'navigate') {
    evento.respondWith(responderNavegacao(requisicao));
    return;
  }

  if (url.origin === self.location.origin) {
    const arquivoEstatico =
      url.pathname.startsWith(CAMINHO_ASSETS) ||
      /\.(?:css|js|mjs|html|png|svg|ico|webmanifest|woff2?)$/.test(url.pathname);

    if (arquivoEstatico && url.pathname !== CAMINHO_SW) {
      evento.respondWith(cachePrimeiro(requisicao, CACHE_ESTATICO));
    }
    return;
  }

  // Imagens de capas (Supabase Storage ou URLs externas) podem ser exibidas offline.
  if (requisicao.destination === 'image') {
    evento.respondWith(cachePrimeiroComLimite(requisicao, CACHE_IMAGENS, LIMITE_IMAGENS));
  }

  // Demais requisições (Auth, REST, RPCs, Edge Functions, OAuth) seguem direto para a rede.
});

async function responderNavegacao(requisicao) {
  const cache = await caches.open(CACHE_ESTATICO);

  try {
    const resposta = await fetch(requisicao);
    if (resposta && resposta.ok) {
      const tipo = resposta.headers.get('content-type') || '';
      if (tipo.includes('text/html')) {
        cache.put(HTML_PRINCIPAL, resposta.clone()).catch(() => undefined);
      }
    }
    return resposta;
  } catch (erro) {
    const cacheado = (await cache.match(HTML_PRINCIPAL)) || (await cache.match(ESCOPO));
    if (cacheado) return cacheado;

    return new Response(PAGINA_OFFLINE, {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
}

async function cachePrimeiro(requisicao, nomeCache) {
  const cache = await caches.open(nomeCache);
  const cacheado = await cache.match(requisicao);
  if (cacheado) return cacheado;

  const resposta = await fetch(requisicao);
  if (resposta && resposta.ok) {
    cache.put(requisicao, resposta.clone()).catch(() => undefined);
  }
  return resposta;
}

async function cachePrimeiroComLimite(requisicao, nomeCache, limite) {
  const cache = await caches.open(nomeCache);
  const cacheado = await cache.match(requisicao);
  if (cacheado) return cacheado;

  const resposta = await fetch(requisicao);
  if (resposta && (resposta.ok || resposta.type === 'opaque')) {
    await cache.put(requisicao, resposta.clone());
    const chaves = await cache.keys();
    if (chaves.length > limite) {
      await Promise.all(
        chaves.slice(0, chaves.length - limite).map((chave) => cache.delete(chave)),
      );
    }
  }
  return resposta;
}
