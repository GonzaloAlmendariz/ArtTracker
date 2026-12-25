// Reunión particular — de una transcripción (o de su resumen) a líneas de
// nota. El dueño graba la reunión, la pasa por una IA y pega aquí el texto que
// le devuelve. Esta capa lo lee con reglas simples y locales —sin red ni IA— y
// propone, oración por oración, la línea que se escribiría a mano con el «/» y
// el «@» del editor: «**Decisión:** …», «- [ ] … @persona @fecha», etc.
//
// Proponer no es guardar. Cada línea se ofrece para que el dueño la añada, la
// corrija o la descarte; lo que se guarda es la nota, que sigue siendo la
// única fuente de verdad. Por eso, ante la duda, la regla es no adivinar: dos
// personas con el mismo nombre no se asignan, y una fecha dicha de forma
// relativa se deja escrita tal cual, con el día que se entendió al lado.
//
// Lectura pura: no muta datos y no llama a `Date.now()`; la fecha de la
// reunión entra como argumento para resolver «el lunes» o «fin de mes».
import { ACCIONES_EN_LINEA, referenciaComoTexto, TIPOS_DE_LINEA } from './bitacora-format.js';
import { addDays, fmtLargo } from './domain.js';
import { anioCercano, MES_DE, MES_PATRON, sugerenciasDeFecha } from './fechas-naturales.js';
import { proyectoAprobado, proyectosOperativos } from './project-lifecycle.js';
import { fechaDeOtraManera, PATRON_DE_OTRA_MANERA } from './notas-plan/fechas-dichas.js';
import { momentoDeTexto } from './momento-dia.js';
import { esperaEnTexto } from './espera-en-texto.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

// Sin tildes y en minúsculas, conservando el largo del texto (entrada en NFC):
// así una coincidencia en el texto normalizado señala el mismo tramo del
// original y se puede reemplazar sin perder las tildes de lo que se dijo.
export const normalizar = (texto) => String(texto ?? '').normalize('NFC').toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '');

const escaparRegex = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Lección e insumo (U8 del loop de ingreso) no son tipos del «/» del editor:
// al registrar el reporte, la línea crea la lección o el insumo del proyecto.
export const ETIQUETA_TIPO = Object.fromEntries([
  ...TIPOS_DE_LINEA.map((tipo) => [tipo.tipo, tipo.etiqueta]),
  ['leccion', 'Lección'], ['insumo', 'Insumo'],
]);

// ---------------------------------------------------------------------------
// Limpieza: marcas de tiempo, hablantes y viñetas de la transcripción.
// ---------------------------------------------------------------------------

// Con segundos («00:12:03») es siempre una marca de la grabación; sin ellos
// («10:30») puede ser una hora dicha, y solo se quita al inicio o entre
// corchetes.
const MARCA_DE_TIEMPO = /[[(]\s*\d{1,2}:\d{2}(?::\d{2})?\s*[\])]|\b\d{1,2}:\d{2}:\d{2}\b|^\s*\d{1,2}:\d{2}\b\s*[-–—]?/g;
// "Presupuesto: bajar 10 %" dice de qué se trata, no quién habla.
const TEMA_DE_LINEA = /^(?:(?:el|la|los|las)\s+)?(?:agenda|analisis|base|bases|campo|capacitacion|codificacion|contratos?|cronograma|cuestionarios?|encuestas|entrevistas|entregables?|equipo|fechas?|ficha|grupos focales|guias?|informes?|instrumentos?|logistica|manual|materiales|metodologia|muestra|pagos?|piloto|plan|presentacion|presupuesto|procesamiento|propuesta|reclutamiento|reporte|supervision|trabajo de campo|transcripciones|viajes?|viaticos)(?:\s+(?:de|del|final|preliminar|cualitativ[oa]s?|cuantitativ[oa]s?)\b.*)?$/;
const HABLANTE_GENERICO = /^(?:hablante|speaker|participante|interlocutor|persona|voz|orador(?:a)?)\s*[a-z0-9]{0,3}$/;

