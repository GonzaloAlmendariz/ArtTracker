// El ciclo de revisión de un producto, como lo muestra Por revisar (dueño,
// 22 dic 2026: «no está dando a entender en qué flujo estamos, en qué etapa
// vamos, en qué ronda de correcciones estamos, cuánto es el tiempo que ellos
// disponen»): las etapas en orden, las rondas y el plazo. Lectura pura sobre
// `entregable.rondas` (lib/revision.js).
import { diffDays, fmtCorto } from './domain.js';
import { cicloDe, diaEnFrase, normalizarRondas, observacionesDeTexto } from './revision.js';
import { leerDevolucion } from './devolucion.js';
import { diaDe, diaDeLlegada } from './recorrido-entregable.js';
import { LIMITE_MADRUGADA, enSuMadrugada } from './momento-dia.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const conMayuscula = (texto) => texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
const sinArticulo = (fecha, hoy) => conMayuscula(diaEnFrase(fecha, hoy).replace(/^el /, ''));

export const nombreVersion = (n) => (n > 1 ? `Versión ${n}, subsanada` : `Versión ${n}`);

// Un plazo contra hoy: la fecha y cuánto queda. «Hoy» y «Mañana» ya lo dicen.
export function lecturaDePlazo(fecha, hoy, ahora = null) {
  if (!ISO.test(fecha ?? '')) return null;
  const dias = diffDays(hoy, fecha);
  const n = Math.abs(dias);
  const cuenta = `${n} ${n === 1 ? 'día' : 'días'}`;
  return {
    fecha: sinArticulo(fecha, hoy),
    resto: dias < 0 ? `${cuenta} de atraso` : dias > 1 ? `Quedan ${cuenta}` : dias === 0 && enSuMadrugada(hoy, ahora) ? LIMITE_MADRUGADA : null,
    vencido: dias < 0,
  };
}

// En qué está, en dos o tres palabras.
export function estadoDelCiclo(entregable, hoy) {
  const { fase, plazo } = cicloDe(entregable);
  if (fase === 'listo') return { texto: 'Espera tu revisión', tono: 'warn' };
  if (fase === 'revision') return { texto: 'En tu revisión', tono: 'primary' };
  if (fase === 'comentarios') return plazo && plazo < hoy ? { texto: 'Subsanación atrasada', tono: 'danger' } : { texto: 'En subsanación', tono: 'primary' };
  if (fase === 'visto_bueno') return { texto: 'Por enviar', tono: 'success' };
  return null;
}

// Las etapas hasta la entrega: { id, nombre, cuando, estado: hecha | actual |
// pendiente | por-definir }. Con más de dos versiones empieza en la penúltima; las
// anteriores se leen en sus rondas.
export function etapasDelCiclo(entregable, hoy) {
  const ciclo = cicloDe(entregable);
  const rondas = normalizarRondas(entregable?.rondas);
  const dia = (instante) => conMayuscula(corta(diaDe(instante), hoy));
  const etapas = [];
  for (const r of rondas.slice(-2)) {
    etapas.push({ id: `version-${r.n}`, nombre: `Versión ${r.n}`, cuando: conMayuscula(corta(diaDeLlegada(r), hoy)), estado: 'hecha' });
    if (r.resultado === 'comentarios') etapas.push({ id: `ronda-${r.n}`, nombre: `Observaciones, ronda ${r.n}`, cuando: dia(r.cerradaEn), estado: 'hecha' });
    else if (!r.resultado) etapas.push({ id: 'revision', nombre: 'Tu revisión', cuando: r.revisionDesde ? `Desde ${corta(diaDe(r.revisionDesde), hoy)}` : 'Por empezar', estado: 'actual' });
  }
  if (ciclo.fase === 'comentarios') {
    etapas.push(
      { id: 'subsanacion', nombre: 'Subsanación', cuando: ciclo.plazo ? `Hasta ${corta(ciclo.plazo, hoy)}` : null, estado: 'actual' },
      { id: `version-${ciclo.ronda + 1}`, nombre: `Versión ${ciclo.ronda + 1}`, cuando: null, estado: 'pendiente' },
    );
  }
  const aprobado = ciclo.fase === 'visto_bueno';
  const aprobada = aprobado ? rondas.at(-1)?.cerradaEn : null;
  // Hasta que lo decidas, la versión que se revisa puede cerrar el ciclo o abrir
  // otra ronda (dueño, 22 dic 2026: «el salto entre la versión 2 y el visto
  // bueno no está confirmado del todo todavía»).
  const enJuego = ciclo.fase === 'comentarios' ? ciclo.ronda + 1 : ciclo.ronda;
  etapas.push(
    aprobado
      ? { id: 'visto-bueno', nombre: 'Visto bueno', cuando: aprobada ? dia(aprobada) : null, estado: 'hecha' }
      : { id: 'visto-bueno', nombre: `Visto bueno o versión ${enJuego + 1}`, cuando: null, estado: 'por-definir' },
  );
  // Lo interno termina con el visto bueno.
  if (entregable?.clase !== 'interno') etapas.push(
    { id: 'entrega', nombre: 'Entrega', cuando: ISO.test(entregable?.fecha ?? '') ? conMayuscula(corta(entregable.fecha, hoy)) : null, estado: aprobado ? 'actual' : 'pendiente' },
  );
  return etapas;
}
function corta(fecha, hoy) {
  if (!fecha) return '';
  const frase = diaEnFrase(fecha, hoy);
  return frase.startsWith('el ') ? fmtCorto(fecha) : frase;
}

// Lo observado en una ronda, listo para leer. `marcable` es false en las
// devoluciones antiguas, escritas de corrido y sin lista guardada.
export function observacionesDeRonda(ronda) {
  if (ronda?.resultado !== 'comentarios') return null;
  const marcable = Boolean(ronda.observaciones?.length);
  const lectura = leerDevolucion({ mensaje: ronda.mensaje, observaciones: marcable ? ronda.observaciones : observacionesDeTexto(ronda.comentarios) });
  return { ronda: ronda.n, marcable, devueltaEn: ronda.cerradaEn, ...lectura, resueltas: lectura.puntos.filter((p) => p.resuelta).length };
}

// Al verificar, primero lo que el equipo no marcó como corregido, si marcó
// alguna. El orden no cambia mientras se verifica.
export function porVerificar(puntos) {
  return puntos.some((p) => p.marcada) ? [...puntos.filter((p) => !p.marcada), ...puntos.filter((p) => p.marcada)] : puntos;
}

// El número con que se lee una observación en su ronda; null si ya no está.
export function observacionDe(entregable, observacionId) {
  if (!observacionId) return null;
  const ronda = normalizarRondas(entregable?.rondas).find((r) => r.observaciones?.some((o) => o.id === observacionId));
  const i = observacionesDeRonda(ronda)?.puntos.findIndex((p) => p.ids.includes(observacionId)) ?? -1;
  return i < 0 ? null : i + 1;
}
