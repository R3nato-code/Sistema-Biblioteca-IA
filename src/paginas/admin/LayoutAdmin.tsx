import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  Library,
  ReceiptText,
  Users,
} from 'lucide-react';

const ABAS = [
  { para: '/admin', rotulo: 'Painel', icone: LayoutDashboard, fim: true },
  { para: '/admin/livros', rotulo: 'Livros', icone: BookOpen },
  { para: '/admin/exemplares', rotulo: 'Exemplares', icone: Library },
  { para: '/admin/emprestimos', rotulo: 'Empréstimos', icone: ReceiptText },
  { para: '/admin/relatorios', rotulo: 'Relatórios', icone: BarChart3 },
  { para: '/admin/usuarios', rotulo: 'Usuários', icone: Users },
];

export function LayoutAdmin() {
  return (
    <div className="pagina pagina-admin">
      <header className="pagina-cabecalho">
        <div>
          <span className="sobrescrito">Gestão da biblioteca</span>
          <h1>Administração</h1>
          <p>Cadastro do acervo, atendimento de retiradas e devoluções e acompanhamento da biblioteca.</p>
        </div>
      </header>

      <nav className="abas" aria-label="Seções administrativas">
        {ABAS.map((aba) => {
          const Icone = aba.icone;
          return (
            <NavLink
              key={aba.para}
              to={aba.para}
              end={aba.fim}
              className={({ isActive }) => `aba ${isActive ? 'aba-ativa' : ''}`}
            >
              <Icone size={16} aria-hidden="true" />
              {aba.rotulo}
            </NavLink>
          );
        })}
      </nav>

      <Outlet />
    </div>
  );
}