// Encabezados que anuncian el tipo de lo que sigue («Acuerdos:», «Próximos
// pasos»). En los resúmenes que devuelve una IA son la pista más fiable.
const SECCIONES = [
  { tipo: 'decision', patron: /^(?:decision(?:es)?|acuerdos?|acuerdos? (?:tomados|principales)|lo (?:decidido|acordado)|conclusion(?:es)?)$/ },
  { tipo: 'pendiente', patron: /^(?:pendientes?|tareas?|compromisos?|accion(?:es)?|proximos? pasos|siguientes? pasos|accion(?:es)? a seguir|responsables?|to ?do|action items?)$/ },
  { tipo: 'enviado', patron: /^(?:enviados?|entregados?|entregas? realizadas?|envios?)$/ },
  { tipo: 'reunion', patron: /^(?:proximas? reunion(?:es)?|reunion(?:es)? acordadas?|siguiente reunion)$/ },
  { tipo: 'estado', patron: /^(?:estado|avances?|situacion|estado actual|puntos tratados|temas tratados|resumen|contexto)$/ },
  { tipo: 'hito', patron: /^(?:hitos?|fechas?(?: clave| importantes)?|cronograma|calendario)$/ },
  { tipo: 'leccion', patron: /^(?:leccion(?:es)?(?: aprendidas?)?|aprendizajes?|para la proxima(?: vez)?)$/ },
  { tipo: 'insumo', patron: /^(?:insumos?|por recibir|data por recibir)$/ },
];
const tipoDeSeccion = (texto) => {
  const limpio = normalizar(texto).replace(/[#*_:>]/g, ' ').replace(/\s+/g, ' ').trim();
  return SECCIONES.find((seccion) => seccion.patron.test(limpio))?.tipo ?? null;
};

// Lo que no dice nada que valga una línea de nota.
// «Ya se terminó X» no es una muletilla: «ya» solo es ruido si va suelto.
const RUIDO = /^(?:ok(?:ay)?|ya(?!\s+(?:se|esta|estan|quedo|quedaron|tenemos|terminamos|enviamos|completamos))|si|no|claro|listo|perfecto|genial|gracias|muchas gracias|bueno|buenas?|buenos dias|buenas tardes|buenas noches|hola|a ver|ajá|aja|mmm+|eh+|este|entonces|exacto|correcto|de acuerdo|me escuchan|se escucha|se me congelo|un momento|chau|hasta luego|nos vemos)\b/;
const PALABRAS_MINIMAS = 4;

// ---------------------------------------------------------------------------
// Fechas dichas en una reunión.
// ---------------------------------------------------------------------------

// Los meses (enteros y abreviados) vienen de la misma tabla que el menú «$».
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
// Un día de la semana seguido de una fecha completa («lunes 6 de octubre»).
// Se arma al primer uso, como los patrones de fecha (importación circular).
let diaConFecha = null;
const diaConFechaDe = () => (diaConFecha ??= new RegExp(String.raw`\b(${DIAS_SEMANA.join('|')})\s+(\d{1,2})\s+de\s+(${MES_PATRON})\b`));
const NUMEROS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15 };

const iso = (anio, mes, dia) => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
const fechaValida = (anio, mes, dia) => {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  return new Date(anio, mes - 1, dia).getDate() === dia;
};
const diaDeSemana = (valor) => {
  const [a, m, d] = valor.split('-').map(Number);
  return new Date(a, m - 1, d).getDay();
};
const diaYMes = (valor) => {
  const [a, m, d] = valor.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es', { day: 'numeric', month: 'long' });
};
const ultimoDiaDelMes = (anio, mes) => new Date(anio, mes, 0).getDate();

// Un día con mes pero sin año es el más cercano a la reunión (anioCercano).
function conAnio(fechaReunion, mes, dia, anioDicho) {
  let anio = anioDicho ? Number(anioDicho) : anioCercano(fechaReunion, Number(mes), Number(dia));
  if (anioDicho && String(anioDicho).length === 2) anio = 2000 + Number(anioDicho);
  return anio && fechaValida(anio, mes, dia) ? iso(anio, mes, dia) : null;
}

// Próxima vez que cae ese día, sin contar el de la reunión: si el lunes alguien
// dice «el lunes», habla del siguiente. `semanaSiguiente` («el martes de la
// próxima semana») lo busca en la semana que empieza el lunes siguiente.
function proximoDiaDeSemana(fechaReunion, indice, { semanaSiguiente = false } = {}) {
  if (semanaSiguiente) {
    const lunes = addDays(fechaReunion, ((1 - diaDeSemana(fechaReunion) + 7) % 7) || 7);
    return addDays(lunes, (indice + 6) % 7);
  }
  const avance = ((indice - diaDeSemana(fechaReunion) + 7) % 7) || 7;
  return addDays(fechaReunion, avance);
}

// «el viernes 2»: el viernes 2 de este mes o del siguiente. Si ninguno de los
// dos cae en ese día de la semana, manda el número (es lo que se escribe
// mirando el calendario) y la pieza sigue siendo el próximo día 2; el aviso
// «El 22 de diciembre es martes, no lunes» lo marca para revisar. Antes se
// buscaba el primer lunes 22 en cuatro meses y «el lunes 22» escrito en
// diciembre terminaba en febrero.
function diaConNumero(fecha, indice, numero) {
  if (numero < 1 || numero > 31) return null;
  const [anio, mes] = fecha.split('-').map(Number);
  const candidatos = [];
  for (let salto = 0; salto < 3; salto += 1) {
    const a = anio + Math.floor((mes - 1 + salto) / 12);
    const mm = ((mes - 1 + salto) % 12) + 1;
    if (fechaValida(a, mm, numero)) candidatos.push(iso(a, mm, numero));
  }
  // El mismo día de la reunión cuenta: «el viernes 18» dicho el viernes 18.
  const proximos = candidatos.filter((c) => c >= fecha);
  const cercanos = proximos.filter((c) => c <= addDays(fecha, 45));
  return cercanos.find((c) => diaDeSemana(c) === indice) ?? proximos[0] ?? null;
}

// Cada patrón devuelve { inicio, fin, valor, clase, modo }. `modo`:
// - 'reemplazar': la fecha se dijo con todas sus letras («25 de setiembre»,
//   «30/09») y la pieza ocupa su lugar;
// - 'anotar': se dijo de forma relativa («el viernes», «en 3 días») y se deja
//   escrita tal cual, con la pieza al lado, para que el dueño vea qué se
//   entendió y pueda corregirlo.
// Se arman la primera vez que se leen, no al cargar: compromisos.js usa esta
// lectura (fechas escritas a mano) y llega aquí desde domain.js y
// fechas-naturales.js cuando estos aún no terminaron de cargar.
let patronesFecha = null;
const patronesFechaDe = () => (patronesFecha ??= [
  {
    // «2027-01-15» y «15-01-2027», como las escriben los resúmenes. Tras «:» es
    // el valor de una pieza, no algo dicho.
    patron: /(?<![\w:/-])(?:(\d{4})[-/](\d{2})[-/](\d{2})|(\d{1,2})[-.](\d{1,2})[-.](\d{4}))(?![\w/-])/g,
    resolver: (m, fecha) => (m[1] ? conAnio(fecha, Number(m[2]), Number(m[3]), m[1]) : conAnio(fecha, Number(m[5]), Number(m[4]), m[6])),
    modo: 'reemplazar',
  },
  {
    // «El primero de marzo», «1ro de enero», «1.º de enero».
    patron: new RegExp(String.raw`(?<![\p{L}\d])(?:primero|1(?:ro|ero|\.?[º°]))\s+de\s+(${MES_PATRON})\.?(?:,?\s+(?:(?:de|del)\s+)?(\d{4}))?(?![\p{L}\d])`, 'gu'),
    resolver: (m, fecha) => conAnio(fecha, MES_DE.get(m[1]), 1, m[2]),
    modo: 'reemplazar',
  },
  {
    patron: new RegExp(String.raw`\b(\d{1,2})\s+de\s+(${MES_PATRON})\.?(?:,?\s+(?:(?:de|del)\s+)?(\d{4}))?\b`, 'g'),
    resolver: (m, fecha) => conAnio(fecha, MES_DE.get(m[2]), Number(m[1]), m[3]),
    modo: 'reemplazar',
  },
  {
    // Con o sin espacio: «30 set», «30sept».
    patron: new RegExp(String.raw`\b(\d{1,2})\s*(${MES_PATRON})\.?(?:\s+(\d{4}))?\b`, 'g'),
    resolver: (m, fecha) => conAnio(fecha, MES_DE.get(m[2]), Number(m[1]), m[3]),
    modo: 'reemplazar',
  },
  {
    // Cifras con barra: «30/09», «30/09/2026». La barra evita confundirlas con
    // marcas de tiempo o con porcentajes.
    patron: /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g,
    resolver: (m, fecha) => conAnio(fecha, Number(m[2]), Number(m[1]), m[3]),
    modo: 'reemplazar',
  },
  {
    patron: new RegExp(String.raw`\bfin(?:es)?\s+de\s+(${MES_PATRON})\b`, 'g'),
    resolver: (m, fecha) => {
      const mes = MES_DE.get(m[1]);
      const anio = Number(fecha.slice(0, 4));
      return conAnio(fecha, mes, ultimoDiaDelMes(anio, mes));
    },
    modo: 'anotar',
  },
  {
    // «Fin de año», «a fin de año»: el 31 de diciembre del año en curso.
    patron: /\bfin(?:es)?\s+de(?:l)?\s+ano\b/g,
    resolver: (_m, fecha) => `${fecha.slice(0, 4)}-12-31`,
    modo: 'anotar',
  },
  {
    // Un día del mes sin mes, con la preposición que lo vuelve plazo: «para
    // el 22», «hasta el 5», «antes del 15», «el día 3». Es el próximo día con
    // ese número (este mes o el siguiente). Sin preposición («el 22») no se
    // lee: puede ser un conteo o un código. Solo el número se cambia por la
    // pieza: «para el 22 dic 2026», y el número dicho sigue a la vista.
    patron: /(?<=\b(?:(?:para|hasta|antes|despues|desde|a\s+partir)\s+(?:el|del|de\s+el)\s+(?:dia\s+)?|el\s+dia\s+))(\d{1,2})\b(?![.,]?\d|\s*(?:%|por\s*ciento|horas?|hrs?|h\b|am\b|pm\b|de\s+(?!(?:este|este\s+mes|mes)\b)))/g,
    resolver: (m, fecha) => {
      const numero = Number(m[1]);
      if (numero < 1 || numero > 31) return null;
      const [anio, mes] = fecha.split('-').map(Number);
      for (let salto = 0; salto < 3; salto += 1) {
        const a = anio + Math.floor((mes - 1 + salto) / 12);
        const mm = ((mes - 1 + salto) % 12) + 1;
        if (fechaValida(a, mm, numero) && iso(a, mm, numero) >= fecha) return iso(a, mm, numero);
      }
      return null;
    },
    modo: 'reemplazar',
  },
  {
    patron: /\bfin(?:es)?\s+de(?:l)?\s+mes\b/g,
    resolver: (_m, fecha) => sugerenciasDeFecha('fin de mes', fecha)[0]?.valor ?? null,
    modo: 'anotar',
  },
  {
    // «A fines de la próxima semana», «a fin de esta semana»: el viernes.
    patron: /\b(?:a\s+)?fin(?:es|al)?\s+de\s+(?:la\s+)?(esta|(?:la\s+)?(?:proxima|siguiente|otra))\s+semana\b/g,
    resolver: (m, fecha) => {
      const dia = diaDeSemana(fecha);
      const viernes = addDays(fecha, (5 - dia + 7) % 7);
      return m[1] === 'esta' ? (dia === 6 || dia === 0 ? null : viernes) : addDays(fecha, ((5 - dia + 7) % 7) + (dia === 6 || dia === 0 ? 0 : 7));
    },
    modo: 'anotar',
  },
  {
    // «A mediados de enero» (el 15) y «a principios / inicios de enero» (el
    // primer día hábil). Se anota: es una lectura, no una fecha dicha.
    patron: new RegExp(String.raw`\b(mediados|principios|inicios|comienzos)\s+de(?:l\s+mes\s+de)?\s+(${MES_PATRON})\b`, 'g'),
    resolver: (m, fecha) => {
      const mes = MES_DE.get(m[2]);
      if (m[1] === 'mediados') return conAnio(fecha, mes, 15);
      const primero = conAnio(fecha, mes, 1);
      if (!primero) return null;
      const dia = diaDeSemana(primero);
      // El 1 de enero no es hábil: se pasa al 2 (o al lunes).
      const base = primero.slice(5) === '01-01' ? addDays(primero, 1) : primero;
      const d = base === primero ? dia : diaDeSemana(base);
      return d === 6 ? addDays(base, 2) : d === 0 ? addDays(base, 1) : base;
    },
    modo: 'anotar',
  },
  {
    // Lo que ya pasó: «ayer», «el martes pasado». Sin esto «el martes
    // pasado» se leía como el martes que viene.
    patron: new RegExp(String.raw`\b(?:(${DIAS_SEMANA.join('|')})\s+pasado|(anteayer|antes\s+de\s+ayer|antier)|ayer)\b`, 'g'),
    resolver: (m, fecha) => {
      if (!m[1]) return addDays(fecha, m[2] ? -2 : -1);
      const indice = DIAS_SEMANA.indexOf(m[1]);
      return addDays(fecha, -(((diaDeSemana(fecha) - indice + 7) % 7) || 7));
    },
    modo: 'anotar',
  },
  {
    patron: /\b(?:en|dentro\s+de)\s+(\d{1,3}|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince)\s+(dias?|semanas?|mes(?:es)?)\b/g,
    resolver: (m, fecha) => {
      const cantidad = NUMEROS[m[1]] ?? Number(m[1]);
      if (/^mes/.test(m[2])) {
        // «En un mes»: el mismo día del mes que toca (o su último día).
        const [a, mm, d] = fecha.split('-').map(Number);
        const total = mm - 1 + cantidad;
        const anio = a + Math.floor(total / 12);
        const mes = (total % 12) + 1;
        return iso(anio, mes, Math.min(d, ultimoDiaDelMes(anio, mes)));
      }
      return sugerenciasDeFecha(`en ${cantidad} ${m[2]}`, fecha)[0]?.valor ?? null;
    },
    modo: 'anotar',
    contada: true,
  },
  {
    patron: /\bpasado\s+manana\b/g,
    resolver: (_m, fecha) => addDays(fecha, 2),
    modo: 'anotar',
    contada: true,
  },
  {
    // «Hoy»: el día de la reunión o del reporte («hasta hoy al mediodía»).
    // Se reemplaza por la fecha: la nota se relee otros días y «hoy» ya no
    // diría cuál era.
    patron: /\bhoy\b/g,
    resolver: (_m, fecha) => fecha,
    modo: 'reemplazar',
  },
  {
    // «Mañana», pero no «en la mañana» ni «esta mañana», que son una hora.
    patron: /(?<!\b(?:la|esta)\s)\bmanana\b/g,
    resolver: (_m, fecha) => addDays(fecha, 1),
    modo: 'anotar',
    contada: true,
  },
  {
    // "El primer lunes de enero", "la quincena", "el jueves en ocho": como en las notas.
    patron: new RegExp(String.raw`(?<![\p{L}\d])${PATRON_DE_OTRA_MANERA}(?![\p{L}\d])`, 'gu'),
    resolver: (m, fecha) => fechaDeOtraManera(m[0], fecha),
    modo: 'anotar',
  },
  {
    patron: new RegExp(String.raw`\b(${DIAS_SEMANA.join('|')})(?:\s+(\d{1,2}))?(\s+de\s+la\s+(?:proxima|siguiente|otra)\s+semana|\s+(?:proximo|que\s+viene))?\b`, 'g'),
    resolver: (m, fecha, texto) => {
      // «Los lunes» es una costumbre, no una fecha.
      if (/\blos\s+$/.test(texto.slice(Math.max(0, m.index - 5), m.index))) return null;
      const indice = DIAS_SEMANA.indexOf(m[1]);
      if (m[2]) return diaConNumero(fecha, indice, Number(m[2]));
      return proximoDiaDeSemana(fecha, indice, { semanaSiguiente: /semana/.test(m[3] ?? '') });
    },
    modo: 'anotar',
    dia: true,
  },
  {
    patron: /\b(?:la\s+)?(?:proxima|siguiente|otra)\s+semana\b|\bsemana\s+que\s+viene\b/g,
    resolver: (_m, fecha) => sugerenciasDeFecha('proxima semana', fecha)[0]?.valor ?? null,
    modo: 'anotar',
  },
]);

// Una fecha contada desde el día («mañana», «en dos días») que cae sábado o
// domingo pasa al lunes; la pieza guarda en `cae` qué día era para avisarlo.
// Un día dicho por su nombre o una fecha escrita no se mueven (U23 del loop de
// ingreso). Los feriados no mueven fechas: solo marcan el día.
function alDiaHabil(valor) {
  const dia = diaDeSemana(valor);
  if (dia === 6) return { valor: addDays(valor, 2), cae: 'sábado' };
  if (dia === 0) return { valor: addDays(valor, 1), cae: 'domingo' };
  return { valor };
}

// Las fechas de una oración, en orden y sin solaparse. «Esta semana» no es un
// día: se anota como el plazo que ya entiende la nota.
export function fechasDeTexto(texto, fechaReunion) {
  const n = normalizar(texto);
  const halladas = [];
  const libre = (inicio, fin) => halladas.every((h) => fin <= h.inicio || inicio >= h.fin);
  for (const { patron, resolver, modo, dia = false, contada = false } of patronesFechaDe()) {
    for (const m of n.matchAll(patron)) {
      const inicio = m.index;
      const fin = m.index + m[0].length;
      if (!libre(inicio, fin)) continue;
      const leido = resolver(m, fechaReunion, n);
      if (!leido) continue;
      const { valor, cae } = contada ? alDiaHabil(leido) : { valor: leido };
      // «el martes de la próxima semana» sin número: la pieza va al final
      // del tramo y se lee como una aclaración.
      halladas.push({
        inicio, fin, clase: 'fecha', valor, etiqueta: fmtLargo(valor), dicho: texto.slice(inicio, fin), modo,
        dia: dia && !/semana|proximo|que viene/.test(m[0]),
        ...(cae ? { cae } : {}),
      });
    }
  }
  for (const m of n.matchAll(/\besta\s+semana\b/g)) {
    if (!libre(m.index, m.index + m[0].length)) continue;
    halladas.push({
      inicio: m.index, fin: m.index + m[0].length, clase: 'plazo', valor: 'esta-semana',
      etiqueta: 'Esta semana', dicho: texto.slice(m.index, m.index + m[0].length), modo: 'reemplazar',
    });
  }
  return halladas.sort((a, b) => a.inicio - b.inicio);
}

// ---------------------------------------------------------------------------
// Personas, entregables, actividades y proyectos.
// ---------------------------------------------------------------------------

// Una persona se reconoce por su nombre completo o por su primer nombre, y
// solo si en el texto va con mayúscula: «Rosa» es alguien, «rosa» un color.
// Si dos personas comparten el nombre dicho, no se asigna ninguna.
function indicePersonas(data) {
  const activas = lista(data?.responsables).filter((persona) => persona?.id && persona.nombre && persona.estado !== 'retirado');
  const porNombre = new Map();
  const sumar = (clave, persona) => {
    if (!clave || clave.length < 3) return;
    if (!porNombre.has(clave)) porNombre.set(clave, []);
    if (!porNombre.get(clave).includes(persona)) porNombre.get(clave).push(persona);
  };
  for (const persona of activas) {
    const completo = normalizar(persona.nombre).trim();
    sumar(completo, persona);
    sumar(completo.split(/\s+/)[0], persona);
  }
  // Primero lo más largo: «Ana Pérez» antes que «Ana».
  return [...porNombre.entries()].sort((a, b) => b[0].length - a[0].length);
}

function personasDeTexto(texto, indice) {
  const n = normalizar(texto);
  const halladas = [];
  const ambiguas = [];
  const ocupado = [];
  const libre = (inicio, fin) => ocupado.every((h) => fin <= h.inicio || inicio >= h.fin);
  for (const [clave, personas] of indice) {
    const patron = new RegExp(String.raw`(?<![\p{L}\d])${escaparRegex(clave)}(?![\p{L}\d])`, 'gu');
    for (const m of n.matchAll(patron)) {
      const inicio = m.index;
      const fin = inicio + m[0].length;
      if (!libre(inicio, fin)) continue;
      const original = texto.slice(inicio, fin);
      if (original[0] !== original[0].toLocaleUpperCase('es')) continue;
      ocupado.push({ inicio, fin });
      if (personas.length > 1) {
        if (!ambiguas.some((item) => item.dicho === original)) ambiguas.push({ dicho: original, personas });
        continue;
      }
      halladas.push({ inicio, fin, clase: 'persona', valor: personas[0].id, etiqueta: personas[0].nombre, modo: 'reemplazar' });
    }
  }
  return { halladas: halladas.sort((a, b) => a.inicio - b.inicio), ambiguas };
}

// Palabras que no distinguen un proyecto o un entregable de otro.
const GENERICAS = new Set([
  'para', 'como', 'sobre', 'entre', 'desde', 'hasta', 'estudio', 'encuesta', 'evaluacion', 'diagnostico', 'proyecto',
  'informe', 'reporte', 'final', 'base', 'datos', 'version', 'documento', 'analisis', 'del', 'los', 'las', 'una',
]);
const palabrasClave = (texto) => normalizar(texto).split(/[^\p{L}\d]+/u)
  .filter((palabra) => palabra.length >= 4 && !GENERICAS.has(palabra));
const contieneFrase = (n, frase) => frase.length >= 4
  && new RegExp(String.raw`(?<![\p{L}\d])${escaparRegex(frase)}(?![\p{L}\d])`, 'u').test(n);

// Un entregable se nombra entero («la base de datos final») o por sus
// palabras propias («el informe de campo» por «Informe de trabajo de campo»).
// Lo segundo vale menos y queda como «revisar».
function entregablesDeTexto(texto, proyectos) {
  const n = normalizar(texto);
  const halladas = [];
  for (const proyecto of proyectos) {
    for (const entregable of lista(proyecto.entregables)) {
      if (!entregable?.id || !entregable.nombre) continue;
      const frase = normalizar(entregable.nombre).trim();
      const posicion = contieneFrase(n, frase) ? n.search(new RegExp(String.raw`(?<![\p{L}\d])${escaparRegex(frase)}(?![\p{L}\d])`, 'u')) : -1;
      if (posicion >= 0) {
        halladas.push({
          inicio: posicion, fin: posicion + frase.length, clase: 'entregable', valor: entregable.id,
          etiqueta: entregable.nombre, proyectoId: proyecto.id, exacto: true, modo: 'reemplazar',
        });
        continue;
      }
      const propias = palabrasClave(entregable.nombre);
      const dichas = propias.filter((palabra) => contieneFrase(n, palabra));
      const nombraTipo = /\b(?:informe|reporte|base|entregable|documento|producto)\b/.test(n);
      if (propias.length && nombraTipo && dichas.length >= Math.max(1, Math.ceil(propias.length * 0.6))) {
        halladas.push({
          inicio: -1, fin: -1, clase: 'entregable', valor: entregable.id, etiqueta: entregable.nombre,
          proyectoId: proyecto.id, exacto: false, modo: 'anotar-final',
        });
      }
    }
  }
  return halladas;
}

// Macros y micros por su nombre completo: así un «Hito:» dicho en la reunión
// se compara con el cronograma, igual que si se hubiese escrito con «@».
function actividadesDeTexto(texto, data, proyectoIds) {
  const n = normalizar(texto);
  const halladas = [];
  const candidatas = [
    ...lista(data?.macros).map((item) => ({ ...item, clase: 'macro' })),
    ...lista(data?.micros).map((item) => ({ ...item, clase: 'micro' })),
  ].filter((item) => item?.id && item.nombre && proyectoIds.includes(item.proyectoId));
  for (const actividad of candidatas) {
    const frase = normalizar(actividad.nombre).trim();
    if (frase.length < 6) continue;
    const posicion = n.search(new RegExp(String.raw`(?<![\p{L}\d])${escaparRegex(frase)}(?![\p{L}\d])`, 'u'));
    if (posicion < 0) continue;
    halladas.push({
      inicio: posicion, fin: posicion + frase.length, clase: actividad.clase, valor: actividad.id,
      etiqueta: actividad.nombre, proyectoId: actividad.proyectoId, modo: 'reemplazar',
    });
  }
  return halladas;
}

// ¿La oración nombra un proyecto? Por su código («SAT-2026» o «SAT»), por su
// nombre completo o por dos palabras propias («clima laboral»).
function proyectosNombrados(texto, proyectos) {
  const n = normalizar(texto);
  return proyectos.filter((proyecto) => {
    const codigo = String(proyecto.codigo ?? '').trim();
    if (codigo) {
      const raiz = codigo.split(/[-\s]/)[0];
      const patronCodigo = new RegExp(String.raw`(?<![\p{L}\d])(?:${escaparRegex(codigo)}|${escaparRegex(raiz)})(?![\p{L}\d])`, 'u');
      if (raiz.length >= 3 && patronCodigo.test(texto)) return true;
    }
    const nombre = normalizar(proyecto.nombre).trim();
    if (contieneFrase(n, nombre)) return true;
    return frasesPropias(proyecto.nombre).some((frase) => contieneFrase(n, frase));
  });
}

// Un título escrito a mano que se parece al nombre de un proyecto (U4 del loop
// de ingreso): palabras en otro orden («Clima UNIVA» por «UNIVA CLIMA»), una
// errata («Adolecente»), una sigla incompleta o con una letra cambiada («CSS»
// por «CCSS») o una palabra recortada («Acredita» por «Acreditación»). Solo
// cuenta si todas las palabras del título calzan con el mismo proyecto y
// ningún otro calza igual.
const unaLetraDeDiferencia = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let diferencias = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i += 1; j += 1; continue; }
    diferencias += 1;
    if (diferencias > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else { i += 1; j += 1; }
  }
  return diferencias + (a.length - i) + (b.length - j) <= 1;
};
const palabraCalza = (dicha, propia) => dicha === propia
  || (dicha.length >= 3 && propia.length >= 3 && unaLetraDeDiferencia(dicha, propia))
  || (dicha.length >= 5 && propia.startsWith(dicha))
  || (propia.length >= 5 && dicha.startsWith(propia));
