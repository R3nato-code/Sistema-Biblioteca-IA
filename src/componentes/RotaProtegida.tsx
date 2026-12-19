import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contextos/AuthContexto';
import { Carregando } from './Carregando';

interface Props {
  children: ReactNode;
  exigirGestor?: boolean;
  exigirAdminPrincipal?: boolean;
}

export function RotaProtegida({ children, exigirGestor, exigirAdminPrincipal }: Props) {
  const { carregando, sessao, perfil, erroPerfil, ehGestor, ehAdminPrincipal } = useAuth();
  const local = useLocation();

  if (carregando) {
    return (
      <div className="pagina-estado">
        <Carregando texto="Verificando sua sessão…" />
      </div>
    );
  }

  if (!sessao) {
    const destino = `${local.pathname}${local.search}`;
    return <Navigate to={`/login?destino=${encodeURIComponent(destino)}`} replace />;
  }

  if (!perfil) {
    return (
      <div className="pagina-estado">
        <div className="card estado-acesso">
          <ShieldAlert size={30} aria-hidden="true" />
          <h1>Não foi possível identificar seu perfil</h1>
          <p>
            {erroPerfil ??
              'Aguarde alguns instantes e recarregue a página. Se o problema persistir, contate a equipe da biblioteca.'}
          </p>
        </div>
      </div>
    );
  }

  if (exigirAdminPrincipal && !ehAdminPrincipal) {
    return <AcessoNegado />;
  }

  if (exigirGestor && !ehGestor) {
    return <AcessoNegado />;
  }

  return <>{children}</>;
}

function AcessoNegado() {
  return (
    <div className="pagina-estado">
      <div className="card estado-acesso">
        <ShieldAlert size={30} aria-hidden="true" />
        <h1>Acesso não autorizado</h1>
        <p>Seu perfil não possui permissão para acessar esta área administrativa.</p>
        <Link to="/" className="btn btn-primario">
          Voltar ao catálogo
        </Link>
      </div>
    </div>
  );
}
