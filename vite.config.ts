import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

const EXTENSOES_PRECACHE = /\.(?:html|js|mjs|css|png|svg|ico|webmanifest|woff2?)$/i;
const TAMANHO_MAXIMO_PRECACHE = 3 * 1024 * 1024;

/**
 * Gera dist/sw.js depois do build com a lista real dos arquivos produzidos.
 * O nome do cache inclui um hash do conteúdo, então cada publicação invalida
 * o cache anterior de forma determinística.
 */
function gerarServiceWorkerPwa(): Plugin {
  let raizDist = '';

  return {
    name: 'biblioteca-pwa-service-worker',
    apply: 'build',
    configResolved(config) {
      raizDist = path.isAbsolute(config.build.outDir)
        ? config.build.outDir
        : path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const arquivos: string[] = [];

      const percorrer = (diretorio: string, prefixo = '') => {
        for (const entrada of readdirSync(diretorio, { withFileTypes: true })) {
          const relativo = prefixo ? `${prefixo}/${entrada.name}` : entrada.name;
          const absoluto = path.join(diretorio, entrada.name);

          if (entrada.isDirectory()) {
            percorrer(absoluto, relativo);
            continue;
          }

          if (!entrada.isFile()) continue;
          if (relativo === 'sw.js' || relativo.endsWith('.map')) continue;
          if (!EXTENSOES_PRECACHE.test(relativo)) continue;
          if (statSync(absoluto).size > TAMANHO_MAXIMO_PRECACHE) continue;

          arquivos.push(relativo);
        }
      };

      percorrer(raizDist);
      arquivos.sort();

      if (arquivos.length === 0) {
        throw new Error('PWA: nenhum arquivo encontrado em dist para pré-cachear.');
      }

      const modelo = readFileSync(
        path.resolve(__dirname, 'src/pwa/service-worker.js'),
        'utf8',
      );
      const precache = arquivos.map((arquivo) => `/${arquivo}`);

      const hash = createHash('sha256');
      hash.update(modelo);
      for (const arquivo of arquivos) {
        hash.update(arquivo);
        hash.update(readFileSync(path.join(raizDist, arquivo)));
      }
      const versao = hash.digest('hex').slice(0, 12);

      const conteudo = modelo
        .replaceAll('__VERSAO__', versao)
        .replaceAll('__PRECACHE__', JSON.stringify(precache));

      writeFileSync(path.join(raizDist, 'sw.js'), conteudo, 'utf8');
      console.log(`\nPWA: dist/sw.js gerado (${precache.length} arquivos, versão ${versao}).`);
    },
  };
}

export default defineConfig({
  plugins: [react(), gerarServiceWorkerPwa()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    host: true,
  },
  preview: {
    port: 3000,
    host: true,
  },
});
