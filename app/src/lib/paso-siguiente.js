// El paso que suele venir después en una macro (dueño, 23 dic 2026): tras el
// borrador, su revisión. Se propone y nunca se agrega solo: en los planes
// reales acierta el paso 38 de 57 veces.
import { responsablesDeActividad } from './domain.js';
import { personaConFuncion } from './funciones-plan.js';
import { fechaParaNuevaMicro } from './sugerencias-plan.js';
import { TIPOS_MICRO, tipoDeMicro } from './tipo-micro.js';

const FIN = 'fin';
const MINIMO = 3;
// Mientras el área no tenga planes de donde aprender.
const HABITUAL = { borrador: 'revision', revision: 'correccion' };

const porFecha = (a, b) => String(a.fecha).localeCompare(String(b.fecha));
const tipoDe = (micro) => tipoDeMicro(micro.nombre)?.id ?? null;
function masRepetido(valores) {
  const cuenta = new Map();
  for (const v of valores) cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
  return [...cuenta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
// "Borrador de la matriz" son el paso ("Borrador") y su objeto ("de la matriz").
const partes = (nombre) => String(nombre).trim().match(/^(.*?)\s+((?:de|del|al)\s+.+)$/i)?.slice(1) ?? [String(nombre).trim(), ''];

function pasosPorMacro(data) {
  const grupos = new Map();
  for (const micro of data.micros ?? []) {
    if (!micro.macroId || !micro.fecha) continue;
    if (!grupos.has(micro.macroId)) grupos.set(micro.macroId, []);
    grupos.get(micro.macroId).push(micro);
  }
  return grupos;
}

export function pasoSiguiente(data, macro, { feriados } = {}) {
  const grupos = pasosPorMacro(data);
  const pasos = (grupos.get(macro.id) ?? []).sort(porFecha);
  const ultimo = pasos.at(-1);
  const antes = ultimo ? tipoDe(ultimo) : null;
  if (!antes) return null;
  const vienen = [];
  for (const [macroId, lista] of grupos) {
    if (macroId === macro.id || lista.length < 2) continue;
    lista.sort(porFecha).forEach((paso, i) => {
      if (tipoDe(paso) === antes) vienen.push(i === lista.length - 1 ? FIN : tipoDe(lista[i + 1]));
    });
  }
  const tipo = vienen.length >= MINIMO ? masRepetido(vienen) : HABITUAL[antes];
  if (!tipo || tipo === FIN || tipo === antes) return null;

  // Con las palabras del área: "Subsanación" si así la llaman en sus planes.
  const palabra = masRepetido((data.micros ?? []).filter((m) => tipoDe(m) === tipo).map((m) => partes(m.nombre)[0]).filter((p) => p.split(/\s+/).length <= 2))
    ?? TIPOS_MICRO[tipo].etiqueta;
  const nombre = [palabra, partes(ultimo.nombre)[1]].filter(Boolean).join(' ');
  if (pasos.some((p) => p.nombre.toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es'))) return null;

  // Revisar es de quien coordina; lo demás, de quien viene haciendo la macro.
  const coordina = personaConFuncion(data, macro.proyectoId, 'coordina')?.persona.id ?? null;
  const quienes = [...[...pasos].reverse().flatMap(responsablesDeActividad), ...responsablesDeActividad(macro)];
  const quien = tipo === 'revision' && coordina ? coordina : quienes.find((id) => id !== coordina) ?? quienes[0] ?? null;
  return {
    nombre, dias: 1, responsableIds: quien ? [quien] : [],
    fecha: fechaParaNuevaMicro(macro, pasos, null, feriados) ?? macro.inicio,
  };
}
