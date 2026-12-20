import { useCallback, useEffect, useRef, useState } from 'react';

const INTERVALO_VERIFICACAO_MS = 60 * 60 * 1000;
const ESPERA_ATIVACAO_MS = 4000;

/**
 * Registra o service worker gerado no build (`/sw.js`) e avisa quando há uma
 * nova versão pronta. A troca só acontece quando o usuário confirma, evitando
 * recarregar a página no meio de um formulário.
 */
export function useServiceWorker() {
  const [precisaAtualizar, setPrecisaAtualizar] = useState(false);
  const registroRef = useRef<ServiceWorkerRegistration | null>(null);
  const recarregandoRef = useRef(false);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    let montado = true;
    let registro: ServiceWorkerRegistration | null = null;
    let intervalo: number | undefined;

    const observarInstalacao = () => {
      const novo = registro?.installing;
      if (!novo) return;

      novo.addEventListener('statechange', () => {
        if (!montado) return;
        if (novo.state === 'installed' && navigator.serviceWorker.controller) {
          setPrecisaAtualizar(true);
        }
      });
    };

    const aoMudarVisibilidade = () => {
      if (document.visibilityState !== 'visible' || !registro) return;
      void registro.update().catch(() => undefined);
    };

    const aoTrocarControlador = () => {
      if (!recarregandoRef.current) return;
      recarregandoRef.current = false;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', aoTrocarControlador);

    void (async () => {
      try {
        const registrado = await navigator.serviceWorker.register(
          `${import.meta.env.BASE_URL}sw.js`,
          { scope: import.meta.env.BASE_URL },
        );
        if (!montado) return;

        registro = registrado;
        registroRef.current = registrado;

        if (registrado.waiting && navigator.serviceWorker.controller) {
          setPrecisaAtualizar(true);
        }

        registrado.addEventListener('updatefound', observarInstalacao);
        intervalo = window.setInterval(() => {
          void registrado.update().catch(() => undefined);
        }, INTERVALO_VERIFICACAO_MS);
        document.addEventListener('visibilitychange', aoMudarVisibilidade);
      } catch (erro) {
        console.warn('Não foi possível registrar o service worker do aplicativo.', erro);
      }
    })();

    return () => {
      montado = false;
      if (intervalo !== undefined) window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
      navigator.serviceWorker.removeEventListener('controllerchange', aoTrocarControlador);
      registro?.removeEventListener('updatefound', observarInstalacao);
    };
  }, []);

  const aplicarAtualizacao = useCallback(() => {
    const registro = registroRef.current;

    if (registro?.waiting) {
      recarregandoRef.current = true;
      registro.waiting.postMessage({ tipo: 'ATUALIZAR' });

      // Fallback caso o navegador não dispare controllerchange.
      window.setTimeout(() => {
        if (recarregandoRef.current) window.location.reload();
      }, ESPERA_ATIVACAO_MS);
      return;
    }

    window.location.reload();
  }, []);

  return { precisaAtualizar, aplicarAtualizacao };
}
