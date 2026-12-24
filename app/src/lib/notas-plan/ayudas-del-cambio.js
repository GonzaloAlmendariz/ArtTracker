// Lo que ayuda a explicar un cambio del cronograma (dueño, 23 dic: "me pida
// explicarlos en las notas dándome ayudas en base a lo que moví"): las frases
// que lo dicen, lo que va en gris y los porqués más probables. Nada se propone
// sin leerlo antes: solo sale lo que deja el plan como quedó en pantalla.
import { actividadAbierta, esperaActiva } from '../esperas.js';
import { esOficial } from '../cronograma-oficial.js';
import { esFinDeSemana, feriadosSet, responsablesDeActividad } from '../domain.js';
import { claveActividadCronograma } from '../schedule-critical.js';
import { nombreCorto, responsablesActivos } from '../team-management.js';
import { cambiaDias, conLoMovido, docDe, leerCambio, tramoDe } from './cambio-del-cronograma.js';
import { conArticulo } from './completar.js';
import { deIso, enDias } from './dias.js';
import { duracion } from './edicion.js';
import { con, larga, may, min, nor, plural } from './palabras.js';

const colecciones = (data) => [...(data.macros ?? []).map((x) => ['macro', x]), ...(data.micros ?? []).map((x) => ['micro', x])];
const nombresDe = (data, ids) => {
  const activas = responsablesActivos(data);
  return ids.map((id) => activas.find((r) => r.id === id)).filter(Boolean).map((r) => nombreCorto(r, activas));
};
const enLista = (n) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`);

// Las formas en que se suele decir, de la más corta a la más completa.
function formasDe(m, { data, taller }) {
  const s = plural(m.nombre);
  const v = (uno, varios) => (s ? varios : uno);
  const nombre = may(conArticulo(m.nombre));
  const quienes = nombresDe(data, m.ahora.quienes);
  const cambiaDeManos = quienes.join() !== nombresDe(data, m.antes.quienes).join() && quienes.length;
  const [antes, ahora] = [tramoDe(m.kind, m.antes), tramoDe(m.kind, m.ahora)];
  const [a0, b0, a, b] = [antes.inicio, antes.fin, ahora.inicio, ahora.fin].map(deIso);
  const mismosDias = a === a0 && b === b0;
  if (cambiaDeManos && mismosDias) {
    const encarga = `${enLista(quienes)} ${quienes.length > 1 ? 'se encargan' : 'se encarga'}`;
    const de = conArticulo(m.nombre).replace(/^el /, 'del ').replace(/^(?=(?:la|los|las) )/, 'de ');
    return [{ nombre, cola: ` ${v('pasa', 'pasan')} a ${enLista(quienes)}` }, { nombre: encarga, cola: ` ${de}` }, { nombre, cola: ` ${v('queda', 'quedan')} a cargo de ${enLista(quienes)}` }];
  }
  const k = taller.dif(b0, b);
  const cuanto = k ? `se ${k > 0 ? v('atrasa', 'atrasan') : v('adelanta', 'adelantan')} ${enDias(k)}` : null;
  // "Del 28 al 29 de diciembre": el mes se dice una vez.
  const [desde, hasta] = [larga(a), larga(b)];
  const mes = hasta.slice(hasta.indexOf(' '));
  const vaDel = `${v('va', 'van')} del ${desde.endsWith(mes) ? desde.slice(0, -mes.length) : desde} al ${hasta}`;
  const empiezaYTermina = `${v('empieza', 'empiezan')} el ${larga(a)} y ${v('termina', 'terminan')} el ${larga(b)}`;
  const pasa = `${v('pasa', 'pasan')} al ${larga(b)}`;
  const empieza = `${v('empieza', 'empiezan')} el ${larga(a)}`;
  const termina = `${v('termina', 'terminan')} el ${larga(b)}`;
  const dura = `${v('dura', 'duran')} ${duracion(m.ahora.dias)}`;
  const masDias = m.kind === 'micro' && cambiaDias(m);
  // Las fechas y quién la hace, en la misma oración.
  if (cambiaDeManos) {
    const fechas = masDias ? [a === a0 ? dura : a === b ? `${termina} y ${dura}` : vaDel] : a === a0 || a === b || (m.kind === 'micro' && b !== b0) ? [termina] : [vaDel];
    return [...new Set([...fechas, vaDel])].flatMap((f) => [` y ${f}`, `. ${nombre} ${f}`]).map((f) => ({ nombre, cola: ` ${v('pasa', 'pasan')} a ${enLista(quienes)}${f}` }));
  }
  const colas = a === a0 && masDias ? [dura, `${pasa} y ${dura}`]
    : a === a0 ? [pasa, cuanto, termina]
      : b === b0 ? [`${empieza} y ${v('termina', 'terminan')} igual el ${larga(b)}`, vaDel, empiezaYTermina]
        : masDias ? [...(a === b ? [] : [vaDel]), `${pasa} y ${dura}`, empiezaYTermina]
          : m.kind === 'micro' || a === b ? [pasa, cuanto, empieza, vaDel]
            : [vaDel, empiezaYTermina, empieza, cuanto];
  return colas.filter(Boolean).map((cola) => ({ nombre, cola: ` ${cola}` }));
}

// Solo las que, leídas, dejan el plan justo como quedó en pantalla.
export function frasesDe(m, { data, taller, hoy, cuantas = 4 }) {
  const salida = [];
  for (const f of formasDe(m, { data, taller })) {
    if (salida.length >= cuantas) break;
    const texto = f.nombre + f.cola;
    const r = leerCambio({ data, taller, doc: docDe(texto), movidas: [m], hoy });
    if (r.escrito && !r.dudas.length) salida.push({ ...f, texto, pide: r.pedidos.length });
  }
  return salida;
}

// ── Los porqués ─────────────────────────────────────────────────────────────
const TIPO = [
  [/\b(?:capacita|entrenamiento)/, { tarde: ['faltan encuestadores por confirmar', 'el material no está listo'], antes: ['el equipo de campo ya está completo'] }],
  [/\b(?:campo|encuest|entrevist|aplicacion|piloto|visita|cuotas|grupos? focal)/, { tarde: ['faltan encuestas por completar', 'se reprogramaron las visitas'], antes: ['el campo avanza más rápido de lo previsto'] }],
  [/\b(?:revision|revisar|validar|validacion|comentario|visto bueno|aprobacion)/, { tarde: ['el cliente todavía no manda sus comentarios', 'quedaron comentarios por resolver'], antes: ['el cliente respondió antes'] }],
  [/\b(?:base|codifica|procesa|limpieza|depura|tabula|analisis)/, { tarde: ['la base llegó después de lo previsto'], antes: ['la base llegó antes de lo previsto'] }],
  [/\b(?:informe|reporte|redaccion|presentacion|ppt|ficha|resumen|entrega)/, { tarde: ['falta cerrar el análisis', 'quedaron comentarios por resolver'], antes: ['el cliente lo necesita antes'] }],
  [/\b(?:instrumento|cuestionario|guia|protocolo|diseno|muestra)/, { tarde: ['el cliente pidió cambios en las preguntas', 'quedaron comentarios por resolver'], antes: [] }],
];

function porquesDe(m, { data, taller }) {
  const x = (data[m.kind === 'macro' ? 'macros' : 'micros'] ?? []).find((y) => y.id === m.id);
  const proyecto = (data.proyectos ?? []).find((p) => p.id === m.proyectoId);
  const [antes, ahora] = [tramoDe(m.kind, m.antes), tramoDe(m.kind, m.ahora)];
  const salida = [];
  const activas = responsablesActivos(data);
  const quien = activas.find((r) => r.id === responsablesDeActividad(x ?? {})[0]);
  if (antes.inicio === ahora.inicio && antes.fin === ahora.fin) {
    const deja = quien ? nombreCorto(quien, activas) : null;
    return [...(deja ? [`porque ${deja} tiene otra entrega`, `para que ${deja} termine lo que ya tiene`] : ['porque no tenía responsable']), 'para repartir mejor el trabajo'];
  }
  const tarde = ahora.fin > antes.fin || (ahora.fin === antes.fin && ahora.inicio > antes.inicio);
  if (esOficial(x, { proyecto, kind: m.kind })) salida.push('porque se acordó con el cliente');
  if (x && actividadAbierta(x)) {
    if (tarde) salida.push(/^\S+(?:ar|er|ir)\s/i.test(x.espera.que) ? `para ${min(x.espera.que)}` : `porque sigue hasta ${min(x.espera.que)}`);
  } else if (x && esperaActiva(x) && x.espera.que) {
    const que = con(x.espera.que);
    if (tarde) salida.push(`porque ${plural(x.espera.que) ? 'faltan' : 'falta'} ${que}`);
  }
  // Lo que iba antes ya no terminaba a tiempo, o ahora sí.
  const previa = x?.predecesoraClave && colecciones(data).find(([kind, y]) => claveActividadCronograma(kind, y.id) === x.predecesoraClave);
  if (previa && tarde && previa[1].estado !== 'hecha') salida.push(`para esperar ${plural(previa[1].nombre) || !/^el /.test(con(previa[1].nombre)) ? `a ${con(previa[1].nombre)}` : `al ${con(previa[1].nombre).slice(3)}`}`);
  // Un feriado entre la fecha de antes y la de ahora.
  const [desde, hasta] = antes.fin < ahora.fin ? [antes.fin, ahora.fin] : [ahora.fin, antes.fin];
  const feriado = [...feriadosSet(data)].sort().find((fecha) => fecha >= desde && fecha <= hasta && !esFinDeSemana(fecha));
  if (feriado && desde !== hasta) salida.push(`por el feriado del ${larga(deIso(feriado))}`);
  // Quien la hace tiene otra cosa esos mismos días.
  if (tarde && quien) {
    const otra = colecciones(data).find(([kind, y]) => y.id !== m.id && y.estado !== 'hecha' && y.macroId !== m.id && y.id !== x.macroId && responsablesDeActividad(y).includes(quien.id)
      && (() => { const t = tramoDe(kind, kind === 'macro' ? y : { fecha: y.fecha, dias: y.dias ?? 1 }); return t.inicio <= antes.fin && t.fin >= antes.inicio && t.fin >= ahora.inicio; })());
    if (otra) salida.push(`porque ${nombreCorto(quien, activas)} también tiene ${con(otra[1].nombre)}`);
  }
  // "Redacción del informe de campo" es un informe: manda lo que se nombra primero.
  const suyo = TIPO.map(([re, t]) => ({ t, i: nor(m.nombre).search(re) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i)[0]?.t;
  salida.push(...(suyo?.[tarde ? 'tarde' : 'antes'] ?? []).map((t) => `porque ${t}`));
  salida.push(...(tarde ? ['porque el cliente pidió más tiempo', 'porque hace falta más tiempo'] : ['porque lo anterior terminó antes', 'para tener más margen antes de la entrega']));
  return salida;
}

// El plan como quedaría con lo movido, con lo que se mueve detrás, sin que
// todavía se haya escrito nada: { datos, tambien }.
export function efectoDe(movidas, { data, taller, hoy, reunion = null }) {
  const frases = movidas.map((m) => frasesDe(m, { data, taller, hoy, cuantas: 1 })[0]?.texto).filter(Boolean);
  if (!frases.length) return { datos: conLoMovido(data, movidas), tambien: [] };
  const { datos, tambien } = leerCambio({ data, taller, doc: docDe(frases.join('\n')), movidas, hoy, reunion });
  return { datos: conLoMovido(datos, movidas), tambien };
}

// Los que, unidos a la frase, no cambian nada más. Cada uno: { texto, rotulo }.
export function razonesDe(m, frase, { data, taller, hoy, cuantas = 3 }) {
  if (!frase) return [];
  const salida = [];
  for (const texto of new Set(porquesDe(m, { data, taller }))) {
    if (salida.length >= cuantas) break;
    const r = leerCambio({ data, taller, doc: docDe(`${frase.texto} ${texto}`), movidas: [m], hoy });
    if (r.escrito && r.porque && !r.dudas.length && r.pedidos.length === frase.pide) salida.push({ texto, rotulo: may(texto.replace(/^porque /, '')) });
  }
  return salida;
}

// ── Lo que va en gris ───────────────────────────────────────────────────────
// Aquí ya se sabe qué se movió, así que se ofrece la frase entera; en cuanto se
// escribe otra cosa, manda lo que se escribe. Los porqués solo se completan
// cuando ya se empezó uno: qué pasó lo dice quien escribe.
export function grisDelCambio(linea, { frases, razones, escrito, porque }) {
  const z = nor(linea);
  if (!escrito) {
    const entera = frases.find((f) => nor(f.texto).startsWith(z) && f.texto.length > linea.length);
    if (entera) return entera.texto.slice(linea.length);
    // "La matriz de equivalencias ter…": el nombre dicho a su manera y la cola.
    for (const { cola } of frases) {
      for (let n = Math.min(cola.length - 1, linea.length); n > 1; n -= 1) if (/^ [a-zñ]/.test(nor(cola)) && z.endsWith(nor(cola).slice(0, n))) return cola.slice(n);
    }
    return '';
  }
  if (porque) return '';
  const ya = z.match(/(?:^|\s)((?:porque|para|por)(?:\s.*)?)$/)?.[1];
  if (!ya || ya.length < 5) return '';
  const suyas = razones.filter((r) => nor(r.texto).startsWith(ya) && r.texto.length > ya.length);
  return suyas.length === 1 ? suyas[0].texto.slice(ya.length) : '';
}
