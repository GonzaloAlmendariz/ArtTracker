// Dónde empieza la app (Gonzalo, 18 dic): cada vez que se entra, en Hoy ›
// Prioridades, que para eso está. Solo recargar la página conserva la vista
// en que se estaba. Volver a abrir la app, la pestaña o el acceso directo
// (aunque el navegador recuerde la dirección con su #/ruta) empieza en
// Prioridades.

export const RUTA_DE_ENTRADA = '/panorama/hoy';

// El enlace de un correo lleva a una entrega o a una conversación. `ver` lo
// distingue de volver a abrir la app en la dirección que quedó guardada.
export const enlaceDirecto = (origen, ruta) => `${String(origen).replace(/\/$/, '')}/?ver#${ruta}`;
const TRAS_ENTRAR = 'arttracker:tras-entrar';
let abiertoConEnlace = false;

// tipo: el de PerformanceNavigationTiming ('navigate', 'reload',
// 'back_forward', 'prerender'). hash: window.location.hash. search:
// window.location.search.
export function hashDeEntrada({ hash = '', search = '', tipo = 'navigate' } = {}) {
  if (tipo === 'reload') return null;
  // La ventana del anotador (Electron) se abre con su propia ruta.
  if (/^#\/anotador\//.test(hash)) return null;
  // La demo de desarrollo y las pruebas visuales entran directo a una vista.
  if (new URLSearchParams(search).has('demo')) return null;
  if (new URLSearchParams(search).has('ver')) return null;
  const ruta = hash.replace(/^#/, '').split('?')[0];
  // Tocar un aviso abre su conversación (app/pwa/plugin.js).
  if (new URLSearchParams(search).has('aviso') && ruta === '/equipo/chat') return null;
  if (!ruta || ruta === '/' || ruta === RUTA_DE_ENTRADA) return null;
  return `#${RUTA_DE_ENTRADA}`;
}

export function tipoDeNavegacion(ventana = globalThis.window) {
  try {
    const entrada = ventana?.performance?.getEntriesByType?.('navigation')?.[0];
    if (entrada?.type) return entrada.type;
    // Navegadores viejos: performance.navigation.type 1 = recarga.
    if (ventana?.performance?.navigation?.type === 1) return 'reload';
  } catch { /* sin datos de navegación: se trata como entrada nueva */ }
  return 'navigate';
}

// Con la sesión vencida, un enlace pide entrar primero: a dónde iba se guarda
// en esta pestaña y se retoma después. Se lee una sola vez.
export function recordarParaDespuesDeEntrar(ventana = globalThis.window) {
  if (!abiertoConEnlace) return;
  try { ventana.sessionStorage.setItem(TRAS_ENTRAR, ventana.location.hash); } catch { /* sin memoria: empieza en Prioridades */ }
}
function trasEntrar(ventana) {
  try {
    const guardado = ventana.sessionStorage?.getItem(TRAS_ENTRAR) ?? null;
    if (guardado) ventana.sessionStorage.removeItem(TRAS_ENTRAR);
    return /^#\//.test(guardado ?? '') ? guardado : null;
  } catch { return null; }
}

// Se llama una vez, antes de montar el router.
export function empezarEnPrioridades(ventana = globalThis.window) {
  if (!ventana?.location || !ventana.history?.replaceState) return;
  const { hash, search, pathname } = ventana.location;
  const marcas = new URLSearchParams(search);
  const pendiente = trasEntrar(ventana);
  abiertoConEnlace = marcas.has('ver') || marcas.has('aviso') || Boolean(pendiente);
  const nuevo = pendiente && !hash ? pendiente : hashDeEntrada({ hash, search, tipo: tipoDeNavegacion(ventana) });
  // La marca vale una vez: al volver a abrir la app, empieza en Prioridades.
  const sinMarca = marcas.has('aviso') || marcas.has('ver') ? '' : search;
  if (!nuevo && sinMarca === search) return;
  ventana.history.replaceState(null, '', `${pathname}${sinMarca}${nuevo ?? hash}`);
}
