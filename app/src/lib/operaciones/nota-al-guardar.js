// Anotador al guardar una nota: se corre una vez, cuando la persona guarda,
// no a cada tecla. Lee la nota tal como se escribió y propone pocas cosas, con
// confianza alta. Reglas (de Gonzalo, 12 dic):
//   - tolerante: no exige sintaxis ni marcadores; sirve con prosa libre, notas
//     largas y desordenadas;
//   - nunca reescribe el texto: la nota se guarda tal cual (partida por
//     proyecto si nombra varios) y cada sugerencia es una operación aparte que
//     apunta a su línea;
//   - mejor pocas sugerencias seguras que muchas dudosas: lo dudoso no se
//     propone o llega sin marcar.
//
// Qué entiende:
//   - encabezados que nombran un proyecto por código, nombre o alias
//     («## SAT-2026», «**Encuesta ciudadana**», «Proyecto SAT:», «SAT: …»):
//     parten la nota, una por proyecto;
//   - tareas: casillas «[ ]» y frases con una persona del equipo, un
//     compromiso («va a», «tiene que», «enviará») y una fecha → micro con
//     persona y fecha. Las fechas relativas («el viernes», «15/10», «la
//     próxima semana») se resuelven contra el día de la nota (hora de Lima);
//   - «Decisión:», «Acordado:», «Acuerdo:», «Quedamos en…»: se leen como
//     decisión o acuerdo (la nota ya los muestra así). Solo proponen algo si
//     cambian una fecha del plan o dan conformidad a un entregable.
import { normalizar, fechasDeTexto, PENDIENTE, FUTURO } from '../transcripcion.js';
import { fmtCorto } from '../domain.js';
import { proyectoOperativo } from '../project-lifecycle.js';
import { armar, avanceDeCampo, esConformidad, propuestaDeConformidad, RENEGOCIA } from './anotador.js';
import { propuestaDeAvance } from './campo.js';
import { contextoCompleto } from './reloj.js';
import { CLASES_REFERENCIA } from '../bitacora-format.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const plano = (s) => normalizar(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const capitalizar = (s) => (s ? s.charAt(0).toLocaleUpperCase('es') + s.slice(1) : s);

// ── Proyectos ──────────────────────────────────────────────────────────────
// Claves por proyecto: código, nombre y alias (si los tiene).
export function clavesDeProyectos(proyectos) {
  return proyectos.map((p) => ({
    p,
    claves: [p.codigo, p.nombre, p.alias, p.nombreCorto, ...lista(p.aliases)]
      .filter((x) => typeof x === 'string' && plano(x).length >= 2)
      .map(plano),
  }));
}

// El único proyecto que el texto nombra entero (o que empieza nombrando, en
// un encabezado). Ambiguo = ninguno.
function proyectoNombrado(texto, claves, { prefijo = false } = {}) {
  const entero = plano(texto);
  if (!entero) return null;
  // «Proyecto SAT» o «Estudio SAT» nombran a SAT; «Estudio de hábitos» puede
  // ser el nombre mismo: se prueban las dos lecturas.
  const formas = [...new Set([entero, entero.replace(/^(?:proyecto|estudio|cliente)\s+/, '')])];
  const hallados = claves.filter(({ claves: cs }) => cs.some((c) => formas.some((t) => t === c
    || (prefijo && c.length >= 3 && t.startsWith(`${c} `)))));
  return hallados.length === 1 ? hallados[0].p : null;
}

