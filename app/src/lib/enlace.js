// Un enlace escrito o pegado, listo para abrir. "meet.google.com/abc", sin
// https://, abriría una página de ArtTracker que no existe. Lo que no es una
// dirección (javascript:, data:) no se abre.
export function enlaceParaAbrir(valor) {
  const dicho = String(valor ?? '').trim();
  if (!dicho || /^(?:javascript|data|vbscript|file|blob):/i.test(dicho)) return null;
  return /^(?:[a-z][a-z0-9+.-]*:\/\/|mailto:|tel:)/i.test(dicho) ? dicho : `https://${dicho.replace(/^\/+/, '')}`;
}

// La ruta de un enlace a esta misma app, copiado de la barra de direcciones, o
// null si lleva a otro sitio. En otra pestaña empezaría en Hoy (lib/entrada.js).
export function rutaPropia(url, origen = globalThis.location?.origin) {
  try {
    const dicho = new URL(url);
    return origen && dicho.origin === origen && dicho.pathname === '/' && dicho.hash.startsWith('#/') ? dicho.hash.slice(1) : null;
  } catch { return null; }
}
