// "Taller 3 horas el martes 10am", "Reunión todos los lunes 9am hasta el 22 de
// enero", "Campo del 11 al 13 de enero": lo que el título de un evento ya dice
// del día, la hora, lo que dura, cada cuánto se repite, las personas y el
// proyecto. Se propone y se acepta con Tab; nada se cambia solo.
//
// Se lee por partes y lo leído se tapa antes de seguir, para que "2 horas" no
// vuelva a leerse como las 2. Lo que no se entiende se queda en el título.
// Lectura pura: `hoy` (y `ahora`, en minutos) siempre entran como argumento.
import { MES_DE, MES_PATRON } from './fechas-naturales.js';
import { addDays, parseISO, toISO } from './domain.js';
import { fechaDeOtraManera, PATRON_DE_OTRA_MANERA } from './notas-plan/fechas-dichas.js';

// Letra por letra: así los índices sirven para recortar el título original.
const plano = (texto) => [...texto].map((c) => { const p = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return p.length === c.length ? p : c; }).join('');
const aHora = (total) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
const diaDe = (iso) => parseISO(iso).getDay();
const ULTIMO_MINUTO = 1425; // 23:45: un evento termina el mismo día en que empieza

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const NUMEROS = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
const ORDINALES = { primer: 1, segundo: 2, tercer: 3, cuarto: 4 };
const numero = (t) => NUMEROS[t] ?? Number(String(t).replace(',', '.'));
// "mar" solo es martes delante de un número: "Mar de Copas" es un nombre.
const DIA = '(?:domingos?|lunes|martes|miercoles|jueves|viernes|sabados?|lun|mar(?=\\s+\\d)|mie|jue|vie|sab|dom)(?!\\.?[a-zñ])';
const MES = `(?:${MES_PATRON})`;
const MANERA = '(?:a mas tardar\\s+)?(?:(?:para|el|este|esta)\\s+)*';
const HORA = '(\\d{1,2})(?:[:.](\\d{2}))?(\\s+y media|\\s+y cuarto)?\\s*(am|pm|a\\.\\s?m\\.?|p\\.\\s?m\\.?)?(?:\\s*(?:h|hrs?|horas))?(?:\\s+(?:de|en|por) la (manana|tarde|noche))?';
const TAPADO = '\u0001';
const suelta = (fuente, marcas = '') => new RegExp(`(?<![\\p{L}\\d/:])${fuente}(?![\\p{L}\\d/:])`, `u${marcas}`);
const numeroDeDia = (dicho) => DIAS.findIndex((d) => d.slice(0, 3) === dicho.slice(0, 3));

// Minutos del día. De 1 a 6 sin am ni pm es de la tarde: una reunión no es a las 3 a. m.
function minutosDichos([horas, minutos, fraccion, sufijo, momento], porDefecto = null) {
  let h = Number(horas);
  if (h > 23 || Number(minutos ?? 0) > 59) return null;
  const mitad = sufijo?.[0] ?? { manana: 'a', tarde: 'p', noche: 'p' }[momento] ?? porDefecto;
  if (mitad === 'p' && h < 12) h += 12;
  else if (mitad === 'a' && h === 12) h = 0;
  else if (!mitad && h >= 1 && h <= 6) h += 12;
  return h * 60 + Number(minutos ?? 0) + (/media/.test(fraccion ?? '') ? 30 : /cuarto/.test(fraccion ?? '') ? 15 : 0);
}

