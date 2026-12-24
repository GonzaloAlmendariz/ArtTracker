import CifraViva from './CifraViva.jsx';
import './indicadores.css';

// Cifras con su rótulo, una junto a otra, en vez de una frase que las cuente
// (dueño, 22 dic 2026). `tono`: ok, warn o danger; `ayuda`: globo con el detalle.
export default function Indicadores({ items, label, enLinea = false }) {
  const visibles = items.filter(Boolean);
  if (!visibles.length) return null;
  const clase = enLinea ? 'indicadores' : 'indicadores indicadores--rejilla';
  // Con `alTocar`, la cifra filtra la lista de abajo; `activo` es la elegida.
  if (visibles.some((item) => item.alTocar)) {
    return (
      <div className={`${clase} indicadores--botones`} role="group" aria-label={label}>
        {visibles.map((item) => {
          const Pieza = item.alTocar ? 'button' : 'div';
          return (
            <Pieza key={item.etiqueta} {...(item.alTocar && { type: 'button', 'aria-pressed': Boolean(item.activo), onClick: item.alTocar })}
              title={item.ayuda} data-tono={item.valor ? item.tono : undefined}>
              <span className="indicadores-rotulo">{item.etiqueta}</span>
              <span className="indicadores-cifra tnum"><CifraViva valor={item.valor} /></span>
            </Pieza>
          );
        })}
      </div>
    );
  }
  return (
    <dl className={clase} aria-label={label}>
      {visibles.map((item) => (
        <div key={item.etiqueta} title={item.ayuda} data-tono={item.valor ? item.tono : undefined}>
          <dt>{item.etiqueta}</dt>
          <dd className="tnum"><CifraViva valor={item.valor} /></dd>
        </div>
      ))}
    </dl>
  );
}

// Lo de una lista agrupada (Hoy, Mi día): cuánto hay en cada grupo. La cuenta
// se lee aquí y no se repite en el título de cada grupo.
export function IndicadoresDeGrupos({ grupos, porGrupo, label }) {
  const items = grupos.map((g) => {
    const valor = porGrupo[g.id]?.length ?? 0;
    return valor > 0 && { valor, etiqueta: g.titulo, tono: g.id === 'atrasado' ? 'danger' : undefined };
  }).filter(Boolean);
  if (!items.length) return <p className="indicadores-vacio">Nada pendiente</p>;
  return <Indicadores items={items} label={label} enLinea />;
}
