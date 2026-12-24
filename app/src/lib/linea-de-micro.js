// Una micro escrita en una línea (dueño, 23 dic 2026): "Capacitación de
// supervisores rita 11 ene" es nombre, quién y cuándo. Usa el mismo lector de
// fechas y personas que Notas. Lo que no se entiende se queda en el nombre.
import { fechaParaNuevaMicro } from './sugerencias-plan.js';
import { habilesEntre } from './rondas.js';
import { calendarioDe, personasDe } from './notas-plan/desde-datos.js';
import { crearFechas } from './notas-plan/fechas-dichas.js';
import { crearPersonas } from './notas-plan/personas.js';

const DIA_MS = 864e5;
const aIso = (n) => new Date(n * DIA_MS).toISOString().slice(0, 10);
const aNumero = (iso) => Math.round(Date.parse(iso) / DIA_MS);
const diaDeSemana = (n) => new Date(n * DIA_MS).getUTCDay();
const llano = (texto) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const MES = '(?:ene|feb|mar|abr|may|jun|jul|ago|set|sep|oct|nov|dic)[a-z]*';
// Entre el nombre, la persona y la fecha solo puede haber esto.
const NEXO = '(?:\\/|y|con|para|a|al|el|del|la|desde|hasta|lo hace|lo ve|le toca a|responsable|encargad[oa])';
const SOLO_NEXOS = new RegExp(`^[\\s,.;:()]*(?:${NEXO}[\\s,:()]*)*$`);
const NUMEROS = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };

