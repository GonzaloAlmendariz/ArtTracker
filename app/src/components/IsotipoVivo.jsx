// Isotipo del riel (M3). Misma geometría que public/brand/isotipo.svg y la
// firma de arranque (D24), en línea para que sus piezas se muevan: al abrir la
// app las barras crecen y el hito llega al final, retomando la firma de
// arranque; al pasar el cursor, las barras retroceden en escalera y el hito gira.
// Los colores salen del tema: en oscuro, el isotipo se invierte solo.
export default function IsotipoVivo({ titulo = 'ArtTracker' }) {
  return (
    <svg className="isotipo-vivo" viewBox="0 0 64 64" role="img" aria-label={titulo}>
      <rect width="64" height="64" rx="15.36" fill="var(--brand-primary)" />
      <rect className="iv-pieza iv-barra" style={{ '--i': 0 }} x="8" y="40" width="20" height="8" rx="4" fill="var(--on-primary)" opacity="0.55" />
      <rect className="iv-pieza iv-barra" style={{ '--i': 1 }} x="16" y="28" width="20" height="8" rx="4" fill="var(--on-primary)" opacity="0.8" />
      <rect className="iv-pieza iv-barra" style={{ '--i': 2 }} x="26" y="16" width="16" height="8" rx="4" fill="var(--on-primary)" />
      <g className="iv-pieza iv-hito" style={{ '--i': 3 }}>
        <rect x="46" y="16" width="8" height="8" rx="1.5" transform="rotate(45 50 20)" fill="var(--on-primary)" />
      </g>
    </svg>
  );
}
