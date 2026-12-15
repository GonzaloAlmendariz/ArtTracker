// «Ver como equipo» (tanda 3 del plan del equipo): coordinación abre la app
// con ?como=equipo y ve exactamente la vista del equipo que arma el servidor
// (GET /api/equipo/vista), en solo lectura. Salir vuelve a la dirección sin
// el parámetro. Solo en la app web: la ventana de escritorio no navega
// (main.cjs cancela toda navegación del renderer, por seguridad).

const PARAMETRO = 'como';
const VALOR = 'equipo';

export function esComoEquipo(search) {
  return new URLSearchParams(search ?? '').get(PARAMETRO) === VALOR;
}

// La dirección para entrar o salir del modo, conservando el resto.
export function direccionComoEquipo(href, activo) {
  const url = new URL(href);
  if (activo) url.searchParams.set(PARAMETRO, VALOR);
  else url.searchParams.delete(PARAMETRO);
  return url.href;
}

export const COMO_EQUIPO = import.meta.env?.VITE_BACKEND === 'nube'
  && typeof window !== 'undefined' && esComoEquipo(window.location?.search);

export function verComoEquipo(activo) {
  if (typeof window === 'undefined') return;
  window.location.assign(direccionComoEquipo(window.location.href, activo));
}

// Quién entró, para «Tu espacio» (tanda 6): en la app web, GET /api/yo
// ({ personaId, rol, editor }); en el escritorio o la demo, null y la vista
// usa «Mi perfil». Se pide una sola vez por carga.
let yoPedido = null;
export function pedirYo(fetchImpl = typeof fetch === 'function' ? fetch : null) {
  if (import.meta.env?.VITE_BACKEND !== 'nube' || !fetchImpl) return Promise.resolve(null);
  yoPedido ??= fetchImpl('/api/yo', { credentials: 'same-origin', cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return yoPedido;
}

// La vista del equipo marca a su público (vistaEquipo: data.vista).
export const esVistaDelEquipo = (data) => data?.vista === 'equipo' || data?.ajustes?.publico === 'equipo';
