// Lo que ya contó el equipo o ya cambió en el plan, dicho en una frase para el
// reporte del día. La línea sabe de qué actividad habla: la frase entra con esa
// respuesta y no se vuelve a preguntar. Lo que el plan ya tiene solo se cuenta.
import { conArticulo } from './completar.js';
import { conDia, deIso } from './dias.js';
import { anclaDe, loLeido } from './nota.js';
import { may, min, nor, plural } from './palabras.js';

const conPunto = (t) => (/[.!?]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);
const MUEVE = { terminada: 'hecho', reprogramada: 'fin' };
const esAccion = (n) => /^[a-zñ]{2,}(?:ar|er|ir)\s/.test(nor(n)) && conArticulo(n) === min(n);
// "Carla envía la base…" es un encargo escrito por alguien, no el nombre de una actividad.
const esActividad = (c) => !c.clave || /^(?:macro|micro):/.test(c.clave);

// { frase, cambio }: `cambio` es lo que mueve en el plan ({ o, t }), o null.
// `nombreDe(id)`: el nombre corto de una persona. `cambia(clave)`: la actividad
// está en el plan y sigue abierta.
export function fraseDeLinea(c, { nombreDe = () => null, cambia = () => true } = {}) {
  if (c.que === 'decision') return c.texto ? { frase: conPunto(may(c.texto)), cambio: null } : null;
  if (!c.nombre) return null;
  const quien = (c.quienes ?? []).map(nombreDe).find(Boolean);
  const motivo = c.motivo?.trim() ? conPunto(c.motivo) : '';
  const suyo = conArticulo(c.nombre);
  const n = plural(c.nombre) && !esAccion(c.nombre) ? 'n' : '';
  const queda = { frase: '', cambio: null };
  if (c.que === 'reportado' && c.avance === 'extra') return { ...queda, frase: conPunto(may(c.nombre)) };
  if (!esActividad(c)) return { ...queda, frase: `${may(c.nombre)}: ${c.avance === 'terminada' ? 'listo.' : motivo ? min(motivo) : c.avance === 'nada' ? 'sin avance.' : 'en avance.'}` };
  const termino = quien ? `${quien} terminó ${esAccion(c.nombre) ? 'de ' : ''}${suyo}.` : `Terminamos ${esAccion(c.nombre) ? 'de ' : ''}${suyo}.`;
  switch (c.que) {
    case 'hecha': return { ...queda, frase: termino };
    case 'llego': return { ...queda, frase: `${plural(c.nombre) ? 'Llegaron' : 'Llegó'} ${suyo}.` };
    case 'fecha': return { ...queda, frase: `${may(suyo)} pasa${n} al ${conDia(deIso(c.a))}${motivo ? `: ${min(motivo)}` : '.'}` };
    case 'entregado': {
      const version = c.dato?.match(/^Versión (\d+) recibida$/)?.[1];
      if (version) return { ...queda, frase: `${quien ? `${quien} entregó` : 'Se recibió'} la versión ${version} de "${c.nombre}".` };
      const hizo = { Aprobado: 'Se aprobó', 'Devuelto con comentarios': 'Se devolvió con comentarios' }[c.dato] ?? 'Se entregó';
      return { ...queda, frase: `${hizo} "${c.nombre}".` };
    }
    case 'reportado': {
      const cambio = MUEVE[c.avance] && c.clave && cambia(c.clave) ? { o: MUEVE[c.avance], t: c.clave } : null;
      if (c.avance === 'terminada') return { frase: termino, cambio };
      if (c.avance === 'reprogramada') {
        if (c.a) return { frase: `${may(suyo)} pasa${n} al ${conDia(deIso(c.a))}${motivo ? `: ${min(motivo)}` : '.'}`, cambio };
        // "Pasa al jueves; el local no estuvo disponible."
        const pasa = /^(?:se )?(?:pasa|mueve|reprograma|posterga|traslada)/.test(nor(motivo));
        return { frase: `${may(suyo)} ${pasa ? min(motivo).replace(/^pasa(?=\s)/, `pasa${n}`).replace(/;\s*/, ': ') : `se reprograma${n}${motivo ? `: ${min(motivo)}` : '.'}`}`, cambio };
      }
      if (c.avance === 'trabada') return { frase: `${may(suyo)} queda${n} en espera${motivo ? `: ${min(motivo)}` : '.'}`, cambio, espera: true };
      return { frase: `${c.avance === 'nada' ? 'No se avanzó' : 'Se avanzó'} en ${suyo}${motivo ? `: ${min(motivo)}` : '.'}`, cambio };
    }
    default: return null;
  }
}

// `linea`: no lo contestó quien escribe, y no cuenta para dejar de preguntarle.
const soloSeCuenta = (x) => ({ ...anclaDe(x, null), linea: true });

// Las respuestas de la frase que se acaba de escribir entre `desde` y `hasta`:
// la actividad ya se sabe, y lo que solo se cuenta no cambia nada. Una
// respuesta puede dejar a la vista otra lectura: se repite hasta que no quede. `espera`: la
// línea dice que falta algo de fuera, y eso sí se anota.
export function anclasDeLinea(nota, { desde, hasta, cambio, espera = false }) {
  return nota.lecturas.filter((x) => x.ini >= desde && x.ini < hasta && x.op.o !== 'sobre').flatMap((x) => {
    const op = loLeido(x);
    if (!cambio) return op.o === 'cierra' || (espera && op.o === 'espera') ? [] : [soloSeCuenta(x)];
    if (cambio.o === 'ent') return op.o === 'ent' && x.op.o === 'duda' ? [anclaDe(x, x.opciones?.find((o) => o.id === cambio.id) ?? null)] : [];
    if (op.o !== cambio.o && !(cambio.o === 'fin' && op.o === 'mover')) return x.op.o === 'duda' ? [soloSeCuenta(x)] : [];
    if (x.op.o !== 'duda' && op.t === cambio.t) return [];
    const opcion = x.opciones?.find((o) => o.t === cambio.t && o.o === op.o) ?? { ...op, t: cambio.t };
    return [anclaDe(x, opcion)];
  });
}

const plano = (t) => nor(String(t ?? '').replace(/@\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_"]/g, '')).replace(/\s+/g, ' ');
const CIERRA_LO_DICHO = { hecha: ['hecho'], terminada: ['hecho'], fecha: ['fin', 'mover'], reprogramada: ['fin', 'mover'] };

// Qué líneas ya están en el reporte. `textos`: lo escrito del proyecto, en la hoja
// y ya guardado; `lecturas`: las de la hoja; `cambios`: lo que cambiaron las notas
// guardadas de ese día; `puestas`: las frases que se pusieron con un toque.
export function lineaEscrita(c, frase, { textos = [], lecturas = [], cambios = [], puestas = null } = {}) {
  if (!frase) return false;
  const todo = textos.map(plano);
  if (todo.some((t) => t.includes(plano(frase).replace(/\.$/, '')))) return true;
  // Una frase puesta con un toque y luego retocada sigue siendo la suya.
  if (puestas?.has(frase) && c.nombre && todo.some((t) => t.includes(plano(c.nombre)))) return true;
  if (cambios.some((x) => x.que === c.que && x.nombre === c.nombre)) return true;
  const dicen = CIERRA_LO_DICHO[c.avance] ?? CIERRA_LO_DICHO[c.que];
  return Boolean(dicen && c.clave && lecturas.some((x) => dicen.includes(x.op.o) && x.op.t === c.clave));
}