function crearDias(hoy) {
  const [anio, mes] = hoy.split('-').map(Number);
  const iso = (a, m, d) => { const fecha = new Date(a, m - 1, d); return fecha.getDate() === d ? toISO(fecha) : null; };
  // Decir el nombre del día en que uno está es hablar de la semana que viene.
  const proximo = (dicho) => { let f = addDays(hoy, 1); while (diaDe(f) !== numeroDeDia(dicho)) f = addDays(f, 1); return f; };
  // "12" es el próximo 12; "12 de enero" es el de este año, o el que viene si
  // ya pasó hace más de un mes. Null si ese día no existe.
  const delMes = (dicho, mesDicho, anioDicho) => {
    const d = Number(dicho);
    if (mesDicho) {
      const m = MES_DE.get(mesDicho);
      if (anioDicho) return iso(Number(anioDicho), m, d);
      const este = iso(anio, m, d);
      return !este || este < addDays(hoy, -31) ? iso(anio + 1, m, d) : este;
    }
    for (let k = 0; k < 3; k += 1) {
      const f = iso(anio + Math.floor((mes - 1 + k) / 12), ((mes - 1 + k) % 12) + 1, d);
      if (f && f >= hoy) return f;
    }
    return null;
  };
  // "El primer lunes de enero", "el último viernes del mes".
  const enesimo = (orden, dia, cual) => {
    let m = MES_DE.get(cual) ?? mes + (/proximo/.test(cual) ? 1 : 0);
    let a = anio;
    if (m > 12) { m -= 12; a += 1; } else if (MES_DE.has(cual) && m < mes) a += 1;
    let f = orden === 'ultimo' ? toISO(new Date(a, m, 0)) : iso(a, m, 1);
    while (diaDe(f) !== numeroDeDia(dia)) f = addDays(f, orden === 'ultimo' ? -1 : 1);
    const fecha = orden === 'ultimo' ? f : addDays(f, 7 * (ORDINALES[orden] - 1));
    // "El primer lunes del mes", ya pasado, es el del mes que viene.
    return cual === 'mes' && fecha < hoy ? enesimo(orden, dia, 'proximo mes') : fecha;
  };
  return { proximo, delMes, enesimo, finDeMes: () => toISO(new Date(anio, mes, 0)) };
}

// El renglón que se va tapando. `borrar: false` deja las palabras en el título.
function crearRenglon(original) {
  let visto = plano(original);
  const cortes = [];
  const tomar = (m, { borrar = true } = {}) => {
    if (borrar) cortes.push({ i: m.index, l: m[0].length });
    visto = visto.slice(0, m.index) + TAPADO.repeat(m[0].length) + visto.slice(m.index + m[0].length);
    return m;
  };
  return {
    get texto() { return visto; },
    mirar: (fuente) => suelta(fuente).exec(visto),
    todas: (fuente) => [...visto.matchAll(suelta(fuente, 'g'))],
    tomar,
    buscar(fuente, opciones) { const m = suelta(fuente).exec(visto); return m && tomar(m, opciones); },
    titulo() {
      let t = original;
      for (const { i, l } of [...cortes].sort((a, b) => b.i - a.i)) t = `${t.slice(0, i)} ${t.slice(i + l)}`;
      return t.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').replace(/^[\s,;:]+|[\s,;:]+$/g, '')
        .replace(/(?:\s+(?:el|la|las|los|a|al|de|del|para|con|en))+$/i, '').trim();
    },
  };
}

// "2 horas", "media hora", "de 45 minutos". "a las 10 horas" es una hora.
function leerDuracion(r) {
  let m = r.buscar('(?:(?:de|por|dura)\\s+)?(?:media hora|(?:una\\s+)?hora y media)');
  if (m) return /media hora/.test(m[0]) ? 30 : 90;
  m = r.mirar('(?:(?:de|por|dura)\\s+)?(una|dos|tres|cuatro|cinco|seis|\\d(?:[.,]5)?)\\s*(?:horas?|h)(\\s+y media)?');
  if (m && numero(m[1]) <= 6 && !/(?:las?|sobre|en|dentro de)\s+$/.test(r.texto.slice(0, m.index))) { r.tomar(m); return numero(m[1]) * 60 + (m[2] ? 30 : 0); }
  m = r.buscar('(?:(?:de|por|dura)\\s+)?(\\d{2,3})\\s*min(?:utos?)?');
  return m ? Number(m[1]) : null;
}

function leerRepeticion(r, dias) {
  const varios = `${DIA}(?:\\s*,\\s*${DIA})*\\s+y\\s+${DIA}`;
  const salida = {};
  if (r.mirar('(?:todos los|cada|diari[oa]|diariamente|quincenal)') || r.mirar(varios)) {
    const m = r.buscar(`hasta\\s+(?:el\\s+)?(\\d{1,2})\\s+(?:de\\s+)?(${MES})(?:\\s+(?:de\\s+)?(20\\d\\d))?`);
    if (m) salida.hasta = dias.delMes(m[1], m[2], m[3]);
  }
  const laborables = { recurrencia: 'dias', recurrenciaDias: [1, 2, 3, 4, 5] };
  let m = r.buscar(`(?:(?:todos los|cada|los)\\s+)?(${varios})`);
  if (m) {
    const dichos = m[1].match(new RegExp(DIA, 'g'));
    return { ...salida, recurrencia: 'dias', recurrenciaDias: [...new Set(dichos.map(numeroDeDia))].sort(), fecha: dichos.map(dias.proximo).sort()[0] };
  }
  m = r.buscar('(?:el\\s+)?(\\d{1,2}) de cada mes');
  if (m) return { ...salida, recurrencia: 'mensual', fecha: dias.delMes(m[1]) };
  if (r.buscar('(?:diari[oa]|diariamente|todos los dias|cada dia)')) return { ...salida, ...laborables };
  m = r.buscar(`(?:todos los|cada)\\s+(${DIA})`);
  if (m) return { ...salida, recurrencia: 'semanal', fecha: dias.proximo(m[1]) };
  if (r.buscar('(?:quincenal|cada (?:dos semanas|15 dias|quincena))')) return { ...salida, recurrencia: 'quincenal' };
  if (r.buscar('cada mes')) return { ...salida, recurrencia: 'mensual' };
  if (r.buscar('cada semana')) return { ...salida, recurrencia: 'semanal' };
  return salida;
}

