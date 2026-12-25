// Lo que el buscador responde del plan sin que se escriba el nombre de una
// actividad: "atrasado de Bruno", "vence esta semana", "enero". Y lo que sale al
// abrirlo, sin escribir nada. Lectura pura: `hoy` entra como argumento.
import { llano, palabrasBuscadas } from './buscar.js';
import { addDays, entregableCerrado, fechaDeEntrega, fmtCorto, lunesDe, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { estaVencida } from './estado-actividad.js';
import { actividadAbierta, esperaActiva } from './esperas.js';
import { conDia, deIso } from './notas-plan/dias.js';
import { proyectosEnMarcha } from './que-te-toca.js';
import { responsablesActivos } from './team-management.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesDe = (p) => MESES.indexOf(p === 'setiembre' ? 'septiembre' : p) + 1;

// Lo que falta terminar en los proyectos en marcha, de la fecha más antigua a la
// más nueva: [{ kind, id, proyecto, nombre, fecha, tarde, quienes, espera }].
export function porTerminar(data, hoy) {
  return proyectosEnMarcha(data).flatMap((proyecto) => {
    const suyo = (x) => x.proyectoId === proyecto.id && x.estado !== 'hecha' && !x.noAplica;
    const fila = (kind, x, fecha, quienes, tarde) => ({ kind, id: x.id, proyecto, nombre: x.nombre, fecha, tarde, quienes, ...(kind !== 'ent' && esperaActiva(x) && !actividadAbierta(x) ? { espera: true } : {}) });
    const micros = lista(data.micros).filter(suyo).map((m) => ({ m, fin: rangoMicro(m).fin }));
    const macros = lista(data.macros).filter(suyo);
    const deActividad = (kind, x, fin) => fila(kind, x, fin, responsablesDeActividad(x), estaVencida(x, fin, hoy));
    const actividades = [
      // Una macro y su micro que terminan igual, o que ya vencieron, son una sola
      // cosa por terminar: se ve el paso.
      ...macros.filter((x) => !micros.some(({ m, fin }) => m.macroId === x.id && !esperaActiva(m) && (fin === x.fin || (fin < hoy && x.fin < hoy)))).map((x) => deActividad('macro', x, x.fin)),
      ...micros.map(({ m, fin }) => deActividad('micro', m, fin)),
    ];
    // Un entregable que ya sale de una actividad del plan se ve en ella.
    const entregables = lista(proyecto.entregables)
      .filter((e) => !entregableCerrado(e) && fechaDeEntrega(e) && !e.microId && !e.macroId && !actividades.some((a) => llano(a.nombre).includes(llano(e.nombre))))
      .map((e) => fila('ent', e, fechaDeEntrega(e), responsablesDeEntregable(e), fechaDeEntrega(e) < hoy));
    return [...actividades, ...entregables];
  }).filter((x) => x.fecha).sort((a, b) => Boolean(a.espera && !a.tarde) - Boolean(b.espera && !b.tarde) || a.fecha.localeCompare(b.fecha));
}

export const cuandoTermina = ({ fecha, tarde, espera }, hoy) => (tarde ? `Venció el ${fmtCorto(fecha)}` : espera ? 'En espera'
  : fecha === hoy ? 'Hoy' : fecha === addDays(hoy, 1) ? 'Mañana' : conDia(deIso(fecha)));

// Palabras que acompañan a la pregunta y no nombran nada.
const ACOMPANAN = new Set('de del la el los las en y que actividad actividades tarea tareas pendiente pendientes cosa cosas entrega entregas plan tiene tienen vence vencen termina terminan terminar acaba acaban cae caen toca tocan hay falta faltan es son esta este estan mes todo todos todas'.split(' '));
const PERIODOS = [
  [/\b(?:atrasad[oa]s?|vencid[oa]s?|atrasos?)\b/, () => ({ titulo: 'Atrasado', cabe: (x) => x.tarde })],
  [/\b(?:la\s+)?(?:proxima semana|semana que viene|otra semana)\b/, (hoy) => entre('Por terminar la próxima semana', addDays(lunesDe(hoy), 7), addDays(lunesDe(hoy), 13))],
  [/\b(?:esta|la) semana\b/, (hoy) => entre('Por terminar esta semana', lunesDe(hoy), addDays(lunesDe(hoy), 6))],
  [/\beste mes\b/, (hoy) => deMes(Number(hoy.slice(5, 7)), Number(hoy.slice(0, 4)))],
  [/\bpasado manana\b/, (hoy) => entre('Por terminar pasado mañana', addDays(hoy, 2), addDays(hoy, 2))],
  [/\bmanana\b/, (hoy) => entre('Por terminar mañana', addDays(hoy, 1), addDays(hoy, 1))],
  [/\bhoy\b/, (hoy) => entre('Por terminar hoy', hoy, hoy)],
];
const entre = (titulo, desde, hasta) => ({ titulo, cabe: (x) => x.fecha >= desde && x.fecha <= hasta });
function deMes(mes, anio) {
  const clave = `${anio}-${String(mes).padStart(2, '0')}`;
  return { titulo: `Por terminar en ${MESES[mes - 1]}`, cabe: (x) => x.fecha.startsWith(clave) };
}
// Sin año, el que está más cerca: "enero" en diciembre es el que viene.
function mesDicho(q, hoy) {
  const m = q.match(new RegExp(`(?:^|\\s)(${MESES.join('|')}|setiembre)(?:\\s+(?:del?\\s+)?(20\\d\\d))?(?=\\s|$)`));
  if (!m || /\d/.test(q.replace(/20\d\d/, ''))) return null;
  const mes = mesDe(m[1]);
  const [anio, actual] = [Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7))];
  const cerca = mes - actual < -6 ? anio + 1 : mes - actual > 6 ? anio - 1 : anio;
  return { ...deMes(mes, m[2] ? Number(m[2]) : cerca), dicho: m[0] };
}

