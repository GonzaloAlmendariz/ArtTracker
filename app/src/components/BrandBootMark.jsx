// Firma de arranque compartida. La geometría reproduce el isotipo canónico
// «Cascada» (D24); color, tamaño, duración y stagger proceden de los tokens de
// identidad. Las barras crecen de izquierda a derecha y el hito llega al final.
export default function BrandBootMark({ label = 'Cargando ArtTracker' }) {
  return (
    <div className="boot-mark" role="status" aria-label={label}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="15.36" fill="var(--primary)" />
        <rect className="boot-el boot-barra" style={{ '--i': 0 }} x="11" y="40" width="21" height="7.5" rx="3.75" fill="var(--on-primary)" opacity="0.5" />
        <rect className="boot-el boot-barra" style={{ '--i': 1 }} x="20" y="28.25" width="23" height="7.5" rx="3.75" fill="var(--on-primary)" opacity="0.78" />
        <rect className="boot-el boot-barra" style={{ '--i': 2 }} x="30" y="16.5" width="15" height="7.5" rx="3.75" fill="var(--on-primary)" />
        <g className="boot-el boot-hito" style={{ '--i': 3 }}>
          <rect x="46.6" y="16" width="8.5" height="8.5" rx="1.6" transform="rotate(45 50.85 20.25)" fill="var(--on-primary)" />
        </g>
      </svg>
    </div>
  );
}