export function proyectoParecido(titulo, proyectos) {
  const dichas = normalizar(titulo).split(/[^\p{L}\d]+/u).filter((p) => p && !CONECTORES.has(p));
  if (!dichas.length || dichas.length > 5) return null;
  const calzan = proyectos.filter((proyecto) => {
    const propias = normalizar(`${proyecto.nombre} ${proyecto.codigo ?? ''}`).split(/[^\p{L}\d]+/u).filter((p) => p && !CONECTORES.has(p));
    return dichas.every((dicha) => propias.some((propia) => palabraCalza(dicha, propia)));
  });
  return calzan.length === 1 ? calzan[0] : null;
}

// Tramos del nombre que bastan para reconocerlo: dos palabras seguidas con
// contenido y al menos una propia («clima laboral», «encuesta de
// satisfacción»), nunca una sola palabra suelta ni solo palabras genéricas.
const CONECTORES = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'en', 'para', 'a']);
function frasesPropias(nombre) {
  const palabras = normalizar(nombre).split(/[^\p{L}\d]+/u).filter(Boolean);
  const frases = [];
  for (let inicio = 0; inicio < palabras.length; inicio += 1) {
    for (let fin = inicio + 2; fin <= palabras.length; fin += 1) {
      const tramo = palabras.slice(inicio, fin);
      if (CONECTORES.has(tramo[0]) || CONECTORES.has(tramo[tramo.length - 1])) continue;
      const contenido = tramo.filter((palabra) => !CONECTORES.has(palabra) && palabra.length >= 3);
      const propias = contenido.filter((palabra) => palabra.length >= 4 && !GENERICAS.has(palabra));
      if (contenido.length >= 2 && propias.length >= 1) frases.push(tramo.join(' '));
    }
  }
  return frases;
}

// ---------------------------------------------------------------------------
// Tipo de la línea.
// ---------------------------------------------------------------------------

const DECISION_FUERTE = /\b(?:se decid(?:e|io|ieron)|decidimos|decidieron|se aprueb(?:a|an)|se aprob(?:o|aron)|aprobamos|aprobaron|queda(?:n|ron)? (?:definid|decidid|aprobad|establecid)[oa]s?|quedo (?:definid|decidid|aprobad|establecid)[oa]s?|se defin(?:e|io) que|definimos que|optamos por|se opto por|nos quedamos con|la decision (?:es|fue)|tomo la decision|tomamos la decision|se descart(?:a|o)|descartamos)\b/;
const DECISION_SUAVE = /\b(?:acordamos|se acord(?:o|aron)|acordaron|quedamos en que|se acuerda)\b/;
// Lo que convierte una decisión de trámite en otra cosa: se quita el disparador
// del inicio para que la línea diga lo decidido.
const PREFIJO_DECISION = /^\s*(?:(?:finalmente|entonces|bueno|ok|y|al final),?\s+)?(?:se decid(?:e|io|ieron)|decidimos|decidieron|acordamos|se acord(?:o|aron)|acordaron|quedamos en|se acuerda|se defin(?:e|io)|definimos|queda(?:n)? (?:definido|decidido|establecido|aprobado)|quedo (?:definido|decidido|establecido|aprobado))\s+(?:que\s+)?/;

export const ENVIADO = /\b(?:se envi(?:o|aron)|enviamos|envie|ya (?:se )?(?:envi|mand|entreg|remiti)\w*|se mand(?:o|aron)|mandamos|se entreg(?:o|aron)|entregamos|entregue|se remiti(?:o|eron)|remitimos|hemos (?:enviado|entregado|mandado|remitido)|(?:fue|fueron) (?:enviad|entregad|remitid)[oa]s?|se subi(?:o|eron) (?:a|al)|se compartio)\b/;

const REUNION = /\b(?:nos (?:volvemos a )?reuni(?:mos|remos)|volver a reunirnos|reunirnos|nos vemos (?:el|la|en|de nuevo)|nos juntamos|proxima reunion|siguiente reunion|nueva reunion|otra reunion|agendar (?:una )?reunion|programar (?:una )?reunion|convocar (?:a )?(?:una )?reunion|reunion de seguimiento|(?:tendremos|haremos|hacemos|habra|queda) (?:una )?reunion|coordinamos una reunion)\b/;

