import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppRotas } from '@/rotas/AppRotas';
import { ProvedorAviso } from '@/contextos/AvisoContexto';
import { ProvedorPwa } from '@/contextos/PwaContexto';
import { ProvedorAuth } from '@/contextos/AuthContexto';
import { ProvedorNotificacoes } from '@/contextos/NotificacoesContexto';
import '@/estilos/global.css';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <ProvedorAviso>
      <ProvedorPwa>
        <ProvedorAuth>
          <ProvedorNotificacoes>
            <AppRotas />
          </ProvedorNotificacoes>
        </ProvedorAuth>
      </ProvedorPwa>
    </ProvedorAviso>
  </StrictMode>,
);
