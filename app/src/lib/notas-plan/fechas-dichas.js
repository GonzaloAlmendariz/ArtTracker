// Fechas dichas como se dicen: "el lunes", "del 2 al 8 de febrero", "fines de
// enero", "antes de navidad", "el 25, no, el 26". Un día es un número (días
// desde 1970), y lo que cae en feriado o fin de semana pasa al hábil anterior.
import { aIso, crearCalendario, deFecha, deIso, dia, dow, DOW, MES, MESES } from './dias.js';

const NUM = {
  un: 1,
  una: 1,
  uno: 1,
  primero: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiuno: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
};
export const NN = `(\\d{1,2}|${Object.keys(NUM)
    .sort((a, b) => b.length - a.length)
    .join('|')})`,
  num = (t) => NUM[t] || +t;
export const DS = '(lunes|martes|miercoles|jueves|viernes|sabado|domingo|lun|mar|mie|jue|vie|sab|dom)',
  DL = '(lunes|martes|miercoles|jueves|viernes|sabado|domingo)',
  ME =
    '(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:tiembre)?|set(?:iembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)\\b';
export const ds = (t) => DOW.findIndex((x) => x.startsWith(t.slice(0, 3))),
  mesN = (t) => MES.indexOf(t.slice(0, 3) === 'set' ? 'sep' : t.slice(0, 3));
const PRE =
  '((?:(?:para|hasta|al|a|del|de|desde|antes de(?! ayer)|antes del|despues de|despues del|recien|por|ya)\\s+)*(?:el\\s+|la\\s+)?(?:dia\\s+)?)';

