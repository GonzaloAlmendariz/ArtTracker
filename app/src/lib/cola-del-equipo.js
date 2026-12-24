// Lo que el equipo marca sin conexión (dueño, 23 dic): el paso queda marcado y
// se guarda solo al volver. Solo cosas suyas que no pierden sentido si llegan
// más tarde; un envío, un pedido de plazo o el reporte sí piden conexión.
//
// Una fila por pedido: { op, args, personaId, en }. El último de una misma cosa
// reemplaza al anterior, y «marcar» con «desmarcar» se anulan.
const CLAVE = 'arttracker.pendientes-equipo.v1';
const DIAS = 7;

export const PUEDE_ESPERAR = new Set(['equipo.marcar_paso', 'equipo.en_ello', 'equipo.avisar_terminada', 'equipo.retirar_aviso']);
export const puedenEsperar = (pedidos) => pedidos.length > 0 && pedidos.every((p) => PUEDE_ESPERAR.has(p.op));

const TEMA = { 'equipo.avisar_terminada': 'aviso', 'equipo.retirar_aviso': 'aviso', 'equipo.en_ello': 'empezar', 'equipo.marcar_paso': 'paso' };
const mismaCosa = (a, b) => a.personaId === b.personaId && TEMA[a.op] === TEMA[b.op]
  && a.args.tipo === b.args.tipo && a.args.id === b.args.id && (a.args.pasoId ?? null) === (b.args.pasoId ?? null);
const alReves = (a, b) => a.op !== b.op || (a.args.hecho !== false) !== (b.args.hecho !== false);

export function sumarALaCola(cola, pedidos, { personaId, ahora }) {
  return pedidos.reduce((previa, { op, args }) => {
    const nuevo = { op, args, personaId, en: ahora };
    // Marcar y arrepentirse antes de que vuelva la conexión no deja nada por
    // enviar: el servidor no se enteró y respondería que no hay qué desmarcar.
    if (previa.some((x) => mismaCosa(x, nuevo) && alReves(x, nuevo))) return previa.filter((x) => !mismaCosa(x, nuevo));
    return [...previa.filter((x) => !mismaCosa(x, nuevo)), nuevo];
  }, cola);
}

export function leerCola(almacen = globalThis.localStorage, ahora = Date.now()) {
  try {
    const cola = JSON.parse(almacen?.getItem(CLAVE) ?? '[]');
    return Array.isArray(cola) ? cola.filter((x) => PUEDE_ESPERAR.has(x?.op) && x.args && x.personaId && ahora - Date.parse(x.en) < DIAS * 86400000) : [];
  } catch { return []; }
}
export function guardarCola(cola, almacen = globalThis.localStorage) {
  try {
    if (cola.length) almacen?.setItem(CLAVE, JSON.stringify(cola));
    else almacen?.removeItem(CLAVE);
    return true;
  } catch { return false; }
}

// Sin conexión, sesión vencida o servidor caído: se vuelve a probar después.
const PASAJERO = /^(red|\d{3}|sin_sesion|acceso_abierto|equipo_cerrado|version_vieja)$/;

// Envía en orden lo de esta persona. `operar` responde { ok, codigo, error }.
// Si se corta la conexión, lo que falta se queda; lo que el servidor rechaza
// (la actividad cambió mientras tanto) sale de la cola y se devuelve, para
// decirlo.
export async function vaciarCola(cola, personaId, operar) {
  let quedan = cola;
  const rechazados = [];
  let datos = null;
  for (const pedido of cola.filter((x) => x.personaId === personaId)) {
    const r = await operar([{ op: pedido.op, args: pedido.args }]);
    if (!r?.ok && PASAJERO.test(String(r?.codigo ?? 'red'))) break;
    quedan = quedan.filter((x) => x !== pedido);
    if (r?.ok) datos = r.datos ?? datos; else rechazados.push({ ...pedido, error: r?.error ?? '' });
  }
  return { quedan, rechazados, datos };
}
