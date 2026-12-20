import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2 } from 'lucide-react';
import { BotaoInstalar } from '@/componentes/BotaoInstalar';
import { IndicadorOffline } from '@/componentes/IndicadorOffline';
import { usePwa } from '@/contextos/PwaContexto';

export function LayoutAuth({ children }: { children: ReactNode }) {
  const { podeInstalar } = usePwa();

  return (
    <div className="auth-shell">
      <aside className="auth-painel">
        <Link to="/" className="auth-marca">
          <span className="marca-icone" aria-hidden="true">
            <BookOpen size={22} />
          </span>
          <span>
            <strong>Biblioteca</strong>
            <small>Ponta Grossa · PR</small>
          </span>
        </Link>

        <div className="auth-painel-conteudo">
          <p className="auth-citacao">
            “Uma biblioteca não é um luxo, mas uma das necessidades da vida.”
          </p>
          <p className="auth-autor">— Henry Ward Beecher</p>

          <ul className="auth-destaques">
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Catálogo com disponibilidade calculada em tempo real
            </li>
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Solicitação e acompanhamento de empréstimos
            </li>
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Assistente de inteligência artificial para encontrar livros
            </li>
          </ul>
        </div>

        <p className="auth-local">Segunda a sexta · 08h10 às 11h45 e 13h às 17h</p>
      </aside>

      <section className="auth-form-area">
        <IndicadorOffline />
        <div className="auth-voltar">
          <Link to="/" className="link-sutil">
            <ArrowLeft size={16} aria-hidden="true" /> Voltar ao catálogo
          </Link>
        </div>
        <div className="auth-card">{children}</div>
        {podeInstalar && (
          <div className="auth-instalar">
            <BotaoInstalar variante="link" />
          </div>
        )}
      </section>
    </div>
  );
}
