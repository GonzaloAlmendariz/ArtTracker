// Exportar las observaciones de una ronda con la plantilla del equipo (tanda
// 6 del plan del equipo). La plantilla se define una vez en Ajustes del
// espacio: el encabezado y las columnas, en orden. Las observaciones salen
// agrupadas por punto de la pauta, listas para guardar en la carpeta del
// producto o pasarlas al cliente como sugerencias formales.
//
// Lógica pura: arma la tabla y la escribe como texto con tabulaciones (se
// pega en una hoja de cálculo), CSV (se abre en Excel) o HTML (se pega en un
// documento con formato).
import { fmtLargo, hoyISO } from './domain.js';
import { COLUMNAS_OBSERVACIONES, leerEspacio } from './espacio.js';
import { normalizarRondas } from './revision.js';

const NOMBRE_COLUMNA = new Map(COLUMNAS_OBSERVACIONES.map((c) => [c.id, c.nombre]));
const ESTADO = { pendiente: 'Pendiente', resuelta: 'Resuelta' };
const SIN_PUNTO = 'Otras observaciones';
const texto = (v) => (typeof v === 'string' ? v.trim() : '');

// Un comentario escrito de corrido (rondas anteriores a la lista de
// observaciones): una observación por línea, como las muestra revision.js.
const observacionesDeTexto = (comentarios) => String(comentarios ?? '')
  .split('\n')
  .map((linea) => linea.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
  .filter(Boolean)
  .map((textoLinea, i) => ({ id: `t${i + 1}`, texto: textoLinea, estado: 'pendiente' }));

// Rondas de un entregable que tienen observaciones, de la última a la primera.
export function rondasConObservaciones(entregable) {
  return normalizarRondas(entregable?.rondas)
    .map((r) => (r.observaciones?.length || r.resultado !== 'comentarios' ? r : { ...r, observaciones: observacionesDeTexto(r.comentarios) }))
    .filter((r) => r.observaciones?.length)
    .reverse();
}

// El día de un instante en la zona de la app (no el de UTC).
const diaDe = (instante) => {
  const fecha = instante ? new Date(instante) : null;
  return fecha && !Number.isNaN(fecha.getTime()) ? hoyISO(fecha) : '';
};

// Rellena {proyecto}, {entregable}, {ronda}, {fecha}, {organizacion}.
export function rellenarEncabezado(plantilla, valores) {
  return String(plantilla ?? '')
    .replace(/\{(\w+)\}/g, (todo, clave) => (clave in valores ? String(valores[clave] ?? '') : todo))
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

// `nombrePunto` traduce el punto guardado en la observación (su id en la
// pauta) a su nombre; sin él, se usa tal cual.
export function tablaDeObservaciones(data, { proyecto, entregable, ronda = null, nombrePunto = (p) => p } = {}) {
  const espacio = leerEspacio(data);
  const plantilla = espacio.plantillaObservaciones;
  const rondas = rondasConObservaciones(entregable);
  const elegida = (ronda ? rondas.find((r) => r.n === ronda) : rondas[0]) ?? null;
  const fechaRonda = diaDe(elegida?.cerradaEn ?? elegida?.enviadoEn);
  const valores = {
    proyecto: texto(proyecto?.nombre),
    entregable: texto(entregable?.nombre),
    ronda: elegida?.n ?? '',
    fecha: fechaRonda ? fmtLargo(fechaRonda) : '',
    organizacion: espacio.organizacion,
  };
  // Agrupadas por punto, en el orden en que aparece cada punto; lo que no
  // tiene punto va al final.
  const observaciones = (elegida?.observaciones ?? []).map((o) => ({
    ...o,
    puntoNombre: texto(o.punto) ? texto(nombrePunto(texto(o.punto))) || texto(o.punto) : '',
  }));
  const orden = [...new Set(observaciones.map((o) => o.puntoNombre))].sort((a, b) => (a ? 0 : 1) - (b ? 0 : 1));
  const ordenadas = orden.flatMap((p) => observaciones.filter((o) => o.puntoNombre === p));
  const filas = ordenadas.map((o, i) => plantilla.columnas.map((col) => {
    switch (col) {
      case 'numero': return String(i + 1);
      case 'punto': return o.puntoNombre || SIN_PUNTO;
      case 'ubicacion': return texto(o.ubicacion);
      case 'observacion': return o.detalle ? `${o.texto}\n${o.detalle}` : o.texto;
      case 'estado': return ESTADO[o.estado] ?? 'Pendiente';
      case 'ronda': return String(valores.ronda);
      case 'fecha': return valores.fecha;
      case 'entregable': return valores.entregable;
      case 'proyecto': return valores.proyecto;
      default: return '';
    }
  }));
  return {
    ronda: elegida?.n ?? null,
    encabezado: rellenarEncabezado(plantilla.encabezado, valores),
    columnas: plantilla.columnas.map((c) => NOMBRE_COLUMNA.get(c)),
    filas,
    nombreArchivo: `Observaciones - ${valores.entregable || 'producto'}${valores.ronda ? ` - versión ${valores.ronda}` : ''}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(),
  };
}

const unaLinea = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ');

export const comoTabulado = (tabla) => [
  ...tabla.encabezado,
  ...(tabla.encabezado.length ? [''] : []),
  tabla.columnas.map(unaLinea).join('\t'),
  ...tabla.filas.map((f) => f.map(unaLinea).join('\t')),
].join('\n');

// CSV con punto y coma y marca UTF-8: Excel en español lo abre en columnas y
// con tildes.
const celdaCsv = (v) => {
  const s = String(v ?? '');
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const comoCsv = (tabla) => `﻿${[
  ...tabla.encabezado.map((l) => celdaCsv(l)),
  ...(tabla.encabezado.length ? [''] : []),
  tabla.columnas.map(celdaCsv).join(';'),
  ...tabla.filas.map((f) => f.map(celdaCsv).join(';')),
].join('\r\n')}`;

const html = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const comoHtml = (tabla) => [
  ...tabla.encabezado.map((l, i) => (i === 0 ? `<p><strong>${html(l)}</strong></p>` : `<p>${html(l)}</p>`)),
  '<table border="1" cellpadding="4" style="border-collapse:collapse">',
  `<thead><tr>${tabla.columnas.map((c) => `<th>${html(c)}</th>`).join('')}</tr></thead>`,
  `<tbody>${tabla.filas.map((f) => `<tr>${f.map((v) => `<td>${html(v).replace(/\n/g, '<br>')}</td>`).join('')}</tr>`).join('')}</tbody>`,
  '</table>',
].join('');
