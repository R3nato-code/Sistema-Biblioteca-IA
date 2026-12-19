import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { LayoutApp } from '@/componentes/LayoutApp';
import { RotaProtegida } from '@/componentes/RotaProtegida';
import { Carregando } from '@/componentes/Carregando';

const PaginaInicio = lazy(() => import('@/paginas/Inicio').then((m) => ({ default: m.PaginaInicio })));
const PaginaLogin = lazy(() => import('@/paginas/Login').then((m) => ({ default: m.PaginaLogin })));
const PaginaCadastro = lazy(() => import('@/paginas/Cadastro').then((m) => ({ default: m.PaginaCadastro })));
const PaginaRecuperarSenha = lazy(() =>
  import('@/paginas/RecuperarSenha').then((m) => ({ default: m.PaginaRecuperarSenha })),
);
const PaginaRedefinirSenha = lazy(() =>
  import('@/paginas/RedefinirSenha').then((m) => ({ default: m.PaginaRedefinirSenha })),
);
const PaginaAuthCallback = lazy(() =>
  import('@/paginas/AuthCallback').then((m) => ({ default: m.PaginaAuthCallback })),
);
const PaginaLivroDetalhe = lazy(() =>
  import('@/paginas/LivroDetalhe').then((m) => ({ default: m.PaginaLivroDetalhe })),
);
const PaginaMinhaArea = lazy(() =>
  import('@/paginas/MinhaArea').then((m) => ({ default: m.PaginaMinhaArea })),
);
const PaginaNotificacoes = lazy(() =>
  import('@/paginas/Notificacoes').then((m) => ({ default: m.PaginaNotificacoes })),
);
const PaginaPerfil = lazy(() => import('@/paginas/Perfil').then((m) => ({ default: m.PaginaPerfil })));
const PaginaAssistenteIA = lazy(() =>
  import('@/paginas/AssistenteIA').then((m) => ({ default: m.PaginaAssistenteIA })),
);
const PaginaNaoEncontrada = lazy(() =>
  import('@/paginas/NaoEncontrada').then((m) => ({ default: m.PaginaNaoEncontrada })),
);
const LayoutAdmin = lazy(() =>
  import('@/paginas/admin/LayoutAdmin').then((m) => ({ default: m.LayoutAdmin })),
);
const PaginaPainelAdmin = lazy(() =>
  import('@/paginas/admin/PainelAdmin').then((m) => ({ default: m.PaginaPainelAdmin })),
);
const PaginaLivrosAdmin = lazy(() =>
  import('@/paginas/admin/LivrosAdmin').then((m) => ({ default: m.PaginaLivrosAdmin })),
);
const PaginaExemplaresAdmin = lazy(() =>
  import('@/paginas/admin/ExemplaresAdmin').then((m) => ({ default: m.PaginaExemplaresAdmin })),
);
const PaginaEmprestimosAdmin = lazy(() =>
  import('@/paginas/admin/EmprestimosAdmin').then((m) => ({ default: m.PaginaEmprestimosAdmin })),
);
const PaginaRelatoriosAdmin = lazy(() =>
  import('@/paginas/admin/RelatoriosAdmin').then((m) => ({ default: m.PaginaRelatoriosAdmin })),
);
const PaginaUsuariosAdmin = lazy(() =>
  import('@/paginas/admin/UsuariosAdmin').then((m) => ({ default: m.PaginaUsuariosAdmin })),
);

function RolarAoTopo() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function AppRotas() {
  return (
    <BrowserRouter>
      <RolarAoTopo />
      <Suspense
        fallback={
          <div className="pagina-estado">
            <Carregando texto="Carregando página…" />
          </div>
        }
      >
        <Routes>
        <Route path="/login" element={<PaginaLogin />} />
        <Route path="/cadastro" element={<PaginaCadastro />} />
        <Route path="/recuperar-senha" element={<PaginaRecuperarSenha />} />
        <Route path="/redefinir-senha" element={<PaginaRedefinirSenha />} />
        <Route path="/auth/callback" element={<PaginaAuthCallback />} />

        <Route element={<LayoutApp />}>
          <Route index element={<PaginaInicio />} />
          <Route path="/livro/:id" element={<PaginaLivroDetalhe />} />

          <Route
            path="/minha-area"
            element={
              <RotaProtegida>
                <PaginaMinhaArea />
              </RotaProtegida>
            }
          />
          <Route
            path="/notificacoes"
            element={
              <RotaProtegida>
                <PaginaNotificacoes />
              </RotaProtegida>
            }
          />
          <Route
            path="/perfil"
            element={
              <RotaProtegida>
                <PaginaPerfil />
              </RotaProtegida>
            }
          />
          <Route
            path="/assistente"
            element={
              <RotaProtegida>
                <PaginaAssistenteIA />
              </RotaProtegida>
            }
          />

          <Route
            path="/admin"
            element={
              <RotaProtegida exigirGestor>
                <LayoutAdmin />
              </RotaProtegida>
            }
          >
            <Route index element={<PaginaPainelAdmin />} />
            <Route path="livros" element={<PaginaLivrosAdmin />} />
            <Route path="exemplares" element={<PaginaExemplaresAdmin />} />
            <Route path="emprestimos" element={<PaginaEmprestimosAdmin />} />
            <Route path="relatorios" element={<PaginaRelatoriosAdmin />} />
            <Route path="usuarios" element={<PaginaUsuariosAdmin />} />
          </Route>

          <Route path="*" element={<PaginaNaoEncontrada />} />
        </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
