// Anuncio para lectores de pantalla: una sola zona viva, cortés y oculta,
// compartida por toda la app (llegada a un elemento, avisos de Astryx).
// Se vacía y se vuelve a llenar en el siguiente cuadro para que un mismo
// texto dicho dos veces se lea las dos.
export function anunciar(texto) {
  if (!texto || typeof document === 'undefined') return;
  let region = document.getElementById('anuncio-app');
  if (!region) {
    region = document.createElement('div');
    region.id = 'anuncio-app';
    region.className = 'sr-only';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.appendChild(region);
  }
  region.textContent = '';
  requestAnimationFrame(() => { region.textContent = texto; });
}
