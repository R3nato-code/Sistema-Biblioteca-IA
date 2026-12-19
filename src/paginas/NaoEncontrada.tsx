import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export function PaginaNaoEncontrada() {
  return (
    <div className="pagina-estado">
      <div className="card estado-acesso">
        <BookOpen size={32} aria-hidden="true" />
        <span className="sobrescrito">Erro 404</span>
        <h1>Página não encontrada</h1>
        <p>O endereço acessado não existe ou foi movido. Volte ao catálogo para continuar.</p>
        <Link to="/" className="btn btn-primario">
          Ir para o catálogo
        </Link>
      </div>
    </div>
  );
}
