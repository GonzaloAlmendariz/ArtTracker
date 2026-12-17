// Anuncio para lectores de pantalla: una sola zona viva, cortés y oculta,
// compartida por toda la app (llegada a un elemento, avisos de Astryx).
// Se vacía y se vuelve a llenar en el siguiente cuadro para que un mismo
// texto dicho dos veces se lea las dos. Los textos que llegan antes de ese
// cuadro (dos avisos a la vez, o un aviso y una llegada) se juntan en uno
// solo en vez de pisarse.
let pendientes = [];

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
  pendientes.push(String(texto).trim().replace(/[.\s]+$/, ''));
  if (pendientes.length > 1) return;
  region.textContent = '';
  requestAnimationFrame(() => {
    const juntos = pendientes.filter(Boolean).join('. ');
    pendientes = [];
    region.textContent = juntos;
  });
}
