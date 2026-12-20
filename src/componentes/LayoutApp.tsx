import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/contextos/AuthContexto';
import { useNotificacoes } from '@/contextos/NotificacoesContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import { BotaoInstalar } from '@/componentes/BotaoInstalar';
import { IndicadorOffline } from '@/componentes/IndicadorOffline';
import { iniciais, primeiroNome } from '@/utilitarios/texto';
import { traduzirErro } from '@/utilitarios/erros';

export function LayoutApp() {
  const { sessao, perfil, ehGestor, erroPerfil, recarregarPerfil, sair } = useAuth();
  const { naoLidas } = useNotificacoes();
  const { avisar } = useAviso();
  const [menuAberto, setMenuAberto] = useState(false);
  const local = useLocation();
  const navegar = useNavigate();

  useEffect(() => {
    setMenuAberto(false);
  }, [local.pathname]);

  async function lidarComSair() {
    setMenuAberto(false);
    try {
      await sair();
      avisar('Você saiu da sua conta.', 'info');
      navegar('/');
    } catch (erro) {
      avisar(traduzirErro(erro), 'erro');
    }
  }

  const links = (
    <>
      <NavLink to="/" end className={({ isActive }) => (isActive ? 'ativo' : '')}>
        <BookOpen size={17} aria-hidden="true" /> Catálogo
      </NavLink>
      {sessao && (
        <NavLink to="/minha-area" className={({ isActive }) => (isActive ? 'ativo' : '')}>
          <Clock size={17} aria-hidden="true" /> Minha área
        </NavLink>
      )}
      {sessao && (
        <NavLink to="/assistente" className={({ isActive }) => (isActive ? 'ativo' : '')}>
          <Sparkles size={17} aria-hidden="true" /> Assistente IA
        </NavLink>
      )}
      {sessao && ehGestor && (
        <NavLink to="/admin" className={({ isActive }) => (isActive ? 'ativo' : '')}>
          <LayoutDashboard size={17} aria-hidden="true" /> Administração
        </NavLink>
      )}
    </>
  );

  return (
    <div className="app">
      <a className="pular-link" href="#conteudo">
        Pular para o conteúdo
      </a>

      <header className="topo">
        <div className="topo-interno">
          <Link to="/" className="marca" aria-label="Biblioteca — página inicial">
            <span className="marca-icone" aria-hidden="true">
              <BookOpen size={22} />
            </span>
            <span className="marca-texto">
              <strong>Biblioteca</strong>
              <small>Ponta Grossa · PR</small>
            </span>
          </Link>

          <nav className="nav-desktop" aria-label="Navegação principal">
            {links}
          </nav>

          <div className="topo-acoes">
            <BotaoInstalar variante="icone" />

            {sessao ? (
              <>
                <NavLink
                  to="/notificacoes"
                  className={({ isActive }) => `icone-botao ${isActive ? 'ativo' : ''}`}
                  aria-label={`Notificações${naoLidas > 0 ? `, ${naoLidas} não lidas` : ''}`}
                  title="Notificações"
                >
                  <Bell size={20} aria-hidden="true" />
                  {naoLidas > 0 && <span className="contagem">{naoLidas > 9 ? '9+' : naoLidas}</span>}
                </NavLink>

                <Link to="/perfil" className="usuario-chip" title="Meu perfil">
                  <span className="avatar" aria-hidden="true">
                    {iniciais(perfil?.nome)}
                  </span>
                  <span className="usuario-chip-nome">{primeiroNome(perfil?.nome)}</span>
                </Link>

                <button
                  type="button"
                  className="icone-botao sair-desktop"
                  onClick={lidarComSair}
                  aria-label="Sair da conta"
                  title="Sair"
                >
                  <LogOut size={19} aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-fantasma btn-pequeno">
                  Entrar
                </Link>
                <Link to="/cadastro" className="btn btn-primario btn-pequeno">
                  Criar conta
                </Link>
              </>
            )}

            <button
              type="button"
              className="icone-botao menu-mobile-botao"
              onClick={() => setMenuAberto((v) => !v)}
              aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={menuAberto}
              aria-controls="menu-mobile"
            >
              {menuAberto ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {menuAberto && (
          <nav id="menu-mobile" className="nav-mobile" aria-label="Navegação móvel">
            {links}
            <BotaoInstalar variante="menu" aoClicar={() => setMenuAberto(false)} />
            {sessao && (
              <>
                <NavLink to="/perfil" className={({ isActive }) => (isActive ? 'ativo' : '')}>
                  <UserIcon size={17} aria-hidden="true" /> Meu perfil
                </NavLink>
                <button type="button" className="nav-mobile-sair" onClick={lidarComSair}>
                  <LogOut size={17} aria-hidden="true" /> Sair da conta
                </button>
              </>
            )}
            {!sessao && (
              <div className="nav-mobile-auth">
                <Link to="/login" className="btn btn-secundario btn-bloco">
                  Entrar
                </Link>
                <Link to="/cadastro" className="btn btn-primario btn-bloco">
                  Criar conta
                </Link>
              </div>
            )}
          </nav>
        )}
      </header>

      <IndicadorOffline />

      {sessao && erroPerfil && (
        <div className="faixa-erro" role="alert">
          <span>{erroPerfil}</span>
          <button
            type="button"
            className="btn btn-secundario btn-pequeno"
            onClick={() => void recarregarPerfil()}
          >
            Recarregar perfil
          </button>
        </div>
      )}

      <main id="conteudo" className="conteudo">
        <Outlet />
      </main>

      <footer className="rodape">
        <div className="rodape-interno">
          <div>
            <strong>Sistema de Gestão da Biblioteca</strong>
            <p>Ponta Grossa — Paraná</p>
          </div>
          <div>
            <strong>Horário de funcionamento</strong>
            <p>Segunda a sexta, das 08h10 às 11h45 e das 13h às 17h.</p>
            <p>Fechado aos sábados, domingos, feriados e fechamentos excepcionais.</p>
          </div>
          <div>
            <strong>Prazos</strong>
            <p>Retirada em até 2 dias úteis · Devolução em 7 dias corridos.</p>
            <p>Todos os horários exibidos no fuso America/Sao_Paulo.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