export function crearFechas({ hoy, esHabil }) {
  const { habil, sig, ant, mas } = crearCalendario(esHabil);
  const anio = dia(hoy).getUTCFullYear();
  const mesHoy = dia(hoy).getUTCMonth();
  // Sin año, la más cercana. Si no se cuenta algo hecho, se habla de lo que falta:
  // "a fines de setiembre", dicho en enero, es el que viene.
  const masCercana = (enAnio, pas = false, lejos = 250) =>
    [anio - 1, anio, anio + 1].map(enAnio).reduce((a, b) => {
      const q = (v) => Math.abs(v - hoy) + (v < hoy - 45 && !pas ? lejos : 0);
      return q(b) < q(a) ? b : a;
    });
  const enMes = (x, k, pas, lejos) => masCercana((a) => deFecha(a, k, x), pas, lejos);
  // "30 de febrero" no es ningún día: antes pasaba al 2 de marzo sin decirlo.
  const delMes = (x, k, pas, lejos) => {
    const v = enMes(x, k, pas, lejos);
    return dia(v).getUTCDate() === x ? v : null;
  };
  // En un tramo, "del 23 al 30 de febrero" llega hasta el último día del mes.
  const enTramo = (x, k) => delMes(x, k) ?? ultimo(k);
  const siExiste = (v, resto) => (v == null ? null : { v, ...resto });
  const ultimo = (k, pas) => masCercana((a) => deFecha(a, k + 1, 0), pas);
  const proximo15 = () => {
    const n = deFecha(anio, mesHoy, 15);
    return n >= hoy ? n : deFecha(anio, mesHoy + 1, 15);
  };
  // "navidad", "año nuevo" o "los feriados": en diciembre, los de fin de año; en
  // otro mes, el próximo feriado del calendario del equipo.
  const feriadoDicho = (cual) => {
    if (cual === 'navidad') return enMes(25, 11);
    if (cual === 'ano nuevo' || mesHoy === 11) return deFecha(anio + 1, 0, 1);
    for (let n = hoy + 1; n < hoy + 120; n++) if (dow(n) % 6 !== 0 && !habil(n)) return n;
    return deFecha(anio + 1, 0, 1);
  };
  const lunesDe = (n) => n - ((dow(n) + 6) % 7);
  const FE = [
    [
      `${PRE}(20\\d\\d)[/-](\\d{2})[/-](\\d{2})(?!\\d)`,
      (m, c) => (+m[3] > 12 || !+m[3] || +m[4] > 31 ? null : siExiste(delMes(+m[4], m[3] - 1, c.pas, 30), { conMes: true })),
    ],
    [
      `${PRE}(?:${DS}\\.?,?\\s+)?(?:${NN}(?:ro|ero|er|\\.?[°º])?|primero(?=\\s+de\\s))\\s+(?:de\\s+)?${ME}(?:\\.?\\s+(?:de\\s+|del\\s+)?20\\d\\d)?`,
      (m, c) => siExiste(delMes(m[3] ? num(m[3]) : 1, mesN(m[4]), c.pas), { dd: m[2], conMes: true }),
    ],
    [
      `${PRE}${ME}\\s+(\\d{1,2})(?=\\s*(?:[.,;:)]|$|y\\b|con\\b|para\\b))`,
      (m, c) => (+m[3] > 31 ? null : siExiste(delMes(+m[3], mesN(m[2]), c.pas), { conMes: true })),
    ],
    [
      `${PRE}(?:${DS}\\.?,?\\s+)?(\\d{1,2})[/-](\\d{1,2})(?:[/-]\\d{2,4})?(?!\\d)`,
      (m, c) => (+m[4] > 12 || !+m[4] || +m[3] > 31 ? null : siExiste(delMes(+m[3], m[4] - 1, c.pas, 30), { dd: m[2] })),
    ],
    [
      `${PRE}${DS}\\.?\\s+${NN}\\b(?!\\s*(?:%|dias|semanas|casos))`,
      (m, c) => ({ v: suelto(num(m[3]), c, ds(m[2])), dd: m[2] }),
    ],
    [
      `${PRE}(?:los\\s+)?(?:fines|finales|fin)\\s+de\\s+(?:este\\s+)?(mes|ano|semana|${ME})`,
      (m, c) =>
        m[2] === 'semana'
          ? { v: lunesDe(hoy) + 4 }
          : m[2] === 'mes' || m[2] === 'ano'
            ? { v: m[2] === 'ano' ? deFecha(anio, 11, 31) : deFecha(anio, mesHoy + 1, 0), finDeMes: m[2] === 'mes' }
            : { v: ultimo(mesN(m[2]), c.pas) },
    ],
    [
      `${PRE}(?:mediados|mitad)\\s+de\\s+(mes|${ME})`,
      (m, c) => ({ v: m[2] === 'mes' ? proximo15() : enMes(15, mesN(m[2]), c.pas) }),
    ],
    [
      `${PRE}(?:inicios|principios|comienzos)\\s+de\\s+(mes|ano|${ME})`,
      (m, c) => ({
        v:
          m[2] === 'ano'
            ? deFecha(anio + 1, 0, 5)
            : m[2] === 'mes'
              ? deFecha(anio, mesHoy + 1, 5)
              : enMes(5, mesN(m[2]), c.pas),
        a:
          m[2] === 'ano'
            ? deFecha(anio + 1, 0, 1)
            : m[2] === 'mes'
              ? deFecha(anio, mesHoy + 1, 1)
              : enMes(1, mesN(m[2]), c.pas),
      }),
    ],
    [
      `${PRE}(primera|segunda|tercera|cuarta|ultima)\\s+semana\\s+de\\s+${ME}`,
      (m, c) => {
        const k = mesN(m[3]);
        const primero = enMes(1, k, c.pas);
        let l = lunesDe(primero);
        if (dia(l).getUTCMonth() !== k) l += dow(primero) > 3 || dow(primero) === 0 ? 7 : 0;
        l = m[2] === 'ultima' ? lunesDe(ultimo(k, c.pas)) : l + 7 * ['primera', 'segunda', 'tercera', 'cuarta'].indexOf(m[2]);
        return { a: l, v: l + 4 };
      },
    ],
    [
      // "El último viernes de enero", "el segundo lunes del mes que viene".
      `${PRE}(primer|segundo|tercer|cuarto|ultimo)\\s+${DL}\\s+(?:de\\s+${ME}|del?\\s+(?:este\\s+)?(proximo\\s+|siguiente\\s+)?mes(\\s+que\\s+viene)?)`,
      (m, c) => {
        const k = ds(m[3]);
        const primero = m[4] ? enMes(1, mesN(m[4]), c.pas) : deFecha(anio, mesHoy + (m[5] || m[6] ? 1 : 0), 1);
        const fin = deFecha(dia(primero).getUTCFullYear(), dia(primero).getUTCMonth() + 1, 0);
        const v = m[2] === 'ultimo' ? fin - ((dow(fin) - k + 7) % 7) : primero + ((k - dow(primero) + 7) % 7) + 7 * ['primer', 'segundo', 'tercer', 'cuarto'].indexOf(m[2]);
        return { v, conMes: true };
      },
    ],
    [
      `${PRE}ultimo\\s+dia\\s+(?:habil\\s+)?(?:de\\s+${ME}|del?\\s+(?:este\\s+)?mes)`,
      (m, c) => ({ v: m[2] ? ultimo(mesN(m[2]), c.pas) : deFecha(anio, mesHoy + 1, 0), conMes: Boolean(m[2]) }),
    ],
    [
      // "El jueves en ocho": no el que viene, el siguiente.
      `${PRE}${DL}\\s+en\\s+ocho\\b(?!\\s+(?:dias?|semanas?|casos))`,
      (m) => ({ v: hoy + ((ds(m[2]) - dow(hoy) + 6) % 7) + 8 }),
    ],
    [
      `${PRE}semana\\s+del\\s+(?:${DS}\\s+)?${NN}(?:\\s+de\\s+${ME})?`,
      (m, c) => {
        const n = m[4] ? enMes(num(m[3]), mesN(m[4])) : suelto(num(m[3]), c);
        return { a: n, v: lunesDe(n) + 4 };
      },
    ],
    [
      `${PRE}${DL}\\s+de\\s+(?:la\\s+)?(?:proxima semana|siguiente semana|otra semana|semana que viene|semana siguiente)`,
      (m) => ({ v: lunesDe(hoy) + 7 + ((ds(m[2]) + 6) % 7) }),
    ],
    [
      `${PRE}(?:proxima semana|semana que viene|(?<=la\\s+)otra semana|siguiente semana|semana siguiente|semana proxima)`,
      () => ({ a: lunesDe(hoy) + 7, v: lunesDe(hoy) + 11 }),
    ],
    [`${PRE}(?:esta(?: misma)? semana)`, () => ({ a: hoy, v: lunesDe(hoy) + 4 })],
    [`${PRE}(?:semana pasada)`, () => ({ v: lunesDe(hoy) - 3, pas: 1 })],
    [
      `${PRE}(?:proximo mes|mes que viene|siguiente mes)`,
      () => ({ a: deFecha(anio, mesHoy + 1, 1), v: deFecha(anio, mesHoy + 2, 0) }),
    ],
    [`${PRE}quincena(?:\\s+de\\s+${ME})?`, (m) => ({ v: m[2] ? enMes(15, mesN(m[2])) : proximo15() })],
    [
      `(?:para\\s+)?((?:antes|despues)\\s+de\\s+)?(?:las?\\s+|los\\s+)?(ano nuevo|navidad|fiestas|feriados?)\\b`,
      (m) =>
        m[1] || /ano|navi/.test(m[2])
          ? {
              // "antes de" y "después de" ya suman o restan un día hábil más abajo.
              v: feriadoDicho(m[2]),
            }
          : null,
    ],
    [`((?:para|hasta)\\s+)(${MESES.join('|')})\\b`, (m) => ({ a: enMes(1, mesN(m[2])), v: ultimo(mesN(m[2])) })],
    [
      `(hace)\\s+(?:unos\\s+)?${NN}\\s+(dia|semana)s?`,
      (m) => ({ v: hoy - num(m[2]) * (m[3] === 'semana' ? 7 : 1), pas: 1 }),
    ],
    [
      `((?:para\\s+)?(?:en|dentro de|de aqui a|de aca a))\\s+(?:unos\\s+|unas\\s+)?${NN}\\s+(dia|semana|mes)(?:e?s)?(?:\\s+mas)?(?!\\s+(?:antes|menos))`,
      (m) => ({ v: hoy + num(m[2]) * { dia: 1, semana: 7, mes: 30 }[m[3]] }),
    ],
    [
      `${PRE}(?:(este|proximo)\\s+)?${DL}(?:\\s+(que viene|proximo|siguiente|pasado|anterior))?\\b`,
      (m, c) => {
        // "Se entregan los lunes" es una costumbre, no el lunes que viene.
        if (/\blos\s+$/.test(c.z.slice(0, m.index) + m[1])) return null;
        const k = ds(m[3]),
          pas =
            /pasado|anterior/.test(m[4] || '') ||
            (c.pas && !m[2] && !m[4] && !/para|hasta|antes/.test(m[1])) ||
            (/desde/.test(m[1]) && !c.ini);
        let n = hoy + (pas ? -1 : 1);
        while (dow(n) !== k) n += pas ? -1 : 1;
        return { v: n, pas };
      },
    ],
    [
      `${PRE}(pasado manana|esta (?:manana|tarde|noche)|antes de ayer|anteayer|ayer|anoche|hoy(?: mismo| dia)?|manana(?: mismo)?)\\b`,
      (m, c) =>
        /(?:por|en|de|a) la $/.test(c.z.slice(0, m.index) + m[1])
          ? null
          : {
              v:
                hoy +
                (/^pasado/.test(m[2])
                  ? 2
                  : /^man/.test(m[2])
                    ? 1
                    : /^ant/.test(m[2])
                      ? -2
                      : /^(ay|ano)/.test(m[2])
                        ? -1
                        : 0),
              pas: /^a/.test(m[2]),
            },
    ],
    [
      `((?:(?:para|hasta|antes de|antes del|despues de|despues del|desde|al|del|a)\\s+)?(?:el\\s+(?:dia\\s+)?|dia\\s+)|(?:antes\\s+|despues\\s+)?(?:al|del)\\s+)${NN}\\b(?!\\s*(?:%|por ciento|dias?|semanas?|casos|encuestas|de\\b|y\\b\\s*(?:medio|media)|[a-zñ]+(?:os|as)\\b))`,
      (m, c) => (num(m[2]) > 31 ? null : { v: suelto(num(m[2]), c), sinMes: true }),
    ],
  ];
  for (const e of FE) e[0] = new RegExp('\\b' + e[0], 'g');
  // "el 25" sin mes: el más cercano a lo que ya dice el plan, o el último si se habla en pasado
  function suelto(x, c, k) {
    const son = [];
    for (let n = hoy - 45; n < hoy + (k == null ? 110 : 46); n++)
      if (dia(n).getUTCDate() === x && (k == null || dow(n) === k)) son.push(n);
    if (!son.length) for (let n = hoy - 45; n < hoy + 60; n++) if (dia(n).getUTCDate() === x) son.push(n);
    if (c.pas)
      return c.amb
        ? son.reduce((a, b) => (Math.abs(b - hoy) < Math.abs(a - hoy) ? b : a))
        : (son.filter((n) => n <= hoy).at(-1) ?? son[0]);
    const fut = son.filter((n) => n >= hoy);
    if (c.mes != null) {
      const m = fut.find((n) => dia(n).getUTCMonth() === c.mes);
      if (m) return m;
    }
    return c.cerca != null
      ? fut.reduce((a, b) => (Math.abs(b - c.cerca) < Math.abs(a - c.cerca) ? b : a), fut[0])
      : fut[0];
  }
  function fechas(z, c = {}) {
    const r = [],
      ctx = { ...c, z },
      libre = (i, l) => !r.some((q) => i < q.ti + q.tl && q.ti < i + l);
    // "del 8 al 12 de febrero": el mes vale para las dos
    for (const m of z.matchAll(
      new RegExp(
        `\\b((?:entre\\s+)?(?:del?|el|entre el|desde el)\\s+)(?:${DS}\\s+)?${NN}(\\s+(?:de\\s+${ME}\\s+)?(?:al?|y|hasta)\\s+(?:el\\s+)?)(?:${DS}\\s+)?${NN}(?:\\s+de\\s+${ME})?\\b(?!\\s*(?:%|casos|de\\s+cada|dias?\\b|semanas?\\b|mes(?:es)?\\b))`,
        'g',
      ),
    )) {
      if (num(m[3]) > 31 || num(m[7]) > 31 || (!m[8] && !/^\d/.test(m[3]))) continue;
      const mb = m[8] ? mesN(m[8]) : null,
        b = mb != null ? enTramo(num(m[7]), mb) : suelto(num(m[7]), ctx);
      let a = m[5] ? enTramo(num(m[3]), mesN(m[5])) : mb != null ? enTramo(num(m[3]), mb) : suelto(num(m[3]), { cerca: b });
      if (a > b)
        for (let n = b; n > b - 32; n--)
          if (dia(n).getUTCDate() === num(m[3])) {
            a = n;
            break;
          }
      const i1 = m.index + m[1].length,
        // "del 28 de diciembre al 20 de enero": su mes es parte de la fecha.
        suMes = m[5] ? m[4].match(/^\s+de\s+[a-z]+/)[0].length : 0,
        l1 = (m[2] ? m[2].length + 1 : 0) + m[3].length + suMes,
        i2 = i1 + l1 + m[4].length - suMes,
        l2 = m.index + m[0].length - i2;
      r.push(
        { v: a, i: i1, l: l1, ti: m.index, tl: m[1].length + l1, par: 1 },
        { v: b, i: i2, l: l2, ti: i1 + l1, tl: m[4].length - suMes + l2, par: 2 },
      );
    }
    for (const m of z.matchAll(
      new RegExp(`\\b(entre\\s+(?:hoy|manana|el\\s+${DL})\\s+y\\s+(?:el\\s+)?)(manana|${DL})\\b`, 'g'),
    )) {
      const k = m[3];
      let n = hoy + 1;
      if (k !== 'manana') while (dow(n) !== ds(k)) n++;
      r.push({ v: n, i: m.index + m[1].length, l: m[3].length, ti: m.index, tl: m[0].length });
    }
    for (const [re, fn] of FE)
      for (const m of z.matchAll(re)) {
        if (!m[0].trim() || !libre(m.index, m[0].length)) continue;
        // "Al 25 de enero, o el 26": el mes que se acaba de decir vale para el que sigue.
        const dicho = r.filter((x) => x.conMes && x.ti < m.index).sort((x, y) => x.ti - y.ti).at(-1);
        const q = fn(m, dicho ? { ...ctx, mes: dia(dicho.v).getUTCMonth() } : ctx);
        if (!q || q.v == null) continue;
        const pre = m[1] || '',
          d0 = /^(hace|(para )?(en|dentro|de a))/.test(pre) ? 0 : pre.length;
        // "No antes del 25" es el 25 o después, no el día anterior.
        if (/antes de/.test(pre) && !/\b(?:no|nunca)\s+$/.test(z.slice(0, m.index))) q.v = mas(q.v, -1);
        if (/despues de/.test(pre)) q.v = mas(q.v, 1);
        q.desde = /desde/.test(pre);
        if (q.dd) {
          const k = ds(q.dd);
          if (dow(q.v) !== k) q.otro = k;
        }
        r.push({ ...q, i: m.index + d0, l: m[0].trimEnd().length - d0, ti: m.index, tl: m[0].trimEnd().length });
      }
    for (const q of r) {
      q.v0 = q.v;
      // Se cumple el día hábil anterior; si ese ya es hoy ("mañana", dicho en víspera
      // de feriado), el siguiente.
      if (q.v > hoy) q.v = ant(q.v) > hoy ? ant(q.v) : sig(q.v);
      if (q.a == null) q.a = q.v0;
      q.a = q.a > hoy ? sig(q.a) : q.a;
      q.pas ||= q.v < hoy;
    }
    r.sort((a, b) => a.i - b.i);
    for (const q of r)
      if (
        (r.length > 1 && /\b(?:en\s+(?:vez|lugar)|antes\s+era|ya\s+no)\s*$/.test(z.slice(0, q.ti))) ||
        (/^(?:de|del)\b/.test(z.slice(q.ti)) && /\ben\s+(?:vez|lugar)\s+$/.test(z.slice(0, q.ti)))
      )
        q.nula = 1;
    for (const q of r)
      if (/\bno\s+$/.test(z.slice(0, q.ti)) && r.some((x) => x !== q && !x.nula && !/\bno\s+$/.test(z.slice(0, x.ti))))
        q.nula = 1;
    // "el 25, no, perdón, el 26": vale la última
    for (let j = 1; j < r.length; j++)
      if (
        !r[j].nula &&
        /^[\s,]*(?:no|perdon|digo|mejor dicho|corrijo|mejor|mas bien)\b[\s,]*(?:no|perdon|digo|mejor|dicho|bien|que|sino)?[\s,]*$/.test(
          z.slice(r[j - 1].i + r[j - 1].l, r[j].ti),
        )
      ) {
        r[j - 1].nula = 1;
        if (r[j - 1].v0 > r[j].v0 + 20 || dia(r[j - 1].v0).getUTCMonth() !== dia(r[j].v0).getUTCMonth())
          r[j - 1].v = r[j].v;
      }
    return r;
  }
  // "7 días" es una semana y "15 días", dos: al hablar se cuentan los corridos.
  const enHabiles = (n, sem, mes, contados) => (sem || mes || contados ? Math.ceil(n * (sem ? 5 : mes ? 21 : 1)) : n === 15 ? 10 : n === 30 ? 21 : n % 7 === 0 ? (n / 7) * 5 : n);
  function durs(z, fs = []) {
    const r = [];
    for (const m of z.matchAll(
      new RegExp(
        `\\b(?:(?:unos|unas|como|casi|otros|otras)\\s+)?(?:(un par de)|(?:${NN}\\s*(?:o|a|-|y)\\s*)?${NN}|(media|otra|otro)|(unos|unas|algunos|varios|algunas))\\s+(dias?|semanas?|mes(?:es)?)\\b(?:\\s+(?:habiles|laborables|utiles|calendario|corridos|naturales)|\\s+y\\s+medi[ao]\\b)?(\\s+(?:mas|antes|menos(?!\\s+(?:el|la|los|las|lo|que)\\b)|despues|extras?|adicionales|tarde))?`,
        'g',
      ),
    )) {
      if (fs.some((f) => m.index < f.i + f.l && f.i < m.index + m[0].length)) continue;
      const sem = /^sem/.test(m[6]),
        mes = /^mes/.test(m[6]),
        // "Una semana y media"; "10 días calendario" son unos 7 de trabajo.
        n = m[1] ? 2 : m[4] ? (m[4] === 'media' ? 0.5 : 1) : m[5] ? null : num(m[3]) + (!m[7] && (sem || mes) && /\by medi[ao]\b/.test(m[0]) ? 0.5 : 0),
        corridos = /calendario|corridos|naturales/.test(m[0]);
      r.push({
        n,
        sem,
        k: n == null ? null : corridos && !sem && !mes ? Math.max(1, Math.round((n * 5) / 7)) : enHabiles(n, sem, mes, /habiles|laborables|utiles/.test(m[0])),
        i: m.index,
        l: m[0].length,
        mas: m[7] || (/^otr/.test(m[4] || '') ? ' mas' : '') || (/\+\s*$/.test(z.slice(0, m.index)) ? ' mas' : ''),
      });
    }
    return r;
  }
  const fecha = (z, cerca) => fechas(z, { cerca })[0],
    durac = (z) => durs(z)[0];
  return { fechas, durs, fecha, durac };
}

