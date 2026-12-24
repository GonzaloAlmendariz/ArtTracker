// Lee una nota y dice qué cambia en el plan. Son reglas, sin IA ni red: corta
// el texto en ideas y de cada una saca un cambio ("Rosa necesita 2 días más
// para la codificación" mueve la codificación dos días).
//
// crearLector({ hoy, esHabil, equipo, yo }) devuelve leer(plan, texto), que da
// los cambios, y piezas(plan, texto), que da las personas, actividades y fechas
// nombradas. `equipo` son las personas y `yo`, quién escribe.
import { formas, GR, VB } from './verbos.js';
import { art, con, literal, llano, may, nor } from './palabras.js';
import { crearBuscador, palabrasDeActividades } from './actividades.js';
import { crearCalendario, dia, pasoDesde, pasoHasta } from './dias.js';
import { crearPersonas, nombresSueltos } from './personas.js';
import { conLoDeLaReunion } from './en-reunion.js';
import { comoSeDice, SE_CORRIGE } from './habla.js';
import { crearFechas, DL, DS, ME, NN, num, mesN, ds } from './fechas-dichas.js';

const TIEMPO =
  /^(?:hoy|manana|ayer|dias?|semanas?|proxima|proximo|lunes|martes|miercoles|jueves|viernes|sabado|enero|febrero|marzo|abril|diciembre|nuevo|navidad)$/;
const pal = (t) => (nor(t).match(/[a-zñ]{4,}/g) || []).filter((w) => !VACIA.has(w));
const VACIA = new Set(
  'para sobre desde hasta esta este esto estos estas todo toda todos todas como pero porque cuando donde entre tambien todavia luego ahora antes despues mismo misma nuevo nueva otra otro otros otras sigue seguimos esperando espera falta faltan pendiente nada ella ellos algo cada segun parte cosas tema lado favor recien aun'.split(
    ' ',
  ),
);
const raiz = (w) =>
  w
    .replace(/(?:ciones|cion)$/, 'c')
    .replace(/(?:es|s)$/, '')
    .replace(/[aeo]$/, '')
    .slice(0, 7);
