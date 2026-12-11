// Reloj de las operaciones. En el servidor (Worker, UTC) «hoy» debe ser el día
// de Lima, no el del proceso: después de las 7 p. m. de Lima, UTC ya es
// mañana. Las operaciones reciben `ctx.hoy` y `ctx.ahora`; si no llegan, se
// calculan aquí con la zona del negocio.
export const ZONA_NEGOCIO = 'America/Lima';

export function diaEnZona(instante = new Date(), zona = ZONA_NEGOCIO) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(instante);
  const valor = (tipo) => partes.find((parte) => parte.type === tipo)?.value;
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

export function contextoCompleto(ctx = {}) {
  const instante = ctx.ahora ? new Date(ctx.ahora) : new Date();
  return {
    canal: 'interfaz',
    autor: null,
    ...ctx,
    ahora: instante.toISOString(),
    hoy: ctx.hoy ?? diaEnZona(instante, ctx.zona ?? ZONA_NEGOCIO),
  };
}
