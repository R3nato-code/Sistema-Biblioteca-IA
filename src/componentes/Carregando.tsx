interface Props {
  texto?: string;
  compacto?: boolean;
}

export function Carregando({ texto = 'Carregando…', compacto = false }: Props) {
  return (
    <div className={`carregando ${compacto ? 'carregando-compacto' : ''}`} role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{texto}</span>
    </div>
  );
}
