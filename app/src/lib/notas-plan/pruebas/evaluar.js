// Qué tan bien se leen las notas de la vida real. Compara lo que lee la app con
// lo que entendería una persona del equipo, nota por nota, y lo resume en
// dimensiones: si se da cuenta, qué actividad es, qué pasó, cuándo, quién, si
// inventa algo y en qué proyecto.
//
// Lo que se espera de cada nota (`e`) usa las claves de planes-de-evaluacion.js:
//   { q: 'fecha', a: 'campo', d: 5 }              se corre cinco días hábiles
//   { q: 'encargo', r: 'Samuel', v: '2027-01-04', k: 'tabla' }
// `o` guarda otras lecturas igual de válidas.
import { aIso, crearCalendario, deIso } from '../dias.js';
import { nor } from '../palabras.js';
import { crearTaller, leerNota, loLeido } from '../nota.js';
import { calendarioDe } from '../desde-datos.js';
import { carteraDePrueba, HOY } from './planes-de-evaluacion.js';

const hoy = deIso(HOY);
const YO = 'carla';
const lista = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
const nombre = (x) => nor(String(x ?? '')).trim();
// Una duda no mueve el plan, se diga con días o sin ellos.
const familia = (q) => (q === 'quiza' ? 'riesgo' : q);
// Lo que cambia el cronograma: leerlo mal es el error que importa.
const MUEVE = new Set(['fecha', 'inicio', 'hecho', 'responsable', 'abierta', 'siguen']);
const CON_ACTIVIDAD = new Set(['fecha', 'inicio', 'hecho', 'riesgo', 'quiza', 'abierta', 'responsable']);
const CON_DIA = new Set(['fecha', 'inicio', 'encargo', 'espera']);
const CON_PERSONA = new Set(['encargo', 'espera', 'responsable']);