// ¿La línea es un encabezado de proyecto? Devuelve { proyecto, resto }:
// resto es el texto que sigue en la misma línea («SAT: avanzamos…»).
function encabezadoDeProyecto(linea, claves) {
  const s = linea.trim();
  if (!s) return null;
  const titulo = s.match(/^#{1,6}\s+(.+?)\s*:?\s*$/);
  if (titulo) {
    const p = proyectoNombrado(titulo[1].replace(/[*_]/g, ''), claves, { prefijo: true });
    return p ? { proyecto: p, resto: '' } : null;
  }
  const negrita = s.match(/^(?:[-*•]\s+)?\*\*(.+?)\*\*\s*:?\s*(.*)$/);
  if (negrita) {
    const p = proyectoNombrado(negrita[1].replace(/:$/, ''), claves, { prefijo: !negrita[2] });
    return p ? { proyecto: p, resto: negrita[2].trim() } : null;
  }
  const conDosPuntos = s.match(/^(?:[-*•]\s+)?([^:]{2,80}?)\s*:\s*(.*)$/);
  if (conDosPuntos) {
    const p = proyectoNombrado(conDosPuntos[1], claves);
    return p ? { proyecto: p, resto: conDosPuntos[2].trim() } : null;
  }
  // Una línea corta que es solo el código o el nombre del proyecto.
  if (s.length <= 80) {
    const p = proyectoNombrado(s.replace(/[*_]/g, ''), claves);
    return p ? { proyecto: p, resto: '' } : null;
  }
  return null;
}

// Parte la nota por proyecto, sin tocar el texto. Lo que va antes del primer
// encabezado es del proyecto por omisión (o queda sin proyecto).
export function partirPorProyecto(datos, texto, { proyectoId = null } = {}) {
  const proyectos = lista(datos.proyectos).filter(proyectoOperativo);
  const claves = clavesDeProyectos(proyectos);
  const lineas = String(texto ?? '').replace(/\r\n?/g, '\n').split('\n');
  const tramos = [];
  const encabezados = new Map(); // línea → lo que sigue al nombre del proyecto
  let actual = { proyectoId, desde: 0 };
  lineas.forEach((linea, n) => {
    const enc = encabezadoDeProyecto(linea, claves);
    if (!enc) return;
    encabezados.set(n, enc.resto);
    if (enc.proyecto.id === actual.proyectoId) return;
    tramos.push({ ...actual, hasta: n });
    actual = { proyectoId: enc.proyecto.id, desde: n };
  });
  tramos.push({ ...actual, hasta: lineas.length });
  // Sin líneas vacías al borde; los tramos vacíos se van.
  const recortados = tramos.map((t) => {
    let { desde, hasta } = t;
    while (desde < hasta && !lineas[desde].trim()) desde += 1;
    while (hasta > desde && !lineas[hasta - 1].trim()) hasta -= 1;
    return { ...t, desde, hasta };
  }).filter((t) => t.hasta > t.desde);
  // Un proyecto, una nota: los tramos del mismo proyecto se juntan.
  const porProyecto = new Map();
  for (const t of recortados) {
    const k = t.proyectoId ?? '';
    if (!porProyecto.has(k)) porProyecto.set(k, { proyectoId: t.proyectoId, tramos: [] });
    porProyecto.get(k).tramos.push(t);
  }
  return {
    lineas,
    encabezados,
    notas: [...porProyecto.values()].map(({ proyectoId: pid, tramos: ts }) => {
      // Mapa línea original → línea dentro de la nota guardada.
      const mapa = new Map();
      const partes = [];
      let cursor = 0;
      ts.forEach((t, i) => {
        if (i > 0) { partes.push(''); cursor += 1; }
        for (let n = t.desde; n < t.hasta; n += 1) { mapa.set(n, cursor); partes.push(lineas[n]); cursor += 1; }
      });
      return {
        proyectoId: pid,
        proyecto: proyectos.find((p) => p.id === pid)?.nombre ?? null,
        texto: partes.join('\n'),
        lineas: [...mapa.keys()],
        mapa,
      };
    }),
  };
}

// ── Personas y fechas ──────────────────────────────────────────────────────
function personaDe(texto, equipo) {
  const t = ` ${plano(texto.replace(/@/g, ' '))} `;
  const completos = equipo.filter((r) => plano(r.nombre).includes(' ') && t.includes(` ${plano(r.nombre)} `));
  if (completos.length === 1) return completos[0];
  const primeros = equipo.filter((r) => t.includes(` ${plano(r.nombre).split(' ')[0]} `));
  if (primeros.length !== 1) return null;
  // Un nombre de pila compartido con otra persona del equipo es ambiguo.
  const pila = plano(primeros[0].nombre).split(' ')[0];
  return equipo.filter((r) => plano(r.nombre).split(' ')[0] === pila).length === 1 ? primeros[0] : null;
}

// La fecha de la línea (la última dicha), resuelta contra el día de la nota.
function fechaDe(texto, fechaNota) {
  const fechas = fechasDeTexto(texto, fechaNota).filter((f) => f.clase === 'fecha' && DIA.test(f.valor ?? ''));
  return fechas.at(-1) ?? null;
}

const CONECTOR_FECHA = /(?:\s|^)(?:para\s+(?:el|la)|hasta\s+(?:el|la)|antes\s+del?|a\s+m[aá]s\s+tardar\s+(?:el|la)?|el|la|para|hasta|al)\s*$/i;
function nombreDeTarea(texto, fecha, persona) {
  let s = texto;
  if (fecha) {
    // fechasDeTexto mide sobre el texto sin tildes, del mismo largo.
    s = `${s.slice(0, fecha.inicio).replace(CONECTOR_FECHA, '')} ${s.slice(fecha.fin)}`;
  }
  if (persona) {
    // Un nombre puede traer paréntesis: «Ana (apoyo)».
    const [completo, pila] = [persona.nombre, persona.nombre.split(/\s+/)[0]].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    s = s.replace(new RegExp(`^\\s*@?(?:${completo}|${pila})\\s*[:,-]?\\s*`, 'iu'), '');
  }
  s = s.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').replace(/[\s,;:.-]+$/, '').trim();
  // «va a revisar…» → «Revisar…»: el compromiso ya lo dice la propuesta.
  s = s.replace(/^(?:se\s+)?(?:va a|van a|vamos a|voy a|tiene que|tienen que|tenemos que|tengo que|debe|deben|debemos|queda en|quedó en|se encarga de|se encargará de|se compromete a|le toca)\s+/iu, '');
  // «revisará los filtros» → «revisar los filtros».
  s = s.replace(/^(\p{L}{2,}?)(a|e|i)rán?(?![\p{L}])/iu, (_, raiz, v) => `${raiz}${v}r`);
  return capitalizar(s).slice(0, 200);
}

// La macro donde cae una tarea: abierta y que cubre la fecha (la más corta);
// si ninguna la cubre, la abierta que termina primero después de la fecha.
// Una macro con entregable propio no recibe micros: su entregable quedaría
// colgando de una macro con micros, que el plan no permite.
function macroPara(datos, proyectoId, fecha) {
  const p = lista(datos.proyectos).find((x) => x.id === proyectoId);
  const conEntregable = new Set(lista(p?.entregables).map((e) => e.macroId).filter(Boolean));
  const abiertas = lista(datos.macros).filter((m) => m.proyectoId === proyectoId && m.estado !== 'hecha' && !m.evento && m.inicio && m.fin && !conEntregable.has(m.id));
  const dura = (m) => Date.parse(m.fin) - Date.parse(m.inicio);
  const cubre = abiertas.filter((m) => m.inicio <= fecha && fecha <= m.fin).sort((a, b) => dura(a) - dura(b));
  if (cubre.length) return cubre[0];
  return abiertas.filter((m) => m.fin >= fecha).sort((a, b) => a.fin.localeCompare(b.fin))[0] ?? null;
}

// La actividad abierta del proyecto que la línea nombra (una sola).
function actividadNombrada(datos, proyectoId, texto) {
  const t = ` ${plano(texto)} `;
  const candidatas = [
    ...lista(datos.macros).filter((m) => m.proyectoId === proyectoId).map((a) => ['macro', a]),
    ...lista(datos.micros).filter((m) => m.proyectoId === proyectoId).map((a) => ['micro', a]),
  ].filter(([, a]) => a.estado !== 'hecha' && !a.noAplica && plano(a.nombre).length >= 6 && t.includes(` ${plano(a.nombre)} `));
  return candidatas.length === 1 ? candidatas[0] : null;
}
export function entregableNombrado(datos, proyectoId, texto) {
  const t = ` ${plano(texto)} `;
  const p = lista(datos.proyectos).find((x) => x.id === proyectoId);
  const hallados = lista(p?.entregables).filter((e) => plano(e.nombre).length >= 4 && t.includes(` ${plano(e.nombre)} `));
  return hallados.length === 1 ? hallados[0] : null;
}

// ── Lectura de cada línea ──────────────────────────────────────────────────
const CASILLA = /^\s*(?:[-*+•]\s*)?(?:\[\s?\]|☐)\s*(.+)$/u;
const CASILLA_HECHA = /^\s*(?:[-*+•]\s*)?(?:\[[xX✓]\]|☑|✅)/u;
const ROTULO = /^\s*(?:[-*•]\s*)?(?:\*\*)?\s*(decisi[oó]n(?:es)?|decidimos|se decidi[oó]|acordado|acuerdos?|acordamos|se acord[oó]|quedamos en)\b\s*(?:\*\*)?\s*[:：—-]?\s*(?:\*\*)?\s*(.*)$/iu;
const VINETA = /^\s*(?:[-*+•]|\d+[.)])\s+/;