export const PENDIENTE = /\b(?:se encarga(?:ra|n)?|me encargo|te encargas|nos encargamos|va a|van a|voy a|vamos a|vas a|debe|deben|debemos|deberia|deberian|tiene que|tienen que|tengo que|tenemos que|hay que|queda(?:n)? pendiente|pendiente|se compromete|me comprometo|se comprometio|queda(?:n)? a cargo|a cargo de|quedo en|(?<!sin )falta(?:n)? (?:que|por|definir|enviar|revisar|cerrar|confirmar|el|la|los|las)|le toca|me toca|necesitamos que|tiene(?:n)? hasta|debo|queda(?:n)? en)\b/;
// Un reporte del día escribe las tareas en infinitivo, al inicio de la viñeta
// o tras un conector («Terminar la codificación», «En paralelo redactar el
// correo»), o en presente con su día («Hoy Renzo envía su informe»).
const INFINITIVO_AL_INICIO = /^(?:(?:pero|y|ademas|adicionalmente|tambien|luego|despues|en paralelo|pero en paralelo),?\s+)*(?:para\s+)?(?!ayer\b)\p{L}{3,}(?:ar|er|ir)\b/u;
const NO_SON_VERBO = new Set(['lugar', 'hogar', 'mujer', 'alquiler', 'familiar', 'similar', 'particular', 'militar', 'regular', 'popular', 'titular', 'auxiliar', 'escolar', 'celular']);
const PRESENTE_DE_TAREA = /\b(?:se )?(?:envia|envian|entrega|entregan|manda|mandan|comparte|comparten|presenta|presentan|prepara|preparan|revisa|revisan|responde|responden|sube|suben|remite|remiten)\b/;
// Lo que termina, cierra o inicia alguien del equipo en un día es su tarea
// («Ulises termina la codificación el martes»); sin nadie, es un hito («el
// campo termina el martes»). U30 del loop de ingreso.
const PRESENTE_CON_RESPONSABLE = /\b(?:termina|terminan|cierra|cierran|inicia|inician|arranca|arrancan|empieza|empiezan|comienza|comienzan|culmina|culminan|codifica|codifican|limpia|limpian|redacta|redactan|disena|disenan|arma|arman|corrige|corrigen|ajusta|ajustan|valida|validan|procesa|procesan|consolida|consolidan)\b/;
const esTareaEscrita = (n, fechaFutura, tienePersona = false) => {
  const inicio = n.match(INFINITIVO_AL_INICIO)?.[0]?.split(/[\s,]+/).pop();
  if (inicio && !NO_SON_VERBO.has(inicio)) return true;
  return fechaFutura && (PRESENTE_DE_TAREA.test(n) || (tienePersona && PRESENTE_CON_RESPONSABLE.test(n)));
};
// El futuro simple es la forma más común de comprometerse en voz alta
// («Kamila enviará…»). Se lee sobre el texto con tildes: sin ellas
// «enviara» también es un subjuntivo.
export const FUTURO = /(?<![\p{L}])\p{L}{2,}(?:ará|erá|irá|arán|erán|irán)(?![\p{L}])/u;

const HITO = /\b(?:entrega|cierre|cierra|inicio|inicia|arranca|arranque|empieza|comienza|lanzamiento|fecha limite|plazo|vence|vencimiento|hito|presentacion|termina|culmina|sale a campo|campo)\b/;
const ESTADO = /\b(?:avance|avanza|avanzado|avanzamos|vamos (?:bien|mal|atrasad|al dia|en)|estamos|esta (?:listo|lista|atrasad|al dia|en|bien|casi)|en curso|terminamos|termino|terminado|completamos|completado|culminamos|llevamos|retraso|atraso|atrasad|demora|demorad|ya tenemos|ya esta|quedo list[oa]|quedaron list[oa]s|se complet(?:o|aron)|se cerr(?:o|aron)|ya se hizo|se culmin(?:o|aron)|\d+\s*%|por ciento|sin novedad|problema|dificultad|riesgo|bloquead|se complico|se logro|logramos|seguimos|continua)\b/;
const PRIMERA_PERSONA = /\b(?:yo|me encargo|me comprometo|me toca|lo hago|lo mando|lo envio|lo preparo|lo reviso)\b/;
const COLECTIVO = /\b(?:el equipo|todo el equipo|entre todos|todos)\b/;
// Lo que se aprendió para la próxima, y la data que tiene que llegar.
// Lo que se recomienda o sugiere a alguien es un acuerdo de trabajo, no una
// tarea; «mantener» o «se mantiene» dice qué sigue igual: las fechas (estado)
// o lo demás (decisión).
const RECOMENDACION = /\b(?:se (?:le |les )?(?:va a recomendar|van a recomendar|recomendara|recomendaran|recomienda|recomiendan|sugiere|sugerira)|recomendamos|sugerimos|le recomendaremos)\b/;
const MANTENER = /\b(?:mantener|se mantiene(?:n)?|se conserva(?:n)?)\b/;
const SOBRE_FECHAS = /\b(?:fechas?|cronograma|plazos?)\b/;
const LECCION = /\b(?:recomendaciones o medidas|medidas que se plantearon|para la proxima vez|la proxima vez|hay que evitar|aprendimos que|leccion aprendida|lo que aprendimos)\b/;
const INSUMO = /\b(?:llega(?:ra|n|ran)?|recibiremos|recibimos|nos (?:envian|enviaran|mandan|mandaran|pasan|pasaran|comparten|compartiran))\b.{0,40}\b(?:la |el |los |las )?(?:base|bases|data|datos|padron|listado|insumo|archivo|bbdd|muestra)\b/;

function tipoPorContenido(n, original, { tieneFecha, fechaFutura, tienePersona, primeraPersona = false, sigue = false }) {
  // La tarea escrita en infinitivo o en presente es señal débil: bajo una
  // sección («Acuerdos: ampliar la muestra») manda la sección. Lo que sigue a
  // otra cosa con un día por delante («de tal forma que el martes se envíe»)
  // también es una tarea.
  const tareaEscrita = esTareaEscrita(n, fechaFutura, tienePersona) || (sigue && fechaFutura);
  const pendiente = PENDIENTE.test(n) || FUTURO.test(original) || primeraPersona;
  if (DECISION_FUERTE.test(n)) return { tipo: 'decision', fuerte: true };
  if (DECISION_SUAVE.test(n)) {
    // «Acordamos que Kamila envía el informe el viernes» es un compromiso: tiene
    // quién, qué y cuándo. Sin eso, lo acordado es una decisión.
    if ((pendiente || tareaEscrita) && tienePersona && tieneFecha) return { tipo: 'pendiente', fuerte: true };
    return { tipo: 'decision', fuerte: true };
  }
  if (LECCION.test(n)) return { tipo: 'leccion', fuerte: true };
  if (RECOMENDACION.test(n)) return { tipo: 'acuerdo', fuerte: true };
  if (MANTENER.test(n) && !tienePersona && !primeraPersona) {
    return SOBRE_FECHAS.test(n) ? { tipo: 'estado', fuerte: true } : { tipo: 'decision', fuerte: true };
  }
  if (INSUMO.test(n) && !pendiente) return { tipo: 'insumo', fuerte: true };
  if (REUNION.test(n) && (fechaFutura || !tieneFecha)) return { tipo: 'reunion', fuerte: tieneFecha };
  if (ENVIADO.test(n) && !pendiente && !tareaEscrita) return { tipo: 'enviado', fuerte: true };
  if (pendiente) return { tipo: 'pendiente', fuerte: true };
  // Con quién y cuándo, la tarea escrita está completa: no hay que revisarla.
  if (tareaEscrita) return { tipo: 'pendiente', fuerte: tienePersona && tieneFecha };
  if (tieneFecha && HITO.test(n)) return { tipo: 'hito', fuerte: true };
  if (ESTADO.test(n)) return { tipo: 'estado', fuerte: false };
  if (tieneFecha) return { tipo: 'hito', fuerte: false };
  return null;
}

// El tipo de una línea ya escrita en formato de nota: sirve para que el chip
// siga a la línea cuando el dueño la corrige.
export function tipoDeLinea(linea = '') {
  const texto = String(linea).trim();
  if (/^[-*]\s+\[[ xX]\]/.test(texto)) return 'pendiente';
  const etiqueta = texto.match(/^(?:[-*]\s+)?\*\*([^*:\n]+?)(?:\s*\([^)]*\))?:\*\*/)?.[1];
  if (!etiqueta) return null;
  const n = normalizar(etiqueta).trim();
  const tipo = TIPOS_DE_LINEA.find((item) => normalizar(item.etiqueta) === n);
  if (tipo) return tipo.tipo;
  if (n === 'reunion') return 'reunion';
  if (n === 'acuerdos') return 'acuerdo';
  if (n === 'leccion') return 'leccion';
  if (n === 'insumo') return 'insumo';
  return null;
}

// ---------------------------------------------------------------------------
// De la oración a la línea de nota.
// ---------------------------------------------------------------------------