// Todo lo que parece fecha, persona, hora o duración, con su lugar en el texto.
function buscarPiezas(z, { lector, personas, equipo, esHabil }) {
  const piezas = [];
  const libre = (i, j) => !piezas.some((q) => i < q.j && q.i < j);
  const poner = (tipo, i, j, resto) => { if (libre(i, j)) piezas.push({ tipo, i, j, ...resto }); };
  // "28 al 30 dic" se lee como "del 28 al 30 dic".
  const tramo = new RegExp(`(?:\\b(?:del?|desde el|el)\\s+)?\\b(\\d{1,2})(?:\\s+(?:de\\s+)?(${MES}))?\\s*(?:al|a|y|-|hasta el)\\s*(\\d{1,2})\\s+(?:de\\s+)?(${MES})\\b`, 'g');
  for (const m of z.matchAll(tramo)) {
    const [desde, hasta] = lector.fechas(`del ${m[1]}${m[2] ? ` de ${m[2]}` : ''} al ${m[3]} de ${m[4]}`);
    if (hasta) poner('fecha', m.index, m.index + m[0].length, { a: desde.v0 ?? desde.v, v: hasta.v0 ?? hasta.v });
  }
  // "Del 11/1 al 13/1", y "15 al 17" sin mes al cerrar la línea.
  const cierra = (resto) => /^\s*(?:$|,)/.test(resto) || equipo.some((p) => resto.trim().startsWith(llano(p.n).split(' ')[0]));
  for (const [patron, hasta, alFinal] of [
    [/\b(?:del?\s+)?(\d{1,2}(?:\/\d{1,2})?)\s+al\s+(\d{1,2}\/\d{1,2})\b(?!\/)/g, (m) => [m[1].includes('/') ? m[1] : `${m[1]}/${m[2].split('/')[1]}`, m[2]]],
    [/\b(?:del?\s+)?(\d{1,2})\s+al\s+(\d{1,2})\b/g, (m) => [m[1], m[2]], true],
  ]) {
    for (const m of z.matchAll(patron)) {
      if (alFinal && !cierra(z.slice(m.index + m[0].length))) continue;
      const [desde, fin] = hasta(m).map((dicho) => lector.fechas(`el ${dicho}`)[0]);
      const a = desde?.v0 ?? desde?.v;
      const v = fin?.v0 ?? fin?.v;
      if (a != null && v != null && a <= v) poner('fecha', m.index, m.index + m[0].length, { a, v });
    }
  }
  // "semana del 11": del primer al último día hábil de esa semana.
  for (const m of z.matchAll(new RegExp(`\\b(?:la\\s+)?semana del\\s+(?:lunes\\s+)?\\d{1,2}(?:\\s+(?:de\\s+)?${MES})?`, 'g'))) {
    const f = lector.fechas(m[0].replace(/^la\s+/, ''))[0] ?? lector.fechas(m[0].replace(/^.*semana del/, 'el'))[0];
    if (!f) continue;
    let a = f.v - ((diaDeSemana(f.v) + 6) % 7);
    let v = a + 4;
    while (v > a && !esHabil(v)) v -= 1;
    while (a < v && !esHabil(a)) a += 1;
    poner('fecha', m.index, m.index + m[0].length, { a, v });
  }
  const fechas = lector.fechas(z).filter((x) => !x.nula);
  for (let k = 0; k < fechas.length; k += 1) {
    const x = fechas[k];
    const i = x.ti ?? x.i;
    if (x.par === 1 && fechas[k + 1]?.par === 2) {
      k += 1;
      const y = fechas[k];
      poner('fecha', i, y.i + y.l, { a: x.v0 ?? x.v, v: y.v0 ?? y.v });
      continue;
    }
    const semana = /semana/.test(z.slice(x.i, x.i + x.l));
    const plazo = /\b(?:antes del?|despues del?|en|dentro de)\b/.test(z.slice(i, x.i + x.l));
    const v = semana || plazo ? x.v : x.v0 ?? x.v;
    poner('fecha', i, x.i + x.l, { a: semana ? x.a : v, v, diaDicho: x.otro, haciaAtras: x.pas });
  }
  for (const x of personas({ fuera: [], cliente: '' }, z)) {
    const id = x.eq && equipo.find((p) => p.n === x.n)?.id;
    if (id) piezas.push({ tipo: 'persona', i: x.i, j: x.i + x.l, id });
  }
  for (const m of z.matchAll(/\b(?:a las |hasta las |antes de las )?\d{1,2}(?::\d\d)?\s*(?:am|pm|a\. ?m\.|p\. ?m\.)/g)) {
    piezas.push({ tipo: 'hora', i: m.index, j: m.index + m[0].length });
  }
  for (const m of z.matchAll(/\b(\d{1,2}|un|dos|tres|cuatro|cinco|seis)\s+dias?(?:\s+habiles)?\b/g)) {
    if (!/\b(?:en|cada|hace)\s*$/.test(z.slice(0, m.index))) poner('dias', m.index, m.index + m[0].length, { n: NUMEROS[m[1]] ?? Number(m[1]) });
  }
  // Un número suelto pegado a la persona es el día: "carla 29".
  for (const p of piezas.filter((q) => q.tipo === 'persona')) {
    const m = z.slice(p.j).match(/^[\s,]+(\d{1,2})(?=\s*$|\s*,)/);
    const f = m && Number(m[1]) <= 31 ? lector.fechas(`el ${m[1]}`)[0] : null;
    if (f) poner('fecha', p.j + m[0].length - m[1].length, p.j + m[0].length, { a: f.v, v: f.v });
  }
  return piezas.sort((x, y) => x.i - y.i);
}

// De atrás hacia adelante, las piezas pegadas al final son datos; la primera
// palabra que no lo es cierra el nombre. También valen al inicio ("carla: …").
function separar(z, piezas) {
  const usa = [];
  let fin = z.length;
  let inicio = 0;
  for (let k = piezas.length - 1; k >= 0; k -= 1) {
    const q = piezas[k];
    if (!SOLO_NEXOS.test(z.slice(q.j, fin))) break;
    if (q.tipo === 'persona') {
      // "Llamada con Rita", "comentarios de Carla": es parte del nombre.
      if (/\b(?:con|de|del|a)\s+$/.test(z.slice(0, q.i))) {
        const antes = piezas[k - 1];
        if (!(antes && antes.tipo !== 'persona' && /^\s*(?:con|a|de)\s*$/.test(z.slice(antes.j, q.i)))) break;
      }
      const otra = usa.find((u) => u.tipo === 'persona');
      if (otra && !/^\s*(?:y|,|\/|e|)\s*$/.test(z.slice(q.j, otra.i))) break;
    } else if (usa.some((u) => u.tipo === q.tipo)) break;
    usa.unshift(q);
    fin = q.i;
  }
  for (const q of piezas) {
    if (usa.includes(q) || q.i >= fin || !SOLO_NEXOS.test(z.slice(inicio, q.i))) break;
    const cierra = /^\s*[:,-]/.test(z.slice(q.j)) || (q.tipo === 'fecha' && /\d/.test(z.slice(q.i, q.j)));
    if (!cierra || usa.some((u) => u.tipo === q.tipo)) break;
    usa.push(q);
    inicio = q.j;
  }
  return { usa, inicio, fin };
}

