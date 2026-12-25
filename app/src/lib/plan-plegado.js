// Qué macros abre el Plan al entrar: las terminadas quedan en una línea y lo
// demás se ve. Lo que la persona contrae o expande a mano se recuerda en este
// aparato; no va en los datos, porque es del uso y no del estudio.
const claveDe = (proyectoId) => `arttracker:plan-contraido:${proyectoId}`;
const almacenPorDefecto = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const textos = (lista) => (Array.isArray(lista) ? lista.filter((id) => typeof id === 'string') : []);

export function macrosTerminadas(macros, micros) {
  const conMicros = new Set(micros.map((micro) => micro.macroId).filter(Boolean));
  return macros.filter((macro) => macro.estado === 'hecha' && conMicros.has(macro.id)).map((macro) => macro.id);
}

export function plegadoAlAbrir(proyectoId, terminadas, almacen = almacenPorDefecto()) {
  let guardado = {};
  try { guardado = JSON.parse(almacen?.getItem(claveDe(proyectoId)) ?? '{}') ?? {}; } catch { /* sin almacenamiento */ }
  const abiertas = new Set(textos(guardado.abiertas));
  return new Set([...terminadas.filter((id) => !abiertas.has(id)), ...textos(guardado.contraidas)]);
}

// Solo se guarda lo que se aparta de lo que la app haría sola: así una macro
// que termina después también se recoge.
export function recordarPlegado(proyectoId, contraidas, terminadas, almacen = almacenPorDefecto()) {
  const guardar = {
    contraidas: [...contraidas].filter((id) => !terminadas.includes(id)),
    abiertas: terminadas.filter((id) => !contraidas.has(id)),
  };
  try {
    if (guardar.contraidas.length || guardar.abiertas.length) almacen?.setItem(claveDe(proyectoId), JSON.stringify(guardar));
    else almacen?.removeItem(claveDe(proyectoId));
  } catch { /* sin almacenamiento */ }
}

// La micro de hoy: la que empieza hoy o antes, termina hoy o después y sigue abierta.
export const esDeHoy = ({ inicio, fin, estado, noAplica }, hoy) =>
  estado !== 'hecha' && !noAplica && Boolean(inicio) && inicio <= hoy && (fin ?? inicio) >= hoy;