// El texto de la oración no puede traer marcas que el formato interpretaría:
// negritas, resaltados, casillas o referencias a medias.
const sinMarcas = (texto) => String(texto)
  .replace(/\*\*|==|__/g, '')
  // Sin «@[» no hay referencia: lo pegado nunca se lee como una pieza.
  .replace(/@\s*(?=\[)/g, '')
  .replace(/^[\s>#*+-]+/, '')
  .replace(/\s+/g, ' ')
  .trim();

function aplicarPiezas(texto, piezas) {
  const ordenadas = piezas.filter((p) => p.inicio >= 0).sort((a, b) => b.inicio - a.inicio);
  let salida = texto;
  for (const pieza of ordenadas) {
    const token = referenciaComoTexto(pieza.clase, pieza.valor, pieza.etiqueta);
    // «el viernes» + pieza se lee «el viernes 2 oct 2026», como se diría;
    // lo demás lleva «al»: «en 5 días, al 30 set 2026».
    const nota = pieza.dia ? ` ${token}` : `, al ${token}`;
    salida = pieza.modo === 'anotar'
      ? `${salida.slice(0, pieza.fin)}${nota}${salida.slice(pieza.fin)}`
      : `${salida.slice(0, pieza.inicio)}${token}${salida.slice(pieza.fin)}`;
  }
  return salida;
}

const PREFIJO_TIPO = {
  decision: '**Decisión:** ',
  pendiente: '- [ ] ',
  enviado: '**Enviado:** ',
  reunion: '**Reunión acordada:** ',
  hito: '**Hito:** ',
  estado: '**Estado:** ',
  acuerdo: '**Acuerdo:** ',
  leccion: '**Lección:** ',
  insumo: '**Insumo:** ',
};

// El proyecto dicho al inicio de una oración: «En Ayuda Monetaria, terminar…»,
// «Para perfil de egresados, …», «Sobre juventud hoy, …». Así nombra el tema
// un reporte dictado, que llega en un solo párrafo sin títulos (U24 del loop
// de ingreso). Solo cuenta si lo nombrado es un proyecto: «En la reunión, …»
// se lee como siempre.
const TEMA_AL_INICIO = /^(?:en|para|sobre|de|respecto (?:a|de)|con respecto (?:a|de)|en cuanto a|pasando a|por el lado de)\s+(?:(?:el|la) (?:proyecto|estudio)\s+|lo de\s+)?([^,:;.]{3,60}?)\s*[,:]\s+(\S.*)$/iu;
const TEMA_SIN_PROYECTO = /^(?:(?:en|sobre|y)\s+)?(adicionales|otros temas|otras cosas|varios|aparte)\s*[,:]\s+(\S.*)$/iu;
const esProyecto = (texto, proyectos) => proyectosNombrados(texto, proyectos).length === 1 || Boolean(proyectoParecido(texto, proyectos));
const conMayuscula = (texto) => texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);

// Un reporte dictado sin ningún punto llega como un párrafo por proyecto (U26
// del loop de ingreso). Se corta antes de lo que claramente abre otra idea:
// otro proyecto dicho como tema («… en Juventud Hoy, …»); y, en un tramo
// largo sin puntos, alguien del equipo que hace algo («… Kamila envía…»),
// «hoy» seguido de quién («… hoy Renzo envía…»), una tarea en infinitivo
// («… terminar la codificación…») o «se» con una decisión o un envío. Nada
// se corta tras «de», «para», «que», «y» ni un verbo que pida el infinitivo.
// Mira adelante sin consumir: «… para el lunes 5 de octubre En Ayuda
// Monetaria, …» no se traga el tema que viene después.
const TEMA_A_MEDIA_LINEA = /\s(?=(?:en|para|sobre|pasando a|respecto a|con respecto a)\s+([^,:;.]{3,60}?)\s*,\s)/giu;
const NO_CORTA_TRAS = new Set(['de', 'del', 'a', 'al', 'con', 'para', 'por', 'que', 'y', 'e', 'o', 'u', 'ni', 'sin', 'sobre', 'en', 'entre',
  'hasta', 'desde', 'segun', 'como', 'le', 'les', 'lo', 'la', 'las', 'los', 'el', 'su', 'sus', 'mi', 'tu', 'un', 'una', 'ya', 'no', 'se', 'me',
  'va', 'van', 'vamos', 'voy', 'debo', 'debe', 'deben', 'hay', 'puede', 'pueden', 'necesito', 'necesita', 'tengo', 'tiene', 'tienen', 'quiero',
  'ir', 'ver', 'volver', 'acabar', 'dejar', 'empezar', 'comenzar', 'pasar', 'suele']);
const TAREA_EN_INFINITIVO = new Set(['terminar', 'responder', 'esperar', 'preparar', 'evaluar', 'revisar', 'enviar', 'redactar', 'disenar',
  'coordinar', 'elaborar', 'realizar', 'armar', 'validar', 'programar', 'definir', 'actualizar', 'compartir', 'entregar', 'llamar', 'escribir',
  'cerrar', 'limpiar', 'avisar', 'confirmar', 'agendar', 'mandar', 'subir', 'corregir', 'ajustar', 'consolidar', 'codificar']);
const SE_QUE_ABRE = /^se\s+(?:tomo|acordo|decidio|decide|le va|les va|compartira|enviara|envia|envian|esta a la espera|espera (?:su|la|el))\b/;
const PALABRAS_SIN_PUNTOS = 18;
// Lo que cierra un tramo no se separa de su acción: «hoy 2 de octubre se
// envían…» sigue junto. Y el conector que abre la idea siguiente («pero en
// paralelo», «adicionalmente») pasa con ella.
const MESES_SUELTOS = new Set(['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'septiembre', 'octubre', 'noviembre', 'diciembre']);
const CONECTOR_QUE_ABRE = /^(?:pero en paralelo|en paralelo|adicionalmente|ademas|tambien|luego|despues|pero|aparte)$/;
function cortarDictado(original, proyectos, indicePersona) {
  // Con puntos, ya se parte por oración: «… en Juventud Hoy, que salió bien.»
  // no es un cambio de tema.
  if (/[.!?…]/.test(original)) return [original];
  let linea = original;
  // Un proyecto dicho sin coma («… en clima laboral kamila envía…») recibe la
  // coma que no se dictó, solo si lo que sigue es su nombre exacto.
  const sinComa = [];
  for (const m of ` ${linea}`.matchAll(/\s(?:en|para|sobre|pasando a)\s+/giu)) {
    const desde = m.index + m[0].length - 1;
    const siguen = linea.slice(desde).split(/\s+/);
    const largo = [4, 3, 2].find((n) => {
      const tramo = siguen.slice(0, n).join(' ');
      return siguen.length > n && !/[,:;.]/.test(tramo) && proyectos.some((p) => normalizar(p.nombre) === normalizar(tramo));
    });
    if (largo) sinComa.push(desde + siguen.slice(0, largo).join(' ').length);
  }
  for (const fin of [...sinComa].reverse()) linea = `${linea.slice(0, fin)},${linea.slice(fin)}`;
  const cortes = [0];
  // Lo dicho entre el «en» y la coma tiene que ser el proyecto, no contenerlo.
  const esElProyecto = (dicho) => Boolean(proyectoParecido(dicho, proyectos))
    || proyectos.some((p) => normalizar(p.nombre) === normalizar(dicho.trim()));
  for (const m of linea.matchAll(TEMA_A_MEDIA_LINEA)) {
    if (esElProyecto(m[1]) && !cortes.includes(m.index + 1)) cortes.push(m.index + 1);
  }
  const tramos = cortes.map((inicio, i) => linea.slice(inicio, cortes[i + 1] ?? linea.length).trim()).filter(Boolean);
  const equipo = new Set(indicePersona.map(([clave]) => clave).filter((clave) => !clave.includes(' ')));
  return tramos.flatMap((tramo) => {
    const palabras = tramo.split(/\s+/);
    if (palabras.length <= PALABRAS_SIN_PUNTOS || /[.!?…]\s/.test(tramo)) return [tramo];
    const piezas = [];
    let actual = [];
    palabras.forEach((palabra, i) => {
      const n = normalizar(palabra).replace(/[^\p{L}\d]/gu, '');
      const antes = normalizar(palabras[i - 1] ?? '').replace(/[^\p{L}\d]/gu, '');
      const despues = palabras[i + 1] ?? '';
      const resto = normalizar(palabras.slice(i, i + 6).join(' '));
      const fechaAntes = /^\d/.test(antes) || MESES_SUELTOS.has(antes) || antes === 'hoy' || antes === 'manana';
      // Tras una fecha no se corta antes de «se» ni de «hoy» («hoy 2 de octubre
      // se envían…»), pero sí antes de alguien que hace algo o de una tarea
      // («… el miércoles 7 Kamila va a realizar…»), salvo justo tras «hoy»
      // («hoy Renzo envía…» va junto).
      const trasHoy = antes === 'hoy' || antes === 'manana';
      const abre = actual.length >= 4 && !NO_CORTA_TRAS.has(antes) && !/[,:(]$/.test(palabras[i - 1] ?? '') && (
        (!trasHoy && equipo.has(n) && /^\p{Ll}/u.test(despues))
        // Alguien de fuera con su institución: «Marta (Oficina) compartirá…».
        || (/^\p{Lu}\p{Ll}+$/u.test(palabra) && /^\(/.test(despues))
        || (!fechaAntes && n === 'hoy' && (equipo.has(normalizar(despues).replace(/[^\p{L}]/gu, '')) || /^(?:se|me|le)$/i.test(despues)))
        || (!trasHoy && TAREA_EN_INFINITIVO.has(n))
        || (!fechaAntes && SE_QUE_ABRE.test(resto)));
      if (abre) {
        let lleva = 0;
        for (let k = Math.min(3, actual.length - 1); k > 0; k -= 1) {
          if (CONECTOR_QUE_ABRE.test(normalizar(actual.slice(-k).join(' ')))) { lleva = k; break; }
        }
        piezas.push(actual.slice(0, actual.length - lleva).join(' '));
        actual = actual.slice(actual.length - lleva);
      }
      actual.push(palabra);
    });
    if (actual.length) piezas.push(actual.join(' '));
    // Una cola corta con solo quién y cuándo («… de Tomás Renzo hoy») completa
    // la anterior, como con puntos.
    return piezas
      .reduce((juntas, pieza) => {
        if (juntas.length && COLA_QUIEN_CUANDO.test(pieza)) juntas[juntas.length - 1] = `${juntas[juntas.length - 1]}, ${pieza}`;
        else juntas.push(pieza);
        return juntas;
      }, [])
      .map((pieza, i) => (i ? conMayuscula(pieza) : pieza));
  });
}

// Parte el texto pegado en oraciones, recordando el hablante y la sección en
// que aparece cada una.
function oraciones(texto, indicePersona, proyectos = [], { reporte = false } = {}) {
  const salida = [];
  let seccion = null;
  // En el reporte del día, el título de algo que no es un proyecto
  // («Adicionales:», «Convivencia:» cuando hay dos) abre una sección sin
  // proyecto: lo que sigue no hereda el anterior (U4 del loop del reporte).
  let seccionSinProyecto = null;
  let hablante = null;
  let proyectoDeEncabezado = null;
  const lineas = String(texto ?? '').normalize('NFC').replace(/\r\n?/g, '\n').split('\n');
  for (const [fila, cruda] of lineas.entries()) {
    let linea = cruda.replace(MARCA_DE_TIEMPO, ' ').replace(/\s+/g, ' ').trim();
    if (!linea) continue;
    // Encabezado de sección: «## Acuerdos», «**Próximos pasos:**», «Pendientes:».
    const encabezado = linea.match(/^(?:#{1,6}\s*)?(?:\*\*)?([^:*#]{2,60}?)(?:\*\*)?\s*:?\s*(?:\*\*)?$/);
    if (encabezado && (/^#/.test(linea) || /:\s*(?:\*\*)?$/.test(linea) || /^\*\*/.test(linea))) {
      const tipo = tipoDeSeccion(encabezado[1]);
      // «## Ser Joven», «**Ser Joven**» o «Ser Joven:»: el título de un
      // proyecto pasa como título suelto, que abre su sección igual en todas
      // sus formas y deja atrás el proyecto del encabezado anterior (U2 del
      // loop del reporte del día).
      if (!tipo && esProyecto(encabezado[1], proyectos)) {
        seccion = null;
        hablante = null;
        proyectoDeEncabezado = null;
        seccionSinProyecto = null;
        salida.push({ texto: encabezado[1].trim(), seccion, hablante, explicito: false, proyectoDeEncabezado, sigue: false, tema: null, fila, titulo: true });
        continue;
      }
      const titulo = normalizar(encabezado[1]).replace(/[*_]/g, '').trim();
      if (reporte && !tipo && !indicePersona.some(([clave]) => clave === titulo) && !HABLANTE_GENERICO.test(titulo)) {
        seccion = null;
        hablante = null;
        proyectoDeEncabezado = null;
        seccionSinProyecto = encabezado[1].replace(/[*_]/g, '').trim();
        continue;
      }
      if (tipo || /^#/.test(linea)) {
        seccion = tipo;
        // «Próximos pasos:» bajo «## Proyecto» sigue siendo de ese proyecto.
        if (!tipo) proyectoDeEncabezado = { texto: encabezado[1] };
        hablante = null;
        continue;
      }
    }
    // Hablante al inicio: «Kamila: …», «Hablante 2: …», «Diana Rivas (00:12): …»;
    // o solo, en su propia línea, antes de lo que dice.
    const conHablante = linea.match(/^(?:[-*•]\s+)?([^:]{1,40}?)\s*:(?:\s+(.+))?$/);
    if (conHablante) {
      const quien = normalizar(conHablante[1]).replace(/[*_]/g, '').trim();
      const persona = indicePersona.find(([clave]) => clave === quien)?.[1];
      const seccionEnLinea = tipoDeSeccion(conHablante[1]);
      const resto = conHablante[2] ?? '';
      if (HABLANTE_GENERICO.test(quien)) {
        hablante = null;
        linea = resto;
      } else if (persona) {
        hablante = persona.length === 1 ? persona[0] : null;
        linea = resto;
      } else if (seccionEnLinea) {
        if (!resto) {
          seccion = seccionEnLinea;
          continue;
        }
        // «Decisión: …» o «Pendiente: …» en la misma línea.
        salida.push(...partir(resto).map((o) => ({ texto: o, seccion: seccionEnLinea, hablante: null, explicito: true, proyectoDeEncabezado, sinProyecto: seccionSinProyecto })));
        continue;
      } else if (resto && esProyecto(conHablante[1], proyectos)) {
        // «Ayuda Monetaria: terminar…»: el proyecto, no alguien que habla.
        hablante = null;
        linea = `En ${conHablante[1].trim()}, ${resto}`;
      } else if (resto && TEMA_DE_LINEA.test(quien)) {
        hablante = null;
      } else if (resto && /^\p{Lu}/u.test(conHablante[1].trim()) && quien.split(/\s+/).length <= 3) {
        // Alguien de fuera del equipo («Cliente:», «Juan (MINSA):»).
        hablante = null;
        linea = resto;
      }
      if (!linea) continue;
    }
    linea = linea.replace(/^(?:(?:[-*•+⁃‣◦–]|\d+[.)](?!\d))\s*)+(?=\S)/u, '');
    // Una casilla marcada ya se hizo: no vuelve como pendiente.
    const hecha = /^\[[xX]\]\s/.test(linea);
    linea = linea.replace(/^\[[ xX]\]\s+/, '');
    // Un título suelto de proyecto («Acredita Institucional») cierra la
    // sección sin proyecto.
    if (seccionSinProyecto && linea.split(/\s+/).length <= 5 && !/[.;:!?]$/.test(linea) && esProyecto(linea, proyectos)) seccionSinProyecto = null;
    for (const partida of cortarDictado(linea, proyectos, indicePersona).flatMap(partir)) {
      // El tema dicho vale como proyecto nombrado en esta oración; las
      // siguientes lo siguen por contexto, como en una conversación.
      let texto = partida;
      let tema = null;
      const alInicio = texto.match(TEMA_AL_INICIO);
      if (alInicio && esProyecto(alInicio[1], proyectos)) {
        tema = alInicio[1].trim();
        texto = conMayuscula(alInicio[2]);
        seccionSinProyecto = null;
      } else if (reporte) {
        // Dictado: «En adicionales, preparar…» o «Adicionales: revisar…» abre
        // la parte sin proyecto, como el título «Adicionales:» (U21).
        const ajeno = texto.match(TEMA_SIN_PROYECTO);
        if (ajeno) {
          seccionSinProyecto = conMayuscula(ajeno[1].trim());
          texto = conMayuscula(ajeno[2]);
        }
      }
      // «Cuando aprueben el instrumento, preparar el material»: primero lo que
      // se espera y después lo que eso destraba, que depende de ello (U18).
      const condicion = texto.match(CONDICION_AL_INICIO);
      if (condicion) {
        salida.push({ texto: `Esperar que ${condicion[2]}`, seccion, hablante, explicito: false, proyectoDeEncabezado, sinProyecto: seccionSinProyecto, sigue: false, tema, fila });
        salida.push({ texto: condicion[3].charAt(0).toLocaleUpperCase('es') + condicion[3].slice(1), seccion, hablante, explicito: false, proyectoDeEncabezado, sinProyecto: seccionSinProyecto, sigue: true, tema, fila });
        continue;
      }
      salida.push({ texto, seccion, hablante, explicito: false, proyectoDeEncabezado, sinProyecto: seccionSinProyecto, sigue: SIGUE_A_LA_ANTERIOR.test(normalizar(texto)), tema, fila, hecha });
    }
  }
  return salida;
}

// Por oración: punto, cierre de pregunta o exclamación seguidos de mayúscula.
// Una cola corta con solo quién y cuándo («Responder el correo de Tomás.
// Renzo hoy») completa la oración anterior: no es una oración aparte.
const COLA_QUIEN_CUANDO = /^\p{Lu}\p{L}+(?:\s+(?:hoy|mañana|para hoy|el \p{L}+))?[.!]?$/u;
// Una cadena dicha en una oración (U7 del loop de ingreso): «…para su
// aprobación hasta el lunes de tal forma que el martes se envíe el material»
// son dos cosas, y la segunda sigue a la primera. La oración se parte ahí y
// la segunda conserva el conector, que es lo que dice que depende.
const CONSECUENCIA = /\s+(?=(?:de tal (?:forma|manera) que|para luego|y luego)\s)/iu;
// Dos cosas distintas unidas por «y»: «se decidió retirar los críticos y queda
// pendiente dimensionar…», «…sujetos a evaluación y hoy se envían los casos».
const OTRA_IDEA = /\s+(?=y\s+(?:queda(?:n)?\s+pendiente|queda(?:n)?\s+por|hay\s+que|se\s+debe(?:n)?)\b)|(?<!\bentre\s+\S+)\s+y\s+(?=(?:hoy|mañana|el\s+(?:lunes|martes|miércoles|miercoles|jueves|viernes))\b)/iu;
// La condición al inicio: «Cuando aprueben X, Y», «Una vez que Lucía confirme, Y».
const CONDICION_AL_INICIO = /^(cuando|una vez que|apenas|en cuanto|ni bien)\s+([^,]{3,120}),\s+(.{3,})$/iu;
// Una oración que empieza así sigue a la anterior: «Con ello hoy se envía…».
export const SIGUE_A_LA_ANTERIOR = /^(?:de tal (?:forma|manera) que|para luego|y luego|con ello|una vez (?:que|hecho|hecha)|luego de eso|despues de eso)\b/;
function partir(linea) {
  return linea
    .split(/(?<=[.!?…])\s+(?=[¿¡"«(]?[A-ZÁÉÍÓÚÑ0-9])/u)
    .flatMap((oracion) => oracion.split(CONSECUENCIA))
    .flatMap((oracion) => oracion.split(OTRA_IDEA))
    .map((parte) => parte.trim())
    .filter(Boolean)
    .reduce((partes, parte) => {
      if (partes.length && COLA_QUIEN_CUANDO.test(parte)) {
        partes[partes.length - 1] = `${partes[partes.length - 1].replace(/[.!]$/, '')}, ${parte}`;
      } else partes.push(parte);
      return partes;
    }, []);
}

// Un resumen escrito a mano usa las mismas teclas que el editor: @persona,
// $fecha, /acción o /tipo y #algo del plan. Aquí esas marcas se leen como
// pistas y se retiran, para que lo demás lo reconozca el mismo lector de
// transcripciones: «/revisar instrumento @Kamila $viernes» se lee como un
// pendiente de Kamila para el viernes. Solo cambian las líneas con marcas.
// «$500» y «$1,200» son montos, no fechas.
const MARCA_SIMPLE = /(^|[\s(«"])(?!\$(?:\d{3}|\d{1,2}[.,]\d))[@$#](?=[\p{L}\d])/gu;
const MARCA_BARRA = /(^|[\s(«"])\/(\p{L}+)/gu;
const ACCION_POR_PALABRA = new Map(ACCIONES_EN_LINEA.map((accion) => [accion.valor, accion.valor]));
const TIPO_POR_PALABRA = new Map(TIPOS_DE_LINEA.flatMap((tipo) => [
  [normalizar(tipo.tipo), tipo],
  [normalizar(tipo.etiqueta), tipo],
]));

// Los resúmenes traen los acuerdos en una tabla («| Responsable | Tarea | Fecha |»).
// Cada fila se lee como una línea con la tarea primero; el encabezado no es una.
const CELDA_TAREA = /^(?:tareas?|accion(?:es)?|actividad(?:es)?|compromisos?|pendientes?|acuerdos?|que|descripcion)\b/;
function filasDeTabla(texto = '') {
  const lineas = String(texto ?? '').replace(/\r\n?/g, '\n').split('\n');
  const esFila = (linea) => /^\s*\|.*\|\s*$/.test(linea ?? '');
  const esRaya = (linea) => esFila(linea) && /^[\s|:-]+$/.test(linea) && linea.includes('-');
  const celdas = (linea) => linea.trim().slice(1, -1).split('|').map((celda) => celda.trim());
  let encabezado = null;
  return lineas.map((linea, i) => {
    if (!esFila(linea)) { encabezado = null; return linea; }
    if (esRaya(linea)) return '';
    if (esRaya(lineas[i + 1])) { encabezado = celdas(linea).map((celda) => normalizar(celda).replace(/[*_]/g, '').trim()); return ''; }
    const valores = celdas(linea);
    const tarea = encabezado?.findIndex((celda) => CELDA_TAREA.test(celda)) ?? -1;
    if (tarea < 0 || !valores[tarea]) return valores.filter(Boolean).join(', ');
    const nombre = encabezado[tarea].startsWith('acuerdo') ? 'Acuerdo' : 'Pendiente';
    return `${nombre}: ${[valores[tarea].replace(/[.;]+$/, ''), ...valores.filter((celda, j) => j !== tarea && celda && !/^(?:[-–—#]|\d{1,3})$/.test(celda))].join(', ')}`;
  }).join('\n');
}

export function leerMarcasDeResumen(texto = '') {
  return String(texto ?? '').replace(/\r\n?/g, '\n').split('\n').map((linea) => {
    let tipo = null;
    let conAccion = false;
    const sinBarra = linea.replace(MARCA_BARRA, (entera, antes, palabra) => {
      const clave = normalizar(palabra);
      if (TIPO_POR_PALABRA.has(clave)) {
        tipo ??= TIPO_POR_PALABRA.get(clave);
        return antes;
      }
      if (ACCION_POR_PALABRA.has(clave)) {
        conAccion = true;
        return `${antes}${palabra}`;
      }
      return entera;
    });
    const limpia = sinBarra.replace(MARCA_SIMPLE, '$1').replace(/\s{2,}/g, ' ').trim();
    if (limpia === linea.trim()) return linea;
    // El tipo va al inicio, como «Decisión: …», que el lector ya reconoce.
    // Una acción sin tipo es un compromiso: alguien quedó en hacer algo.
    const encabezado = tipo && tipoDeSeccion(tipo.etiqueta) ? tipo.etiqueta
      : !tipo && conAccion ? 'Pendiente'
        : null;
    return encabezado ? `${encabezado}: ${limpia}` : limpia;
  }).join('\n');
}

/**
 * Líneas candidatas a partir de una transcripción o un resumen pegado.
 *
 * @param {string} texto - lo que devolvió la IA (o se escribió a mano).
 * @param {object} data - el estado de la app (responsables, proyectos, macros, micros).
 * @param {{ proyectoIds?: string[], fechaReunion: string }} opciones
 * @returns {Array<{
 *   id: string, tipo: string, etiquetaTipo: string, original: string, linea: string,
 *   proyectoId: string|null, revisarProyecto: boolean, confianza: 'alta'|'media',
 *   personas: string[], fechas: string[], entregables: string[], motivos: string[],
 * }>}
 */
export function lineasCandidatas(texto, data, { proyectoIds = [], fechaReunion, reporte = false } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fechaReunion ?? ''))) throw new Error('fechaReunion es obligatoria (YYYY-MM-DD)');
  const proyectos = proyectoIds
    .map((id) => lista(data?.proyectos).find((proyecto) => proyecto.id === id))
    .filter(Boolean);
  const idsValidos = proyectos.map((proyecto) => proyecto.id);
  const personas = indicePersonas(data);
  const nombresEquipo = lista(data?.responsables).map((persona) => persona?.nombre).filter(Boolean);
  const salida = [];
  const vistas = new Set();
  let proyectoEnContexto = null;
  // En el reporte, el proyecto del último título («Ser Joven:»): manda sobre
  // otro proyecto que una viñeta solo menciona (U26 del loop del reporte).
  let proyectoDelTitulo = null;
  // Si el proyecto en contexto se dijo como título («Juventud Hoy» solo en su
  // línea), lo que sigue es suyo sin dudas; si se dijo como tema dentro de un
  // dictado («… en Ayuda Monetaria, …»), lo es el resto de esa misma línea.
  // Ahí no se avisa «Sigue el tema anterior» (U29 del loop de ingreso). En
  // una conversación de varias líneas el aviso se mantiene: el tema cambia
  // sin decirlo.
  let contextoDicho = false;
  let filaDelTema = null;

  // La línea que dejó la oración anterior: «Con ello…» o «…de tal forma
  // que…» la siguen (dependen de ella).
  let candidataAnterior = null;
  // La fila del texto de donde salió la línea anterior: en el reporte, lo que
  // sigue en la misma viñeta sin decir nada nuevo la detalla (U10).
  let filaAnterior = null;
  for (const oracion of oraciones(leerMarcasDeResumen(filasDeTabla(texto)), personas, proyectos, { reporte })) {
    const anterior = candidataAnterior;
    const filaDeAnterior = filaAnterior;
    candidataAnterior = null;
    filaAnterior = null;
    const original = sinMarcas(oracion.texto).replace(/[.;]+$/, '').trim();
    const n = normalizar(original);
    const palabras = n.split(/\s+/).filter(Boolean);
    // En el reporte, una viñeta corta («Revisar la base») también cuenta.
    const esRuido = palabras.length < (oracion.explicito || reporte ? 2 : PALABRAS_MINIMAS)
      || (RUIDO.test(n) && palabras.length < 8)
      || (/\?$/.test(original) && !oracion.explicito);

    // Proyecto: el que la oración nombra; si no, el del encabezado o el de la
    // oración anterior; si no, el primero (y se pide revisarlo).
    const delTema = oracion.tema
      ? (proyectosNombrados(oracion.tema, proyectos).length === 1 ? proyectosNombrados(oracion.tema, proyectos) : [proyectoParecido(oracion.tema, proyectos)])
      : [];
    const nombrados = delTema.length ? delTema : proyectosNombrados(original, proyectos);
    // Una oración de trámite («Bueno, empecemos con clima laboral») no es
    // línea de nota, pero sí dice de qué proyecto se habla desde ahí.
    // El dueño cierra el título con «:» («Ser Joven:», U1 del loop del
    // reporte del día): sigue siendo título, no una oración.
    const esTitulo = !oracion.tema && palabras.length <= 5 && !/[.;!?]\s*$/.test(String(oracion.texto).trim());
    // Bajo un título, la viñeta que menciona otro proyecto no cambia de tema.
    const mencionaOtro = reporte && proyectoDelTitulo && !esTitulo && !oracion.tema && !oracion.titulo
      && nombrados.length > 0 && !nombrados.some((p) => p.id === proyectoDelTitulo);
    if (nombrados.length === 1 && (esTitulo || oracion.titulo || oracion.tema)) proyectoDelTitulo = nombrados[0].id;
    if (nombrados.length === 1 && !mencionaOtro) {
      if (esTitulo) { contextoDicho = true; filaDelTema = null; }
      else if (oracion.tema) { contextoDicho = true; filaDelTema = oracion.fila; }
      else if (proyectoEnContexto !== nombrados[0].id) contextoDicho = false;
      proyectoEnContexto = nombrados[0].id;
    }
    // Una línea suelta y corta que se parece a un proyecto es su título.
    if (!nombrados.length && palabras.length <= 5 && !/[.;!?]$/.test(original)) {
      const parecido = proyectoParecido(original, proyectos);
      if (parecido) { proyectoEnContexto = parecido.id; proyectoDelTitulo = parecido.id; contextoDicho = true; filaDelTema = null; continue; }
    }
    // El título de un proyecto solo dice de qué se habla desde ahí: el que
    // viene de un encabezado y, en el reporte, el que va solo en su línea
    // («Juventud Hoy»), que con el mínimo de palabras del reporte ya no cae
    // como ruido.
    // Solo si la línea es el nombre y nada más: «Revisar el avance de CBT26»
    // nombra el proyecto pero es una viñeta.
    if (oracion.titulo || (reporte && esTitulo && nombrados.length === 1 && proyectoParecido(original, proyectos))) continue;
    const delEncabezado = oracion.proyectoDeEncabezado
      ? (() => {
        const exactos = proyectosNombrados(oracion.proyectoDeEncabezado.texto, proyectos);
        if (exactos.length) return exactos;
        const parecido = proyectoParecido(oracion.proyectoDeEncabezado.texto, proyectos);
        return parecido ? [parecido] : [];
      })()
      : [];
    // «Capacitación el miércoles 7. Ulises y yo.»: en el reporte, una oración
    // de la misma viñeta hecha solo de personas dice quiénes se encargan de la
    // línea anterior (U11 del loop del reporte del día). «yo» es quien usa la app.
    if (reporte && anterior && oracion.fila != null && filaDeAnterior === oracion.fila) {
      const { halladas: quienes } = personasDeTexto(original, personas);
      const yoId = /(?<![\p{L}])yo(?![\p{L}])/u.test(n) ? data?.ajustes?.miResponsableId : null;
      const yo = yoId ? lista(data?.responsables).find((persona) => persona.id === yoId) : null;
      const resto = quienes.reduce((acc, q) => acc.slice(0, q.inicio) + ' '.repeat(q.fin - q.inicio) + acc.slice(q.fin), n);
      const soloPersonas = (quienes.length || yo) && !/[\p{L}\d]/u.test(resto.replace(/(?<![\p{L}])(?:y|e|yo|con|,)(?![\p{L}])/gu, ' '));
      if (soloPersonas) {
        const nuevas = [...quienes.map((q) => ({ id: q.valor, nombre: q.etiqueta })), ...(yo ? [{ id: yo.id, nombre: yo.nombre }] : [])]
          .filter((persona) => !anterior.personas.includes(persona.id));
        for (const persona of nuevas) {
          anterior.linea = `${anterior.linea} ${referenciaComoTexto('persona', persona.id, persona.nombre)}`.slice(0, 600);
          anterior.personas.push(persona.id);
        }
        anterior.original = `${anterior.original}. ${original}`;
        candidataAnterior = anterior;
        filaAnterior = oracion.fila;
        continue;
      }
    }
    if (esRuido) continue;
    const entregables = entregablesDeTexto(original, nombrados.length ? nombrados : proyectos);
    const actividadesDichas = actividadesDeTexto(original, data, nombrados.length ? nombrados.map((p) => p.id) : idsValidos);
    const porActividad = [...new Set(actividadesDichas.map((a) => a.proyectoId))];
    const porEntregable = [...new Set(entregables.map((e) => e.proyectoId))];
    let proyectoId = null;
    let revisarProyecto = false;
    // Bajo un título que no es proyecto, la línea queda sin proyecto salvo que
    // ella misma nombre uno; el dueño elige después.
    if (oracion.sinProyecto && nombrados.length !== 1) proyectoId = null;
    else if (mencionaOtro) proyectoId = proyectoDelTitulo;
    else if (nombrados.length === 1) proyectoId = nombrados[0].id;
    else if (nombrados.length > 1) { proyectoId = nombrados[0].id; revisarProyecto = true; }
    else if (porEntregable.length === 1) proyectoId = porEntregable[0];
    else if (porActividad.length === 1) proyectoId = porActividad[0];
    else if (delEncabezado.length === 1) proyectoId = delEncabezado[0].id;
    else if (idsValidos.length === 1) proyectoId = idsValidos[0];
    // En una conversación el tema sigue hasta que alguien nombra otro: la
    // oración va al último proyecto nombrado, y el motivo lo dice.
    else if (proyectoEnContexto) proyectoId = proyectoEnContexto;
    else if (idsValidos.length) { proyectoId = idsValidos[0]; revisarProyecto = idsValidos.length > 1; }
    if (!revisarProyecto && proyectoId) {
      if (proyectoId !== proyectoEnContexto) contextoDicho = false;
      proyectoEnContexto = proyectoId;
    }

    const fechas = fechasDeTexto(original, fechaReunion);
    const { halladas: gente, ambiguas } = personasDeTexto(original, personas);
    const actividades = actividadesDichas.filter((a) => a.proyectoId === proyectoId);
    const fechaPrincipal = fechas.find((f) => f.clase === 'fecha')?.valor ?? null;

    const porContenido = tipoPorContenido(n, original, {
      tieneFecha: fechas.length > 0,
      fechaFutura: Boolean(fechaPrincipal && fechaPrincipal >= fechaReunion) || fechas.some((f) => f.clase === 'plazo'),
      tienePersona: gente.length > 0 || Boolean(oracion.hablante && PRIMERA_PERSONA.test(n)),
      primeraPersona: Boolean(oracion.hablante) && PRIMERA_PERSONA.test(n) && /\b(?:yo|me encargo|me comprometo|lo hago|lo mando|lo envio|lo preparo|lo reviso)\b/.test(n),
      sigue: Boolean(oracion.sigue && anterior),
    });
    // La sección manda cuando la oración no dice otra cosa con fuerza: bajo
    // «Próximos pasos», «Revisar la base con Kamila» es un pendiente aunque no
    // tenga verbo en futuro.
    let tipo = porContenido?.tipo ?? null;
    let fuerte = porContenido?.fuerte ?? false;
    if (oracion.seccion && (!porContenido || !porContenido.fuerte || oracion.explicito)) {
      tipo = oracion.seccion;
      fuerte = true;
    }
    // Lo que se espera de alguien de fuera («Esperar la respuesta de Lucía»)
    // es un compromiso en espera: va a la lista de Esperas con de quién.
    const espera = oracion.explicito || oracion.hecha ? null : esperaEnTexto(original, { equipo: nombresEquipo });
    if (espera || oracion.hecha) { tipo = 'pendiente'; fuerte = true; }
    // En el reporte del día cada línea la escribió el dueño y cuenta: lo que
    // no dice otra cosa («Preguntarle a Jorge…», «Elaboración de material…»)
    // es algo por hacer (U5 del loop del reporte del día).
    // Si la oración sigue en la misma viñeta que la línea anterior («Ulises
    // inicia hoy el procesamiento. Revisión de inconsistencias…»), es su
    // detalle: se suma a esa línea en vez de abrir otra (U10).
    if (!tipo && reporte && anterior && oracion.fila != null && filaDeAnterior === oracion.fila && anterior.proyectoId === proyectoId) {
      anterior.linea = `${anterior.linea}. ${original}`.slice(0, 600);
      anterior.original = `${anterior.original}. ${original}`;
      candidataAnterior = anterior;
      filaAnterior = oracion.fila;
      continue;
    }
    if (!tipo && reporte) tipo = 'pendiente';
    if (!tipo || !PREFIJO_TIPO[tipo]) continue;

    const motivos = [];
    // Piezas que se escriben en la línea. Un token por cosa: la primera
    // mención de cada persona o fecha es la que se convierte.
    const piezas = [];
    const usadas = new Set();
    const ocupa = (pieza) => pieza.inicio < 0 || piezas.every((p) => p.inicio < 0 || pieza.fin <= p.inicio || pieza.inicio >= p.fin);
    const sumarPieza = (pieza) => {
      const clave = `${pieza.clase}:${pieza.valor}`;
      if (usadas.has(clave) || !ocupa(pieza)) return false;
      usadas.add(clave);
      piezas.push(pieza);
      return true;
    };
    entregables.filter((e) => e.exacto && (!proyectoId || e.proyectoId === proyectoId)).forEach(sumarPieza);
    actividades.forEach(sumarPieza);
    fechas.forEach(sumarPieza);
    gente.forEach(sumarPieza);

    const personaIds = gente.map((g) => g.valor).filter((valor, i, arr) => arr.indexOf(valor) === i);
    let cuerpo = aplicarPiezas(original, piezas);
    const alFinal = [];
    // «Yo me encargo» dicho por alguien reconocido: el compromiso es suyo.
    if (!personaIds.length && oracion.hablante && PRIMERA_PERSONA.test(n) && tipo === 'pendiente') {
      const token = referenciaComoTexto('persona', oracion.hablante.id, oracion.hablante.nombre);
      // «Yo me encargo de…» dicho por Kamila se escribe «@Kamila se encarga
      // de…»: fuera de la reunión (calendario, carga) la primera persona no
      // dice de quién es.
      const inicio = normalizar(cuerpo).match(/^(?:yo\s+)?me (encargo|comprometo)\b/);
      if (inicio) cuerpo = `${token} se ${inicio[1] === 'encargo' ? 'encarga' : 'compromete'}${cuerpo.slice(inicio[0].length)}`;
      else alFinal.push(token);
      personaIds.push(oracion.hablante.id);
      motivos.push(`Lo dijo ${oracion.hablante.nombre} en primera persona`);
    }
    // En un resumen, «Kamila: enviar la base limpia» bajo «Próximos pasos»
    // dice de quién es la tarea. En una conversación sin primera persona
    // puede ser solo quien habla, así que se ofrece pero queda por revisar.
    let duenoPorHablante = false;
    if (!personaIds.length && oracion.hablante && tipo === 'pendiente') {
      alFinal.push(referenciaComoTexto('persona', oracion.hablante.id, oracion.hablante.nombre));
      personaIds.push(oracion.hablante.id);
      duenoPorHablante = !oracion.seccion;
      motivos.push(`${oracion.hablante.nombre} figura al inicio de la línea`);
    }
    if (!personaIds.length && tipo === 'pendiente' && !espera && COLECTIVO.test(n)) {
      alFinal.push(referenciaComoTexto('responsable', 'equipo', 'Equipo'));
      motivos.push('Lo asume el equipo');
    }
    const parciales = entregables.filter((e) => !e.exacto && (!proyectoId || e.proyectoId === proyectoId));
    for (const parcial of parciales) {
      if (usadas.has(`entregable:${parcial.valor}`)) continue;
      usadas.add(`entregable:${parcial.valor}`);
      alFinal.push(referenciaComoTexto('entregable', parcial.valor, parcial.etiqueta));
      motivos.push(`"${parcial.etiqueta}" se reconoció por algunas palabras`);
    }
    if (espera) {
      alFinal.push(referenciaComoTexto('estado', `esperando@${fechaReunion}`, 'esperando'));
      motivos.push(espera.de ? `Se espera a ${espera.de}` : 'Se espera una respuesta');
    }
    // Las piezas van a continuación, sin raya: «… sobre la muestra esperando».
    if (alFinal.length) cuerpo = `${cuerpo} ${alFinal.join(' ')}`;

    if (tipo === 'decision') {
      // Se busca en el texto normalizado y se corta el original por el mismo
      // largo: así «se decidió que» se quita sin perder las tildes del resto.
      const prefijo = normalizar(cuerpo).match(PREFIJO_DECISION)?.[0];
      const recortado = prefijo ? cuerpo.slice(prefijo.length) : cuerpo;
      if (recortado.trim().split(/\s+/).length >= 3) cuerpo = recortado;
    }
    cuerpo = cuerpo.trim().replace(/^[,;:\s]+/, '');
    if (!cuerpo) continue;
    // Las líneas tipadas empiezan en minúscula, como se escriben con el «/»;
    // un nombre propio convertido en pieza se queda como está.
    if (tipo !== 'pendiente' && /^\p{Lu}\p{Ll}/u.test(cuerpo) && !gente.some((g) => g.inicio === 0)) {
      const primera = cuerpo.split(/\s+/)[0];
      if (!personas.some(([clave]) => clave === normalizar(primera))) cuerpo = cuerpo[0].toLocaleLowerCase('es') + cuerpo.slice(1);
    }
    if (tipo === 'pendiente') cuerpo = cuerpo[0].toLocaleUpperCase('es') + cuerpo.slice(1);
    const linea = `${oracion.hecha ? '- [x] ' : PREFIJO_TIPO[tipo]}${cuerpo}`.slice(0, 600);
    if (vistas.has(normalizar(linea))) continue;
    vistas.add(normalizar(linea));

    // Por qué se propone así, en palabras: el dueño decide con esto a la vista.
    const fechasIso = fechas.filter((f) => f.clase === 'fecha').map((f) => f.valor);
    for (const f of fechas) {
      if (f.clase === 'plazo') motivos.push('Plazo: esta semana');
      else if (f.cae) motivos.push(`"${f.dicho.trim()}" cae ${f.cae}: pasa al lunes ${fmtLargo(f.valor)}`);
      // El mismo día de la semana que el reporte («el martes» escrito un
      // martes) se lee como el de la semana siguiente; puede ser hoy (U38).
      else if (f.dia && DIAS_SEMANA.indexOf(normalizar(f.dicho.trim())) === diaDeSemana(fechaReunion) && !/proxim|siguiente|que viene/.test(normalizar(f.dicho))) {
        motivos.push(`"${f.dicho.trim()}" se leyó como ${fmtLargo(f.valor)}. Si es hoy, revisa la fecha`);
      } else if (f.modo === 'anotar') motivos.push(`"${f.dicho.trim()}" se leyó como ${fmtLargo(f.valor)}`);
    }
    for (const ambigua of ambiguas) {
      motivos.push(`"${ambigua.dicho}" puede ser ${ambigua.personas.map((p) => p.nombre).join(' o ')}: nómbrala con @`);
    }
    if (mencionaOtro) motivos.push(`También nombra ${nombrados.map((p) => p.codigo ?? p.nombre).join(' y ')}: va con su título`);
    if (revisarProyecto) motivos.push(nombrados.length > 1 ? 'Nombra más de un proyecto: revisa el destino' : 'No nombra el proyecto: revisa el destino');
    else if (idsValidos.length > 1 && !(contextoDicho && (filaDelTema === null || filaDelTema === oracion.fila)) && !nombrados.length && !porEntregable.length && !porActividad.length && !delEncabezado.length) {
      const codigo = proyectos.find((p) => p.id === proyectoId)?.codigo;
      motivos.push(`Sigue el tema anterior${codigo ? ` (${codigo})` : ''}`);
    }

    // «el lunes 6 de octubre» cuando el 6 es martes: se avisa y se revisa.
    const diaQueNoCalza = diaConFechaDe().exec(normalizar(original));
    if (diaQueNoCalza) {
      const [dicha] = fechasDeTexto(`${diaQueNoCalza[2]} de ${diaQueNoCalza[3]}`, fechaReunion);
      const dia = dicha && DIAS_SEMANA[diaDeSemana(dicha.valor)];
      if (dia && dia !== diaQueNoCalza[1]) motivos.push(`El ${diaQueNoCalza[2]} de ${diaQueNoCalza[3]} es ${dia === 'miercoles' ? 'miércoles' : dia === 'sabado' ? 'sábado' : dia}, no ${diaQueNoCalza[1] === 'miercoles' ? 'miércoles' : diaQueNoCalza[1] === 'sabado' ? 'sábado' : diaQueNoCalza[1]}: revisa la fecha`);
    }
    // «el lunes 22» sin mes, cuando el 22 más cercano no es lunes.
    const conNombre = (d) => (d === 'miercoles' ? 'miércoles' : d === 'sabado' ? 'sábado' : d);
    let numeroQueNoCalza = false;
    if (!diaQueNoCalza) {
      for (const f of fechas) {
        const dicho = /^(\S+)\s+(\d{1,2})$/.exec(normalizar(f.dicho.trim()));
        if (f.clase !== 'fecha' || !dicho || !DIAS_SEMANA.includes(dicho[1])) continue;
        const dia = DIAS_SEMANA[diaDeSemana(f.valor)];
        if (dia === dicho[1]) continue;
        numeroQueNoCalza = true;
        motivos.push(`El ${diaYMes(f.valor)} es ${conNombre(dia)}, no ${conNombre(dicho[1])}: revisa la fecha`);
      }
    }
    let confianza = fuerte && !diaQueNoCalza && !numeroQueNoCalza ? 'alta' : 'media';
    if (tipo === 'pendiente' && !oracion.hecha && (!(personaIds.length || /responsable:equipo/.test(cuerpo)) || !(fechasIso.length || fechas.some((f) => f.clase === 'plazo')))) {
      confianza = 'media';
      if (!personaIds.length && !/responsable:equipo/.test(cuerpo)) motivos.push('Falta quién');
      if (!fechas.length) motivos.push('Falta cuándo');
    }
    if (tipo === 'reunion' && !fechas.length) confianza = 'media';
    if (tipo === 'estado') confianza = 'media';
    if (ambiguas.length || revisarProyecto || parciales.length || duenoPorHablante) confianza = 'media';

    const candidata = {
      id: `cand-${salida.length + 1}`,
      tipo,
      etiquetaTipo: ETIQUETA_TIPO[tipo] ?? tipo,
      original,
      linea,
      proyectoId,
      revisarProyecto,
      ...(proyectoId === null && oracion.sinProyecto ? { seccionSinProyecto: oracion.sinProyecto } : {}),
      confianza,
      personas: personaIds,
      fechas: fechasIso,
      ...(espera ? { espera: { de: espera.de } } : {}),
      // A qué hora de ese día vence: «hasta el mediodía», «al final del día».
      ...(momentoDeTexto(original) ? { momento: momentoDeTexto(original) } : {}),
      entregables: [...new Set([...entregables.filter((e) => e.exacto && (!proyectoId || e.proyectoId === proyectoId)), ...parciales].map((e) => e.valor))],
      motivos,
      ...(oracion.sigue && anterior && anterior.proyectoId === proyectoId ? { dependeDe: anterior.id } : {}),
    };
    if (candidata.dependeDe) motivos.push('Sigue a la línea anterior');
    salida.push(candidata);
    candidataAnterior = candidata;
    filaAnterior = oracion.fila ?? null;
  }
  return salida;
}

// ---------------------------------------------------------------------------
// La nota que se guarda.
// ---------------------------------------------------------------------------

const ORDEN_TIPO = ['estado', 'decision', 'acuerdo', 'enviado', 'hito', 'dependencia', 'coordinacion', 'rol', 'reunion'];

// La nota de un proyecto con las líneas aceptadas: el título de la reunión
// como encabezado (la bitácora la muestra sin saber de reuniones), luego las
// líneas con etiqueta en el orden de la nota de estatus y al final los
// compromisos, juntos, que es como se leen en la nota semanal.
export function notaDeReunionParticular(titulo, lineas = []) {
  const limpias = lista(lineas).map((linea) => String(linea ?? '').trim()).filter(Boolean);
  if (!limpias.length) return '';
  const tipadas = limpias
    .filter((linea) => tipoDeLinea(linea) !== 'pendiente')
    .map((linea, indice) => ({ linea, indice, orden: ORDEN_TIPO.indexOf(tipoDeLinea(linea)) }))
    .sort((a, b) => (a.orden === b.orden ? a.indice - b.indice : (a.orden < 0 ? 99 : a.orden) - (b.orden < 0 ? 99 : b.orden)))
    .map((item) => item.linea);
  const casillas = limpias.filter((linea) => tipoDeLinea(linea) === 'pendiente');
  const partes = [];
  const encabezado = String(titulo ?? '').replace(/\s+/g, ' ').trim();
  if (encabezado) partes.push(`### ${encabezado}`);
  partes.push(...tipadas);
  if (casillas.length) partes.push(casillas.join('\n'));
  return partes.join('\n\n');
}

// Las notas por proyecto a partir de las candidatas aceptadas.
export function notasPorProyecto(titulo, aceptadas = []) {
  const porProyecto = new Map();
  for (const item of lista(aceptadas)) {
    if (!item?.proyectoId || !String(item.linea ?? '').trim()) continue;
    if (!porProyecto.has(item.proyectoId)) porProyecto.set(item.proyectoId, []);
    porProyecto.get(item.proyectoId).push(item.linea);
  }
  return [...porProyecto.entries()].map(([proyectoId, lineas]) => ({
    proyectoId, texto: notaDeReunionParticular(titulo, lineas),
  }));
}

// Proyectos que se pueden relacionar con la reunión: los operativos, primero
// los aprobados y luego por código.
export function proyectosParaReunionParticular(data) {
  return proyectosOperativos(lista(data?.proyectos))
    .map((proyecto) => ({ proyecto, aprobado: proyectoAprobado(proyecto) }))
    .sort((a, b) => (a.aprobado === b.aprobado
      ? String(a.proyecto.codigo ?? a.proyecto.nombre).localeCompare(String(b.proyecto.codigo ?? b.proyecto.nombre), 'es')
      : a.aprobado ? -1 : 1))
    .map(({ proyecto, aprobado }) => ({ ...proyecto, aprobado }));
}

// Las secciones del reporte del día en el orden en que se escribieron: a qué
// proyecto va cada una y cuántas líneas lleva; las que no tienen proyecto, con
// su título («Adicionales»). Para mostrar a dónde irá cada parte mientras se
// escribe (U9 del loop del reporte del día).
export function seccionesDelReporte(candidatas = []) {
  const secciones = [];
  for (const candidata of lista(candidatas)) {
    const clave = candidata.proyectoId ?? `sin:${candidata.seccionSinProyecto ?? ''}`;
    const seccion = secciones.find((item) => item.clave === clave);
    if (seccion) seccion.lineas += 1;
    else secciones.push({ clave, proyectoId: candidata.proyectoId ?? null, titulo: candidata.proyectoId ? null : (candidata.seccionSinProyecto ?? 'Sin proyecto'), lineas: 1 });
  }
  return secciones;
}