// "Del 28 al 3 de enero": el 28 es del mes anterior.
const delMesAnterior = (dia, fin) => {
  const f = parseISO(fin);
  const antes = new Date(f.getFullYear(), f.getMonth() - 1, Number(dia));
  return antes.getDate() === Number(dia) ? toISO(antes) : null;
};

// Varios días seguidos: "del 11 al 13 de enero", "7 y 8 de enero".
function leerTramo(r, dias) {
  // "Del 11/1 al 13/1", "del 28 al 30/1".
  let m = r.mirar('del?\\s+(\\d{1,2})(?:/(\\d{1,2}))?\\s+al\\s+(\\d{1,2})/(\\d{1,2})');
  if (m) {
    const nombre = (n) => [...MES_DE].find(([, valor]) => valor === Number(n))?.[0];
    const [mes, mesFin] = [nombre(m[2] ?? m[4]), nombre(m[4])];
    let fin = mesFin ? dias.delMes(m[3], mesFin) : null;
    const fecha = !mes ? null : fin && !m[2] && Number(m[1]) > Number(m[3]) ? delMesAnterior(m[1], fin) : dias.delMes(m[1], mes);
    if (fecha && fin && fin < fecha) fin = dias.delMes(m[3], mesFin, Number(fecha.slice(0, 4)) + 1);
    if (fecha && fin && fin >= fecha) { r.tomar(m); return { fecha, fin }; }
  }
  m = r.buscar(`del?\\s+(\\d{1,2})(?:\\s+(?:de\\s+)?(${MES}))?\\s+al\\s+(\\d{1,2})(?:\\s+(?:de\\s+)?(${MES}))?`);
  if (m) {
    let fin = dias.delMes(m[3], m[4] ?? m[2]);
    const fecha = fin && m[4] && !m[2] && Number(m[1]) > Number(m[3]) ? delMesAnterior(m[1], fin) : dias.delMes(m[1], m[2] ?? m[4]);
    if (fecha && fin && fin < fecha) fin = m[4] || m[2] ? dias.delMes(m[3], m[4] ?? m[2], Number(fecha.slice(0, 4)) + 1) : null;
    return fecha && fin ? { fecha, fin } : null;
  }
  m = r.mirar(`(?:el\\s+)?(\\d{1,2})\\s+y\\s+(\\d{1,2})\\s+(?:de\\s+)?(${MES})`);
  if (m && m[2] - m[1] === 1) { r.tomar(m); return { fecha: dias.delMes(m[1], m[3]), fin: dias.delMes(m[2], m[3]) }; }
  m = r.buscar(`del?\\s+(${DIA})\\s+al\\s+(${DIA})`);
  if (!m) return null;
  const fecha = dias.proximo(m[1]);
  return { fecha, fin: addDays(fecha, (numeroDeDia(m[2]) - numeroDeDia(m[1]) + 7) % 7) };
}