// `soloDe`: en la vista del equipo, cada quien busca en lo suyo.
export function crearBusquedaDelPlan(data, { hoy, soloDe = null }) {
  const filas = porTerminar(data, hoy).filter((x) => !soloDe || x.quienes.includes(soloDe));
  const personas = soloDe ? [] : responsablesActivos(data).map((r) => ({ id: r.id, nombre: r.nombre, partes: llano(r.nombre).split(/\s+/).filter((p) => p.length > 1) }));
  const nombresDeProyecto = proyectosEnMarcha(data).map((p) => ({ id: p.id, codigo: llano(p.codigo), nombre: llano(p.nombre) }));

  // Quiénes se llaman así: el primer nombre y, si se escribió, el apellido.
  function personasDichas(palabras) {
    const primeras = personas.filter((p) => palabras.includes(p.partes[0]));
    const conApellido = primeras.filter((p) => p.partes.slice(1).some((x) => palabras.includes(x)));
    return conApellido.length ? conApellido : primeras;
  }

  return {
    // { titulo, filas, persona } o null si lo escrito no pregunta por el plan.
    preguntar(consulta) {
      let q = llano(consulta).replace(/[¿?.,;:]/g, ' ').trim().replace(/\s+/g, ' ');
      if (q.length < 3) return null;
      let periodo = null;
      for (const [patron, crear] of PERIODOS) if (!periodo && patron.test(q)) { periodo = crear(hoy); q = q.replace(patron, ' '); }
      if (!periodo) { periodo = mesDicho(q, hoy); if (periodo) q = q.replace(periodo.dicho, ' '); }
      let palabras = palabrasBuscadas(q).filter((p) => !ACOMPANAN.has(p));
      const dichas = personasDichas(palabras);
      palabras = palabras.filter((p) => !dichas.some((x) => x.partes.includes(p)));
      if (!periodo && !dichas.length) return null;
      // Lo que queda tiene que ser un proyecto; si no, es el nombre de otra cosa.
      const proyectos = nombresDeProyecto.filter((p) => palabras.every((w) => p.codigo.includes(w) || ` ${p.nombre}`.includes(` ${w}`)));
      if (palabras.length && !proyectos.length) return null;
      const quienes = new Set(dichas.map((x) => x.id));
      const deEse = new Set(proyectos.map((p) => p.id));
      const suyas = filas.filter((x) => (!periodo || periodo.cabe(x)) && (!quienes.size || x.quienes.some((id) => quienes.has(id))) && (!palabras.length || deEse.has(x.proyecto.id)));
      if (!suyas.length) return null;
      const nombre = dichas.length === 1 ? ` de ${dichas[0].nombre.split(/\s+/)[0]}` : '';
      return { titulo: `${periodo?.titulo ?? 'Por terminar'}${nombre}: ${suyas.length}`, filas: suyas, personas: periodo ? [] : dichas.map((x) => x.id) };
    },
    // Al abrir: lo último que venció y lo que termina esta semana.
    alAbrir({ caben = 5, vencidas = 2 } = {}) {
      const semana = entre('', hoy, addDays(lunesDe(hoy), 6));
      const tarde = filas.filter((x) => x.tarde).slice(-vencidas);
      return [...tarde, ...filas.filter((x) => !x.tarde && semana.cabe(x))].slice(0, caben);
    },
  };
}
