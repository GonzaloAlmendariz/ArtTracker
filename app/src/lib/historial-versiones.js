// Historial de versiones de un entregable (versión 2, tanda 11): cada envío
// es una versión, y cada versión dice lo que cambió. Se arma con lo que ya
// guarda el ciclo de revisión (`entregable.rondas`, lib/revision.js):
//   - `ronda.cambios`: qué trae la versión, en palabras de quien la envía o
//     de quien la recibe (opcional, hasta MAX_TEXTO_CAMBIOS caracteres);
//   - las observaciones de la devolución anterior que quedaron atendidas;
//   - el archivo de Drive, comparado con el de la versión anterior;
//   - si llegó a tiempo y cómo terminó su revisión.
// Lógica pura: lecturas (entregable) => filas, y productores (data) => data.
import { fmtCorto } from './domain.js';
import { MAX_TEXTO_CAMBIOS, normalizarRondas } from './revision.js';
import { leerDevolucion } from './devolucion.js';
import { enlaceDrive, normalizarArchivo } from './drive-versiones.js';
import { diaDe, diaDeLlegada, puntualidadDeRonda, textoPuntualidad } from './recorrido-entregable.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const DIA_MS = 86400000;

// El texto de «qué cambió», limpio: sin espacios de más, con saltos de línea
// (una idea por línea) y con tope.
export function textoDeCambios(valor) {
  if (typeof valor !== 'string') return '';
  return valor.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXTO_CAMBIOS);
}

// Las líneas del texto de cambios, sin viñetas, para mostrarlas como lista.
export const lineasDeCambios = (valor) => textoDeCambios(valor)
  .split('\n')
  .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
  .filter(Boolean);

// Lo que se lee del archivo de una versión. La vista del equipo trae solo su
// nombre y su último cambio (sin id ni enlace): se compara por nombre.
const leerArchivo = (archivo) => {
  const completo = normalizarArchivo(archivo);
  if (completo) return completo;
  const nombre = typeof archivo?.nombre === 'string' ? archivo.nombre.trim().slice(0, 200) : '';
  const modificado = typeof archivo?.modificado === 'string' && Number.isFinite(Date.parse(archivo.modificado)) ? archivo.modificado : null;
  const id = typeof archivo?.id === 'string' && /^[\w-]{10,200}$/.test(archivo.id) ? archivo.id : null;
  const enlace = enlaceDrive(archivo?.enlace);
  return nombre || id ? { ...(id ? { id } : {}), ...(nombre ? { nombre } : {}), ...(modificado ? { modificado } : {}), ...(enlace ? { enlace } : {}) } : null;
};

// El archivo de una versión comparado con el de la anterior.
// 'primero' | 'mismo' | 'actualizado' | 'otro' | null (sin archivo).
export function cambioDeArchivo(archivo, anterior) {
  const actual = leerArchivo(archivo);
  if (!actual) return null;
  const previo = leerArchivo(anterior);
  if (!previo) return 'primero';
  const mismo = actual.id && previo.id ? actual.id === previo.id : actual.nombre === previo.nombre;
  if (!mismo) return 'otro';
  return actual.modificado && previo.modificado && Date.parse(actual.modificado) > Date.parse(previo.modificado) ? 'actualizado' : 'mismo';
}

const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Cuántas horas o días estuvo en revisión, en palabras.
function duracion(desde, hasta) {
  const ms = Date.parse(hasta) - Date.parse(desde);
  if (!Number.isFinite(ms) || ms < 0) return null;
  const dias = Math.round(ms / DIA_MS);
  if (dias >= 1) return contar(dias, 'día', 'días');
  const horas = Math.max(1, Math.round(ms / 3600000));
  return contar(horas, 'hora', 'horas');
}

// Lo observado, contado como se lee: sin el saludo ni la despedida.
const puntosObservados = (ronda) => (ronda.observaciones?.length ? leerDevolucion(ronda).puntos : []);

// Cómo terminó (o en qué va) la revisión de una versión.
function resultadoDe(ronda, entregable, esUltima) {
  if (ronda.resultado === 'visto_bueno') {
    return { tono: 'ok', texto: esUltima && entregable?.estado === 'entregado' ? 'Visto bueno y entregada' : 'Visto bueno' };
  }
  if (ronda.resultado === 'comentarios') {
    const n = puntosObservados(ronda).length;
    return { tono: 'devuelta', texto: n ? `Devuelta con ${contar(n, 'observación', 'observaciones')}` : 'Devuelta con comentarios' };
  }
  if (!esUltima) return { tono: 'neutro', texto: 'Sin revisión registrada' };
  return ronda.revisionDesde
    ? { tono: 'revision', texto: 'En revisión' }
    : { tono: 'revision', texto: 'Espera revisión' };
}

