// Firma de arranque compartida. La geometría reproduce el isotipo canónico;
// color, tamaño, duración y stagger proceden de los tokens de identidad.
export default function BrandBootMark({ label = 'Cargando ArtTracker' }) {
  return (
    <div className="boot-mark" role="status" aria-label={label}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="15.36" fill="var(--primary)" />
        <polyline className="boot-el" style={{ '--i': 0 }} points="14,48 26,40 34,44 46,26" fill="none" stroke="var(--on-primary)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle className="boot-el" style={{ '--i': 1 }} cx="14" cy="48" r="3.25" fill="var(--on-primary)" />
        <circle className="boot-el" style={{ '--i': 2 }} cx="34" cy="44" r="3.25" fill="var(--on-primary)" />
        <polygon className="boot-el" style={{ '--i': 3 }} points="52,20 49.78,30.54 43.12,26.1" fill="var(--on-primary)" />
      </svg>
    </div>
  );
}