function leerHoras(r) {
  // "10 a 12 encuestas" no es una hora: algo tiene que decir que lo es.
  let m = r.mirar(`(de\\s+|entre\\s+)?(?:las\\s+)?${HORA}\\s*(?:-|–|a|hasta|y)\\s*(?:las?\\s+)?${HORA}`);
  if (m && (m[1] || m[3] || m[5] || m[6] || m[8] || m[10] || m[11])) {
    const fin = minutosDichos(m.slice(7, 12));
    const mitad = m[10]?.[0] ?? { manana: 'a', tarde: 'p', noche: 'p' }[m[11]];
    let inicio = minutosDichos(m.slice(2, 7), mitad);
    if (inicio != null && inicio >= fin) inicio = minutosDichos(m.slice(2, 7));
    if (inicio != null && fin != null && inicio < fin && fin <= ULTIMO_MINUTO) { r.tomar(m); return { inicio, fin }; }
    // "11pm a 1am" pasa de un día a otro: no se lee a medias.
    if (inicio != null && fin != null && (m[5] || m[10]) && inicio >= fin) { r.tomar(m, { borrar: false }); return null; }
  }
  // "11 de enero 9 a 1": dos números sueltos valen si van pegados a la fecha.
  m = new RegExp(`(?<=${TAPADO}\\s+)(\\d{1,2})\\s*(?:-|a)\\s*(\\d{1,2})(?=\\s*(?:$|${TAPADO}))`).exec(r.texto);
  if (m && m[1] <= 12 && m[2] <= 12) {
    const inicio = minutosDichos([m[1]]);
    const fin = minutosDichos([m[2]]);
    if (inicio < fin) { r.tomar(m); return { inicio, fin }; }
  }
  for (const fuente of [`(?:a|desde)\\s+las?\\s+${HORA}`, HORA]) {
    for (const x of r.todas(fuente)) {
      if (fuente === HORA && !x[2] && !x[3] && !x[4] && !x[5] && !/\dh/.test(x[0])) continue; // un número suelto
      const inicio = minutosDichos(x.slice(1, 6));
      if (inicio != null && inicio <= ULTIMO_MINUTO - 45) { r.tomar(x); return { inicio }; }
    }
  }
  if (!r.mirar('(?:antes|despues) del medio\\s?dia') && r.buscar('(?:al?\\s+)?medio\\s?dia')) return { inicio: 720 };
  return r.buscar('(?:a\\s+)?primera hora') ? { inicio: 480 } : null;
}

// { fecha }, { opciones: [fechas] } si caben varias o { noExiste } ("30 de febrero").
function leerDia(r, dias, hoy, esHabil) {
  let m = r.mirar('(20\\d\\d)[-/](\\d{2})[-/](\\d{2})');
  if (m) {
    const fecha = m.slice(1).join('-');
    const existe = toISO(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) === fecha;
    r.tomar(m, { borrar: existe });
    return existe ? { fecha } : { noExiste: m[0] };
  }
  m = r.mirar(`${MANERA}(?:(?:${DIA})\\s+)?(\\d{1,2})\\s+(?:de\\s+)?(${MES})(?:\\s+(?:del?\\s+)?(20\\d\\d))?`);
  if (m) { const fecha = dias.delMes(m[1], m[2], m[3]); r.tomar(m, { borrar: Boolean(fecha) }); return fecha ? { fecha } : { noExiste: `${m[1]} de ${m[2]}` }; }
  m = r.mirar(`${MANERA}(?:primero|1(?:ro|ero|\\.?[º°]))\\s+de\\s+(${MES})(?:\\s+(?:del?\\s+)?(20\\d\\d))?`);
  if (m) { r.tomar(m); return { fecha: dias.delMes(1, m[1], m[2]) }; }
  // Con guion o punto hace falta el año: "9-10" o "5.30" pueden ser horas.
  m = r.mirar(`${MANERA}(?:(?:${DIA})\\s+)?(\\d{1,2})[-.](\\d{1,2})[-.](20\\d{2}|\\d{2})`)
    ?? r.mirar(`${MANERA}(?:(?:${DIA})\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?`);
  if (m) {
    const mes = [...MES_DE].find(([, n]) => n === Number(m[2]))?.[0];
    const fecha = mes ? dias.delMes(m[1], mes, m[3] && (m[3].length === 2 ? `20${m[3]}` : m[3])) : null;
    r.tomar(m, { borrar: Boolean(fecha) });
    return fecha ? { fecha } : { noExiste: `${m[1]}/${m[2]}` };
  }
  m = r.buscar(`(?:el\\s+)?(primer|segundo|tercer|cuarto|ultimo)\\s+(${DIA})\\s+(?:de|del)\\s+(${MES}|proximo mes|mes)`);
  if (m) return { fecha: dias.enesimo(m[1], m[2], m[3]) };
  // "La quincena", "el jueves en ocho", "a mediados de enero": como en las notas.
  m = r.mirar(PATRON_DE_OTRA_MANERA);
  if (m) { const fecha = fechaDeOtraManera(m[0], hoy); if (fecha) { r.tomar(m); return { fecha }; } }
  if (r.buscar('pasado manana')) return { fecha: addDays(hoy, 2) };
  // "En la mañana" es un momento del día, no el día siguiente.
  m = r.buscar('esta (?:misma )?(?:manana|tarde|noche)');
  if (m) return { fecha: hoy };
  m = r.mirar('manana');
  if (m && !/\b(?:la|de|media)\s*$/.test(r.texto.slice(0, m.index))) { r.tomar(m); return { fecha: addDays(hoy, 1) }; }
  if (r.buscar('hoy')) return { fecha: hoy };
  m = r.buscar('(?:en|dentro de)\\s+(una|dos|tres|cuatro|\\d{1,2})\\s+(dias?|semanas?)');
  if (m) return { fecha: addDays(hoy, numero(m[1]) * (m[2][0] === 's' ? 7 : 1)) };
  m = r.mirar(`(${DIA})\\s+o\\s+(?:el\\s+)?(${DIA})`);
  if (m) { r.tomar(m); return { opciones: [dias.proximo(m[1]), dias.proximo(m[2])].sort() }; }
  m = r.buscar(`${MANERA}(${DIA})\\s+(\\d{1,2})`);
  if (m) return { fecha: dias.delMes(m[2]) };
  m = r.buscar(`${MANERA}(?:proximo\\s+)?(${DIA})(?:\\s+(?:que viene|proximo))?`);
  if (m) return { fecha: dias.proximo(m[1]) };
  if (r.buscar('(?:a\\s+)?fin(?:es)? de mes')) {
    let fecha = dias.finDeMes();
    while (!esHabil(fecha) && fecha > hoy) fecha = addDays(fecha, -1);
    return { fecha };
  }
  m = r.mirar('(?:para\\s+)?el\\s+(\\d{1,2})');
  if (m && m[1] >= 1 && m[1] <= 31) { r.tomar(m); return { fecha: dias.delMes(m[1]) }; }
  if (r.buscar('(?:la\\s+)?(?:proxima semana|semana que viene|semana proxima)')) {
    const lunes = dias.proximo('lunes');
    return { opciones: [0, 1, 2, 3, 4].map((n) => addDays(lunes, n)).filter(esHabil) };
  }
  return {};
}

