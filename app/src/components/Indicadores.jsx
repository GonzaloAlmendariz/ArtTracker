import './indicadores.css';

// Cifras con su rótulo, una junto a otra, en vez de una frase que las cuente
// (dueño, 22 dic 2026). `tono`: ok, warn o danger.
export default function Indicadores({ items, label }) {
  const visibles = items.filter(Boolean);
  if (!visibles.length) return null;
  return (
    <dl className="indicadores" aria-label={label}>
      {visibles.map((item) => (
        <div key={item.etiqueta} data-tono={item.valor ? item.tono : undefined}>
          <dt>{item.etiqueta}</dt>
          <dd className="tnum">{item.valor}</dd>
        </div>
      ))}
    </dl>
  );
}
