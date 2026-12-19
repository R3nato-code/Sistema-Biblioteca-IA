import { useEffect, useState } from 'react';
import { iniciais, truncar } from '@/utilitarios/texto';

interface Props {
  titulo: string;
  autor?: string;
  imagemUrl?: string | null;
  pequeno?: boolean;
}

/** Capa do livro: usa a imagem cadastrada ou um marcador tipográfico elegante. */
export function CapaLivro({ titulo, autor, imagemUrl, pequeno = false }: Props) {
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    setFalhou(false);
  }, [imagemUrl]);

  const mostrarImagem = Boolean(imagemUrl) && !falhou;

  return (
    <div className={`capa ${pequeno ? 'capa-pequena' : ''}`} aria-hidden="true">
      {mostrarImagem ? (
        <img
          src={imagemUrl as string}
          alt=""
          loading="lazy"
          onError={() => setFalhou(true)}
        />
      ) : (
        <div className="capa-placeholder">
          <span className="capa-iniciais">{iniciais(titulo)}</span>
          <span className="capa-titulo">{truncar(titulo, pequeno ? 42 : 56)}</span>
          {autor && <span className="capa-autor">{autor}</span>}
        </div>
      )}
    </div>
  );
}