const dicha = (texto, buscada) => suelta(buscada.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(texto);

function leerPersonas(texto, responsables) {
  if (dicha(texto, 'todo el equipo')) return responsables.map((r) => r.id);
  const nombres = responsables.map((r) => ({ id: r.id, completo: plano(r.nombre).trim(), primero: plano(r.nombre).trim().split(/\s+/)[0] }));
  return nombres
    .filter((r) => r.primero.length > 2 && dicha(texto, r.primero)
      && (nombres.filter((otro) => otro.primero === r.primero).length === 1 || dicha(texto, r.completo)))
    .map((r) => r.id);
}

const GENERICAS = new Set(['estudio', 'encuesta', 'proyecto', 'evaluacion', 'informe', 'linea', 'base', 'servicio', 'analisis', 'diagnostico', 'medicion']);
function leerProyecto(texto, proyectos) {
  const hallados = proyectos.filter((p) => {
    const primera = plano(p.nombre).trim().split(/\s+/)[0] ?? '';
    return (p.codigo && dicha(texto, plano(p.codigo)))
      || (primera.length > 2 && !GENERICAS.has(primera) && dicha(texto, primera));
  });
  return hallados.length === 1 ? hallados[0].id : null;
}

const SIN_FIN_DE_SEMANA = (iso) => diaDe(iso) % 6 !== 0;

// Los días que nombra un texto, sin leer horas: "Cierre del 5 al 9 de enero"
// da { titulo: "Cierre", inicio, fin }. Null si no nombra ninguno.
export function leerDiasDeTexto(texto, { hoy, esHabil = SIN_FIN_DE_SEMANA } = {}) {
  const r = crearRenglon(String(texto ?? '').normalize('NFC'));
  const dias = crearDias(hoy);
  const tramo = leerTramo(r, dias);
  const inicio = tramo?.fecha ?? leerDia(r, dias, hoy, esHabil).fecha ?? null;
  return inicio ? { titulo: r.titulo(), inicio, fin: tramo?.fin ?? inicio } : null;
}

/**
 * Lo que se puede sacar del título, o null si no dice nada nuevo.
 * `titulo`: sin lo leído (las personas y el proyecto se quedan). Solo si se dijo:
 * `duracion` (minutos, sin hora), `todoElDia`, `recurrencia`, `recurrenciaDias`,
 * `recurrenciaHasta`, `opciones` (fechas entre las que elegir) y `noExiste`.
 */
export function leerTituloDeEvento(texto, { hoy, ahora = null, responsables = [], proyectos = [], esHabil = SIN_FIN_DE_SEMANA } = {}) {
  const original = String(texto ?? '').normalize('NFC');
  const r = crearRenglon(original);
  const dias = crearDias(hoy);
  // Una dirección web no se lee, y lo que ya se dijo de memoria tampoco.
  for (const m of r.texto.matchAll(/https?:\/\/\S+/g)) r.tomar(m, { borrar: false });
  let horas = null;
  let dia = {};
  // "En dos horas" cuenta desde ahora.
  const luego = r.mirar('(?:en|dentro de)\\s+(media hora|(?:una|dos|tres|cuatro|\\d)\\s+horas?|\\d{2}\\s+min(?:utos)?)');
  if (luego && ahora != null) {
    const [cuanto] = luego[1].split(' ');
    const inicio = Math.ceil((ahora + (cuanto === 'media' ? 30 : /min/.test(luego[1]) ? Number(cuanto) : numero(cuanto) * 60)) / 15) * 15;
    if (inicio < ULTIMO_MINUTO - 45) { r.tomar(luego); horas = { inicio }; dia = { fecha: hoy }; }
  }
  const todoElDia = Boolean(r.buscar(`todo el dia(?!\\s+\\d{1,2}(?!\\d|\\s+(?:de\\s+)?${MES}))`));
  const duracion = leerDuracion(r);
  const repite = leerRepeticion(r, dias);
  if (repite.fecha) dia = { fecha: repite.fecha };
  // "Visita 2 días desde el lunes"; "en dos días" es una fecha.
  const varios = r.mirar('(?:(?:de|por|dura)\\s+)?(dos|tres|cuatro|cinco|\\d)\\s+dias(?:\\s+desde)?');
  const cuantosDias = varios && !/(?:en|dentro de|cada|hace)\s+$/.test(r.texto.slice(0, varios.index)) ? numero(r.tomar(varios)[1]) : 0;
  const tramo = dia.fecha ? null : leerTramo(r, dias);
  if (tramo) dia = { fecha: tramo.fecha };
  // Una fecha con mes va antes que la hora: es la que menos se confunde.
  if (!dia.fecha && r.mirar(`(?:\\d{1,2}\\s+(?:de\\s+)?${MES}|\\d{1,2}[-.]\\d{1,2}[-.](?:20)?\\d{2}|20\\d\\d[-/]\\d{2}[-/]\\d{2})`)) dia = leerDia(r, dias, hoy, esHabil);
  horas ??= leerHoras(r);
  if (!dia.fecha && !dia.noExiste) dia = leerDia(r, dias, hoy, esHabil);
  const fecha = dia.fecha ?? null;

  const llano = plano(original);
  const responsableIds = leerPersonas(llano, responsables);
  const proyectoId = leerProyecto(llano, proyectos);
  const fin = horas ? horas.fin ?? Math.min(ULTIMO_MINUTO, horas.inicio + (duracion ?? 60)) : null;
  const ultimo = tramo?.fin ?? (cuantosDias > 1 && fecha ? addDays(fecha, cuantosDias - 1) : null);
  const extras = {
    ...(duracion && !horas ? { duracion } : {}),
    ...(todoElDia && !horas ? { todoElDia } : {}),
    ...(repite.recurrencia ? { recurrencia: repite.recurrencia } : ultimo ? { recurrencia: 'diaria' } : {}),
    ...(repite.recurrenciaDias ? { recurrenciaDias: repite.recurrenciaDias } : {}),
    ...(repite.recurrencia && repite.hasta ? { recurrenciaHasta: repite.hasta } : ultimo ? { recurrenciaHasta: ultimo } : {}),
    ...(dia.opciones ? { opciones: dia.opciones } : {}),
    ...(dia.noExiste ? { noExiste: dia.noExiste } : {}),
  };
  if (!horas && !fecha && !responsableIds.length && !proyectoId && !Object.keys(extras).length) return null;
  return {
    titulo: r.titulo() || original.trim(),
    fecha,
    horaInicio: horas ? aHora(horas.inicio) : null,
    horaFin: horas ? aHora(fin) : null,
    responsableIds,
    proyectoId,
    ...extras,
  };
}