// Las piezas del editor (`@[Ana Torres](persona:r1)`, `@[viernes](fecha:2026-12-18)`)
// se leen como lo que dicen: el nombre, o la fecha exacta en «d/m/aaaa». La
// nota se guarda con sus piezas; esto solo es para leerla.
const PIEZA = new RegExp(String.raw`@\[([^\]\n]*)\]\((${CLASES_REFERENCIA.join('|')}):([^)\n]*)\)`, 'g');
export function sinPiezas(linea) {
  return String(linea ?? '').replace(PIEZA, (_, etiqueta, clase, valor) => {
    const iso = clase === 'fecha' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
    return iso ? `${Number(iso[3])}/${Number(iso[2])}/${iso[1]}` : etiqueta.trim();
  });
}

export function leerLinea(linea) {
  if (!linea.trim() || CASILLA_HECHA.test(linea)) return null;
  const casilla = linea.match(CASILLA);
  if (casilla) return { clase: 'tarea', texto: casilla[1].trim(), marcada: true };
  const rotulo = linea.match(ROTULO);
  if (rotulo && rotulo[2].trim()) {
    const decision = /^(?:decisi|decid|se decid)/i.test(normalizar(rotulo[1]));
    return { clase: decision ? 'decision' : 'acuerdo', texto: rotulo[2].trim() };
  }
  const texto = linea.replace(VINETA, '').replace(/[*_]{2,}/g, '').trim();
  return texto ? { clase: 'frase', texto } : null;
}

