// Lo que se escribe en el buscador y no es un nombre: "Reunión con Bruno el
// lunes a las 10", "Supervisión termina el 15 de enero". El buscador ofrece abrir
// la pantalla donde se confirma; aquí no se guarda nada.
import { nor } from './notas-plan/palabras.js';
import { aIso, corta, deIso, conDia } from './notas-plan/dias.js';
import { calendarioDe } from './notas-plan/desde-datos.js';
import { crearFechas } from './notas-plan/fechas-dichas.js';
import { crearTaller, leerNota, loLeido } from './notas-plan/nota.js';
import { crearPersonas } from './notas-plan/personas.js';
import { horasEn } from './notas-plan/horas.js';
import { responsablesActivos } from './team-management.js';

const REUNION = /^\s*(?:(?:agendar|programar|nueva|crear)\s+(?:una\s+)?)?reunion\b/;
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// Los nombres del equipo se escriben como en Equipo, aunque se busquen en minúscula.
const conNombres = (t, personas) => t.replace(/\p{L}+/gu, (w) => personas.flatMap((r) => r.nombre.split(/\s+/)).find((n) => nor(n) === nor(w)) ?? w);
const unaHoraDespues = (h) => (h < '23:00' ? `${String(Number(h.slice(0, 2)) + 1).padStart(2, '0')}${h.slice(2)}` : '23:59');

// { titulo, fecha, horaInicio, horaFin, responsableIds, contraparte, proyectoId }
// o null si no dice qué día ni a qué hora. `taller`: el de la nota.
export function reunionDicha(texto, { data, taller }) {
  const z = nor(texto);
  if (!REUNION.test(z)) return null;
  const { hoy } = taller;
  const horas = horasEn(texto);
  const sinHora = horas.reduce((t, h) => t.slice(0, h.desde) + ' '.repeat(h.fin - h.desde) + t.slice(h.fin), texto);
  const fechas = crearFechas({ hoy, esHabil: calendarioDe(data) }).fechas(nor(sinHora).replaceAll('ñ', 'n')).filter((f) => !f.nula && Number.isFinite(f.v) && f.v >= hoy);
  if (!fechas.length && !horas.length) return null;
  const quitar = [...horas.map((h) => [h.desde, h.fin]), ...fechas.slice(0, 1).map((f) => [f.i, f.i + f.l])].sort((a, b) => b[0] - a[0]);
  const activas = responsablesActivos(data);
  const equipo = activas.map((r) => ({ n: r.id, como: [...new Set([nor(r.nombre), nor(r.nombre).split(/\s+/)[0]])] }));
  const responsableIds = [...new Set(crearPersonas({ equipo, yo: null })({ fuera: [], cliente: '' }, z).filter((g) => g.eq).map((g) => g.n))];
  const proyecto = taller.proyectos.find((p) => [...p.alias, ...p.apodos].some((a) => a.length > 2 && ` ${z.replace(/[^a-z0-9ñ-]+/g, ' ')} `.includes(` ${nor(a)} `)));
  const titulo = quitar.reduce((t, [i, fin]) => `${t.slice(0, i).replace(/(?:^|\s)(?:para|el|la|este|esta|a)?\s*$/i, ' ')}${t.slice(fin)}`, texto)
    .replace(/^\s*(?:agendar|programar|nueva|crear)\s+(?:una\s+)?/i, '').replace(/\s+(?:el|la|para|a|de|y)?\s*[.,]?\s*$/i, '').replace(/\s+/g, ' ').trim();
  const con = titulo.match(/\bcon\s+(?:(?:el|la|los|las)\s+)?(.+)$/i)?.[1] ?? '';
  const horaInicio = horas[0]?.v ?? '10:00';
  return {
    titulo: mayuscula(conNombres(titulo, activas.filter((r) => responsableIds.includes(r.id)))), fecha: aIso(fechas[0]?.v ?? hoy), horaInicio, horaFin: horas[1]?.v > horaInicio ? horas[1].v : unaHoraDespues(horaInicio),
    responsableIds, contraparte: con && !responsableIds.length ? mayuscula(con) : '', proyectoId: proyecto?.id ?? null,
  };
}

const MUEVE = new Set(['fin', 'ini', 'mover', 'hecho']);
const PARECE_CAMBIO = /\b(?:termin|acab|cierr|pasa|empiez|comienz|inici|se\s+(?:atras|adelant|corr|posterg|muev|retras|mantien|entreg)|atrasa|adelanta|dura)[a-z]*\b/;
const HASTA = 3;

// Los cambios de fecha que dice la frase, uno por proyecto que tenga esa
// actividad: [{ proyecto, actividad, detalle }]. `primero`: el proyecto abierto.
export function cambiosDichos(texto, { taller, primero = null }) {
  const z = nor(texto);
  if (z.trim().split(/\s+/).length < 2 || !PARECE_CAMBIO.test(z)) return [];
  const orden = [...taller.proyectos].sort((a, b) => Number(b.id === primero) - Number(a.id === primero));
  const salida = [];
  for (const p of orden) {
    const { base } = taller.de(p.id);
    const nota = leerNota(taller, texto, { base: p.id });
    // Solo la actividad que se nombró: aquí no se pregunta por otras.
    for (const x of nota.lecturas) {
      const op = loLeido(x);
      const suya = nota.capsulas.some((c) => c.k === 'act' && c.v === op.t && c.pid === x.pid);
      if (x.pid !== p.id || !MUEVE.has(op.o) || !suya) continue;
      const t = base.t.find((y) => y.id === op.t);
      if (!t || t.hecho || salida.some((y) => y.actividad === t.n && y.proyecto.id === p.id)) continue;
      const v = op.o === 'mover' ? taller.mas(t.b, op.k) : op.v;
      const detalle = op.o === 'hecho' ? 'Terminado' : op.o === 'ini' ? `Empieza el ${corta(v)}, era el ${corta(t.a)}` : v === t.b ? null : `Termina el ${corta(v)}, era el ${corta(t.b)}`;
      if (detalle) salida.push({ proyecto: p.proyecto, actividad: t.n, detalle });
    }
    if (salida.length >= HASTA) break;
  }
  return salida.slice(0, HASTA);
}

// `ofrecer(consulta)`: las opciones para el buscador, o [].
export function crearFrases(data, { hoy, primero = null }) {
  const taller = crearTaller(data, { hoy: deIso(hoy), yoId: data.ajustes?.miResponsableId ?? null, repetidos: false });
  return (consulta) => {
    const texto = String(consulta ?? '').trim();
    if (texto.length < 8) return [];
    const r = reunionDicha(texto, { data, taller });
    if (r) return [{ clase: 'reunion', titulo: r.titulo, detalle: `${conDia(deIso(r.fecha))}, de ${r.horaInicio} a ${r.horaFin}`, texto }];
    return cambiosDichos(texto, { taller, primero }).map((c) => ({ clase: 'cambio', titulo: c.actividad, detalle: `${c.detalle}, en ${c.proyecto.codigo || c.proyecto.nombre}`, proyecto: c.proyecto, texto }));
  };
}