// Las maneras de decir un día que solo entendían las notas. Con esto se leen
// igual en un campo de fecha, en el título de un evento, en el reporte y en una
// reunión: ahí cada lectura conserva lo suyo ("el lunes", "15/1") y le pide
// el resto a esta. Un día que cae en feriado se deja como se dijo.
const NUMERO_EN_LETRAS = Object.keys(NUM).sort((a, b) => b.length - a.length).join('|');
const DE_OTRA_MANERA = [
  `(?:el\\s+)?(?:primer|segundo|tercer|cuarto|ultimo)\\s+${DL}\\s+(?:de\\s+${ME}|del?\\s+(?:este\\s+)?(?:proximo\\s+|siguiente\\s+)?mes(?:\\s+que\\s+viene)?)`,
  `(?:la\\s+)?(?:primera|segunda|tercera|cuarta|ultima)\\s+semana\\s+de\\s+${ME}`,
  `(?:el\\s+)?ultimo\\s+dia\\s+(?:habil\\s+)?(?:de\\s+${ME}|del?\\s+(?:este\\s+)?mes)`,
  `(?:el\\s+)?${DL}\\s+en\\s+ocho(?!\\s+(?:dias?|semanas?|casos))`,
  `(?:a\\s+)?(?:mediados|mitad|inicios|principios|comienzos)\\s+de\\s+(?:mes|${ME})`,
  `(?:a\\s+)?(?:fines|finales|fin)\\s+de\\s+(?:semana|${ME})`,
  `(?:la\\s+)?quincena(?:\\s+de\\s+${ME})?`,
  `(?:antes|despues)\\s+de\\s+(?:ano nuevo|navidad)`,
  `(?:en|dentro de|de aqui a|de aca a)\\s+${NN}\\s+(?:dia|semana|mes)(?:e?s)?`,
  `(?:el\\s+)?(?:${NUMERO_EN_LETRAS})\\s+de\\s+${ME}`,
].map((x) => `(?:${x})`).join('|');
export const PATRON_DE_OTRA_MANERA = `(?:${DE_OTRA_MANERA})`;

// `texto` llano (sin tildes ni mayúsculas) y `hoy` en ISO. Null si no es una de esas.
export function fechaDeOtraManera(texto, hoy) {
  const { fechas } = crearFechas({ hoy: deIso(hoy), esHabil: (n) => dow(n) % 6 !== 0 });
  const dicha = fechas(texto)[0];
  return dicha ? aIso(dicha.v0) : null;
}