export function anotarAlGuardar(datos, entrada = {}, ctxEntrada = {}) {
  const ctx = contextoCompleto({ canal: 'anotador', ...ctxEntrada });
  const fecha = DIA.test(entrada.fecha ?? '') ? entrada.fecha : ctx.hoy;
  const tipo = ['avance', 'dificultad', 'observacion', 'decision', 'reunion', 'reporte'].includes(entrada.tipo) ? entrada.tipo : 'avance';
  const texto = String(entrada.texto ?? '').slice(0, 60000);
  const vacio = { fecha, notas: [], propuestas: [], descartadas: [], senales: [], lecturas: [], sinProyecto: [] };
  if (!texto.trim()) return vacio;
  const equipo = lista(datos.responsables).filter((r) => r.estado !== 'retirado' && r.nombre);
  const { lineas, encabezados, notas } = partirPorProyecto(datos, texto, { proyectoId: entrada.proyectoId ?? null });

  const conProyecto = notas.filter((n) => n.proyectoId);
  const sinProyecto = notas.filter((n) => !n.proyectoId).map((n) => n.texto);
  const pedidoNota = conProyecto.map((n) => ({ op: 'nota.registrar', args: { proyectoId: n.proyectoId, texto: n.texto, tipo, fecha } }));
  const propuestas = [];
  const senales = [];
  const lecturas = [];
  const motivo = `la nota del ${fmtCorto(fecha)}`;

  for (const nota of conProyecto) {
    const pid = nota.proyectoId;
    for (const n of nota.lineas) {
      // Un encabezado de proyecto solo cuenta por lo que sigue al nombre.
      const leida = leerLinea(sinPiezas(encabezados.has(n) ? encabezados.get(n) : lineas[n]));
      if (!leida) continue;
      const enNota = nota.mapa.get(n);
      const base = { linea: sinPiezas(lineas[n]).trim(), proyectoId: pid, origenLinea: enNota };
      const f = fechaDe(leida.texto, fecha);
      const persona = personaDe(leida.texto, equipo);
      const nt = normalizar(leida.texto);

      if (leida.clase === 'decision' || leida.clase === 'acuerdo') {
        lecturas.push({ clase: leida.clase, proyectoId: pid, linea: enNota, texto: leida.texto, ...(f ? { fecha: f.valor } : {}), ...(persona ? { responsableId: persona.id } : {}) });
      }

      // Fecha renegociada de una actividad que la línea nombra.
      const act = f && (leida.clase !== 'tarea') && (RENEGOCIA.test(nt) || leida.clase !== 'frase') ? actividadNombrada(datos, pid, leida.texto) : null;
      if (act) {
        const [kind, a] = act;
        const args = kind === 'micro'
          ? (a.fecha !== f.valor ? { tipo: 'micro', id: a.id, fecha: f.valor } : null)
          : (a.fin !== f.valor ? { tipo: 'macro', id: a.id, ...(f.valor < a.inicio ? { inicio: f.valor } : {}), fin: f.valor } : null);
        if (args) {
          propuestas.push({ ...base, op: 'actividad.mover', args: { ...args, motivo: `Acordado en ${motivo}` }, confianza: 'alta', razon: `Nueva fecha para "${a.nombre}": ${fmtCorto(f.valor)}` });
          continue;
        }
      }
      // Conformidad del cliente a un entregable que la línea nombra.
      if (leida.clase !== 'tarea' && esConformidad(nt)) {
        const e = entregableNombrado(datos, pid, leida.texto);
        const conformidad = propuestaDeConformidad(e, pid, fecha, `Nota del ${fmtCorto(fecha)}`);
        if (conformidad) propuestas.push({ ...base, ...conformidad });
        continue;
      }

      // Parte de campo con cifra, si el proyecto lleva su campo en la app.
      if (leida.clase !== 'tarea') {
        const avance = propuestaDeAvance(datos, pid, avanceDeCampo(sinPiezas(lineas[n]).replace(/^\s*[-*]\s+/, '')), fecha);
        if (avance) { propuestas.push({ ...base, ...avance }); continue; }
      }

      // Tarea: casilla, o frase con persona + compromiso + fecha.
      const comprometida = leida.clase === 'tarea'
        || (persona && f && (PENDIENTE.test(nt) || FUTURO.test(leida.texto)));
      if (!comprometida) continue;
      if (!f) {
        senales.push({ tipo: 'tarea_sin_fecha', proyectoId: pid, linea: enNota, texto: leida.texto, ...(persona ? { responsableId: persona.id } : {}) });
        continue;
      }
      const macro = macroPara(datos, pid, f.valor);
      const nombre = nombreDeTarea(leida.texto, f, persona);
      if (!macro || nombre.length < 3) {
        senales.push({ tipo: 'tarea_sin_macro', proyectoId: pid, linea: enNota, texto: leida.texto, fecha: f.valor });
        continue;
      }
      propuestas.push({
        ...base,
        op: 'micro.crear',
        args: { macroId: macro.id, nombre, fecha: f.valor, ...(persona ? { responsableIds: [persona.id] } : {}) },
        // Casilla o acuerdo con persona y fecha: alta. Frase suelta: media.
        confianza: leida.clase === 'frase' ? 'media' : 'alta',
        razon: `${persona ? `${persona.nombre}, ` : ''}${f.dicho ? `"${f.dicho}" = ` : ''}${fmtCorto(f.valor)}, en "${macro.nombre}"`,
      });
    }
  }

  const armado = armar(datos, { pedidoNota, propuestas, senales, sinProyecto }, ctx);
  return {
    fecha,
    notas: conProyecto.map(({ proyectoId: pid, proyecto, texto: t }) => ({ proyectoId: pid, proyecto, texto: t })),
    ...armado,
    lecturas,
  };
}