const comun = (a, b) => {
  const B = new Set(
    pal(b)
      .filter((w, i, l) => l.length === 1 || !formas(w).some((x) => x.t === 'i'))
      .map(raiz),
  );
  return pal(a).filter((w) => B.has(raiz(w))).length;
};
const PREP = /(?:^|\s)(?:a|de|con|para|por|en|sobre|ante|sin|segun|del|al)\s+(?:la\s+|el\s+)?$/;
const CONEC =
  /\s*(?:,\s*|\s)(?:pero|porque|aunque|asi que|por lo que|entonces|ya que|debido a que|mientras(?: que)?|ademas|por eso|sino)\s+|\s*,\s*(?:y\s+|e\s+|o\s+)?|\s+y\s+|\s+e\s+(?=i)|\s*[-–(]\s+|\s*:\s+/g;
// Con estos verbos la fecha es de la actividad; "yo la reviso el 4" es otra cosa.
const MUEVE_ACTIVIDAD = new Set([...GR.fin, ...GR.ini, ...GR.mas, ...GR.menos, ...GR.mov, ...GR.nec, 'hacer', 'armar', 'preparar', 'elaborar', 'realizar', 'redactar', 'tener', 'sacar', 'presentar', 'estar', 'enviar', 'mandar', 'llegar', 'poder', 'deber']);
// "El informe de resultados" sí es el informe del plan.
const DEL_INFORME = new Set(['resultados', 'analisis', 'cierre', 'cliente', 'estudio', 'proyecto', 'encuesta', 'hallazgos', 'investigacion', 'consultoria', 'evaluacion', 'manera', 'forma', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', ...'enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre'.split(' ')].map(raiz));
const DUDA =
  /\bpuede ser (?:el|para|que|a)\b|\b(?:esta|estan) viendo\b.*\bsi\b|\bno es (?:nada )?(?:seguro|oficial)\b|\b(?:quizas?|tal vez|talvez|a lo mejor|puede que|puede ser que|creo que|parece que|cree que|creen que|calculo que|calcula que|calculan que|probablemente|posiblemente|seguramente|capaz|de repente|ojala|podrian?|podriamos|por ahi|mas o menos|aproximadamente|aprox)\b|\b(?:como|calculo) (?:para|por) el\b|\bse pueden?\b|\best(?:oy|amos) viendo\b|\bpor (?:confirmar|definir)\b|\bsi se puede\b|\bsi (?:todo|nada)\b|\btentativ[oa](?:mente)?\b|\b(?:esta(?:mos|n)?|estoy|seguimos)\s+(?:evaluando|pensando|considerando|analizando|conversando)\b|\b(?:queremos|quisieramos|quiere|quieren|quisiera|quisieran|nos\s+gustaria|le\s+gustaria)\s+(?:que|adelantar|atrasar|mover|pasar|correr|cambiar|postergar|terminar|cerrar|acabar|empezar)\b/;

// El paso del plan que nombra cada verbo.
const PASO_DE = { revisar: 'revision', validar: 'validacion', enviar: 'envio', mandar: 'envio', presentar: 'presentacion' };
const aEq0 = (t) => /^aviso\s+a\s+[a-zñ]+/.test(t);
const lovDe = (t) => /\b(?:lo|la|los|las)\s+[a-zñ]+/.test(t);
// "Tenemos 230 de 400 encuestas", "llegó una parte": todavía falta.
const UNA_PARTE = /^\s+(?:(?:solo|apenas|recien|ya|como|unas?|unos)\s+)*(?:(?!100\s*%)\d+\b|(?:una\s+)?parte\b|(?:la\s+)?mitad\b|alg[uo]n[oa]s\b)/;
const AGREGAR_ACTIVIDAD = /^(?:agregar|a[nñ]adir|crear|sumar|incluir|registrar)\s+(?:(?:una?|la|otra)\s+)?(?:nueva\s+)?(?:micro|macro|actividad|tarea)(?:\s*:\s*|\s+(?:de\s+(?!(?:el|la|los|las)\s)|llamada\s+|que\s+se\s+llame\s+)?)(?!(?:para|a|al|en|el|del|con)\s)(?=["“]?\p{L}{3})/iu;
const NO_ENCARGO = /^(?:Estar|Soltar|Ver (?:just|la de|el de)|Preguntar si|Pedir seguro)(?=\s|$|[a-z])|^(?:Agregar|A[nñ]adir|Crear|Sumar|Incluir|Registrar)\s+(?:una?|la|otra)\s+(?:nueva\s+)?(?:micro|macro|actividad|tarea)[\s:]*$/;
// Lo que se acuerda sin decir "acordamos": "se acepta 5% de error", "va sin anexos".
const ACUERDO =
  /^\s*[-*•]?\s*sin\s+(?!fechas?|novedad|cambios?|respuesta|noticias|problemas?|riesgo|mover|falta|embargo|duda|confirmar|responder)[a-zñ]{4,}|\bse\s+(?:acepta|elimina|excluye|incluye|usa|aplica|encuesta|entrevista|permite|descarta|descarto|quita|omite)n?\b|\bvan?\s+(?:sin\s+[a-zñ]{4,}|presencial|virtual|telefonic|en\s+(?:linea|papel|tablet|word|excel)|por\s+(?:telefono|correo|whatsapp))|[,\s](?:decidido|acordado)\s*[.!]?\s*$|\b(?:lo|la|los|las)\s+(?:eliminamos|excluimos|sacamos|quitamos|incluimos|recodificamos)\b|\bacept(?:o|aron)\s+que\b/;
const TITULO_ACUERDOS = /^\s*[-*•]*\s*(?:acuerdos?|decision(?:es)?|acordado)(?:\s+(?:con|de)\s+[a-zñ ]{2,30})?\s*:?\s*$/;

// Un renglón con el nombre del proyecto cambia de proyecto, como en el
// reporte del día: "Encuesta 2026:" y debajo lo que pasó. Con `aparte` (el
// reporte), "Adicionales:" y sus parecidos cierran el proyecto: hay que decir de
// cuál es lo que sigue.
const APARTE = /^(?:adicionales|otros|otros temas|otras cosas|varios|aparte|generales?)$/;
export const esAparte = (linea) => APARTE.test(nor(linea).replace(/^[\s\-*•#]+|[\s:]+$/g, ''));
export function tramos(texto, base, proyectos, { aparte = false } = {}) {
  const r = [];
  let pid = base;
  let i = 0;
  for (const l of texto.split(/(?<=\n)/)) {
    const m = l.match(/^[ \t]*(?:[-*•#]+[ \t]+)?([^\s:][^:\n]{0,80}?)[ \t]*(:|\n|$)/);
    const otro = m && proyectos.find((p) => p.alias.includes(nor(m[1])) || p.apodos?.includes(nor(m[1])));
    // La última línea sin dos puntos puede estar a medio escribir.
    if (otro && (m[2] || r.length)) {
      pid = otro.id;
      const largo = m[0].length - (m[2] === '\n' ? 1 : 0);
      r.push({ pid, i, t: l.slice(0, largo), cab: [i + l.indexOf(m[1]), m[1].length] });
      if (l.length > largo) r.push({ pid, i: i + largo, t: l.slice(largo) });
    } else {
      if (aparte && m && (m[2] || r.length) && APARTE.test(nor(m[1]))) pid = null;
      r.push({ pid, i, t: l });
    }
    i += l.length;
  }
  return r;
}

export function crearLector({ hoy, esHabil, equipo, yo = null }) {
  const { mas, sig, ant } = crearCalendario(esHabil);
  const { fechas, durs } = crearFechas({ hoy, esHabil });
  const buscar = crearBuscador();
  const vocabulario = new WeakMap();
  const gentes = crearPersonas({ equipo, yo });
  const nombresEquipo = equipo.map((x) => (typeof x === 'string' ? x : x.n));
  const quienes = (p) => [...nombresEquipo, ...p.fuera];
  // Cómo aparece cada quien en el texto llano: con nombre o con apellido.
  const deQuienes = (p) => [...equipo.flatMap((x) => (typeof x === 'string' ? nor(x) : x.como)), ...p.fuera.map(nor)];
  // Hacia dónde se corrige lo mal tecleado: la gente y las actividades del plan.
  const propios = (p) => {
    if (!vocabulario.has(p.t)) {
      vocabulario.set(p.t, {
        nombres: quienes(p)
          .flatMap((n) => nor(n).split(/[^a-zñ]+/))
          .filter((w) => w.length > 4),
        claves: palabrasDeActividades(p.t),
      });
    }
    return vocabulario.get(p.t);
  };
  // "El borrador de la estructura…, el de las tablas": el segundo también es un borrador.
  const elDe = (a, antes, s) => {
    const paso = /\b(?:el|la|los|las)\s+del?\s+(?:(?:el|la|los|las)\s+)?$/.test(antes) && [...antes.matchAll(/\b(borrador|revision|envio|avance|entrega final)(?:es|s)?\b/g)].at(-1)?.[1];
    const dicho = a.dicho ?? '';
    const suyo = paso && s.t.filter((x) => x.madre === (a.t.madre ?? a.t.id) && nor(x.n).startsWith(paso)).sort((x, y) => comun(y.n, dicho) - comun(x.n, dicho))[0];
    return suyo ? { ...a, t: suyo } : a;
  };
  // "Fui al campo", "Bruno se queda en campo hasta el viernes": ahí el campo es
  // el lugar donde está alguien, no la actividad.
  const comoLugar = (z, a) =>
    z.slice(a.i, a.i + a.l) === 'campo' &&
    (/\b(?:fui|fue|fuimos|fueron|voy|va|vamos|van|ire|ira|iremos|iran|ir|volvi|volvio|volvimos|volver|regrese|regreso|regresamos|regresar|visite|visito|visita|visitas)\s+(?:(?:hoy|ayer|manana|temprano|otra vez|de visita)\s+)?(?:al?|del?)\s+$/.test(z.slice(0, a.i)) ||
      /(?:^|[.,;]\s*|\b(?:que|y)\s+)(?!(?:el|la|los|las|todo|equipo)\b)[a-zñ]+\s+(?:se\s+queda|se\s+quedo|estara|estuvo|va\s+a\s+estar)\s+en\s+$/.test(z.slice(0, a.i)));
  // "Rosa llamó": es ella, no el "Envío a Rosa" del plan.
  const comoPersona = (z, a, s) => s.fuera?.some((n) => nor(n) === z.slice(a.i, a.i + a.l)) && !/\b(?:de|del|a|al|para)\s+(?:la\s+|el\s+)?$/.test(z.slice(0, a.i)) && !/^\s*(?:[:,–-]\s*)?(?:el\s+)?(?:\d|lunes|martes|miercoles|jueves|viernes)/.test(z.slice(a.i + a.l));
  // "Ya tiene mis comentarios": los de quien escribe, no los que da el cliente.
  const deMi = (z, a) => /^(?:comentarios|observaciones)\b/.test(z.slice(a.i)) && /\b(?:mis|nuestr[oa]s)\s+$/.test(z.slice(0, a.i));
  const acts = (z, s, tema) => buscar(z, s.t, hoy, tema).filter((a) => !comoLugar(z, a) && !comoPersona(z, a, s) && !deMi(z, a));
  const verbos = (z) =>
    [...z.matchAll(/(?<!\d)[a-zñ]+/g)]
      .map((m) => ({ w: m[0], i: m.index, l: m[0].length, f: formas(m[0]) }))
      .filter(
        (q) =>
          q.f.length &&
          !(
            q.f[0].n &&
            !/(?:^|\s)(?:me|te|se|nos)\s+(?:lo|la|los|las)\s+$/.test(z.slice(0, q.i)) &&
            /(?:^|\s)(?:la|el|los|las|una?|su|sus|de|del|al|esta|esa|cada|sin|con|por|segunda|primera|nueva)\s+$/.test(
              z.slice(0, q.i),
            )
          ),
      )
      .filter(
        (q) =>
          !/(?:^|\s)(?:el|un|del|al|primer|de|con|sin|por|para|en|sobre|entre)\s+$/.test(z.slice(0, q.i)) ||
          q.f.some((x) => x.t === 'i'),
      )
      .filter(
        (q) =>
          !(
            /^(?:trabajo|acuerdo|inicio|cambio|uso|paso|retiro|termino|proceso|cargo|diseño|cierre|avance)$/.test(
              q.w,
            ) &&
            !/(?:^|\s)(?:yo|ya|hoy|manana|lo|la|los|las|le|les|me|no)\s+$/.test(z.slice(0, q.i)) &&
            !/^\s+(?:el|la|los|las|un|una|a|en|con|lo)\s/.test(z.slice(q.i + q.l)) &&
            // "El campo termino ayer", sin tilde: con cuándo fue, es el verbo.
            !(q.w === 'termino' && /^\s+(?:ayer|anoche|anteayer|antes\s+de\s+ayer|hoy|hace|esta\s+(?:manana|tarde|noche|semana))\b/.test(z.slice(q.i + q.l)))
          ),
      )
      .filter(
        (q) =>
          !/(?:^|\s)(?:una|un|esta|esa|su|cada)\s+$/.test(z.slice(0, q.i)) ||
          (q.f.every((x) => /[psaf]/.test(x.t)) && !/a$/.test(q.w)),
      )
      // "la base limpia para el lunes": ahí "limpia" describe la base, no es otra acción.
      .filter(
        (q) =>
          !(
            /^(?:limpi|complet|activ|cort|junt|list|suelt)as?$/.test(q.w) &&
            /(?:^|\s)(?:la|las|una|unas|su|sus|esta|estas|esa|esas|de|con)\s+[a-zñ]+\s+$/.test(z.slice(0, q.i)) &&
            !/^\s+(?:el|la|los|las|un|una|unos|unas|su|sus)\s/.test(z.slice(q.i + q.l))
          ),
      );
  const conjug = (q) => q.f.some((x) => /^[pfasxy]/.test(x.t));

  // Personas, actividades y fechas: se reconocen aunque la frase no esté completa
  // El plan con la gente que esta nota nombra por primera vez.
  function conGente(p, texto) {
    const conocidas = new Set(
      [...quienes(p), p.n, p.c, ...p.t.map((t) => t.n)].flatMap((n) => nor(String(n ?? '')).split(/[^a-zñ]+/)),
    );
    const nuevas = nombresSueltos(texto, conocidas);
    return nuevas.length ? { ...p, fuera: [...p.fuera, ...nuevas] } : p;
  }
  function piezas(p0, t, s = p0, o = 0) {
    const p = conGente(p0, t);
    const { z, m } = comoSeDice(llano(t, propios(p)), t, deQuienes(p)),
      r = [],
      libre = (i, l) => !r.some((x) => i < x.i + x.l && x.i < i + l),
      pon = (i, l, k, v, mas) => {
        if (l > 0 && libre(i, l)) r.push({ i, k, v, ...mas, l, o: o + m[i], fin: o + m[i + l - 1] + 1 });
      };
    const enPlan = acts(z, s);
    const gente = gentes(p, z).filter((q) => !q.yo);
    // "Los comentarios de la DAC" es un paso del plan, aunque nombre a la DAC.
    for (const q of enPlan) if (gente.some((g) => g.i > q.i && g.i + g.l <= q.i + q.l)) pon(q.i, q.l, 'act', q.t.id);
    for (const q of gente) pon(q.i, q.l, 'per', q.n);
    for (const q of enPlan) pon(q.i, q.l, 'act', q.t.id);
    const fs = fechas(z);
    for (const q of fs) if (!q.nula) pon(q.i, q.l, 'fec', q.v, { f: q });
    for (const q of durs(z, fs)) pon(q.i, q.l, 'dur', q);
    for (const x of r) x.l = x.fin - x.o;
    return r;
  }

  // Corta el texto en ideas: por puntuación y, si no la hay, donde empieza otro verbo con su sujeto
  function ideas(p, z, s) {
    const r = [];
    for (const m of z.matchAll(
      /(?:[^.;!?\n]|\.(?=[\dº°])|(?<=\b(?:ene|feb|abr|ago|sep|set|oct|nov|dic|lun|vie))\.(?=\s+[a-z0-9]))+[.;!?]*|\n/g,
    )) {
      const a0 = m.index,
        f = m[0];
      if (!f.trim()) {
        r.push({ nl: f.includes('\n'), a: a0, b: a0 + f.length });
        continue;
      }
      const vs = [
          ...verbos(f)
            .filter(conjug)
            // "El trabajo de campo": ahí no es el verbo.
            .filter((v) => !(/\b(?:el|del|al|un|este|su)\s+$/.test(f.slice(0, v.i)) && /^\s+de\b/.test(f.slice(v.i + v.l))))
            .filter((v) => !acts(f, s).some((a) => v.i >= a.i && v.i < a.i + a.l)),
          ...[...f.matchAll(/(?<=,\s*)(?:(?:aun|todavia)\s+)?(?:nada|sin respuesta)\b/g)].map((m) => ({
            w: m[0],
            i: m.index,
            l: m[0].length,
            f: [{ v: 'haber', t: 'd' }],
          })),
          ...[...f.matchAll(/(?<!\b(?:la|una|su|esa|quedo|quedaron|esta|estan|casi|no|aun)\s+)\blist[oa]s?\b(?!\s+de\b)/g)].map(
            (m) => ({ w: m[0], i: m.index, l: m[0].length, f: [{ v: 'terminar', t: 'd' }] }),
          ),
        ].sort((a, b) => a.i - b.i),
        ac = acts(f, s),
        ge = gentes(p, f),
        cs = [...f.matchAll(CONEC)]
          .map((c) => ({ i: c.index, l: c[0].length, t: c[0].trim() }))
          .filter(
            (c) =>
              !(
                /^(y|e)$/.test(c.t) &&
                ge.some((g) => Math.abs(g.i + g.l - c.i) < 2) &&
                ge.some((g) => Math.abs(g.i - c.i - c.l) < 2)
              ) &&
              // "Informe y envío a la oficina" es el nombre de una sola actividad.
              !ac.some((a) => c.i > a.i && c.i + c.l < a.i + a.l),
          );
      const cortes = new Set();
      let u = null;
      for (const v of vs) {
        if (!u) {
          u = v;
          continue;
        }
        const entre = f.slice(u.i + u.l, v.i),
          entreellos = cs.filter((c) => c.i >= u.i + u.l && c.i + c.l <= v.i),
          // "…, porque el 11 y el 12 los colegios": se corta en "porque".
          // "…, por lo que la propuesta y el informe terminan antes": esa "y" une dos actividades.
          une = (c) => /^(?:y|e|,)?$/.test(c.t) && /(?:n|mos)$/.test(v.w) && ac.some((a) => Math.abs(a.i + a.l - c.i) < 2) && ac.some((a) => a.i >= c.i + c.l && a.i - c.i - c.l < 5 && a.i < v.i),
          c = entreellos.find((c) => /porque|ya que|debido/.test(c.t)) ?? (une(entreellos.at(-1) ?? { t: '-' }) ? entreellos.filter((c) => /[a-z]{3}/.test(c.t)).at(-1) : null) ?? entreellos.at(-1);
        if (c) cortes.add(c.i + (/^,?$/.test(c.t) || c.t === '-' ? c.l : f.slice(c.i).match(/^[\s,]*/)[0].length));
        else if (
          (!/\b(?:que|si|como|quien|cuando|donde|en|a)\s+(?:[a-zñ]+\s+){0,5}$/.test(entre) &&
            !/^\s*$/.test(entre) &&
            !GR.quieto.has(v.f[0].v)) ||
          (GR.quieto.has(v.f[0].v) &&
            /falt|necesit/.test(v.w) &&
            !/\bque\s+(?:nos\s+|le\s+)?$/.test(entre) &&
            entre.trim().length > 3)
        ) {
          const cl = entre.match(
              /(?:\s+(?:ya|no|lo|la|los|las|se|me|nos|le|les|hoy|recien|tambien|todavia|aun))*\s*$/,
            )[0].length,
            h = v.i - cl;
          let k = h;
          const g = ge.filter((g) => g.i + g.l <= v.i && g.i + g.l >= h - 1 && g.i > u.i).at(-1),
            t = ac.filter((t) => t.i + t.l <= v.i && t.i + t.l >= h - 1 && t.i > u.i).at(-1);
          for (const n of v.f.some((x) => /[xy]/.test(x.t)) && !v.f.some((x) => /[pf]/.test(x.t)) ? [] : [g, t])
            if (n && !PREP.test(f.slice(0, n.i))) {
              const ar = f.slice(0, n.i).match(/\b(?:el|la|los|las)\s+$/);
              const j = n.i - (ar ? ar[0].length : 0);
              if (!PREP.test(f.slice(0, j))) k = Math.min(k, j);
            }
          while (f[k] === ' ') k++;
          if (k > u.i + u.l) cortes.add(k);
        }
        u = v;
      }
      // "y los gráficos el 29": otra actividad con su fecha, sin repetir el verbo
      for (const c of cs) {
        const sg = cs.find((q) => q.i > c.i)?.i ?? f.length,
          t = f.slice(c.i + c.l, sg),
          an = f.slice(0, c.i);
        if (/^,?$/.test(c.t) && acts(an, s).length && acts(t, s)[0]?.i < 5 && /\b(?:terminad|cerrad|enviad|entregad|aprobad|list)[oa]s?\s*$/.test(an)) cortes.add(c.i + c.l);
        if (vs.some((v) => v.i >= c.i && v.i < sg)) continue;
        // "…, entonces la limpieza y el informe también": sin verbo propio.
        if (
          /\b(?:tambien|igual|lo mismo)\s*[.!]?\s*$/.test(f) &&
          !vs.some((v) => v.i >= c.i) &&
          vs.some((v) => v.i < c.i && v.i >= (cs.filter((q) => q.i < c.i).at(-1)?.i ?? 0)) &&
          acts(t, s).length
        ) {
          cortes.add(c.i + c.l);
          continue;
        }
        const A = acts(t, s).length,
          B = acts(an, s).length,
          // "Se atrasan la limpieza y la codificación 3 días": un solo verbo para las dos.
          deLasDos = /^(?:y|e|,)?$/.test(c.t) && vs.some((v) => v.i < c.i && /n$/.test(v.w) && !acts(f.slice(0, v.i), s).length) &&
            !fechas(an).length && !durs(an).length && acts(t, s)[0]?.i < 5;
        if (
          !deLasDos &&
          A &&
          B &&
          (fechas(t).length || durs(t).length || gentes(p, t).some((g) => g.eq && !PREP.test(t.slice(0, g.i))))
        )
          cortes.add(c.i + c.l);
      }
      {
        const c = f.match(
          /^\s*(?:[-*•]\s*)?(?:hable con\s+)?(?:[a-zñ]+(?:\s+[a-zñ]+)?\s+)??(?:y\s+)?(?:(?:ya|me|nos|hoy)\s+)*(?:avisa|dice|cuenta|comenta|informa|indica|señala|menciona)n?\s+que\s+/,
        );
        if (c && acts(f.slice(c[0].length), s)[0]?.i < 5 && gentes(p, c[0]).length) cortes.add(c[0].length);
      }
      for (const c of cs)
        if (/^(?:y|,|e)?$/.test(c.t)) {
          const t = f.slice(c.i + c.l),
            g = gentes(p, t)[0];
          if (
            g?.eq &&
            !g.i &&
            /^\s+(?:el|la|los|las)\s+[a-zñ]{4,}/.test(t.slice(g.l)) &&
            !vs.some((v) => v.i > c.i && v.i < c.i + c.l + g.l + 18) &&
            gentes(p, f.slice(0, c.i)).some((g) => g.eq)
          )
            cortes.add(c.i + c.l);
          const h = acts(t, s)[0];
          if (
            h &&
            /^\s*(?:el|la|los|las)?\s*$/.test(t.slice(0, h.i)) &&
            /^\s+(?:lo|la|los|las)\s+[a-zñ]+/.test(t.slice(h.i + h.l)) &&
            acts(f.slice(0, c.i), s).length
          )
            cortes.add(c.i + c.l);
        }
      // "Agregar un resumen, lo ve Andrés para el lunes"
      for (const c of cs) {
        const k = /^(?:y|,)?$/.test(c.t) && f.slice(c.i + c.l).match(/^(?:lo|la|los|las)\s+([a-zñ]+)\s+/);
        if (k && formas(k[1]).some((x) => /[pf]/.test(x.t)) && gentes(p, f.slice(c.i + c.l + k[0].length))[0]?.i === 0) cortes.add(c.i + c.l);
      }
      for (const m of f.matchAll(/:\s+(?=(?:confirmar|[a-zñ]+(?:ar|er|ir)|faltan?|pendientes?)\b)/g)) {
        const h = f.slice(0, m.index),
          w = f.slice(m.index + m[0].length).match(/^[a-zñ]+/)[0];
        if (
          /^(?:falta|pendiente)/.test(w)
            ? h.trim().length > 2 && !gentes(p, h).some((g) => !g.i)
            : !verbos(h).some(conjug) &&
              !gentes(p, h).some((g) => g.eq) &&
              !/^\s*[-*•]?\s*(?:decision(?:es)?|acuerdos?|pendientes?|tareas?)\s*$/.test(h) &&
              formas(w).some((x) => x.t === 'i') &&
              /\s/.test(f.slice(m.index + m[0].length).trim())
        )
          cortes.add(m.index + m[0].length);
      }
      // "…, Bruno para el 30": al final, de quién es y para cuándo
      {
        const g = ge.filter((g) => g.eq && /[,(–-]\s*(?:[a-zñ]+\s+y\s+)?$/.test(f.slice(0, g.i))),
          g0 = g.find((q) => g.every((w) => w === q || w.i > q.i)),
          c0 = g0 && f.slice(g0.i);
        if (g0 && g0.i > 6 && /\s/.test(f.slice(0, g0.i).trim())) {
          let c = c0;
          for (const q of fechas(c0).reverse()) c = c.slice(0, q.ti) + c.slice(q.ti + q.tl);
          for (const w of gentes(p, c0).filter((w) => w.eq)) c = c.replace(w.x, '');
          if (!c.replace(/\b(?:y|para|el|de)\b|[\s.,;!?)]/g, '')) cortes.add(g0.i);
        }
      }
      const dentro = (x) => {
        const q = f.slice(0, x);
        return (q.match(/\(/g) || []).length > (q.match(/\)/g) || []).length && f.indexOf(')', x) > 0;
      };
      const k = [0, ...[...cortes].filter((x) => x > 0 && x < f.length && !dentro(x)).sort((a, b) => a - b), f.length];
      for (let i = 0; i + 1 < k.length; i++)
        r.push({
          a: a0 + k[i],
          b: a0 + k[i + 1],
          ora: a0,
          sig: i > 0,
          preg: /\?/.test(f),
          t: z.slice(a0 + k[i], a0 + k[i + 1]),
        });
    }
    return r;
  }

  // `tema`: la actividad de la que ya se venía hablando.
  function leer(p0, texto, s = p0, o = 0, tema = null) {
    const p = conGente(p0, texto);
    const { z, m, texto: dicho } = comoSeDice(llano(texto, propios(p)), texto, deQuienes(p)),
      r = [],
      or = (a, b) => texto.slice(m[a], b > a ? m[b - 1] + 1 : m[a]);
    let ult = tema && { t: tema },
      fu0 = null,
      prev = null,
      cond = false,
      tras = false,
      ora = -1,
      fin = false,
      ue = null,
      negada = null,
      acuerdos = false;
    const L = ideas(p, z, s);
    for (const id of L) {
      if (fin) break;
      if (!id.nl && !id.t?.trim()) continue;
      if (id.nl) {
        prev = null;
        fu0 = null;
        continue;
      }
      const corrige = id.t.includes(SE_CORRIGE);
      const t = corrige ? id.t.replaceAll(SE_CORRIGE, ' ') : id.t,
        A = id.a;
      // "No, perdón": lo que se acaba de decir no va.
      if (corrige) {
        const k = r.findLastIndex((x) => /^(?:fin|ini|mover|resp|hecho|quiza|riesgo|pend|espera)$/.test(x.op.o));
        if (k >= 0) r.splice(k, 1);
      }
      if (id.ora !== ora) {
        ora = id.ora;
        prev = null;
        cond = tras = false;
      }
      if (/^\s*(?:saludos|atentamente|gracias|quedo atent)/.test(t)) {
        fin = true;
        continue;
      }
      if (
        /^\s*(?:de|para|asunto|enviado|fecha)\s*:/.test(z.slice(ora)) ||
        /^\s*(?:hola|estimad[oa]s?|buen[oa]s? (?:dias|tardes))\b[^,]{0,20},?\s*$/.test(t)
      )
        continue;
      const enPlan = acts(t, s, ult?.t),
        // "Informe y envío a la oficina": ahí la oficina es parte del nombre.
        ge = gentes(p, t).filter((g) => g.eq || !enPlan.some((a) => g.i > a.i && g.i + g.l <= a.i + a.l && /\b(?:envio|entrega|presentacion)\b/.test(t.slice(a.i, g.i)))),
        nombra = (w) => ge.some((g) => g.x.split(' ').includes(w)),
        ac = enPlan.map((a) => elDe({ ...a, dicho: t.slice(a.i, a.i + a.l) }, z.slice(0, id.a + a.i), s)),
        vs = verbos(t).filter((v) => !ac.some((a) => v.i >= a.i && v.i < a.i + a.l && !v.f.some((x) => x.t === 'i'))),
        V = (g, ts) =>
          vs.find((v) => v.f.some((x) => (g instanceof Set ? g.has(x.v) : g === x.v) && (!ts || ts.includes(x.t)))),
        es = (v) => v?.f[0];
      const nega = (v) =>
        v &&
        /\b(?:no|ni|nunca|tampoco|sin|aun no)\s+(?:(?:se|me|nos|le|les|lo|la|los|las|ha|han|hemos|he|va|van|vamos|a|creo que|cree que|creemos que|todavia|aun|puede|pueden|podemos|alcanza|alcanzan|alcanzamos)\s+){0,5}$/.test(
          t.slice(0, v.i),
        );
      const suj = ge.filter((g) => !PREP.test(t.slice(0, g.i)) || g.yo),
        // "la hace Rosa, no Bruno": a quien se descarta no se le asigna nada.
        eqs = suj.filter((g) => g.eq && !/\b(?:no|en (?:vez|lugar) de)\s+$/.test(t.slice(0, g.i)) && !/^\s+no\s+(?:me|nos|te)\b/.test(t.slice(g.i + g.l))),
        // "yo la reviso el martes" es lo que haré, aunque "reviso" sin tilde también sea pasado.
        yoAhora = ge.some((g) => g.yo) && vs.some((v) => v.f.some((x) => x.t === 'y')),
        pas0 =
          !yoAhora &&
          vs.some((v) => v.f.some((x) => x.t === 'a' || x.t === 'x')) &&
          !vs.some((v) => v.f.some((x) => /^[pfsi]$/.test(x.t)) && !/^(hay|esta|estan)$/.test(v.w));
      const oa = [...texto.slice(m[A], m[id.b - 1] + 1)].join(''),
        acento = vs.some((v) => /[óé]$|aron$|ieron$|^(hizo|tuvo|dijo|vimos)$/i.test(or(A + v.i, A + v.i + v.l)));
      // "La plantilla del informe para el 4" es otra cosa que el informe: su día es el próximo 4.
      const tareaSuelta = vs.some((v) => !GR.quieto.has(v.f[0].v)) && !vs.some((v) => v.f.some((x) => MUEVE_ACTIVIDAD.has(x.v)));
      const parteDe = (a) => {
          const k = t.slice(0, a.i).match(/\b([a-zñ]{4,})\s+del?\s+(?:(?:el|la|los|las)\s+)?$/);
          return k && !formas(k[1]).length && !/^(?:fecha|final|cierre|inicio|plazo|entrega|termino|cargo|manos|responsable|antes|despues|dias?|semanas?)$/.test(k[1]);
        },
        // "El reporte de supervisión" no es el informe del plan: su día también es el próximo.
        otroDe = (a) => {
          if (!/^(?:informes?|reportes?)$/.test(t.slice(a.i, a.i + a.l))) return false;
          const de = t.slice(a.i + a.l).match(/^\s+del?\s+(?:(?:el|la|los|las)\s+)?([a-zñ]{4,})/)?.[1];
          return Boolean(de) && !DEL_INFORME.has(raiz(de)) && !pal(a.t.n).some((w) => raiz(w) === raiz(de)) && !gentes(p, t).some((g) => g.x.includes(de)) && !nor(p.n).includes(de);
        },
        enElDia = ac.length && ac.every((a) => parteDe(a) || otroDe(a)) ? null : tareaSuelta ? (ac[0]?.t.a > hoy ? { t: { b: ac[0].t.a + 3 } } : null) : ac.at(-1) || (/\bhasta\b/.test(t) && suj[0]?.eq && s.t.filter((x) => x.r === suj[0].n && !x.hecho && !x.hito && x.a <= hoy + 3).map((x) => ({ t: x }))[0]) || ult,
        // Lo que aún no empieza no se terminó el 15 pasado: "las terminamos el 15" es el que viene.
        porEmpezar = (ac.at(-1) || ult)?.t.a > hoy && !acento && vs.every((v) => GR.quieto.has(v.f[0].v) || !v.f.some((x) => x.t === 'a'));
      const fs0 = fechas(t, {
          // Si se habla de cuándo empieza, el mes sale de su inicio.
          cerca: ((V(GR.ini) && !V(GR.fin)) || (negada?.o === 'ini' && !ac.length) ? enElDia?.t.a : null) ?? enElDia?.t.b,
          pas:
            pas0 &&
            !porEmpezar &&
            !(vs.length === 1 && /\b(?:dijo|dijeron|contesto|contestaron|respondio|respondieron|confirmo|confirmaron)\s+que\b/.test(t)) &&
            // "Empezamos el campo el 22", dicho el 24 de algo que ya empezó: es el 22 que pasó.
            !(V(GR.ini, ['x']) && !V(GR.ini, ['a']) && !/\bya\b/.test(t) && !((ac.at(-1) || ult)?.t.a <= hoy && /\bel\s+\d{1,2}\b(?!\s+de\b)/.test(t))) &&
            !/\b(?:para|hasta|en|desde)\s+(?:el|la|dos|tres|un)|\b(?:al|hasta|para)\s+\d/.test(t),
          ini:
            !!V(GR.ini) ||
            (!!eqs.length && vs.length === 1 && es(vs[0]).t === 'p' && !nega(vs[0]) && !GR.quieto.has(es(vs[0]).v)),
          amb: !vs.some((v) => v.f.some((x) => x.t === 'a')),
          // Con la actividad nombrada pesa más su propia fecha que el mes de la frase anterior.
          mes: prev?.f && !ac.length ? dia(prev.f.v0).getUTCMonth() : null,
        }),
        fs = fs0.filter((q) => !q.nula),
        ds0 = durs(t, fs),
        du = ds0.at(-1);
      const fe = fs.filter((q) => !q.pas && (!q.desde || V(GR.ini))).at(-1),
        fp = fs.find((q) => q.pas && !q.desde),
        rg = fs.filter((q) => q.par),
        mira = pal(t.replace(/\n/g, ' ')).filter((w) => !formas(w).length);
      const eq = suj.find((g) => g.eq),
        eqTodos = [...new Set(eqs.map((g) => g.n))],
        // Quien solo sale en el porqué no debe nada: "porque no calzan con la plataforma".
        razon = ((k) => (k > 0 && ac.some((x) => x.i < k) && (du || fs.some((f) => f.ti < k)) ? k : t.length))(
          t.search(/\b(?:porque|ya que|pues|debido a|a causa de|por culpa de|por (?:(?:un|una|unos|unas|el|la|los|las) )?(?:problemas?|retrasos?|atrasos?|demoras?|inconvenientes?|complicacion(?:es)?))\b/),
        ),
        ext = ge.find((g) => !g.eq && g.i < razon),
        exS = suj.find((g) => !g.eq && g.i < razon),
        compuesta = (a) =>
          /\b(?:avances?|cortes?|muestras?|pruebas?)\s+del?\s+(?:(?:el|la|los|las)\s+)?$/.test(t.slice(0, a.i)) ||
          /^\s+de\s+(?:la|las|el|los)\s+(?:preguntas?|primer|primera|segund[oa]|rondas?|facultad(?:es)?|seccion(?:es)?|partes?|mitad|bloques?|capitulos?|modulos?|variables?|categorias?)\b/.test(
            t.slice(a.i + a.l),
          ) ||
          new RegExp('\\b(?:' + NN + '|unas|unos|algunas|algunos|otras|otros|varias|varios)\\s+$').test(
            t.slice(0, a.i),
          ) ||
          (vs.some((v) => v.i < a.i) &&
            /^\s+de\s+(?!(?:el|la|los|las)\b)[a-zñ]{3,}/.test(t.slice(a.i + a.l)) &&
            !ge.some((g) => g.i >= a.i + a.l && g.i < a.i + a.l + 5) &&
            !fs.some((f) => f.ti >= a.i + a.l && f.ti < a.i + a.l + 3)) ||
          ((h) =>
            h &&
            !formas(h[1]).length &&
            // "El reporte de avance semana 2": "reporte" es parte de su nombre.
            !pal(a.t.n).some((w) => raiz(w) === raiz(h[1])) &&
            !nombra(h[1]) &&
            !/^(?:mas|menos|dias?|semanas?|fechas?|fin|final|cierre|inicio|plazo|entrega|lo|cargo|manos|responsable|encargad[oa]|fuera|antes|despues|vez|lugar|retraso|atraso|adelanto|riesgo|resto|tema|parte|hoy|manana|[a-z]{1,2})$/.test(
              h[1],
            ))(t.slice(0, a.i).match(/\b([a-zñ]+)\s+de(?:l)?\s+(?:(?:el|la|los|las)\s+)?$/)),
        solas = ac.filter((a) => !compuesta(a)),
        tar = solas[0] || null,
        act = V(GR.nec) && solas.length ? solas.at(-1) : tar;
      // "los gráficos y el informe"
      const junto = [];
      if (act)
        for (
          let k = solas.indexOf(act);
          k + 1 < solas.length &&
          /^\s*(?:,|y|e|,\s*y)\s*(?:(?:el|la|los|las)\s*)?$/.test(t.slice(solas[k].i + solas[k].l, solas[k + 1].i));
          k++
        )
          junto.push(solas[k + 1]);
      const duda =
          DUDA.test(t) ||
          cond ||
          /\b(?:propone|proponen|propuso|sugiere|plantea|plantean)\b/.test(t) ||
          /\b(?!deber|tendr|habr)[a-zñ]{2,}ria[ns]?\b/.test(
            t.replace(
              /\b(?:categoria|mayoria|minoria|auditoria|asesoria|tutoria|bateria|secretaria|ingenieria|todavia)s?\b/g,
              '',
            ),
          ),
        preg = id.preg,
        listo = t.match(
          /(?:\b(?:ya\s+)?(?:quedo|quedaron|esta|estan|queda)\s+|^\s*(?:ya\s+)?|\s(?:ya\s+)?)(?:list[oa]s?|terminad[oa]s?|cerrad[oa]s?|complet[oa]s?|finalizad[oa]s?|resuelt[oa]s?)\b/,
        ),
        listoOk =
          listo &&
          !/\b(?:la|una|su|esa|no|aun no|casi)\s+(?:esta\s+|estan\s+)?$/.test(
            t.slice(0, listo.index + listo[0].length - listo[0].trimStart().split(/\s+/).at(-1).length),
          ) &&
          !/\blist[a]\s+de\b/.test(t) &&
          // "El trabajo de campo completo" es todo el campo, no que ya terminó.
          !(/^\s*complet[oa]s?$/.test(listo[0]) && vs.some((v) => conjug(v) && !v.f.every((x) => x.t === 'd'))) &&
          !((k) =>
            k &&
            k.i + k.l <= listo.index + 1 &&
            /\d|\b(?:por|para|dos|tres|cuatro|cinco|seis|varias|varios|algunas|algunos)\b/.test(
              t.slice(k.i + k.l, listo.index),
            ))(act);
      const marca = (v) => v && { i: o + m[A + v.i], l: m[A + v.i + v.l - 1] + 1 - m[A + v.i] },
        sigIni = m[A],
        finIdea = m[id.b - 1] + 1;
      const add = (op, v, f) => {
        const suya = op.t && s.t.find((x) => x.id === op.t);
        // Lo que el plan ya dice no es un cambio.
        if (suya && ((op.o === 'hecho' && suya.hecho) || (op.o === 'resp' && String([].concat(op.r)) === String([].concat(suya.rs ?? suya.r ?? []))))) return add({ o: 'sobre', t: op.t, ya: 1 }, v);
        // "Agregar una micro de prueba de tablets" se llama "Prueba de tablets".
        // "La tarea de Bruno" no tiene nombre propio: queda como se escribió.
        const suNombre = op.o === 'pend' && AGREGAR_ACTIVIDAD.test(op.q) ? op.q.replace(AGREGAR_ACTIVIDAD, '').replace(/["“”]/g, '').trim() : '';
        if (suNombre && !p.personas.some((x) => nor(suNombre).startsWith(nor(x.n)))) op = { ...op, q: may(suNombre) };
        const q = {
          op,
          ini: o + sigIni,
          fin: o + finIdea,
          ora: id.ora,
          v: marca(v),
          f: f && { v: f.v, i: m[A + f.i] - sigIni, l: m[A + f.i + f.l - 1] + 1 - m[A + f.i] },
        };
        // "Va a estar con otra cosa", "la va a soltar": cuenta algo, no encarga nada.
        if (op.o === 'pend' && NO_ENCARGO.test(op.q)) return q;
        if (duda && /^(fin|ini|mover)$/.test(op.o))
          q.op =
            op.o === 'mover' && !op.k ? { o: 'riesgo', t: op.t } : { o: 'quiza', t: op.t, k: op.k, v: op.v, c: op.o };
        const ig = r.find((x) => x.op.o === q.op.o && x.op.t && x.op.t === q.op.t && /riesgo|hecho|sobre/.test(q.op.o));
        if (ig || (op.o === 'sigue' && r.some((x) => x.op.o === 'sigue' && x.op.id === op.id))) return ig ?? q;
        r.push(q);
        return q;
      };
      // el texto de un pendiente o una espera, sin quién ni cuándo
      const que = (a, b, fuera = []) => {
        const cor = [...fuera, ...fs0.filter((q) => !q.desde && !/\bcada\s+$/.test(t.slice(0, q.ti))).map((q) => ({ i: q.ti, l: q.tl }))]
          .filter((q) => q && q.i + q.l > a && q.i < b)
          .sort((x, y) => x.i - y.i);
        let u = a,
          q = '';
        for (const c of cor) {
          if (c.i > u) q += dicho(A + u, A + c.i) + ' ';
          u = Math.max(u, c.i + c.l);
        }
        if (b > u) q += dicho(A + u, A + b);
        if ((q.match(/\(/g) || []).length > (q.match(/\)/g) || []).length) q = q.slice(0, q.lastIndexOf('('));
        const pa = q.includes('(');
        return may(
          q
            .replace(/[@#$*•]/g, '')
            .replace(/\s+/g, ' ')
            .replace(/\s*\([^()]*\s\)/g, '')
            .replace(/\s+([,.;])/g, '$1')
            .replace(/^[\s,:.()–-]+|[\s.,;:!–-]+$/g, '')
            .replace(pa ? /^$/ : /[()\s]+$/, '')
            .replace(/^(?:que|por|sobre|lo de|de|recien|recién)\s+/i, '')
            .replace((q.match(/["“”]/g) || []).length % 2 ? /["“”]/g : /$^/, '')
            .replace(/^(?:la|el|los|las|una?|su|sus)\s+/i, '')
            .replace(/[\s,]+(?:y|e|para|a|el|recien|recién|de|con|por)$/i, '')
            // "El 29 en vez del 27", "Bruno entrega el 28 y Carla el 30".
            .replace(/\s+en\s+(?:vez|lugar)(?:\s+del?)?$/i, '')
            .replace(/^([a-zñ]+)\s+y\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+$/i, (x, v0) => (eqTodos.length > 1 && formas(nor(v0)).length ? v0 : x))
            .replace(/^(?:todav[ií]a|a[uú]n|ya|sigue|siguen)$/i, ''),
        );
      };
      // "Falta revisarla", "yo la reviso": se guarda con su nombre, "Revisar la base".
      const conNombre = (q, clitico) => {
        const k = q.match(/^([A-Za-zñÑ]+(?:ar|er|ir))(lo|la|los|las)?(?=\s|$)/);
        const pro = k && (k[2] ?? clitico);
        // "Le voy a escribir mañana": a quien se acaba de nombrar.
        if (/^(?:Escribir|Llamar|Preguntar|Avisar|Insistir|Responder|Contestar)(?:le)?$/.test(q) && fu0) return `${q.replace(/le$/, '')} ${/^Insistir/.test(q) ? 'con' : 'a'} ${fu0}`;
        if (!pro || !ult || act || art(ult.t.n).replace('el', 'lo') !== pro) return q;
        return `${k[1]} ${con(ult.t.n)}${q.slice(k[0].length)}`;
      };
      const cae = (lista, req) =>
        lista
          .filter((e) => !e.fin)
          .map((e) => ({
            e,
            k:
              comun(t, e.n) +
              (e.de && ge.some((g) => g.n === e.de) ? 0.5 : 0) +
              (e.de && !ext && fu0 === e.de ? 0.4 : 0),
          }))
          .filter((x) => x.k >= req)
          .sort((a, b) => b.k - a.k)[0]?.e;
      // de esa persona hay una sola espera y la frase no nombra otra cosa
      const suya = (n) => {
        const l = s.e.filter((e) => !e.fin && e.de === n);
        return l.length === 1 &&
          (/\bno\s+dan?\b/.test(t) ||
            !vs.some((v) =>
              v.f.some((x) => /^(?:aprobar|validar|revisar|compartir|entregar|devolver|firmar|dar)$/.test(x.v)),
            )) &&
          !mira.some(
            (w) =>
              nor(n) !== w &&
              !/^(?:señales|noticias|razon|hoy|manana|ayer|proxima|semana|lunes|martes|miercoles|jueves|viernes|enero|febrero|diciembre|dias|respuesta)$/.test(
                w,
              ) &&
              !comun(w, l[0].n),
          )
          ? l[0]
          : null;
      };
      const vf = vs.filter(conjug),
        t1 = fs.reduce((q, f) => q.slice(0, f.ti) + ' '.repeat(f.tl) + q.slice(f.ti + f.tl), t),
        inf0 = t1.match(
          /^[\s\-–*•(\d.)]*(?:y\s+|pero\s+|ademas,?\s+|tambien\s+|luego\s+|(?:urgente|importante|ojo)\s*:?\s+|hoy\s+|manana\s+|solo\s+|pendientes?:?\s+(?:de\s+)?|(?:(?:nos|me)\s+)?(?:faltan?|tocan?|quedan?|resta)\s+(?:por\s+)?|quedo\s+|no\s+olvidar(?:se)?\s+(?:de\s+)?|hay que\s+|(?:nos\s+)?conviene\s+|convendria\s+|(?:seria|es) (?:bueno|mejor|recomendable)\s+|quedamos (?:con [a-zñ]+ )?en\s+|tenemos que\s+|(?:se\s+)?tiene que\s+|habria que\s+|recordar\s+(?!a\s+[a-zñ]+\s+que\s+(?!falta))|(?:es necesario|importante)\s+|(?:tarea|encargo|pendiente)s?\s+(?:para|de)\s+[a-zñ]+\s*:?\s*)*(?=[a-zñ])/,
        ),
        infW = inf0 && t1.slice(inf0[0].length).match(/^[a-zñ]+/)?.[0],
        infF = infW && formas(infW).find((x) => x.t === 'i'),
        infV = infF && { i: inf0[0].length, l: infW.length, w: infW, f: [infF] };
      // "…, porque el 11 y el 12 los colegios están con la matrícula": es la razón.
      if (/^\s*(?:porque|ya que|pues|debido a que)\b/.test(t) && fe && !act && !du && mira.some((w) => !TIEMPO.test(w) && !nombra(w)) && !/\b(?:lo|la|los|las)\s+[a-zñ]+(?:mos|ré|re|o)\b/.test(t)) continue;
      if (preg) {
        for (const a of ac) add({ o: 'sobre', t: a.t.id });
        if (ac[0]) ult = ac[0];
        continue;
      }
      if (
        (/^\s*(?:y\s+)?si\s/.test(t) && !/^\s*(?:y\s+)?s[íÍ]/i.test(oa.normalize('NFC').replace(/^\s*y\s+/i, ''))) ||
        /^\s*(?:y\s+)?(?:cuando|apenas|una vez que|en cuanto)\s/.test(t)
      ) {
        cond = !/cuando|apenas|una vez|en cuanto/.test(t.slice(0, 14));
        tras = !cond;
        if (ac[0] && !cond) ult = ac[0];
        if (cond && ac.length && V(GR.mas)) add({ o: 'riesgo', t: ac.at(-1).t.id }, V(GR.mas));
        continue;
      }
      let q, v, e;
      const espera0 = (g, i, l) => {
        const y = suya(g.n);
        if (y) add({ o: 'sigue', id: y.id }, { i, l });
        else add({ o: 'espera', id: 'e' + (o + A), de: g.n, q: que(i + l, t.length) || 'Respuesta' }, { i, l });
        ue = null;
      };
      const cl = t.match(/\b(lo|la|los|las)\s+[a-zñ]+/),
        casa = !cl || !ult || art(ult.t.n).replace('el', 'lo') === cl[1];
      const objetivo =
          act ||
          (eq && ult && casa && V(GR.fin) && !mira.some((w) => !TIEMPO.test(w) && !nombra(w)) ? ult : null) ||
          (/^\s*(?:y\s+)?(?:pero\s+)?(?:esto|eso|se|lo|la|los|las|pasa|termina|queda|hasta|recien|al|necesit|va|van|empieza|y )/.test(
            t,
          ) ||
          (!ge.length && !infF) ||
          (vs.length && !eq)
            ? ult
            : null),
        sobra = mira.some(
          (w) =>
            !TIEMPO.test(w) &&
            !/^(?:list[oa]s?|mejor|final|tarde|temprano|seguro|igual|ahora|recien)$/.test(w) &&
            !nombra(w),
        ),
        deLo = /\b(?:lo|la|los|las)\s+[a-zñ]+/.test(t) && !infF ? ult : null;

      // Problemas y lo que se resolvió
      q = t.match(
        /\b(?:se resolvio|se soluciono|resuelt[oa]s?|solucionad[oa]s?|ya no hay (?:problemas?|riesgo)|resolvimos|solucionamos)\b/,
      );
      if (q && (act || ult)) {
        add({ o: 'sinriesgo', t: (act || ult).t.id }, { i: q.index, l: q[0].length });
        ult = act || ult;
        continue;
      }
      q = t.match(
        /\b(?:problemas?|en riesgo|riesgo de|muy just[oa]s|just[oa]s con|con las justas|ajustad[oa]s?|apretad[oa]s?|complicad[oa]s?|se (?:(?:le|nos|me|les) )?(?:complican?|complico|complicaron|esta complicando)|preocupan?|preocupad[oa]s?|peligran?|en el aire|dificil|va(?:n|mos)? (?:muy )?lent[oa]s?|(?:va|van|vamos|esta|estan|estamos) (?:muy )?(?:atrasad|retrasad)[oa]s?|floj[oa]s?|(?:lo|la|los|las) veo (?:muy )?(?:just|dificil|complicad|verde)[a-z]*|no (?:lo|la|los|las) veo (?:muy )?(?:segur|clar)[a-z]*|se cayo|se cayeron|se cae|mas tiempo(?: de lo| del)?|mas de lo (?:previsto|pensado|esperado))\b|\bpued[ea]n?\s+(?:atrasar|retrasar|demorar|complicar|alargar)(?:se)?\b|\bno\s+(?:creo que\s+|creemos que\s+|se si\s+)?(?:nos\s+)?(?:va\s+a\s+|van\s+a\s+|vamos\s+a\s+)?(?:alcanz|lleg|dan? (?:el )?tiempo)[a-z]*/,
      );
      // "No llegamos al 25": la actividad que termina ese día.
      const seAcaba = !act && fe && ((x) => x && { t: x })(s.t.find((x) => !x.hecho && !x.madre && x.b >= hoy && dia(x.b).getUTCDate() === dia(fe.v0).getUTCDate()));
      if (
        q &&
        q.index < razon &&
        !du?.k &&
        !/\b(?:no (?:hay|tiene|tienen|tenemos|veo|es un|tuvimos)|sin|ningun|ya no hay|cero)\s+(?:ningun\s+)?$/.test(
          t.slice(0, q.index),
        ) &&
        (act || ult || seAcaba)
      ) {
        const tr =
          t.slice(q.index).match(/(?:atrasar|retrasar|demorar|complicar|alargar)/) && acts(t.slice(q.index), s)[0];
        const x = tr || act || seAcaba || ult;
        // "No llega la base de Rosa" es una espera, no un riesgo.
        const esEspera = !act && ((/^no\s/.test(q[0]) && ge.some((g) => !g.eq)) || (/^no.*\blleg/.test(q[0]) && ext));
        if (!esEspera) {
          add({ o: 'riesgo', t: x.t.id }, { i: q.index, l: q[0].length }).noLlega = /^no\s/.test(q[0]);
          ult = { t: x.t };
          prev = null;
          continue;
        }
      }
      if (
        q &&
        /\b(?:no (?:hay|tiene|tienen|tenemos|veo)|sin|ningun|cero)\s+(?:ningun\s+)?$/.test(t.slice(0, q.index))
      ) {
        const x = act || ult;
        if (x) {
          add({ o: x.t.riesgo ? 'sinriesgo' : 'sobre', t: x.t.id });
          ult = x;
        }
        continue;
      }

      // Apuntes cortados: "Cierre de campo: 1.283 encuestas", "Base entregada", "etiquetas por depurar", "falta documentación"
      {
        const cab = t.match(/^\s*(?:[-–*•]|\d+[.)])?\s*/)[0].length,
          re = t.slice(cab),
          vc = vs.filter((v) => conjug(v) && v.i > cab && !v.f.every((x) => x.t === 'd')),
          dn = eqs.filter((g) => g.i > cab + 3 && /[,(–-]\s*(?:[a-zñ]+\s+y\s+)?$/.test(t.slice(0, g.i))),
          solo = dn.length > 0 && dn.length === ge.length,
          dq = solo ? ((d) => (d.length > 1 ? d : d[0]))([...new Set(dn.map((g) => g.n))]) : null,
          txt = (a, b) =>
            que(
              a,
              b,
              solo
                ? dn.map((g) => {
                    const k = t.slice(0, g.i).search(/\s*[,(–-]?\s*(?:y\s+)?$/);
                    return { i: k, l: g.i + g.l - k };
                  })
                : [],
            ),
          pd = (q, v, r0 = dq) => {
            add({ o: 'pend', id: 'p' + (o + A), r: r0, q, v: fe?.v }, v, fe);
            prev = { o: 'pend' };
          };
        let k = re.match(
          /^(fin|final|cierre|termino|culminacion|inicio|arranque|comienzo)\s+(?:de|del)\s+(?:(?:la|los|las|el)\s+)?(?:trabajo\s+de\s+)?/,
        );
        if (
          k &&
          act &&
          act.i <= cab + k[0].length &&
          act.i + act.l >= cab + k[0].length &&
          !vc.length &&
          !ge.some((g) => g.i < act.i) &&
          !/\b(?:falta|pendiente|por)\b/.test(t.slice(0, act.i)) &&
          !/\bconfirmad[oa]\b/.test(t) &&
          !preg
        ) {
          const ini = /^(?:ini|arr|com)/.test(k[1]),
            w = { i: cab, l: k[1].length };
          if (ini) {
            add({ o: 'ini', t: act.t.id, v: fe ? fe.a : hoy }, w, fe);
            ult = act;
            prev = { o: 'ini' };
            continue;
          }
          if (fe) {
            add({ o: 'fin', t: act.t.id, v: fe.v }, w, fe);
            ult = act;
            prev = { o: 'fin', f: fe };
            continue;
          }
          if (act.t.a <= hoy && !du) {
            add({ o: 'hecho', t: act.t.id }, w);
            ult = act;
            prev = null;
            continue;
          }
        }
        k =
          act &&
          !vc.length &&
          (!fe || fe.v0 <= hoy) &&
          t
            .slice(act.i + act.l)
            .match(
              /^(?:\s+(?:final|finales|completa|completas|completo|codificada|limpia|preliminar(?:es)?))?\s*(?::|\s)\s*(?:ya\s+)?((?:entregad|enviad|aprobad|cerrad|terminad|completad|finalizad|culminad|publicad)[oa]s?)\b(?!\s+parcial)/,
            );
        if (
          k &&
          !/\b(?:no|aun|todavia|sin|falta|por|casi|un|una)\b/.test(t.slice(0, act.i + act.l + k[0].length)) &&
          /^\s*(?:(?:el|la|los|las)\s+)?$/.test(re.slice(0, act.i - cab)) &&
          !compuesta(act)
        ) {
          add({ o: 'hecho', t: act.t.id, ...(fe ? { v: fe.v0 } : {}) }, { i: act.i + act.l + k[0].length - k[1].length, l: k[1].length }, fe);
          ult = act;
          prev = null;
          continue;
        }
        const y = !vc.length && !fe && cae(s.p, 1),
          kp = y && re.match(/\b((?:hech|resuelt|list|[a-zñ]{3,}(?:ad|id))[oa]s?)\s*[.!]?\s*$/);
        if (kp && formas(kp[1]).some((x) => x.t === 'd') && !/\b(?:no|aun|todavia|sin|falta|por|casi)\b/.test(re)) {
          add({ o: 'hechop', id: y.id }, { i: cab + kp.index, l: kp[1].length });
          prev = null;
          continue;
        }
        {
          const y =
              (!vc.length && !fe && !(act && !comun(act.t.n, 'x')) && cae(s.e, 1.4)) ||
              (!vc.length && !fe && cae(s.e, 1)),
            kp =
              y && re.match(/\b((?:confirmad|aprobad|recibid|respondid|firmad|validad|entregad)[oa]s?)\b[^,;]{0,24}$/);
          if (kp && !/\b(?:no|aun|todavia|sin|falta|por|casi)\b/.test(re.slice(0, kp.index))) {
            add({ o: 'llego', id: y.id }, { i: cab + kp.index, l: kp[1].length });
            prev = null;
            continue;
          }
        }
        k = re.match(/^riesgos?\s*:\s*/);
        if (k && act) {
          add({ o: 'riesgo', t: act.t.id }, { i: cab, l: 6 });
          ult = act;
          continue;
        }
        k = ext && re.match(/^[a-zñ ]+?\s*:?\s+(sin\s+(?:respuesta|confirmacion|noticias|novedad(?:es)?))\b/);
        if (k && ext.i <= cab + 3 && !vc.length) {
          const i = cab + k[0].length - k[1].length;
          espera0(ext, i, k[1].length);
          continue;
        }
        k = re.match(
          /^(?:(?:y|pero|solo|aun|todavia|nos|me)\s+)*(faltan?|(?:se\s+)?quedan?\s+pendientes?|pendientes?)\s+(?:de\s+|:\s*)?(?=(?:(?:el|la|los|las|un|una|su|sus)\s+)?[a-zñ]{4,})/,
        );
        if (
          k &&
          (!ge.length || solo) &&
          !(k[1][0] === 'p' && /^\S+\s+de\s/.test(k[0])) &&
          !/\b(?:respuesta|aprobacion|autorizacion|confirmacion|visto bueno|firmas?|permiso|poco|mucho|tiempo|que|bastante|algunos?|algunas?|varios|varias|muchos?|muchas?)\b/.test(
            re.slice(k[0].length, k[0].length + 24),
          ) &&
          !new RegExp('^(?:(?:los|las)\\s+)?' + NN + '\\b').test(re.slice(k[0].length)) &&
          !(act && act.i - cab - k[0].length < 5 && !compuesta(act)) &&
          !formas(re.slice(k[0].length).match(/^[a-zñ]+/)?.[0] || '').some((x) => x.t === 'i')
        ) {
          const i = cab + k[0].indexOf(k[1]);
          pd(txt(cab + k[0].length, t.length), { i, l: k[1].length });
          continue;
        }
        k = !vc.length && !act?.t.hito && re.match(/^por\s+([a-zñ]+(?:ar|er|ir))\s+(?=[a-zñ])/);
        if (k && formas(k[1]).some((x) => x.t === 'i')) {
          pd(inf(t, cab + 4, txt(cab + 4, t.length)), { i: cab + 4, l: k[1].length });
          continue;
        }
        // "- Rita: carta de agradecimiento", "- Samuel: pedirle el diccionario".
        if (eq && !fe && !act && eqTodos.length === 1 && eq.i <= cab + 1 && /^\s*[-*•]/.test(t) && !/\?/.test(t)) {
          const m1 = t.slice(eq.i + eq.l).match(/^\s*:\s*(?=([a-zñ]{4,}))/);
          const inf1 = m1 && formas(m1[1]).some((x) => x.t === 'i');
          const w = m1 && (inf1 || (!vs.some((v) => v.i < eq.i + eq.l + m1[0].length + 12 && conjug(v)) && !/^(?:sin|vacaciones|bien|enferm|libre|permiso|nada)/.test(m1[1]))) && txt(eq.i + eq.l + m1[0].length, t.length);
          if (w && w.split(' ').length > 1) {
            pd(w.replace(/^(\S+?[aei]r)(?:le|les|me|nos)\b/, '$1'), { i: eq.i, l: eq.l }, eq.n);
            continue;
          }
        }
        if (eq && !vc.length && fe && eqTodos.length === 1 && !cae(s.p, 1)) {
          const a = eq.i + eq.l,
            m1 = t.slice(a).match(/^\s*[-–:,]\s*(?=[a-zñ])/);
          if (
            eq.i <= cab + 1 &&
            m1 &&
            !(act && act.i <= a + m1[0].length + 4) &&
            !vs.some((v) => v.i >= a && v.i < a + m1[0].length + 3)
          ) {
            const w = txt(a + m1[0].length, t.length).replace(/\s*[-–,]\s*$/, '');
            if (w.length > 3) {
              pd(w, { i: eq.i, l: eq.l }, eq.n);
              continue;
            }
          }
          if (
            act &&
            act.i <= cab + 4 &&
            /^\s*[-–:,]\s*$/.test(t.slice(act.i + act.l, eq.i)) &&
            /^\s*[-–:,]?\s*$/.test(t.slice(a, fe.ti ?? fe.i))
          ) {
            add({ o: 'fin', t: act.t.id, v: fe.v }, null, fe);
            if (eq.n !== act.t.r) add({ o: 'resp', t: act.t.id, r: eq.n });
            ult = act;
            prev = { o: 'fin', f: fe };
            continue;
          }
        }
        const fa = (q) => !fe || (q && t.indexOf('por', q.index) < fe.i),
          kr =
            !vc.length && (!eq || solo) && re.match(/^(?:[^:]*:\s*)?([^:]*?[a-z0-9)]\s+)por\s+([a-zñ]+(?:ar|er|ir))\b/);
        k = kr || t.match(/\(\s*([^()]*?[a-z0-9]\s+)por\s+([a-zñ]+(?:ar|er|ir))\b/);
        if (
          k &&
          fa(k) &&
          !/^(?:terminar|cerrar|ser|estar|haber|tener|decir|hacer|ver|no)$/.test(k[2]) &&
          formas(k[2]).some((x) => x.t === 'i') &&
          !act?.t.hito &&
          !/\b(?:queda|quedan|falta|faltan|atras|problema|retras|complic|demor|quejas?|gracias|se)/.test(k[1])
        ) {
          const a = (kr ? cab : 0) + k.index + k[0].length - k[2].length,
            b0 = t.lastIndexOf('por', a),
            w = txt(b0 - k[1].length, b0);
          pd(may(k[2]) + ' ' + (/^\S[A-Z]/.test(w) ? w : w[0].toLowerCase() + w.slice(1)), { i: a, l: k[2].length });
          continue;
        }
        k = t.match(
          /(?::|→|->|=>)\s*([a-zñ]+(?:ar|er|ir)(?:\s*(?:\/|,|y|o)\s*[a-zñ]+(?:ar|er|ir))*)[).\s]*(?:\s+para\s+(?:el\s+)?[a-z0-9 ]+?[.\s]*)?$/,
        );
        if (k && formas(k[1].match(/^[a-zñ]+/)[0]).some((x) => x.t === 'i') && !eq) {
          const a = k.index + k[0].indexOf(k[1]),
            h = t.slice(0, k.index),
            p0 = Math.max(h.lastIndexOf('('), h.lastIndexOf(';')) + 1;
          pd(
            may(dicho(A + a, A + a + k[1].length)) +
              ' ' +
              txt(p0, k.index)
                .replace(/^sin\s+/i, '')
                .replace(/^\S(?=[a-záéíóúñ])/, (c) => c.toLowerCase()),
            { i: a, l: k[1].length },
          );
          continue;
        }
      }

      // Decisiones; si lo decidido cambia el plan, vale el cambio
      q = t.match(
        /\b(?:se\s+(?:decide|acuerda|define|opta|decidio|acordo|definio|opto|aprobo|descarto|eligio)(?:\s+por)?|se descarta|se tomo la decision de|(?<=^\s*[-*•]?\s*)(?:acuerdos?|decision(?:es)?)\s*:\s*|decidimos|decidi|opte por|acordamos|definimos|optamos por|descartamos|elegimos|(?<!\bnos\s+)quedamos (?:con [a-zñ]+ )?en|quedo en que|qued[ao] (?:decidido|acordado|definido|establecido)|la decision (?:es|fue)|al final (?:se\s+|no\s+(?:se\s+)?)?(?:va|van|vamos)(?:\s+a)?)\b(?:\s+que)?/,
      ) || (!act && !fe && !du && t.match(/^\s*mejor\s+(?=(?:no\s+)?(?:(?:lo|la|los|las)\s+)?(?!esper|vemos|habla|conversa|revis)[a-zñ]+(?:amos|emos|imos)\b)/));
      if (
        q &&
        !nega({ i: q.index }) &&
        !(exS && /quedo en/.test(q[0])) &&
        !(
          /^quedamos/.test(q[0]) &&
          fe &&
          /^\s*(?!no\b)[a-zñ]+(?:ar|er|ir)(?:nos|se|la|lo|les|le)?\b/.test(t.slice(q.index + q[0].length)) &&
          !act
        )
      ) {
        const k0 = q.index + q[0].length,
          n0 = /^al final/.test(q[0]) ? q.index + 8 : k0,
          sub = leer(p, or(A + k0, id.b), s, 0).filter(
            (x) => /^(fin|ini|mover|resp)$/.test(x.op.o) || x.op.ya || (x.op.o === 'pend' && x.op.r),
          ),
          sg = L[L.indexOf(id) + 1];
        if (sub.length && !/^al final/.test(q[0])) {
          for (const x of sub) {
            const k = m[A + k0] - sigIni;
            add(x.op, null, null);
            const y = r.at(-1);
            y.v = x.v && { i: x.v.i + o + m[A + k0], l: x.v.l };
            y.f = x.f && { ...x.f, i: x.f.i + x.ini + k };
            if (x.op.t) ult = { t: s.t.find((t) => t.id === x.op.t) };
          }
          continue;
        }
        const fin1 =
          sg &&
          sg.t &&
          sg.ora === id.ora &&
          !/\b(?:queda|quedan|hay que|falta|faltan|hoy|manana|pendiente|debe|se envia)\b/.test(sg.t) &&
          !acts(sg.t, s).length &&
          !fechas(sg.t).length &&
          !gentes(p, sg.t).length
            ? sg.b
            : id.b;
        if (fin1 !== id.b) sg.t = '';
        const d1 = dicho(A + n0, fin1)
          .replace(/^[\s,:]+|[\s.,;!]+$/g, '')
          .replace(/^(?:que|por|de)\s+/i, '')
          .replace(/^con\s+(\S+)\s+/i, (a, n) => (quienes(p).some((x) => nor(x) === nor(n)) ? '' : a))
          .replace(/[@#$]/g, '');
        if (!d1) continue;
        add(
          { o: 'dec', id: 'd' + (o + A), q: may(/descart/.test(q[0]) ? dicho(A + q.index, A + k0) + ' ' + d1 : d1) },
          { i: q.index, l: q[0].length },
        );
        if (tar) ult = tar;
        continue;
      }

      if (TITULO_ACUERDOS.test(t)) {
        acuerdos = true;
        continue;
      }
      if (acuerdos && !/^\s*[-*•]/.test(z.slice(ora))) acuerdos = false;
      const suma = !fe && !du && !preg && (ACUERDO.test(t) || (acuerdos && !ac.length)) && !/\bsi\s|\?|\bno se si\b/.test(t) && que(0, t.length);
      if (suma && suma.length > 5) {
        const k = t.match(ACUERDO);
        add({ o: 'dec', id: 'd' + (o + A), q: suma.replace(/,?\s*(?:decidido|acordado)$/i, '') }, k && { i: k.index + (k[0].length - k[0].trimStart().length), l: k[0].trim().length });
        if (tar) ult = tar;
        prev = null;
        continue;
      }
      // "Hay que comprar chalecos, los necesitamos el 4", "…, Bruno se encarga".
      {
        const y = r.at(-1);
        if (y?.op.o === 'pend' && y.ora === id.ora && !ac.length) {
          const mio = /\b(?:lo|la|los|las)\s+(?:hago|hare|veo)\s+yo\b|\byo\s+(?:lo|la|los|las)\s+(?:hago|hare|veo)\b/.test(t);
          const suyo = !y.op.r && eqs.length === 1 && /\bse\s+(?:encarga|ocupa)\b/.test(t) && !/\bse\s+(?:encarga|ocupa)\s+de\b/.test(t);
          if (mio || suyo || (fe && /\b(?:lo|la|los|las)\s+(?:necesit|requer|usar?|quer)[a-z]*\b/.test(t))) {
            if (mio || suyo) y.op.r = mio ? yo : eq.n;
            if (fe) y.op.v = fe.v;
            y.fin = o + finIdea;
            continue;
          }
        }
      }
      // "Yo reviso el libro de códigos el 6": ese paso ya está en el plan.
      if (fe && !preg && !du && (act || ult)) {
        const v = vs.find((x) => !nega(x) && PASO_DE[x.f[0].v] && x.f.some((f) => /^[pfyi]/.test(f.t)));
        const de = v && (act || (lovDe(t) ? ult : null))?.t;
        const quien = eqs.length === 1 ? eq.n : yo;
        const paso = de && !fe.pas && s.t
          .filter((x) => x.madre && x.madre === (de.madre ?? de.id) && !x.hecho && nor(x.n).startsWith(PASO_DE[v.f[0].v]) && [].concat(x.rs ?? x.r ?? []).includes(quien))
          .sort((a, b) => comun(b.n, t) - comun(a.n, t))[0];
        if (paso) {
          add({ o: 'fin', t: paso.id, v: fe.v }, v, fe);
          ult = { t: paso };
          prev = { o: 'fin', f: fe };
          continue;
        }
      }
      const vCom = vs.find(
          (v) =>
            v.f.some((x) => GR.com.has(x.v)) &&
            !v.f.every((x) => /[id]/.test(x.t)) &&
            !/^(?:dice|dicen|dijo|dijeron)$/.test(v.w),
        ),
        vPas =
          vCom &&
          vCom.f.some((x) => x.t === 'a') &&
          !(vCom.f.some((x) => x.t === 's') && /\bque\b/i.test(t.slice(0, vCom.i))) &&
          (acento || !fe),
        yoV = vs.find(
          (v) =>
            v.f.some((x) => /^y/.test(x.t)) &&
            !/\bse\s+(?:me\s+|nos\s+|le\s+)?$/.test(t.slice(0, v.i)) &&
            !v.f.some((x) => x.t === 'p') &&
            !(v.f.some((x) => x.t === 'a') && (exS || (eq && !eq.yo) || /[óÓ]$/.test(or(A + v.i, A + v.i + v.l)))),
        );
      const hastaPara = t.match(/\btienen?\s+hasta\s.*?\bpara\s+(?=[a-zñ]+[aei]r\b)/),
        debe =
          hastaPara ||
          t.match(
            /\b(?:deb(?:en?|o|emos|eria|erian)|(?:tiene|tienen|tengo|tenemos)\s+(?:que|hasta)|va\s+a|van\s+a|voy\s+a|vamos\s+a|queda(?:n)?\s+en|quedo\s+en|quedaron\s+en|se\s+encargan?\s+de|se\s+encargara\s+de|le\s+toca|me\s+toca|se\s+comprometio\s+a)\s+/,
          );
      // Lo que se espera de alguien de fuera
      const espV = V('esperar'),
        espera = (de, a, b, v, f, fuera) => {
          const dicho = pal(que(a, b, fuera)),
            // "Falta la autorización" es la que ya se esperaba, si hay una sola.
            iguales = s.e.filter((e) => !e.fin && (!de || e.de === de) && dicho.length && dicho.every((w) => comun(w, e.n))),
            mio = ue?.op.de === de && ue,
            y =
              !mio &&
              (cae(s.e, 1.4) &&
              comun(t, cae(s.e, 1.4).n) >
                mira.filter((w) => w !== nor(de) && !TIEMPO.test(w) && !comun(w, cae(s.e, 1.4).n)).length
                ? cae(s.e, 1.4)
                : (de && suya(de)) || (iguales.length === 1 && iguales[0]));
          if (y) {
            add(f ? { o: 'cambia', id: y.id, v: f.v } : { o: 'sigue', id: y.id }, v, f);
            ue = null;
          } else if (
            ue &&
            !mira.some(
              (w) =>
                w !== nor(de) &&
                !formas(w).length &&
                !/^(?:lunes|martes|miercoles|jueves|viernes|manana|enero|febrero|diciembre|proxima|semana)$/.test(w),
            )
          ) {
            if (f) {
              ue.op.v = f.v;
            }
          } else if (/\b(?:viene|vienen|vendra|vendran|visita|visitan|visitara|viaja|viajan)\b/.test(t) && !que(a, b, fuera)) {
            // "El cliente viene el martes" es una visita, no una respuesta que se espera.
          } else ue = add({ o: 'espera', id: 'e' + (o + A), de, q: que(a, b, fuera) || 'Respuesta', v: f?.v }, v, f);
          fu0 = de;
          prev = { o: 'espera' };
        };
      const dext =
        ext &&
        !(
          /\bque\s+(?:el\s+|la\s+)?$/.test(t.slice(0, ext.i)) &&
          pal(t.slice(0, ext.i)).filter((w) => !formas(w).length && !/^(?:faltan?|esperan?|pendientes?|estamos|estoy|seguimos|quedamos)$/.test(w)).length
        )
          ? [
              {
                i:
                  ext.i -
                  (t.slice(0, ext.i).match(/(?:\b(?:por parte del?|del?|que|al?|con)\s+)?(?:\b(?:la|el)\s+)?$/)?.[0].length ||
                    0),
                l: 0,
              },
            ].map((x) => ({ i: x.i, l: ext.i + ext.l - x.i }))
          : [];
      const cEsp = t.match(
        /\b(?:(?:seguimos|sigo|estamos|estoy|quedamos|quedo|se esta)\s+)?(?:a la espera de|en espera de|esperando|esperar|se espera|esperamos(?!\s+[a-zñ]+r\b)|pendientes? de|pendientes?(?=\s*:?\s+(?:la|el|los|las|respuesta|aprobacion|confirmacion|que))|(?:sigo|seguimos|estoy|estamos)\s+sin(?=\s+(?:la|el|los|las)\b)|no\s+(?:tenemos|tengo|hay)(?=\s+(?:la|el|los|las|respuesta|noticias|novedad(?:es)?)\b)|no\s+(?:me\s+|nos\s+)?(?:ha\s+|han\s+)?(?:llegan?|llego|llegaron|llegado)(?=\s+(?:la|el|los|las)\b)|(?:nos\s+)?faltan?(?=\s+(?:que|la|el|los|las|su|una?|respuesta)\b)|nada de|sin (?:respuesta|noticias|novedades) de)\b(?:\s+(?:a\s+)?que\b|\s+a(?=\s+(?:la|el|los|las)\b))?|\bpendientes?\s*$/,
      );
      const hSust = /\b(?:respuesta|aprobacion|autorizacion|confirmacion|visto bueno|firma|permiso)\b/.test(t);
      if (
        cEsp &&
        !nega({ i: cEsp.index }) &&
        !/\bya no\s+$/.test(t.slice(0, cEsp.index)) &&
        !/^\s*[-–*•]?\s*esper[oa]mos? (?:terminar|cerrar)/.test(t) &&
        (ext || hSust || /esper/.test(cEsp[0])) &&
        !(infF && infF.v !== 'esperar' && !/^pendiente/.test(cEsp[0]) && inf0[0].length <= cEsp.index)
      ) {
        // "Los comentarios los esperamos hasta el 2": lo que se espera va antes.
        const deEso = cEsp.index > 8 && t.slice(0, cEsp.index).match(/\s+(?:lo|la|los|las)\s+$/);
        const al = /\s*$/.test(cEsp[0]) && cEsp.index > 3 && /pendientes?\s*$/.test(cEsp[0]);
        espera(
          ext?.n || (/\bfirma|respuesta|aprob|confirm|autoriz/.test(t) || !tar ? fu0 : null) || '',
          al || deEso ? 0 : cEsp.index + cEsp[0].length,
          al ? cEsp.index : deEso ? cEsp.index - deEso[0].length : t.length,
          { i: cEsp.index + (cEsp[0].length - cEsp[0].trimStart().length), l: cEsp[0].trim().length },
          fe,
          ext
            ? [
                ...dext,
                ...vs.filter((v) => v.f.some((x) => x.t === 's' && GR.com.has(x.v))).map((v) => ({ i: v.i, l: v.l })),
              ]
            : [],
        );
        if (ac[0]) ult = ac[0];
        continue;
      }
      if (cEsp && /\bya no\s+$/.test(t.slice(0, cEsp.index))) {
        const y = cae(s.e, 0.5);
        if (y) {
          add({ o: 'llego', id: y.id });
          continue;
        }
      }
      q =
        ext &&
        t.match(
          /\bno\s+dan?\s+(?:señales|respuesta|noticias|razon)\b|\b(?:todavia|aun)\s+nada\b|\bnada\s+(?:todavia|aun)\b|\bsin\s+(?:responder|contestar|confirmar|mandar|enviar|dar)\b/,
        );
      if (q && !infV) {
        espera(ext.n, 0, t.length, { i: q.index, l: q[0].length }, null, [
          ...dext,
          { i: q.index, l: q[0].length },
          ...vs.map((v) => ({ i: v.i, l: v.l })),
        ]);
        continue;
      }
      if (
        fu0 &&
        /^\s*(?:y\s+|pero\s+)?(?:(?:aun|todavia)\s+)?(?:nada|sin respuesta|no hay respuesta|sin novedad(?:es)?)(?:\s+(?:aun|todavia))?\s*[.!]?\s*$/.test(
          t,
        )
      ) {
        const y = suya(fu0) || cae(s.e, 0.4);
        if (y && !ue) {
          if (!r.some((x) => x.op.id === y.id)) add({ o: 'sigue', id: y.id });
        }
        continue;
      }
      // "Le escribí a CIE por los logos y me dijeron que el lunes": llega ese día.
      if (ue && fe && !act && !eq && !sobra && /\b(?:dice|dicen|dijo|dijeron|contesto|contestaron|respondio|respondieron|confirmo|confirmaron)\s+que\b/.test(t)) {
        ue.op.v = fe.v;
        ue.fin = o + finIdea;
        ue = null;
        continue;
      }
      // "Hablé con Lucía. El informe pasa al 25": lo que pasa es el informe, no ella.
      const sinClitico = vCom && !/\b(?:me|nos|les?|l[oa]s?)\s+(?:van?\s+a\s+)?$/.test(t.slice(0, vCom.i));
      const deLaActividad = sinClitico && ((act && act.i + act.l <= vCom.i && !/[,;]/.test(t.slice(act.i + act.l, vCom.i))) || (/^pas/.test(vCom.w) && fe && /^\s+(?:al?|para(?:\s+el)?)\s*$/.test(t.slice(vCom.i + vCom.l, fe.i).replace(/\bel\s*$/, ''))));
      const deF =
        exS?.n ||
        (!eq && !yoV && !infV && !deLaActividad && fu0) ||
        (ext && !eq && !yoV && !infV && /\b(?:nos?|me)\s/.test(t) ? ext.n : null);
      if (
        vCom &&
        deF &&
        !infV &&
        !(!exS && /\bse\s+$/.test(t.slice(0, vCom.i))) &&
        !(tar && GR.fin.has(es(vCom).v) && !exS)
      ) {
        const neg = nega(vCom),
          y = cae(s.e, 1) || suya(deF),
          vm = neg
            ? ((q) => ({ i: q.index, l: vCom.i + vCom.l - q.index }))(
                t.slice(0, vCom.i + vCom.l).match(/\b(?:no|ni|aun no|todavia no)\s+[^,]*$/),
              )
            : vCom;
        if (neg) {
          espera(deF, vCom.i + vCom.l, t.length, vm, fe, dext);
          continue;
        }
        if (vPas && !debe) {
          if (y && !UNA_PARTE.test(t.slice(vCom.i + vCom.l))) {
            add({ o: 'llego', id: y.id }, vCom);
            fu0 = deF;
            prev = null;
            const k = t.slice(vCom.i).match(/^[a-zñ]+\s+que\s+/)?.[0].length;
            if (k) {
              const k0 = vCom.i + k;
              for (const x of leer(p, or(A + k0, id.b), s, 0).filter((x) =>
                /^(?:fin|ini|mover|hecho|riesgo)$/.test(x.op.o),
              )) {
                add(x.op);
                const y = r.at(-1),
                  dd = m[A + k0];
                y.v = x.v && { i: x.v.i + o + dd, l: x.v.l };
                y.f = x.f && { ...x.f, i: x.f.i + x.ini + dd - sigIni };
              }
            }
            continue;
          }
          if (/^(?:mando|envio|respondio)/.test(vCom.w)) {
            fu0 = deF;
            continue;
          }
        } else if (
          (fe && !vCom.f.every((x) => x.t === 'a')) ||
          debe ||
          (!vCom.f.every((x) => x.t === 'a') && /\b(?:nos|me)\b/.test(t)) ||
          vCom.f.some((x) => x.t === 'f')
        ) {
          const a = vCom.i + vCom.l;
          espera(deF, a, t.length, vCom, fe, dext);
          if (ac[0] && !ue) ult = ac[0];
          continue;
        }
      }
      if (exS && debe && !infV && !/\b(?:vacaciones|viaje|licencia|feriado)\b/.test(t)) {
        const a = debe.index + debe[0].length;
        espera(
          exS.n,
          a + (t.slice(a).match(/^[a-zñ]+\s*/)?.[0].length || 0),
          t.length,
          { i: debe.index, l: debe[0].trim().length },
          fe,
          dext,
        );
        continue;
      }
      q = V(GR.ped, fe ? ['a', 'x', 'g'] : ['a', 'x', 'y', 'g']) || (/\bvolv(?:i|imos) a\s/.test(t) && V(GR.ped));
      if (q && !/\b(?:nos|me)\s+$/.test(t.slice(0, q.i)) && ext && !/\bpara\s+(?:(?:el|la)\s+)?$/.test(t.slice(0, ext.i)) && !exS && !infV && !nega(q)) {
        espera(ext.n, q.i + q.l, t.length, q, fe, dext);
        continue;
      }
      {
        const l = V('llegar');
        if (l && nega(l) && (ext || hSust) && !act) {
          espera(ext?.n || fu0 || '', 0, l.i, l, fe, [
            ...dext,
            ...[...t.slice(0, l.i).matchAll(/\b(?:todavia|aun|no|nos|me|ha|han)\b/g)].map((m) => ({
              i: m.index,
              l: m[0].length,
            })),
          ]);
          continue;
        }
      }
      if (
        (exS || ((fu0 || ext) && !eq && !yoV)) &&
        act &&
        fe &&
        !infV &&
        V(new Set(['pedir', 'querer', 'necesitar'])) &&
        /^\s*(?:para|el|al|antes|en|[.,]|$)/.test(t.slice(act.i + act.l))
      ) {
        add({ o: 'fin', t: act.t.id, v: fe.v }, V(new Set(['pedir', 'querer', 'necesitar'])), fe);
        ult = act;
        continue;
      }
      {
        const v =
            (exS || (fu0 && !eq && !yoV)) &&
            !infV &&
            vs.find((v) => v.f.some((x) => /^(?:pedir|querer|solicitar)$/.test(x.v) && x.t !== 'i')),
          k = v && t.slice(v.i + v.l).match(/^\s+(?:que\s+(?:se\s+|le\s+)?)?(?=[a-zñ]+)/),
          w = k && vs.find((x) => x.i === v.i + v.l + k[0].length && x.f.some((y) => /[is]/.test(y.t)));
        if (
          w &&
          !nega(v) &&
          !/^(?:ver|revisar|tener|recibir|esperar|terminar|cerrar|saber|conocer|estar|ser|mover|pasar|cambiar la fecha|adelantar|ampliar|extender|alargar|postergar|aplazar|posponer|empezar|iniciar)$/.test(
            w.f[0].v,
          ) &&
          !(act && fe)
        ) {
          add({ o: 'pend', id: 'p' + (o + A), r: null, q: inf(t, w.i, que(w.i, t.length)), v: fe?.v }, v, fe);
          if (tar) ult = tar;
          fu0 = fu0 || exS?.n;
          continue;
        }
      }
      {
        const v =
            exS &&
            !infV &&
            !(fe && act) &&
            !du &&
            exS.i < 6 &&
            vs.find((v) => /^(?:pidio|pidieron|solicito|solicitaron|pide|piden)$/.test(v.w)),
          k = v && t.slice(v.i + v.l).match(/^\s+(?=(?:el|la|los|las|un|una|otro|otra|dos|tres|mas)\s+[a-zñ]{4,})/);
        if (
          k &&
          !nega(v) &&
          vs.length === 1 &&
          !/\b(?:permiso|tiempo|plazo|reunion|dias?|semanas?)\b/.test(t.slice(v.i + v.l))
        ) {
          add(
            { o: 'pend', id: 'p' + (o + A), r: null, q: que(v.i + v.l, t.length) + ' para ' + exS.n, v: fe?.v },
            v,
            fe,
          );
          if (tar) ult = tar;
          continue;
        }
      }
      q = t.match(/\b(?:llegan?|llegara|(?<!\bque\s+)vienen?)\b/);
      if (q && fe && !nega({ i: q.index }) && (ext || cae(s.e, 1))) {
        const y = cae(s.e, 1);
        if (y) add({ o: 'cambia', id: y.id, v: fe.v }, { i: q.index, l: q[0].length }, fe);
        else espera(ext.n, 0, q.index, { i: q.index, l: q[0].length }, fe, dext);
        continue;
      }
      q = t.match(
        /\b(?:esta|estan)\s+(?:conformes?|de acuerdo|ok)\b|\b(?:dio|dieron)\s+(?:el\s+|su\s+)?(?:ok|visto bueno|conformidad)\b|\bok con\b|\btodo ok\b|\b(?:acepto|aceptaron)\b/,
      );
      if (q && !nega({ i: q.index })) {
        const y = cae(s.e, 1);
        if (y) {
          add({ o: 'llego', id: y.id }, { i: q.index, l: q[0].length });
          prev = null;
          continue;
        }
      }
      q = t.match(/\b(?:ya\s+)?(?:llego|llegaron|cayo|cayeron|recibimos|recibi|tenemos|(?<=ya )tengo|(?<=ya )(?:mando|mandaron|envio|enviaron|paso|pasaron|entrego|entregaron)|nos dio|dieron|dio)\b/);
      if (q && !nega({ i: q.index }) && !UNA_PARTE.test(t.slice(q.index + q[0].length))) {
        const y = cae(s.e, 1);
        if (y) {
          add({ o: 'llego', id: y.id }, { i: q.index, l: q[0].length });
          prev = null;
          continue;
        }
      }
      if (ext) fu0 = ext.n;
      if (act?.t.madre && !act.t.hecho && fe && /\bllegan?\b/.test(t) && !nega(V('llegar')) && !eq) {
        add({ o: 'fin', t: act.t.id, v: fe.v }, V('llegar'), fe);
        ult = act;
        prev = { o: 'fin', f: fe };
        continue;
      }

      const vFin =
          V(GR.fin) ||
          (listoOk &&
            fe && {
              i: listo.index + listo[0].length - listo[0].trimStart().length,
              l: listo[0].trim().length,
              w: 'lista',
              f: [{ v: 'terminar', t: 'p' }],
            }),
        vIni = V(GR.ini),
        sMas = t.match(/\b(?:retraso|atraso|demora)\b/),
        sMen = t.match(/\badelanto\b/),
        sus = (q) => q && { i: q.index, l: q[0].length, w: q[0], f: [{ v: 'atrasar', t: 'p' }] },
        vMas =
          ((v) =>
            v &&
            v.f.every((x) => x.t === 'd') &&
            !fe &&
            !du &&
            !/\b(?:esta|estan|ha|han|sido|va|van|muy)\s+$/.test(t.slice(0, v.i))
              ? null
              : v)(V(GR.mas)) || sus(sMas),
        vMen = V(GR.menos) || sus(sMen),
        vMov = V(GR.mov),
        vNec = V(GR.nec),
        X = objetivo,
        // "El trabajo de campo termina el 26" habla de la actividad, aunque haya
        // un pendiente que la nombre ("Preparar la guía de campo").
        soloNombra = (x) =>
          tar &&
          !(eq && [].concat(x.rs ?? x.r ?? []).includes(eq.n)) &&
          !comun(t.slice(0, tar.i) + ' ' + t.slice(tar.i + tar.l), x.n) &&
          pal(x.n).filter((w) => !formas(w).some((f) => f.t === 'i')).length > comun(t, x.n),
        // Con el nombre completo de la actividad no hay duda de cuál es.
        entera = tar && /\s/.test(tar.t.n) && t.includes(nor(tar.t.n)),
        pen = ((x) => (x && (soloNombra(x) || (entera && !t.includes(nor(x.n)))) ? null : x))(cae(s.p, 1));
      const yaEsta =
          (act && t.match(/\bya\s+(?:esta|estan)\s+en\s+(?:el\s+(?:drive|correo)|la\s+(?:carpeta|nube|plataforma)|manos\s+de)\b|\bya\s+se\s+fue(?:ron)?\b/)) ||
          t.match(/\bacab(?:a|an|o|amos|aron)\s+de\s+(?:terminar|cerrar|entregar|completar|finalizar)\b/) ||
          (act && /\sok\s*[.!]?\s*$/.test(t) && t.match(/^\s*[-*•]?\s*(?:(?:la|el|los|las)\s+)?[a-zñ ]+?\s*:?\s+(ok)\s*[.!]?\s*$/)) ||
          (act && /:\s*(?:hech|terminad)[oa]s?\s*[.!]?\s*$/.test(t) && t.match(/(?<=:\s*)(?:hech|terminad)[oa]s?(?=\s*[.!]?\s*$)/)) ||
          (pen && t.match(/\bya\s+(?:tengo|tenemos)\b/)) ||
          t.match(
            /\bya\s+(?:esta|estan|quedo|quedaron|estuvo|salio|salieron)\b(?=\s*(?:[.!,]|$)|\s+(?:el|la|los|las)\s)/,
          ),
        noA = nega(vFin) || nega(vIni) || nega(vMas) || nega(vMen) || (nega(vMov) && !vFin);
      // Algo que ya estaba pendiente: se terminó, cambió de fecha o sigue
      if (pen && !(tar && !comun(or(A + tar.i, A + tar.i + tar.l), pen.n) && (fe || du) && !eq)) {
        const hizo =
          !noA &&
          (listoOk ||
            yaEsta ||
            vs.some(
              (v) =>
                !GR.quieto.has(es(v).v) && v.f.some((x) => x.t === 'a' || x.t === 'x') && !yoAhora && !nega(v) && !(fe && !acento),
            ));
        if (hizo && !(fe && !fe.pas && !acento && fe.v !== hoy)) {
          add(
            { o: 'hechop', id: pen.id },
            listoOk
              ? { i: listo.index + listo[0].length - listo[0].trimStart().length, l: listo[0].trim().length }
              : yaEsta
                ? { i: yaEsta.index, l: yaEsta[0].length }
                : vs.find((v) => v.f.some((x) => x.t === 'a' || x.t === 'x')),
          );
          prev = null;
          continue;
        }
        if (comun(t, pen.n) > 1 || !infV) {
          if (fe) add({ o: 'cambia', id: pen.id, v: fe.v }, null, fe);
          else if (du?.k) add({ o: 'cambia', id: pen.id, v: mas(pen.v ?? hoy, vMen ? -du.k : du.k) });
          else if (
            eq?.n === pen.r ||
            /\btengo que\s+(?:pedir|preguntar|escribir|avisar|decir|recordar)/.test(t) ||
            /\b(?:sigue|siguen|seguimos|continua|continuan|falta|pendiente|avanza|todavia|aun)\b/.test(t)
          )
            add({ o: 'sigue', id: pen.id });
          prev = null;
          continue;
        }
      }
      {
        const y = r.at(-1);
        if (
          y?.op.o === 'sigue' &&
          !y.op.f &&
          fe &&
          !ac.length &&
          !ge.length &&
          s.p.some((q) => q.id === y.op.id) &&
          /\b(?:lo|la|los|las|para|hasta|queda|sale|seria|recien|termina)\b/.test(t)
        ) {
          y.op = { o: 'cambia', id: y.op.id, v: fe.v };
          y.fin = o + finIdea;
          continue;
        }
      }
      // Terminado
      if (
        X &&
        !noA &&
        !(infV && !listoOk) &&
        !/\blist[oa]s?\s+para\s+(?:la|el|los|las|empezar|iniciar)\b/.test(t) &&
        (listoOk ||
          yaEsta ||
          (vFin &&
            vFin.f.some(
              (x) => /[ax]/.test(x.t) || (x.t === 'y' && !eq?.yo && /o$/.test(vFin.w) && (acento || !fe)),
            ))) &&
        !(fe && !((acento || (listoOk && !vs.some((v) => v.f.some((x) => /[pf]/.test(x.t)) && !/^(?:esta|estan|queda|quedan)$/.test(v.w)))) && fe.v0 <= hoy)) &&
        !du?.mas &&
        !cond &&
        !/\bfalta|\bcon (?:errores|observaciones|fallas)/.test(t)
      ) {
        if (act || listoOk || yaEsta) {
          add(
            { o: 'hecho', t: X.t.id, ...(fp ? { v: fp.v0 } : {}) },
            listoOk
              ? { i: listo.index + listo[0].length - listo[0].trimStart().length, l: listo[0].trim().length }
              : yaEsta
                ? { i: yaEsta.index, l: yaEsta[0].length }
                : vFin,
            fp,
          );
          for (const a of junto) add({ o: 'hecho', t: a.t.id, ...(fp ? { v: fp.v0 } : {}) });
          ult = X;
          prev = null;
          continue;
        }
      }
      // "…, entonces la limpieza y el informe también": se corren los mismos días.
      {
        const de = ac.length && !fe && /\b(?:tambien|igual|lo mismo)\s*[.!]?\s*$/.test(t) && r.filter((x) => x.op.o === 'mover' && x.op.k && !ac.some((a) => a.t.id === x.op.t)).at(-1);
        if (de && (!du?.k || du.k === Math.abs(de.op.k)) && !vs.some((v) => nega(v)) && (!vs.length || vMas || vMen || vMov) && !eq && !ge.length) {
          for (const a of ac) add({ o: 'fin', t: a.t.id, v: mas(a.t.b, de.op.k) }, vMas || vMen || vMov || { i: t.search(/\b(?:tambien|igual|lo mismo)\s*[.!]?\s*$/), l: t.trimEnd().length - t.search(/\b(?:tambien|igual|lo mismo)\s*[.!]?\s*$/) });
          ult = ac.at(-1);
          prev = { o: 'mover' };
          continue;
        }
      }
      // "…y el informe lo mantenemos": no lo arrastra lo que se acaba de mover.
      if (
        act && !fe && !du && !infV &&
        /\b(?:se\s+mantien[a-z]+|mantenemos|(?:queda[a-z]*|sigue[a-z]*|seguimos|va[n]?)\s+(?:igual|como\s+est[a-z]+)|no\s+(?:se\s+)?(?:muev|cambi|corr|atras)[a-z]*)\b/.test(t) &&
        r.some((x) => /^(?:mover|fin)$/.test(x.op.o) && x.op.t !== act.t.id && s.t.find((y) => y.id === x.op.t)?.b < act.t.b)
      ) {
        for (const a of [act, ...junto]) add({ o: 'fin', t: a.t.id, v: a.t.b }, vs[0]);
        ult = act;
        prev = null;
        continue;
      }
      // "Ya limpiamos la base", "Samuel me pasó la codificación": está terminada.
      {
        const ya = /\bya\b/.test(t);
        const v = !fe && !du && !cond && !infV && !preg && vs.find((x) => x.f.some((f) => /[ax]/.test(f.t)) && !nega(x));
        const mismaRaiz = (x) => v && raiz(nor(x.n).match(/[a-zñ]+/)?.[0] ?? '').slice(0, 5) === v.f[0].v.slice(0, 5);
        const hecha = v && ya && (act && mismaRaiz(act.t) ? act.t : !act && s.t.find((x) => !x.hecho && x.a <= hoy && mismaRaiz(x)));
        const entregada = v && act && !hecha && !ge.some((g) => g.eq && !g.yo && /\ba\s+$/.test(t.slice(0, g.i))) && !compuesta(act) && v.f.some((f) => /^(?:mandar|enviar|pasar|entregar|presentar)$/.test(f.v)) && /^\s*(?:[.,;]|$|y\b|a\s|hoy\b|ayer\b|el\s|(?:ya\s+)?(?:me|nos|lo|la|los|las|le|se)\b)/.test(t.slice(act.i + act.l))
          && (acento || /e$/.test(v.w)) && ((ya && (/e$/.test(v.w) || /\bme\b/.test(t))) || (/\b(?:me|nos)\b/.test(t) && (eq || exS) && !/\bobservaciones|avance/.test(t)));
        if (hecha || entregada) {
          const x = hecha || act.t;
          add({ o: 'hecho', t: x.id, ...(fp ? { v: fp.v0 } : {}) }, v, fp);
          ult = { t: x };
          prev = null;
          continue;
        }
      }
      // "El piloto dura tres días": termina contando desde su inicio.
      if (act && du?.k && !du.mas && !vMas && !vMen && !act.t.hecho && !act.t.conHora) {
        const dura = t.match(/\b(?:ahora\s+)?(?:va\s+a\s+durar|van\s+a\s+durar|dura|duran|durara|duraran)\b/);
        const dicha = dura && dura.index > act.i && dura.index < du.i && !/\b(?:no|cada|al)\s+$/.test(t.slice(0, dura.index));
        // "Pasa al 31 y dura tres días", "empieza el 29 y dura tres días": con uno
        // de sus dos días y cuánto dura se sabe el otro.
        const paso = Boolean(act.t.madre) || act.t.kind === 'micro';
        if (dicha && fe && fe.i > act.i && !vs.some((v) => nega(v)) && !(paso && du.k > 4)) {
          const alInicio = vIni && !vFin && vIni.i < fe.i;
          const [a, b] = alInicio ? [fe.v, paso ? pasoDesde(fe.v, du.k, esHabil) : mas(fe.v, du.k - 1)] : [paso ? pasoHasta(fe.v, du.k, esHabil).a : mas(fe.v, 1 - du.k), fe.v];
          add({ o: 'ini', t: act.t.id, v: a, rango: true }, alInicio ? vIni : null, alInicio ? fe : null);
          add({ o: 'fin', t: act.t.id, v: b }, alInicio ? { i: dura.index, l: dura[0].length } : vMov ?? vFin ?? null, alInicio ? null : fe);
          ult = act;
          prev = { o: 'fin', f: fe };
          continue;
        }
        if (dicha && (!vMov || /^van?$/.test(vMov.w))) {
          add({ o: 'fin', t: act.t.id, v: mas(act.t.a, du.k - 1), dura: du.k }, { i: dura.index, l: dura[0].length });
          ult = act;
          prev = { o: 'fin' };
          continue;
        }
      }
      // Más o menos días
      {
        const y = r.at(-1);
        if (
          du?.k &&
          !act &&
          y?.op.o === 'riesgo' &&
          y.mas &&
          !vs.some((v) => !/^(?:son|es|seran|seria|serian)$/.test(v.w))
        ) {
          y.op = { o: 'mover', t: y.op.t, k: du.k };
          y.fin = o + finIdea;
          continue;
        }
      }
      if (!act && du?.k && /\b(?:todo|todos|el cronograma|el plan|las fechas)\b/.test(t) && (vMas || vMen || vMov)) {
        // Después de un cambio, "todo se adelanta igual" es lo que sigue a ese cambio.
        const antes = r.filter((x) => /^(?:mover|fin|hecho)$/.test(x.op.o)).at(-1);
        if (antes && /\btodos?\b/.test(t)) {
          add({ o: 'siguen', t: antes.op.t, v: 'igual' }, vMas || vMen || vMov);
          continue;
        }
        const y = s.t.find((x) => !x.hecho);
        if (y) {
          add({ o: 'mover', t: y.id, k: vMen ? -du.k : du.k }, vMas || vMen || vMov);
          continue;
        }
      }
      const deQuien =
          (eq && s.t.find((x) => x.r === eq.n && !x.hecho && !x.hito && x.a <= hoy + 3)) ||
          (eq && s.t.find((x) => x.r === eq.n && !x.hecho && !x.hito)),
        // "El procesamiento se corre dos días": habla de algo que no está en el
        // plan, no de la última actividad nombrada.
        ajeno = ((k) => k && !TIEMPO.test(k[1]) && !formas(k[1]).length && !/^(?:cosas?|temas?|plazos?|fechas?|tiempos?|trabajo|entregas?|cierre|inicio|final|cronograma|plan|misma|mismo|otra|otro|verdad)$/.test(k[1]))(
          !act && !eq && t.match(/^[\s,]*(?:(?:y|e|pero|entonces|ademas|tambien|asi que|por eso)\s+)*(?:el|la|los|las)\s+([a-zñ]{4,})\b(?=.*\bse\s|\s+(?:necesit|requier|demor|tard))/),
        ),
        Y = act || (eq ? (ult && [].concat(ult.t.rs ?? ult.t.r ?? []).includes(eq.n) && !ult.t.hecho ? ult : deQuien && { t: deQuien }) : ajeno ? null : ult);
      if (
        Y &&
        !noA &&
        !(fe && /\bhasta\b/.test(t)) &&
        ((du && (du.mas || vMas || vMen || vNec || V('correr') || V('mover') || V('pasar'))) || (vMas && !fe && !du)) &&
        !nega(vNec) &&
        !/\b(?:pidio|pide|tiene|tuvo|toma)\s+(?:libre|permiso|descanso|vacaciones)\b/.test(t) &&
        !(vNec?.w.startsWith('falta') && !du?.mas && !vMas)
      ) {
        const men = vMen || /antes|menos/.test(du?.mas || '');
        // "empieza una semana después": se corre su inicio y conserva su duración.
        // "El inicio se atrasa dos días" y "empezará con dos días de retraso", también.
        const elInicio = /\b(?:el|su)\s+(?:inicio|arranque|comienzo)\b[^,;]*\b(?:se\s+)?(?:atras|retras|adelant)/.test(t) || (vIni && /\bcon\b[^,;]*\bde\s+(?:retraso|atraso|demora|adelanto)\b/.test(t.slice(vIni.i)));
        if (du?.k && !vFin && (elInicio || (vIni && !vMas && !vMen)) && Y.t.a > hoy)
          add({ o: 'ini', t: Y.t.id, v: mas(Y.t.a, men ? -du.k : du.k) }, vIni);
        else if (du?.k)
          add(
            // "La codificación se atrasa tres días y los gráficos también se corren
            // tres días": son los mismos tres, contados desde lo que dice el plan.
            r.some((x) => x.op.o === 'mover' && x.op.t !== Y.t.id && x.op.k === (men ? -du.k : du.k) && (x.ora === id.ora || /\b(?:tambien|igual|lo mismo)\b/.test(t)))
              ? { o: 'fin', t: Y.t.id, v: mas(Y.t.b, men ? -du.k : du.k) }
              : { o: 'mover', t: Y.t.id, k: men ? -du.k : du.k },
            vMas || vMen || (vNec !== undefined ? vNec : null) || null,
          );
        else if (duda) add({ o: 'riesgo', t: Y.t.id }, vMas);
        // "Se amplía a 450 encuestas" cuenta cuántas, no un atraso.
        else if (!(vMas?.f?.some((f) => /^(?:ampliar|aumentar|extender)$/.test(f.v)) && /\b\d+\s+(?!dias?\b|semanas?\b|mes(?:es)?\b)[a-zñ]{4,}/.test(t.slice(vMas.i)))) add({ o: 'riesgo', t: Y.t.id }, vMas).mas = 1;
        if (du?.k) for (const a of junto) add({ o: 'fin', t: a.t.id, v: mas(a.t.b, men ? -du.k : du.k) });
        ult = Y;
        prev = { o: 'mover' };
        continue;
      }
      // "Samuel necesita hasta el 28": la suya, o la que se nombra, termina ese día.
      if (Y && fe && eq && !eq.yo && !infV && !/\bpara\s+[a-zñ]+(?:ar|er|ir)\b/.test(t) && /\bhasta\b/.test(t.slice(0, fe.i)) && V(new Set(['necesitar', 'pedir', 'querer', 'requerir', 'tener'])) && !nega(vs[0])) {
        add({ o: 'fin', t: Y.t.id, v: fe.v }, vs[0], fe);
        ult = Y;
        prev = { o: 'fin', f: fe };
        continue;
      }
      if (X && fe && ult && !act && !eq && /^\s*(?:mejor|sino|seria|mas bien|sera|calcul|digamos|pongamos|recien)/.test(t)) {
        add(negada?.o === 'ini' && negada.t === X.t.id ? { o: 'ini', t: X.t.id, v: fe.a } : { o: 'fin', t: X.t.id, v: fe.v }, null, fe);
        continue;
      }
      if (nega(vIni) || nega(vFin)) negada = { o: nega(vIni) ? 'ini' : 'fin', t: (act || X)?.t.id };
      if ((noA || (act && vf[0] && nega(vf[0]) && !eq)) && (act || X)) {
        add({ o: 'sobre', t: (act || X).t.id });
        ult = act || X;
        prev = null;
        continue;
      }
      // Empieza
      if (!act && vIni && fe && eq && !nega(vIni)) {
        // "Samuel empieza a limpiar el 4", o "Samuel parte el 18" bajo el título de lo suyo.
        const k = t.slice(vIni.i + vIni.l).match(/^\s+a\s+([a-zñ]+(?:ar|er|ir))\b/);
        const x = k
          ? s.t.find((q) => !q.hecho && raiz(nor(q.n).match(/[a-zñ]+/)?.[0] ?? '').slice(0, 5) === k[1].slice(0, 5))
          : ult && !ult.t.hecho && !sobra && [].concat(ult.t.rs ?? ult.t.r ?? []).includes(eq.n) ? ult.t : null;
        if (x) {
          add({ o: 'ini', t: x.id, v: fe.a }, vIni, fe);
          ult = { t: x };
          prev = { o: 'ini' };
          continue;
        }
      }
      if (
        act &&
        vIni &&
        (fe ||
          fp ||
          (!tras && !/\b(?:apenas|cuando|una vez que|en cuanto)\b/.test(t) && vIni.f.some((x) => /[ax]/.test(x.t)))) &&
        !(infV && !GR.ini.has(infF.v))
      ) {
        add({ o: 'ini', t: act.t.id, v: fe ? fe.a : fp ? fp.v0 : hoy }, vIni, fe);
        ult = act;
        prev = { o: 'ini' };
        continue;
      }
      if (act && !tras && act.t.a > hoy && /\bya\s+(?:esta|estan|estamos)\s+(?:con|en|trabajando)\b/.test(t)) {
        add({ o: 'ini', t: act.t.id, v: hoy }, { i: t.search(/\bya\s+est/), l: t.match(/\bya\s+est[a-z]+/)[0].length });
        ult = act;
        continue;
      }
      // Otro responsable
      {
        const h = V(new Set(['hacer', 'ver', 'armar', 'llevar', 'redactar']), [
          's',
          ...(eqTodos.length > 1 ? ['x', 'p'] : []),
        ]);
        const de = eq || ge.find((g) => g.eq);
        // "Andrés hace los gráficos": la actividad ya está en el plan, no es una tarea nueva.
        const hace = eqTodos.length === 1 && act && /^[\s.,;]*(?:y\s*)?$/.test(t.slice(act.i + act.l)) && V(new Set(['hacer', 'armar', 'llevar', 'redactar', 'elaborar']), eq.yo ? ['y', 'yf'] : ['p', 'f']);
        if (hace && !fe && !du && !nega(hace) && eq.i < hace.i && act.i > hace.i && !compuesta(act)) {
          add({ o: 'resp', t: act.t.id, r: eq.n }, hace);
          ult = act;
          continue;
        }
        if (h && de && act && !fe && de.i < h.i && act.i > h.i && !compuesta(act)) {
          add({ o: 'resp', t: act.t.id, r: eqTodos.length > 1 ? eqTodos : de.n }, h);
          ult = act;
          continue;
        }
      }
      // "Falta que Andrés la suba": es una tarea, no cambia quién hace la actividad.
      const faltaQue = eq && !act && t.match(/\bfaltan?\s+que\s+$/.test(t.slice(0, eq.i)) ? /\b(lo|la|los|las)\s+([a-zñ]+)/ : /$^/);
      if (faltaQue && casa && formas(faltaQue[2]).some((x) => x.t === 's')) {
        const i = faltaQue.index + faltaQue[0].length - faltaQue[2].length;
        add({ o: 'pend', id: 'p' + (o + A), r: eq.n, q: conNombre(inf(t, i, que(i, t.length)), faltaQue[1]), v: fe?.v }, { i, l: faltaQue[2].length }, fe);
        prev = { o: 'pend' };
        continue;
      }
      const aEq = ge.find((g) => g.eq && /\ba\s+$/.test(t.slice(0, g.i))),
        lov =
          /\b(?:lo|la|los|las)\s+[a-zñ]+/.test(t) &&
          vs.some(
            (v) =>
              /\b(?:lo|la|los|las)\s+$/.test(t.slice(0, v.i)) &&
              v.f.some((x) => /[pfxs]/.test(x.t) || (eq && !eq.yo && x.t === 'y')),
          ),
        rk = t.match(
          /\b(?:se encargan?|se encargara|me encargo|nos encargamos|se ocupa|a cargo del?|(?:en|a) manos del?|es del?|son del?|asume|toma|reemplaza a|en lugar de|en vez de|responsable)\b/,
        ),
        pasaA =
          aEq && V(new Set(['pasar', 'dar', 'dejar', 'encargar', 'asignar', 'entregar']), ['p', 'x', 'y', 'f', 'i']);
      // "Las va a soltar antes", "lo quiere llevar", "lo está viendo": no cambia de manos.
      const suelta = lov && (V(new Set(['querer', 'soltar', 'necesitar', 'pedir', 'saber', 'decir', 'dejar'])) || /\b(?:esta|estan)\s+[a-zñ]+ndo\b/.test(t));
      const actR = act || (lov ? ult : null),
        soloEq =
          eq &&
          (!vs.length || vs.every((v) => v.i > t.indexOf('(') && t.includes('('))) &&
          act &&
          /^\s*[-*•]?\s*(?:el|la|los|las)?\s*$/.test(t.slice(0, act.i)) &&
          new RegExp('^\\s*(?::|->|=>|→|-|=|,|con|para)\\s*' + literal(eq.x) + '\\s*(?:\\([^()]*\\))?\\s*[.;]?\\s*$').test(t.slice(act.i + act.l));
      if (
        actR &&
        !fe &&
        !du &&
        !nega(vs[0]) &&
        (soloEq ||
          (rk && /me encargo/.test(rk[0]) && act) ||
          (pasaA && !(infV && !/pasar|dejar|asignar|encargar/.test(infF.v))) ||
          (eqs.length &&
            ((lov && !suelta) || (rk && !/\bde\s+[a-z]+r\b/.test(t.slice(rk.index))) || (!vs.length && prev?.o === 'resp'))) ||
          (rk && ge.some((g) => g.eq) && /cargo|manos|es de|son de/.test(rk[0])) ||
          (act &&
            !vs.length &&
            new RegExp(
              '^\\s*[-*•]?\\s*' + (eq ? literal(eq.x) : '~') + '\\s*:?\\s*(?:de\\s+|con\\s+)?(?:el|la|los|las)?\\s*$',
            ).test(t.slice(0, act.i)) &&
            /^[\s.]*$/.test(t.slice(act.i + act.l))))
      ) {
        const n = pasaA
          ? [aEq.n]
          : /cargo|manos|es de|son de/.test(rk?.[0] || '')
            ? [ge.find((g) => g.eq).n]
            : /reemplaza/.test(rk?.[0] || '')
              ? [eq.n]
              : lov && eqs.length > 1 && eqs.some((g) => g.i > act?.i) && eqs.some((g) => g.i < (act?.i ?? 0))
                ? eqs.filter((g) => g.i > act.i).map((g) => g.n)
                : eqTodos.length
                  ? eqTodos
                  : [yo];
        add(
          { o: 'resp', t: actR.t.id, r: n.length > 1 ? n : n[0] },
          lov
            ? vs.find((v) => /\b(?:lo|la|los|las)\s+$/.test(t.slice(0, v.i)))
            : rk
              ? { i: rk.index, l: rk[0].length }
              : null,
        );
        ult = actR;
        prev = { o: 'resp' };
        continue;
      }
      // "Rosa hoy", "Bruno" al final: de quién es lo anterior
      if (
        act &&
        eq &&
        fe &&
        !vs.length &&
        new RegExp('^\\s*[-*•]?\\s*' + literal(eq.x) + '\\s*[:,-]?\\s*(?:el|la|los|las)?\\s*$').test(t.slice(0, act.i)) &&
        /^\s*(?:para|el|al|hasta)\b/.test(t.slice(act.i + act.l))
      ) {
        add({ o: 'fin', t: act.t.id, v: fe.v }, null, fe);
        if (eq.n !== act.t.r) add({ o: 'resp', t: act.t.id, r: eq.n });
        ult = act;
        prev = { o: 'fin', f: fe };
        continue;
      }
      if (
        act &&
        !fe &&
        /^\s*(?:lo|la|los|las)\s+(?:veo|hago|llevo|armo|redacto|termino|cierro)\s+yo\b/.test(t.slice(act.i + act.l))
      ) {
        add({ o: yo === act.t.r ? 'sobre' : 'resp', t: act.t.id, r: yo }, yoV);
        ult = act;
        continue;
      }
      // "Rosa los anexos", después de "Bruno revisa las etiquetas"
      {
        const y = r.at(-1),
          k = eq && t.slice(eq.i + eq.l).match(/^\s+(?=(?:el|la|los|las)\s+[a-zñ]{4,})/);
        if (
          k &&
          !eq.i &&
          !vs.length &&
          !ac.length &&
          y?.op.o === 'pend' &&
          y.op.r &&
          /^[A-ZÁÉÍÓÚ][a-záéíóúñ]+(?:ar|er|ir)\s/.test(y.op.q)
        ) {
          add(
            {
              o: 'pend',
              id: 'p' + (o + A),
              r: eq.n,
              q:
                y.op.q.split(' ')[0] +
                ' ' +
                dicho(A + eq.i + eq.l + k[0].length, fe?.ti > eq.i ? A + fe.ti : id.b - (/[.,;\s]+$/.exec(t)?.[0].length || 0)).replace(/\s+(?:para\s+)?(?:el\s+)?$/, ''),
              v: fe?.v,
            },
            null,
            fe,
          );
          continue;
        }
      }
      // "Bruno limpia desde el lunes"
      {
        const fd0 = fs.find((q) => q.desde),
          v = eq && fd0 && vs.find((v) => v.f.some((x) => /[pf]/.test(x.t))),
          y =
            v &&
            s.t.find(
              (x) =>
                (act ? act.t === x : x.r === eq.n) &&
                !x.hecho &&
                raiz(nor(x.n).split(' ')[0]).slice(0, 5) === v.f[0].v.slice(0, 5),
            );
        if (y) {
          add({ o: 'ini', t: y.id, v: fd0.v }, v, fd0);
          if (y.r !== eq.n) add({ o: 'resp', t: y.id, r: eq.n }, v);
          ult = { t: y };
          continue;
        }
      }
      const uo = r.at(-1);
      if (
        eqs.length === 1 &&
        uo?.op.o === 'pend' &&
        !uo.op.r &&
        !act &&
        lov &&
        vs.length === 1 &&
        uo.fin <= o + sigIni + 2
      ) {
        uo.op.r = eq.n;
        if (fe) uo.op.v = fe.v;
        uo.fin = o + finIdea;
        continue;
      }
      if (
        eqs.length &&
        !vs.length &&
        !ac.length &&
        uo?.op.o === 'pend' &&
        !uo.op.r &&
        !mira.some(
          (w) =>
            !nombra(w) &&
            !/^(?:lunes|martes|miercoles|jueves|viernes|manana|enero|febrero|diciembre|proxima|semana)$/.test(w),
        )
      ) {
        uo.op.r = eqTodos.length > 1 ? eqTodos : eqTodos[0];
        if (fe && !uo.op.v) {
          uo.op.v = fe.v;
        }
        uo.fin = o + finIdea;
        continue;
      }
      if (
        fe &&
        !vs.length &&
        !ac.length &&
        !ge.length &&
        uo?.op.o === 'pend' &&
        !uo.op.v &&
        !mira.filter(
          (w) => !/^(?:lunes|martes|miercoles|jueves|viernes|manana|enero|febrero|diciembre|proxima|semana)$/.test(w),
        ).length
      ) {
        uo.op.v = fe.v;
        uo.fin = o + finIdea;
        continue;
      }
      // Cambia la fecha
      const otraCosa =
          debe &&
          ((w) =>
            w &&
            w.f.some((x) => x.t === 'i') &&
            !['fin', 'mov', 'mas', 'menos', 'ini'].some((k) => GR[k].has(w.f[0].v)) &&
            !/^(?:estar|hacer|tener)$/.test(w.f[0].v))(verbos(t.slice(debe.index + debe[0].length))[0]),
        objFin =
          X &&
          fe &&
          !otraCosa &&
          (act || !sobra) &&
          !(infV && !GR.fin.has(infF.v) && !GR.mov.has(infF.v) && !GR.mas.has(infF.v) && !GR.menos.has(infF.v)) &&
          (vFin ||
            vMas ||
            vMen ||
            (act && V('estar', ['i', 'f'])) ||
            (vMov && (act || !eq) && !(vMov.w === 'es' && !act)) ||
            (t.match(/\bhasta\b|\bseguir\b|\bsigue\b/) && act && !eq) ||
            (!vs.length && act && (prev?.o === 'fin' || prev?.o === 'ini' || prev == null) && !(eq && !prev))) &&
          !/\bdepende\b/.test(t);
      if (objFin && !(tar && infV && !act)) {
        // "Se adelanta al 28" y terminaba el 19 de enero: es el 28 anterior, no el siguiente.
        const lado = (fe.sinMes || fe.finDeMes) && !nega(vMas || vMen) && (V(new Set(['adelantar'])) ? -1 : V(new Set(['atrasar', 'retrasar', 'postergar', 'extender', 'alargar'])) ? 1 : 0);
        if (lado && (fe.v0 - X.t.b) * lado <= 0) {
          const suDia = dia(fe.v0).getUTCDate();
          const esSuDia = (n) => dia(fe.finDeMes ? n + 1 : n).getUTCDate() === (fe.finDeMes ? 1 : suDia);
          let n = fe.v0 + lado;
          while (Math.abs(n - X.t.b) < 45 && ((n - X.t.b) * lado <= 0 || !esSuDia(n))) n += lado;
          if (ant(n) >= hoy && esSuDia(n) && (n - X.t.b) * lado > 0) Object.assign(fe, { v: ant(n), v0: n, a: sig(n) });
        }
        // "Pasó del 19 al 27", y terminaba el 19: cambia el fin, no el inicio.
        const deSuFin = rg.length > 1 && rg[0].v0 === X.t.b && X.t.a < X.t.b && /\b(?:pas|adelant|atras|retras|exten|extien|alarg)[a-z]*\s+(?:del?|desde\s+el)\s+$/.test(t.slice(0, rg[0].i));
        if (rg.length && !deSuFin && !V(new Set(['mover', 'pasar', 'cambiar', 'correr', 'reprogramar', 'postergar']))) {
          add({ o: 'ini', t: X.t.id, v: rg[0].a, rango: true }, null, rg[0]);
        }
        if (!vs.length && prev?.o === 'ini') add({ o: 'ini', t: X.t.id, v: fe.a }, null, fe);
        else {
          add(
            { o: 'fin', t: X.t.id, v: fe.v },
            vFin || vMas || vMen || (vMov && !/^(es|va|van)$/.test(vMov.w) ? vMov : null),
            fe,
          );
          if (eqs.length === 1 && lov && act && !vMov && eq.n !== act.t.r) add({ o: 'resp', t: act.t.id, r: eq.n });
        }
        for (const a of junto) add({ o: 'fin', t: a.t.id, v: fe.v });
        prev = { o: !vs.length && prev?.o === 'ini' ? 'ini' : 'fin', f: fe };
        ult = X;
        continue;
      }
      if (act && fe && prev?.o === 'mover' && !vs.length) {
        add({ o: 'fin', t: act.t.id, v: fe.v }, null, fe);
        ult = act;
        continue;
      }

      const hace = V(
          new Set([
            'hacer',
            'armar',
            'preparar',
            'elaborar',
            'realizar',
            'redactar',
            'tener',
            'sacar',
            'presentar',
            'completar',
          ]),
        ),
        limpio =
          act &&
          /^\s*(?:(?:para|el|la|los|las|del|desde|hasta|al|a|en|antes|hoy|manana|ya|mismo)\b|[.,;]|$)/.test(
            t.slice(act.i + act.l),
          );
      const hace0 = hace || (!infV && !eq && !exS && V(new Set(['enviar', 'mandar'])));
      if (
        hace0 &&
        act &&
        fe &&
        !otraCosa &&
        limpio &&
        !/\bde(?:l)?\s+(?:(?:el|la|los|las)\s+)?$/.test(t.slice(0, act.i)) &&
        !nega(hace0) &&
        !hace0.f.every((x) => x.t === 'a') &&
        !(ext && !eq && hace)
      ) {
        if (rg.length) add({ o: 'ini', t: act.t.id, v: rg[0].a }, null, rg[0]);
        add({ o: 'fin', t: act.t.id, v: fe.v }, hace0, fe);
        if (eqs.length === 1 && eq.n !== act.t.r) add({ o: 'resp', t: act.t.id, r: eq.n });
        ult = act;
        prev = { o: 'fin', f: fe };
        continue;
      }
      // Pendientes
      const pide = t.match(
          /\b(?:necesito|necesitamos|quiero|queremos|pedirle|decirle|que|avisarle|recordarle)\s+(?:a\s+)?(?=[a-zñ]+)/,
        ),
        quePer =
          eq &&
          /\b(?:que|necesito que|quiero que)\s+$/.test(t.slice(0, eq.i)) &&
          vs.find((v) => v.i > eq.i && v.f.some((x) => x.t === 's'));
      let vP = null;
      const favor = eq && /^\s*,?\s*(?:por favor|porfa|porfavor)\b/.test(t.slice(eq.i + eq.l)),
        trasEq = eq && vs.find((v) => v.i > eq.i && !v.f.every((x) => /[dg]/.test(x.t)));
      q =
        !vs.length &&
        !act &&
        t.match(
          /^\s*[-–]?\s*(?:elaboracion|preparacion|redaccion|coordinacion|actualizacion|correccion|eliminacion|consolidacion|capacitacion|depuracion|validacion|digitacion|transcripcion|impresion|programacion|entrega|envio|sustentacion|revision)\b/,
        );
      if (
        (q &&
          (/^\s*[-–*•]/.test(t) ||
            fe ||
            eq ||
            /^\s*(?:elaboracion|preparacion|redaccion|actualizacion|correccion|eliminacion)/.test(t))) ||
        (q && /[-*•]/.test(texto.slice(0, 2)))
      ) {
        const rs = eqTodos;
        add(
          {
            o: 'pend',
            id: 'p' + (o + A),
            r: rs.length > 1 ? rs : rs[0] || null,
            q: que(
              0,
              t.length,
              eqs.map((g) => ({ i: g.i, l: g.l })),
            ),
            v: fe?.v,
          },
          { i: q[0].search(/[a-z]/), l: q[0].trim().replace(/^[-–]\s*/, '').length },
          fe,
        );
        prev = { o: 'pend' };
        continue;
      }
      const leToca = t.match(/\b(?:le toca|le toco|le encargo|pedirle|le pedi|encargarle)\s+a\s+/),
        quienA = leToca && ge.find((g) => g.eq && g.i === leToca.index + leToca[0].length);
      if (quienA) {
        const a = quienA.i + quienA.l;
        const w = t.slice(a).match(/^\s*(?:que\s+)?/)[0].length;
        add(
          { o: 'pend', id: 'p' + (o + A), r: quienA.n, q: inf(t, a + w, que(a + w, t.length)), v: fe?.v },
          { i: leToca.index, l: leToca[0].trim().length },
          fe,
        );
        prev = null;
        continue;
      }
      {
        const g =
            infV && /^(?:recordar|decir|pedir|avisar|encargar)$/.test(infF.v) && ge.find((g) => g.eq && g.i > infV.i),
          k = g && t.slice(g.i + g.l).match(/^\s+que\s+(?:me\s+|nos\s+)?(?=([a-zñ]+))/),
          w = k && formas(k[1]).find((x) => /[sp]/.test(x.t));
        if (w) {
          const a = g.i + g.l + k[0].length;
          add(
            { o: 'pend', id: 'p' + (o + A), r: g.n, q: may(que(a, t.length).replace(/^\S+/, w.v)), v: fe?.v },
            infV,
            fe,
          );
          prev = { o: 'pend' };
          continue;
        }
      }
      {
        const k =
            infV &&
            fe &&
            /^(?:decir|avisar|comunicar|informar|confirmar)$/.test(infF.v) &&
            t.match(/\bque\s+(?=(?:el|la|los|las)\s)/),
          j = k && k.index > infV.i && k.index + k[0].length,
          sub = j && leer(p, or(A + j, id.b), s, 0).filter((x) => /^(?:fin|ini|mover)$/.test(x.op.o));
        if (sub?.length) {
          const dd = m[A + j];
          add({ o: 'pend', id: 'p' + (o + A), r: null, q: may(dicho(A + infV.i, id.b).replace(/[\s.;,]+$/, '')) }, infV);
          for (const x of sub) {
            add(x.op);
            const y = r.at(-1);
            y.v = x.v && { i: x.v.i + o + dd, l: x.v.l };
            y.f = x.f && { ...x.f, i: x.f.i + x.ini + dd - sigIni };
          }
          prev = null;
          continue;
        }
      }
      if (infV && !/^(?:ser|estar|haber|poder|tener|parecer|ir|esperar|necesitar|querer)$/.test(infF.v)) {
        const paraQ =
            /\b(?:tarea|encargo|pendiente)s?\s+(?:para|de)\s/.test(inf0[0]) && ge.find((g) => g.eq && g.i < infV.i),
          cola = paraQ ? [paraQ] : eqs.filter((g) => g.i > infV.i && /(?:[,(–-]|\s-)\s*$/.test(t.slice(0, g.i))),
          rs = [...new Set(cola.map((g) => g.n))];
        const uf = paraQ
          ? []
          : cola.map((g) => {
              const k = t.slice(0, g.i).search(/[\s,(–-]+$/);
              return { i: k, l: g.i + g.l - k };
            });
        add(
          {
            o: 'pend',
            id: 'p' + (o + A),
            r: rs.length > 1 ? rs : rs[0] || (/\bme\s+(?:falta|toca|queda|resta)/.test(inf0[0]) ? yo : null),
            q: conNombre(que(infV.i, t.length, uf)),
            v: fe?.v,
          },
          infV,
          fe,
        );
        if (tar) ult = tar;
        prev = { o: 'pend' };
        continue;
      }
      if ((eq && !eq.yo && trasEq) || quePer) {
        v = quePer || trasEq;
        const md = debe && debe.index >= eq.i ? debe : null;
        const ft =
            (v.f.some((x) => x.t === 'a') && !v.f.some((x) => /[pfs]/.test(x.t))) ||
            (!md && !fe && v.f.some((x) => x.t === 'x')),
          a = md ? md.index + md[0].length : v.i,
          sg = md ? verbos(t.slice(a))[0] : v;
        if (
          sg &&
          !ft &&
          !nega(v) &&
          !(GR.quieto.has(es(sg).v) && sg === v && !favor) &&
          v.f[0].v !== 'ser' &&
          // "Hugo se demora con la base" cuenta un atraso, no le deja una tarea.
          !(!md && /^(?:atrasar|retrasar|demorar|adelantar)$/.test(es(sg).v)) &&
          (md || !/^\s+que\b/.test(t.slice(v.i + v.l)))
        ) {
          const vi = md ? { i: md.index, l: md[0].trim().length } : v,
            k = md ? a : v.i;
          const qq = conNombre(
            md ? que(a, t.length) : inf(t, v.i, que(v.i, t.length)),
            t.slice(0, v.i).match(/\b(lo|la|los|las)\s+$/)?.[1],
          );
          if (
            (qq.split(' ').length > 1 || (fe && !(eqTodos.length > 1 && fs.length > 1))) &&
            !(tar && !fe && (GR.ini.has(es(sg).v) || (!md && GR.fin.has(es(v).v))))
          ) {
            add({ o: 'pend', id: 'p' + (o + A), r: eqTodos.length > 1 ? eqTodos : eq.n, q: qq, v: fe?.v }, vi, fe);
            if (tar) ult = tar;
            prev = { o: 'pend' };
            continue;
          }
        }
      } else if (eq && !eq.yo && !PREP.test(t.slice(0, eq.i))) {
        const w = t
          .slice(eq.i + eq.l)
          .match(
            /^\s*(?:(?:ya|me|nos|se|le|les|lo|la|los|las|hoy|manana|recien|tambien)\s+)*([a-zñ]{4,}(?:a|e|an|en|ara|aran|era|ira))\b/,
          );
        if (
          w &&
          !VACIA.has(w[1]) &&
          !ac.some((x) => x.i <= eq.i + eq.l + w[0].length && x.i + x.l > eq.i + eq.l) &&
          fe
        ) {
          const k = eq.i + eq.l + w[0].length - w[1].length;
          add({ o: 'pend', id: 'p' + (o + A), r: eq.n, q: que(k, t.length), v: fe?.v }, { i: k, l: w[1].length }, fe);
          prev = { o: 'pend' };
          continue;
        }
      }
      // Yo
      if (tras && act && yoV && GR.ini.has(es(yoV).v)) {
        add({ o: 'sobre', t: act.t.id });
        ult = act;
        continue;
      }
      q = t.match(/\b(?:tengo que|debo|voy a|me toca|me encargo de|quede en)\s+/);
      if (q || (yoV && !nega(yoV) && (!GR.quieto.has(es(yoV).v) || (/^aviso$/.test(yoV.w) && aEq0(t.slice(yoV.i)))) && (fe || !GR.ped.has(es(yoV).v)))) {
        const a = q ? q.index + q[0].length : yoV.i,
          qq =
            q && act && lov && act.i < q.index
              ? may(t.slice(a).match(/^[a-zñ]+/)[0]) +
                ' ' +
                dicho(A + t.slice(0, act.i).search(/(?:\b(?:el|la|los|las)\s+)?$/), A + act.i + act.l)
              : q
                ? conNombre(que(a, t.length))
                : conNombre(inf(t, a, que(a, t.length, ge.filter((g) => g.yo))), t.slice(0, a).match(/\b(lo|la|los|las)\s+$/)?.[1]);
        if ((qq.split(' ').length > 1 || fe) && !fp) {
          add(
            { o: 'pend', id: 'p' + (o + A), r: yo, q: qq, v: fe?.v },
            q ? { i: q.index, l: q[0].trim().length } : yoV,
            fe,
          );
          prev = { o: 'pend' };
          continue;
        }
      }
      // "Hoy se envía el reporte", "vamos a revisar"
      q = t.match(/\bse\s+([a-zñ]+)/) || t.match(/\bvamos a\s+(?=[a-zñ]+r)/);
      // "El 24 no se trabaja" y "no vamos a hacer la prueba el 28" no dejan nada por hacer.
      const noSeHace = q && /\b(?:no|ni|nunca|tampoco)\s+$/.test(t.slice(0, q.index)) && !/\bhasta\b/.test(t.slice(q.index));
      if (q && !tar?.nada && !noSeHace) {
        const w = q[1] && formas(q[1]).find((x) => /[pf]/.test(x.t));
        if (
          // "La reunión se pasa al 29" cambia algo que no está en el plan: no es una tarea.
          !(w && !act && /^(?:pasar|mover|correr|cambiar|postergar|reprogramar|aplazar|posponer|adelantar|atrasar|retrasar)$/.test(w.v)) &&
          ((w && !GR.quieto.has(w.v) && (fe || (w.t === 'f' && !act))) || (!q[1] && !(act && !fe && false))) &&
          !(act && fe && GR.fin.has(w?.v))
        ) {
          const a = q.index + (q[1] ? 3 : q[0].length);
          // "Los cuestionarios se imprimen el 29" se llama "Imprimir los cuestionarios",
          // no "Imprimir".
          const desde = Math.max(0, ...fs0.filter((f) => f.i < q.index).map((f) => f.i + f.l));
          const suj = q[1] && t.slice(desde, q.index).match(/(?:^\s*|[,;:]\s*|\by\s+)((?:el|la|los|las)\s+[a-zñ][^,;:.]{2,70}?)\s*$/);
          const cosa = suj && (/\sque\s/.test(suj[1]) || !vs.some((y) => y.i >= q.index - suj[1].length && y.i < q.index)) ? dicho(A + q.index - suj[0].length + suj[0].indexOf(suj[1]), A + q.index).trim().replace(/^\S+/, (x) => x.toLowerCase()) : '';
          const conCosa = (dice) => (cosa ? dice.replace(/^\S+/, (x) => `${x} ${cosa}`) : dice);
          add(
            {
              o: 'pend',
              id: 'p' + (o + A),
              r: null,
              q: q[1] ? conCosa(inf(t, a, que(a, t.length))) : que(a, t.length),
              v: fe?.v,
            },
            { i: a, l: q[1] ? q[1].length : t.slice(a).match(/^[a-zñ]+/)[0].length },
            fe,
          );
          prev = { o: 'pend' };
          continue;
        }
      }
      for (const a of ac) add({ o: 'sobre', t: a.t.id });
      if (ac.length) ult = ac.at(-1);
      prev = null;
    }
    // Dicho dos veces, vale lo último: "la ve Daniel, no, Daniel no puede, la ve Rita".
    const vale = (x) => !/^(?:fin|ini|resp)$/.test(x.op.o) || !r.some((y, k) => k > r.indexOf(x) && y.op.o === x.op.o && y.op.t === x.op.t);
    // "Queda para el 7, es un día menos": son el mismo cambio.
    const contado = (x) => x.op.o === 'mover' && x.op.k && r.some((y) => y !== x && y.op.o === 'fin' && y.op.t === x.op.t && y.ini < x.ini && mas(s.t.find((q) => q.id === x.op.t).b, x.op.k) === y.op.v);
    // "No llega, pasa al 4": con el día nuevo, el riesgo ya está dicho.
    const madreDe = (id) => s.t.find((q) => q.id === id)?.madre ?? id;
    const resuelto = (x) => x.noLlega && r.some((y) => /^(?:fin|mover)$/.test(y.op.o) && y.ini >= x.ini && y.ini - x.fin < 200 && madreDe(y.op.t) === madreDe(x.op.t));
    const ideasLeidas = r.filter((x) => vale(x) && !contado(x) && !resuelto(x)).filter((x) => x.op.o !== 'sobre' || !r.some((y) => y !== x && y.op.t === x.op.t && y.op.o !== 'sobre'));
    const todas = conLoDeLaReunion(ideasLeidas, texto, { inicio: o, piezas: () => piezas(p0, texto, s), plan: s, hoy, equipo: nombresEquipo });
    todas.forEach((x) => { if (x.op.o === 'pend' && !x.op.id) x.op.id = 'p' + x.ini; });
    return todas;
  }
  return { leer, piezas, quienes, fechas, acts, durs, vocabulario: propios };
}
// "prepara la paleta" se guarda como "Preparar la paleta"
const inf = (t, i, q) => {
  const w = t.slice(i).match(/^[a-zñ]+/)?.[0],
    v = w && (VB.get(w) || [])[0];
  return v && v.t !== 'i' ? may(q.replace(/^\S+/, v.v)) : q;
};
