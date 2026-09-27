// Firma de arranque compartida. La geometría reproduce el isotipo canónico
// «Cascada» (D24); color, tamaño, duración y stagger proceden de los tokens de
// identidad. Las barras crecen de izquierda a derecha y el hito llega al final.
export default function BrandBootMark({ label = 'Cargando ArtTracker' }) {
  return (
    <div className="boot-mark" role="status" aria-label={label}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="15.36" fill="var(--primary)" />
        <rect className="boot-el boot-barra" style={{ '--i': 0 }} x="8" y="40" width="20" height="8" rx="4" fill="var(--on-primary)" opacity="0.55" />
        <rect className="boot-el boot-barra" style={{ '--i': 1 }} x="16" y="28" width="20" height="8" rx="4" fill="var(--on-primary)" opacity="0.8" />
        <rect className="boot-el boot-barra" style={{ '--i': 2 }} x="26" y="16" width="16" height="8" rx="4" fill="var(--on-primary)" />
        <g className="boot-el boot-hito" style={{ '--i': 3 }}>
          <rect x="46" y="16" width="8" height="8" rx="1.5" transform="rotate(45 50 20)" fill="var(--on-primary)" />
        </g>
      </svg>
    </div>
  );
}