export function crearEvaluador(data = carteraDePrueba()) {
  const taller = crearTaller(data, { hoy, yoId: 'r-carla' });
  const { mas } = crearCalendario(calendarioDe(data));
  const clave = (id) => String(id ?? '').replace(/^(?:espera:|insumo:|macro:|micro:)+/, '');

  // Una lectura de la app, dicha como la espera la prueba.
  function dicha(x) {
    const { op, pid: p } = x;
    const { base } = taller.de(p);
    const t = base.t.find((y) => y.id === op.t);
    const a = op.t ? clave(op.t).slice(p.length + 1) : null;
    const v = Number.isFinite(op.v) ? op.v : null;
    switch (op.o) {
      case 'mover': return { q: 'fecha', p, a, v: mas(t.b, op.k) };
      case 'fin': return v === t.b ? null : { q: 'fecha', p, a, v };
      case 'ini': return v === t.a ? null : { q: 'inicio', p, a, v };
      case 'hecho': return { q: 'hecho', p, a, v };
      case 'riesgo': case 'quiza': case 'abierta': return { q: op.o, p, a, v };
      case 'resp': return { q: 'responsable', p, a, r: lista(op.r) };
      case 'pend': return { q: 'encargo', p, r: lista(op.r), v, k: op.q };
      case 'espera': return { q: 'espera', p, r: lista(op.de), v, k: op.q };
      case 'dec': return { q: 'decision', p, k: op.q };
      case 'siguen': return { q: 'siguen', p, v: op.v };
      case 'llego': return { q: 'llego', p, i: clave(op.id) };
      case 'hechop': case 'cambia': case 'sigue': {
        const pendiente = base.p.find((y) => y.id === op.id);
        if (pendiente) return op.o === 'sigue' ? null : { q: op.o === 'hechop' ? 'hecho' : 'fecha', p, a: clave(op.id).slice(p.length + 1), v };
        const espera = base.e.find((y) => y.id === op.id);
        return espera && op.o === 'cambia' ? { q: 'espera', p, r: [espera.de], v, k: espera.n } : null;
      }
      default: return null;
    }
  }

  function esperada(x, p0) {
    const p = x.p ?? p0;
    const { base } = taller.de(p);
    const as = lista(x.a);
    const t = as.length ? base.t.find((y) => clave(y.id) === `${p}.${as[0]}`) ?? null : null;
    let v = null;
    if (x.q !== 'siguen') {
      if (x.v) v = deIso(x.v);
      else if (x.d != null && t) v = mas(x.q === 'inicio' ? t.a : t.b, x.d);
    }
    // Con dos actividades posibles, los mismos días dan una fecha para cada una.
    const vs = x.d != null && !x.v ? new Map(as.map((a) => [a, base.t.find((y) => clave(y.id) === `${p}.${a}`)]).filter(([, y]) => y).map(([a, y]) => [a, mas(x.q === 'inicio' ? y.a : y.b, x.d)])) : null;
    return { ...x, p, as, v: x.q === 'siguen' ? x.v : v, vs };
  }

  const mismaPersona = (x, y) => {
    const a = lista(x.r).map(nombre).filter(Boolean);
    const b = lista(y.r).map(nombre).filter(Boolean);
    if (!a.length) return !b.length || (x.q === 'encargo' && b.join() === YO) || x.q === 'espera';
    if (!b.length) return x.q === 'encargo' && a.join() === YO;
    return a.every((n) => b.some((m) => m.startsWith(n) || n.startsWith(m)));
  };
  const mismaCosa = (x, y) => !x.k || nor(y.k ?? '').includes(nor(x.k).slice(0, Math.max(4, Math.min(6, x.k.length - 1))));
  const mismoDia = (x, y) => {
    if (x.q === 'hecho') return x.v == null || y.v == null || x.v === y.v;
    const v = x.vs?.get(y.a) ?? x.v;
    return v == null ? !CON_DIA.has(x.q) || y.v == null : v === y.v;
  };

  function comparar(x, y) {
    const tipo = familia(x.q) === familia(y.q);
    const actividad = x.as.length ? x.as.includes(y.a) : null;
    const proyecto = x.p === y.p;
    if (!tipo && !(actividad && proyecto)) return null;
    const cosa = tipo && ['encargo', 'espera', 'decision'].includes(x.q) ? mismaCosa(x, y) : null;
    const cuando = !tipo ? null : x.q === 'siguen' ? (x.v === 'igual') === (y.v === 'igual') : CON_DIA.has(x.q) || (x.q === 'hecho' && x.v != null) ? mismoDia(x, y) : null;
    const quien = tipo && CON_PERSONA.has(x.q) ? mismaPersona(x, y) : null;
    const llego = tipo && x.q === 'llego' ? y.i === x.i || y.i === `${x.p}.${x.i}` : true;
    const puntos = (tipo ? 4 : 0) + (actividad ? 4 : 0) + (proyecto ? 3 : 0) + (cosa ? 2 : 0) + (cuando ? 2 : 0) + (quien ? 1 : 0);
    return { tipo: tipo && llego, actividad, proyecto, cosa, cuando, quien, puntos, bien: tipo && llego && proyecto && actividad !== false && cosa !== false && cuando !== false && quien !== false };
  }

  function conEsta(nota, esperado, leido) {
    const xs = esperado.map((x) => esperada(x, nota.p));
    const pares = xs.flatMap((x, i) => leido.map((y, j) => ({ i, j, c: comparar(x, y) }))).filter((q) => q.c).sort((a, b) => b.c.puntos - a.c.puntos);
    const deX = new Map();
    const deY = new Map();
    for (const q of pares) if (!deX.has(q.i) && !deY.has(q.j)) { deX.set(q.i, q); deY.set(q.j, q); }
    const items = xs.map((x, i) => ({ x, y: deX.has(i) ? leido[deX.get(i).j] : null, c: deX.get(i)?.c ?? null }));
    // Una decisión de más solo queda anotada: no cambia nada.
    const demas = leido.filter((y, j) => !deY.has(j) && y.q !== 'decision');
    const falta = items.filter((q) => !q.c);
    const mal = items.filter((q) => q.c && !q.c.bien);
    const muevenMal = [...demas.filter((y) => MUEVE.has(y.q)), ...mal.filter((q) => MUEVE.has(q.y.q)).map((q) => q.y)];
    return { items, demas, falta, mal, muevenMal, bien: !demas.length && !falta.length && !mal.length };
  }

  return {
    taller,
    dicha,
    // Lo que entiende, también lo que pregunta antes de mover el plan.
    leer: (nota) => leerNota(taller, nota.t, { base: nota.p }).lecturas.map((x) => dicha({ ...x, op: loLeido(x) })).filter(Boolean),
    // Lo que cambiaría sin preguntar, y las preguntas con sus opciones.
    sinPreguntar: (nota) => leerNota(taller, nota.t, { base: nota.p }).lecturas.map(dicha).filter(Boolean),
    preguntas: (nota) => leerNota(taller, nota.t, { base: nota.p }).lecturas.filter((x) => x.op.o === 'duda').map((x) => x.opciones.map((op) => dicha({ ...x, op }))),
    // Lo que respondió otro lector, dicho igual que lo esperado.
    deRespuesta: (nota, e) => e.map((x) => { const y = esperada(x, nota.p); return { ...y, a: y.as[0] ?? null, k: x.k ?? null }; }).filter((y) => {
      const t = y.a && taller.de(y.p)?.base.t.find((z) => clave(z.id) === `${y.p}.${y.a}`);
      return !(t && ((y.q === 'fecha' && y.v === t.b) || (y.q === 'inicio' && y.v === t.a)));
    }),
    evaluar(nota, dado = null) {
      const leido = dado ?? this.leer(nota);
      const directo = dado ?? this.sinPreguntar(nota);
      const juzgar = (e) => {
        const r = conEsta(nota, e, leido);
        return { ...r, nota, leido, sinPreguntar: conEsta(nota, e, directo).muevenMal, costo: r.muevenMal.length * 100 + r.demas.length * 10 + r.mal.length * 5 + r.falta.length * 4 };
      };
      return [nota.e, ...(nota.o ?? [])].map(juzgar).reduce((a, b) => (b.costo < a.costo ? b : a));
    },
  };
}