const limpiarNombre = (texto) => texto.replace(/^[\s,;:.\-]+/, '').replace(/[\s,;:.(]+$/, '')
  .replace(/(?:[\s,]+(?:para|con|de|del|a|al|el|la|por|y|desde))+$/i, '').replace(/[\s,;:(]+$/, '');

export function crearLectorDeMicro(data, proyectoId, hoy) {
  const esHabil = calendarioDe(data);
  const equipo = personasDe(data, proyectoId);
  const nHoy = aNumero(hoy);
  const lector = crearFechas({ hoy: nHoy, esHabil });
  const personas = crearPersonas({ equipo, yo: null });

  return function leer(texto) {
    const z = llano(texto).padEnd(texto.length);
    const { usa, inicio, fin } = separar(z, buscarPiezas(z, { lector, personas, equipo, esHabil }));
    const de = (tipo) => usa.find((q) => q.tipo === tipo);
    const hora = de('hora');
    let nombre = limpiarNombre(texto.slice(inicio, fin));
    // La micro no guarda una hora exacta: se queda escrita en el nombre.
    if (hora && nombre) nombre += `, ${texto.slice(hora.i, hora.j).trim()}`;

    const f = de('fecha');
    let { a = null, v = null } = f ?? {};
    if (f && a > v) a = v;
    const dicho = f ? z.slice(f.i, f.j) : '';
    // "domingo 10": el próximo día 10 que cae domingo.
    if (f && f.diaDicho != null && a === v && !new RegExp(`\\d\\s+(?:de\\s+)?${MES}`).test(dicho)) {
      const numero = Number(dicho.match(/\d{1,2}/)?.[0]);
      for (let n = nHoy; numero && n < nHoy + 400; n += 1) {
        if (new Date(n * DIA_MS).getUTCDate() === numero && diaDeSemana(n) === f.diaDicho) { a = n; v = n; break; }
      }
    }
    if (f?.haciaAtras && /desde/.test(dicho)) {
      const g = lector.fechas(dicho.replace('desde ', ''))[0];
      if (g) { a = g.v; v = g.v; }
    }
    // "Comentarios del cliente hasta el viernes": lo que se espera de él y su plazo.
    const respuesta = /\b(?:comentarios?|observaciones|respuestas?|revision|aprobacion|conformidad|visto bueno|validacion)\b.*\bcliente\b/;
    const plazo = f && v !== null && respuesta.test(llano(nombre)) && /\bhasta\b/.test(z.slice(inicio + nombre.length, f.j));
    const espera = plazo ? { de: 'Cliente', hasta: aIso(v), textoEntero: limpiarNombre(texto.slice(inicio, f.j)) } : null;
    const inicioIso = a === null ? null : aIso(a);
    const dias = a === null || a === v
      ? de('dias')?.n ?? 1
      : Math.max(1, habilesEntre(aIso(a), aIso(v), new Set()) + 1);
    return { nombre, responsableIds: [...new Set(usa.filter((q) => q.tipo === 'persona').map((q) => q.id))], fecha: inicioIso, dias, espera };
  };
}

// Lo que la línea no dijo sale de la macro: su responsable y el siguiente día
// libre de su tramo.
export function completarMicro({ macro, micros, responsableIds, leida, feriados }) {
  return {
    ...leida,
    responsableIds: leida.responsableIds.length ? leida.responsableIds : responsableIds,
    fecha: leida.fecha ?? fechaParaNuevaMicro(macro, micros, null, feriados) ?? macro.inicio,
  };
}