// Las versiones de un entregable, de la más reciente a la primera.
// nombreDe(id) da el nombre de una persona (o null si ya no está).
// Cada versión: { n, enviadoEn, sinHora, quien, archivo, cambioArchivo, adjuntos,
//   cambios: [líneas escritas], atendidas: { resueltas, total, deRonda } | null,
//   puntualidad: texto | null, tarde, resultado: { tono, texto },
//   enRevision: texto | null, plazoCorreccion, vigente }
export function historialDeVersiones(entregable, { nombreDe = () => null } = {}) {
  const rondas = normalizarRondas(entregable?.rondas);
  // Las rondas tal como vienen (mismo filtro que normalizarRondas): la vista
  // del equipo trae un archivo sin id que la normalización descarta.
  const crudas = lista(entregable?.rondas).filter((r) => r && Number.isFinite(Date.parse(r.enviadoEn)));
  const archivoDe = (i) => (i >= 0 ? crudas[i]?.archivo ?? rondas[i]?.archivo : null);
  const versiones = rondas.map((ronda, i) => {
    const anterior = i > 0 ? rondas[i - 1] : null;
    const esUltima = i === rondas.length - 1;
    const quien = ronda.enviadoPor ? (nombreDe(ronda.enviadoPor) ?? 'Alguien que ya no está en el equipo') : null;
    // Lo observado en la devolución anterior: cuánto quedó resuelto.
    const observadas = anterior?.resultado === 'comentarios' ? puntosObservados(anterior) : [];
    const atendidas = observadas.length
      ? { resueltas: observadas.filter((o) => o.resuelta).length, total: observadas.length, deRonda: anterior.n }
      : null;
    const puntualidad = puntualidadDeRonda(entregable, i);
    const cierre = ronda.cerradaEn ?? null;
    return {
      n: ronda.n,
      enviadoEn: ronda.enviadoEn,
      sinHora: Boolean(ronda.llegoSinHora),
      quien,
      enviadoPor: ronda.enviadoPor ?? null,
      archivo: leerArchivo(archivoDe(i)),
      cambioArchivo: cambioDeArchivo(archivoDe(i), archivoDe(i - 1)),
      // Los archivos que se subieron por la app con esta versión (lib/adjuntos.js).
      adjuntos: lista(ronda.adjuntos),
      // Lo que quien envió dijo que esta versión no trae (lib/piezas-de-entrega.js).
      noVa: lista(ronda.noVa),
      cambios: lineasDeCambios(ronda.cambios),
      atendidas,
      puntualidad: puntualidad.dias == null ? null : textoPuntualidad(puntualidad),
      tarde: Boolean(puntualidad.dias),
      resultado: resultadoDe(ronda, entregable, esUltima),
      enRevision: cierre ? duracion(ronda.revisionDesde ?? ronda.enviadoEn, cierre) : null,
      plazoCorreccion: ronda.resultado === 'comentarios' ? ronda.plazoCorreccion : null,
      vigente: esUltima,
      abierta: !ronda.resultado,
    };
  });
  return versiones.reverse();
}

// Lo que cambió en una versión, en frases cortas (para una fila o un aviso).
export function frasesDeCambio(version) {
  if (!version) return [];
  const frases = [...version.cambios];
  if (version.atendidas) {
    const { resueltas, total, deRonda } = version.atendidas;
    const cuales = total === 1 ? 'la observación' : `las ${total} observaciones`;
    // Mientras se revisa, lo resuelto aún se está verificando.
    if (version.abierta) {
      frases.push(resueltas
        ? `Responde a ${cuales} de la versión ${deRonda}. Verificadas: ${resueltas}`
        : `Responde a ${cuales} de la versión ${deRonda}, por verificar`);
    } else frases.push(resueltas === total
      ? `Atiende ${cuales} de la versión ${deRonda}`
      : `Atiende ${resueltas} de ${contar(total, 'observación', 'observaciones')} de la versión ${deRonda}`);
  }
  const nombre = version.archivo?.nombre ? `"${version.archivo.nombre}"` : 'el archivo';
  if (version.cambioArchivo === 'otro') frases.push(`Otro archivo: ${nombre}`);
  if (version.cambioArchivo === 'actualizado' && version.archivo?.modificado) frases.push(`El mismo archivo, actualizado el ${fmtCorto(diaDe(version.archivo.modificado))}`);
  if (version.cambioArchivo === 'mismo') frases.push('El mismo archivo, sin cambios en Drive');
  return frases;
}

// Resumen de una línea para encabezados: «3 versiones, la última del 14 dic».
export function resumenDeVersiones(entregable) {
  const rondas = normalizarRondas(entregable?.rondas);
  if (!rondas.length) return 'Sin versiones enviadas';
  const ultima = diaDeLlegada(rondas.at(-1));
  return `${contar(rondas.length, 'versión', 'versiones')}, la última del ${fmtCorto(ultima)}`;
}

// ── Productores ─────────────────────────────────────────────────────────────
const cambiarRonda = (d, proyectoId, entregableId, n, cambio) => {
  let hecho = false;
  const proyectos = lista(d?.proyectos).map((p) => {
    if (p.id !== proyectoId) return p;
    const entregables = lista(p.entregables).map((e) => {
      if (e.id !== entregableId) return e;
      const rondas = lista(e.rondas);
      const i = rondas.findIndex((r, j) => (r?.n ?? j + 1) === n);
      if (i < 0) return e;
      const siguiente = cambio(rondas[i]);
      if (siguiente === rondas[i]) return e;
      hecho = true;
      return { ...e, rondas: rondas.map((r, j) => (j === i ? siguiente : r)) };
    });
    return { ...p, entregables };
  });
  return hecho ? { ...d, proyectos } : d;
};

// Anota (o corrige) qué cambió en la versión `n`. Un texto vacío lo quita.
export const anotarCambiosDeVersion = ({ proyectoId, entregableId, n, cambios }) => (d) => {
  const nota = textoDeCambios(cambios);
  return cambiarRonda(d, proyectoId, entregableId, Number(n), (ronda) => {
    if ((ronda.cambios ?? '') === nota) return ronda;
    if (nota) return { ...ronda, cambios: nota };
    const { cambios: _fuera, ...resto } = ronda;
    return resto;
  });
};