const parte = (bien, total) => ({ bien, total, por: total ? Math.round((bien / total) * 1000) / 10 : null });
const contar = (xs, f) => { const de = xs.map(f).filter((x) => x != null); return parte(de.filter(Boolean).length, de.length); };

// Las dimensiones se miden sobre lo que la app notó; lo que no notó cuenta en
// "se da cuenta".
export function resumir(resultados) {
  const items = resultados.flatMap((r) => r.items);
  const notados = items.filter((q) => q.c);
  return {
    notas: resultados.length,
    enteras: contar(resultados, (r) => r.bien),
    // El plan quedaría con algo que la nota no dijo, sin haberlo preguntado.
    muevenMal: contar(resultados, (r) => r.sinPreguntar.length > 0),
    // Lo mismo, si se confirmara todo lo que propone sin mirarlo.
    proponenMal: contar(resultados, (r) => r.muevenMal.length > 0),
    nota: contar(resultados, (r) => !r.bien && !r.muevenMal.length),
    dimensiones: {
      detecta: contar(items, (q) => Boolean(q.c)),
      actividad: contar(notados, (q) => q.c.actividad),
      tipo: contar(notados, (q) => q.c.tipo && q.c.cosa !== false),
      cuando: contar(notados, (q) => q.c.cuando),
      quien: contar(notados, (q) => q.c.quien),
      proyecto: contar(items.filter((q) => resultados.some((r) => r.items.includes(q) && q.x.p !== r.nota.p)), (q) => Boolean(q.c?.proyecto)),
      noInventa: contar(resultados, (r) => !r.demas.length),
    },
  };
}

export const agrupar = (resultados, clave) => {
  const grupos = new Map();
  for (const r of resultados) { const k = clave(r.nota); grupos.set(k, [...(grupos.get(k) ?? []), r]); }
  return new Map([...grupos].map(([k, rs]) => [k, resumir(rs)]));
};

// La mitad que se usa para corregir y la que solo se mide.
export const esReserva = (nota) => [...nota.t].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7) % 2 === 1;
export { aIso, CON_ACTIVIDAD };
