// Cómo se dice lo que cambió: un icono, qué y el dato nuevo. Lo usan la nota
// que se está escribiendo, las notas guardadas y lo que hay detrás de una fecha.
import { Avatar } from '../../../components/ui.jsx';
import {
  IconAlguienDelEquipo, IconAusencia, IconAyuda, IconDesplegar, IconEntidad, IconEstadoPendiente, IconFijar, IconHecha, IconNovedadComentario, IconRehacer, IconReanudar, IconRiesgo, IconSecCalendario, IconSecDecisiones, IconSecEntregables, IconSecEsperas, IconSecReuniones, IconSeleccionar, IconSoloTexto, IconTeclaPersona,
} from '../../../lib/icons.js';
import { conDia, corta, deIso, enDias } from '../../../lib/notas-plan/dias.js';
import { TIPO_LECCION_LABEL } from '../../../lib/lecciones.js';
import { loQueFalta } from '../../../lib/notas-plan/filas.js';
import { horaDicha } from '../../../lib/notas-plan/horas.js';

export const ICONO_DE_TIPO = {
  quiza: IconAyuda, cambia: IconSecCalendario, mover: IconSecCalendario, fin: IconSecCalendario, ini: IconSecCalendario,
  sigue: IconSecEsperas, espera: IconSecEsperas, enespera: IconSecEsperas, pend: IconSeleccionar, dec: IconSecDecisiones, resp: IconTeclaPersona,
  abierta: IconEstadoPendiente, siguen: IconSecCalendario, vencidas: IconSecCalendario, hecho: IconHecha, hechop: IconHecha, cierra: IconHecha, llego: IconHecha, sinriesgo: IconHecha, riesgo: IconRiesgo, igual: IconFijar, ent: IconSecEntregables, cita: IconSecReuniones, tema: IconSecReuniones, ausencia: IconAusencia, solo: null,
};

// El color de lo que cambia: el del proyecto; ámbar lo que está en duda o tiene
// un problema, y verde lo que terminó o llegó.
const TONO = {
  sobre: 'var(--text-faint)', quiza: 'var(--warn)', abierta: 'var(--warn)', enespera: 'var(--warn)', riesgo: 'var(--warn)',
  llego: 'var(--success)', hecho: 'var(--success)', hechop: 'var(--success)', cierra: 'var(--success)', sinriesgo: 'var(--success)',
};
export const tonoDe = (op) => TONO[op] ?? 'var(--np-color)';

const Paso = ({ de, a }) => <>{de && <s>{de}</s>} <b>{a}</b></>;
const nombres = (r) => [].concat(r ?? []).filter(Boolean);
const juntos = (r) => nombres(r).join(' y ');
const conHora = (dia, hora) => (hora ? `${dia}, ${horaDicha(hora)}` : dia);
// Cuánto se corre lo que sigue: los días hábiles, o semanas si son justas.
const cuantoSeCorre = (k) => {
  const semanas = Math.abs(k) / 5;
  const cuanto = Number.isInteger(semanas) ? `${semanas} ${semanas === 1 ? 'semana' : 'semanas'}` : enDias(k);
  return `${cuanto} ${k > 0 ? 'después' : 'antes'}`;
};

// "También Revisión del instrumento", o cuántas son si hay varias.
const lasVencidas = (op, base) => {
  const suyas = op.cuales.map((id) => base.t.find((t) => t.id === id)?.n).filter(Boolean);
  return suyas.length > 1 ? `También las ${suyas.length} vencidas` : `También ${suyas[0]}`;
};

// Lo que va a Horarios y no al cronograma.
const rotuloDeAusencia = (nombre, a, v) => ({ Icono: IconAusencia, que: `${nombre} no trabaja`, dato: <b>{a === v ? conDia(a) : `${conDia(a)} al ${conDia(v)}`}</b> });
// Un entregable, una reunión o un tema: lo que se dice y no es del cronograma.
function rotuloFueraDelPlan(op, base) {
  const Icono = ICONO_DE_TIPO[op.o];
  if (op.o === 'cita') return { Icono, que: op.q, dato: <b>{conHora(corta(op.v), op.hora)}</b>, quien: [] };
  if (op.o === 'tema') return { Icono, que: op.q, dato: <b>Siguiente reunión</b>, quien: [] };
  const e = (base.ent ?? []).find((x) => x.id === op.id);
  if (!e) return null;
  return { Icono, que: e.n, dato: op.que === 'fecha' ? <Paso de={e.v ? corta(e.v) : ''} a={corta(op.v)} /> : <b>{op.que === 'conforme' ? 'Visto bueno del cliente' : 'Visto bueno'}</b>, quien: [] };
}

// Lo que leyó la nota mientras se escribe. `quien`: de quién es, para su cara.
export function rotuloDeLectura(op, plan, base) {
  const t = op.t && plan.t.find((x) => x.id === op.t);
  const antes = op.t && base.t.find((x) => x.id === op.t);
  const suelto = (p) => op.id && [...p.e, ...p.p, ...(p.notas ?? [])].find((x) => x.id === op.id);
  const Icono = ICONO_DE_TIPO[op.o];
  switch (op.o) {
    case 'fin': case 'mover': return t && antes ? { Icono, que: t.n, dato: <Paso de={t.b !== antes.b ? corta(antes.b) : ''} a={conHora(corta(t.b), op.hora)} />, quien: t.rs } : null;
    case 'ini': return t ? { Icono, que: t.n, dato: <b>desde el {conHora(corta(t.a), op.hora)}</b>, quien: t.rs } : null;
    case 'quiza': return t ? { Icono, que: t.n, dato: t.quiza ? <b>{corta(t.quiza)}?</b> : null } : null;
    case 'hecho': return t ? { Icono, que: t.n, dato: <b>Terminado</b> } : null;
    case 'abierta': return t ? { Icono, que: t.n, dato: <b>Sigue hasta {op.q}</b> } : null;
    case 'enespera': return t ? { Icono, que: t.n, dato: <b>En espera</b>, falta: loQueFalta(op, base.personas), quien: t.rs } : null;
    case 'siguen': return {
      Icono: op.v === 'quedan' ? IconFijar : Icono, que: op.total ? 'Todo lo pendiente' : op.v === 'todos' || op.todo ? 'Todo lo demás' : 'Lo que sigue',
      dato: <b>{op.v === 'quedan' ? 'Se mantiene' : op.k ? cuantoSeCorre(op.k) : 'Se mueve igual'}</b>,
    };
    case 'vencidas': return { Icono, que: lasVencidas(op, base), dato: <b>{cuantoSeCorre(op.k)}</b> };
    case 'riesgo': return t ? { Icono, que: t.n, dato: <b>Problema</b> } : null;
    case 'sinriesgo': return t ? { Icono, que: t.n, dato: <b>Resuelto</b> } : null;
    case 'resp': return t ? { Icono, que: t.n, dato: <b>{juntos(op.r)}</b> } : null;
    case 'espera': return { Icono, que: op.q || 'En espera', dato: op.v ? <b>{conHora(corta(op.v), op.hora)}</b> : null };
    case 'llego': return suelto(base) ? { Icono, que: suelto(base).n, dato: <b>Recibido</b> } : null;
    case 'cierra': case 'hechop': return suelto(base) ? { Icono, que: suelto(base).n, dato: <b>Terminado</b> } : null;
    case 'cambia': return suelto(plan)?.v ? { Icono, que: suelto(plan).n, dato: <Paso de={suelto(base)?.v ? corta(suelto(base).v) : ''} a={conHora(corta(suelto(plan).v), op.hora)} /> } : null;
    case 'pend': return { Icono, que: op.q || 'Pendiente', dato: op.v ? <b>{conHora(corta(op.v), op.hora)}</b> : null, quien: nombres(op.r) };
    case 'dec': return { Icono, que: 'Decisión', dato: null };
    case 'ausencia': return rotuloDeAusencia(op.r, op.a, op.v);
    case 'ent': case 'cita': case 'tema': return rotuloFueraDelPlan(op, base);
    case 'sobre': return !op.igual ? null : op.anotado ? { Icono: IconFijar, que: op.anotado, dato: <b>Ya anotado</b> } : t ? { Icono: IconFijar, que: t.n, dato: <b>{corta(t.b)}, sin cambios</b>, quien: t.rs } : { Icono: IconFijar, que: 'Sin cambios', dato: null };
    default: return null;
  }
}

// Lo que la frase deja donde está: "todo se atrasa un día, menos el informe".
export const rotulosDeLectura = (op, plan, base) => [
  rotuloDeLectura(op, plan, base),
  ...(op.o === 'siguen' ? op.menos ?? [] : []).map((id) => plan.t.find((t) => t.id === id)).filter(Boolean)
    .map((t) => ({ Icono: IconFijar, que: t.n, dato: <b>Se mantiene</b>, quien: t.rs, aparte: t.id })),
].filter(Boolean);

// Una opción de lo que se pregunta: todavía no está en el plan.
export function rotuloDeOpcion(op, base, mas) {
  if (['ent', 'cita', 'tema'].includes(op.o)) return rotuloFueraDelPlan(op, base);
  // Un encargo parecido a otro ya anotado.
  if (op.ya === 'anotado') return { Icono: IconFijar, que: 'Es el mismo', dato: <b>{op.anotado}</b>, quien: [] };
  if (op.ya === 'otro') return { Icono: ICONO_DE_TIPO.pend, que: 'Es otro', dato: <b>{op.q}</b>, quien: nombres(op.r) };
  if (op.o === 'espera') return { Icono: ICONO_DE_TIPO.espera, que: op.q, dato: <b>Llega el {corta(op.v)}</b>, quien: [] };
  if (op.o === 'dec') return { Icono: ICONO_DE_TIPO.dec, que: 'Anotar como decisión', dato: null, quien: [] };
  if (op.o === 'pend') return { Icono: ICONO_DE_TIPO.pend, que: op.q, dato: <b>{conHora(corta(op.v), op.hora)}</b>, quien: nombres(op.r) };
  if (op.o === 'ausencia') return { ...rotuloDeAusencia(op.r, op.a, op.v), quien: [op.r] };
  if (op.o === 'leccion') return { Icono: op.tipo === 'repetir' ? IconHecha : IconRehacer, que: TIPO_LECCION_LABEL[op.tipo], dato: null, quien: [] };
  if (op.o === 'vencidas') return { Icono: ICONO_DE_TIPO.vencidas, que: lasVencidas(op, base), dato: <b>{cuantoSeCorre(op.k)}</b>, quien: [] };
  if (op.o === 'quien') return { Icono: IconTeclaPersona, que: op.nombre, dato: op.nombre.startsWith(op.dicho) ? null : <s>{op.dicho}</s>, quien: [op.n] };
  // El proyecto entero: la última fecha de lo que falta.
  if (op.o === 'siguen' && op.total) return { Icono: ICONO_DE_TIPO.siguen, que: 'Todo lo pendiente', dato: <Paso de={corta(op.total)} a={corta(mas(op.total, op.k))} />, quien: [] };
  if (op.o === 'cierra') {
    const n = (base.notas ?? []).find((x) => x.id === op.id);
    return n ? { Icono: ICONO_DE_TIPO.cierra, que: n.n, dato: <b>Terminado</b>, quien: n.rs } : null;
  }
  const t = base.t.find((x) => x.id === op.t);
  if (!t) return null;
  if (op.ya === 'mismo') return { Icono: IconFijar, que: op.k > 0 ? 'Es el mismo atraso' : 'Es el mismo adelanto', dato: <b>{corta(t.b)}</b>, quien: [] };
  if (op.ya === 'suma') return { Icono: IconSecCalendario, que: `${enDias(op.k)} más`, dato: <Paso de={corta(t.b)} a={corta(op.v ?? mas(t.b, op.k))} />, quien: [] };
  const Icono = ICONO_DE_TIPO[op.o];
  const fin = op.o === 'fin' ? op.v : op.o === 'mover' ? mas(t.b, op.k) : null;
  const dato = fin != null ? <Paso de={fin === t.b ? '' : corta(t.b)} a={conHora((op.porDia ? conDia : corta)(fin), op.hora)} />
    : op.o === 'siguen' ? <b>Se mantiene</b> : op.o === 'enespera' ? <b>En espera</b>
    : op.o === 'ini' ? <Paso de={corta(t.a)} a={corta(op.v)} />
      : op.o === 'hecho' ? <b>{op.completo ? 'Terminado por completo' : 'Terminado'}</b>
        : op.o === 'resp' ? <b>{juntos(op.r)}</b>
          : op.o === 'abierta' ? <b>Sigue hasta {op.q}</b> : null;
  return { Icono: op.o === 'siguen' ? IconFijar : Icono, que: t.n, dato, quien: op.o === 'resp' ? [] : t.rs, ...(op.o === 'enespera' ? { falta: loQueFalta(op, base.personas) } : {}) };
}

// Qué responder de una frase que no se entendió. El nombre de la actividad va una
// vez, encima de las opciones.
export function rotuloDeSugerencia(op) {
  switch (op.o) {
    case 'hecho': return { Icono: IconHecha, que: 'Terminado' };
    case 'fin': return { Icono: IconSecCalendario, que: `Termina el ${corta(op.v)}` };
    case 'ini': return { Icono: IconReanudar, que: `Empieza el ${corta(op.v)}` };
    case 'mover': return { Icono: IconSecCalendario, que: `Se ${op.k > 0 ? 'atrasa' : 'adelanta'} ${enDias(op.k)}` };
    case 'riesgo': return { Icono: IconRiesgo, que: 'Problema' };
    case 'resp': return { Icono: IconTeclaPersona, que: `A cargo de ${juntos(op.r)}` };
    case 'otra-fecha': return { Icono: IconSecCalendario, que: 'Cambiar la fecha final' };
    case 'comentario': return { Icono: IconSoloTexto, que: 'Solo un comentario' };
    default: return null;
  }
}

// Lo que quedó guardado con la nota (lib/plan-de-nota.js).
const diaValido = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') ? deIso(iso) : null);
const enCorto = (iso) => (diaValido(iso) == null ? iso ?? '' : corta(diaValido(iso)));
export function rotuloDeCambio(c, { sinNombre = false } = {}) {
  const que = sinNombre ? '' : c.nombre ?? '';
  const paso = <Paso de={c.de === c.a ? '' : enCorto(c.de)} a={conHora(enCorto(c.a), c.hora)} />;
  switch (c.que) {
    case 'fecha': return { Icono: IconSecCalendario, que, dato: paso };
    case 'inicio': return { Icono: IconSecCalendario, que: que || 'Inicio', dato: paso };
    case 'en_espera': return { Icono: IconSecEsperas, que, dato: <b>En espera</b>, falta: c.a ? { ...loQueFalta({ q: c.a, de: c.de, delEquipo: c.delEquipo }), v: undefined } : null };
    case 'empezo': return { Icono: IconSecCalendario, que, dato: <b>En marcha</b> };
    case 'hecha': return { Icono: IconHecha, que, dato: <b>Terminado</b> };
    case 'responsable': return { Icono: IconTeclaPersona, que, dato: <b>{c.a}</b> };
    case 'riesgo': return { Icono: IconRiesgo, que, dato: <b>Problema</b> };
    case 'sin_cambios': return { Icono: IconFijar, que: que || 'Sin cambios', dato: que ? <b>Sin cambios</b> : null };
    case 'sin_riesgo': return { Icono: IconHecha, que, dato: <b>Resuelto</b> };
    case 'abierta': return { Icono: IconEstadoPendiente, que, dato: c.a ? <b>Sigue hasta {c.a}</b> : null };
    case 'quizas': return { Icono: IconAyuda, que, dato: c.a ? <b>{enCorto(c.a)}?</b> : null };
    case 'espera': return { Icono: IconSecEsperas, que: que || 'En espera', dato: c.a ? <b>{conHora(enCorto(c.a), c.hora)}</b> : null };
    case 'llego': return { Icono: IconHecha, que, dato: <b>Recibido</b> };
    case 'pendiente': return { Icono: IconSeleccionar, que: que || 'Pendiente', dato: c.a ? <b>{conHora(enCorto(c.a), c.hora)}</b> : null };
    case 'ausencia': return diaValido(c.a) == null ? null : rotuloDeAusencia(c.nombre, diaValido(c.de), diaValido(c.a));
    case 'visto_bueno': return { Icono: IconSecEntregables, que, dato: <b>{c.de ? 'Visto bueno del cliente' : 'Visto bueno'}</b> };
    case 'cita': return { Icono: IconSecReuniones, que, dato: <b>{conHora(enCorto(c.a), c.hora)}</b> };
    case 'tema': return { Icono: IconSecReuniones, que, dato: <b>Siguiente reunión</b> };
    case 'decision': return { Icono: IconSecDecisiones, que: c.texto ?? 'Decisión', dato: null };
    default: return null;
  }
}

// Lo que falta para seguir: qué, de quién y para cuándo. Sin `v`, no se sabe
// si tenía fecha y no se dice nada de ella.
export const LoQueFalta = ({ que, de, v, delEquipo }) => (
  <span className="np-lo-que-falta">
    <span>{que}</span>
    {de && <span>{delEquipo ? <IconAlguienDelEquipo aria-hidden="true" /> : <IconEntidad aria-hidden="true" />}{de}</span>}
    {v !== undefined && <span className="tnum">{v == null ? 'Sin fecha' : `Para el ${corta(v)}`}</span>}
  </span>
);

// `porNombre`: con ella, la cara de quien lo tiene a su cargo. `botonDe`: lo que
// lleva el cambio que se puede abrir ({ onClick, 'aria-expanded' }) o null.
export function ListaDeCambios({ rotulos, porNombre = null, botonDe = null }) {
  if (!rotulos.length) return null;
  return (
    <ul className="np-cambios">
      {rotulos.map(({ Icono, que, dato, falta, clave, quien, lugar }, i) => {
        const caras = porNombre ? (quien ?? []).map(porNombre).filter(Boolean) : [];
        const boton = botonDe?.(clave);
        const dentro = <><Icono aria-hidden="true" /><span>{que}{que && dato ? ' ' : ''}{dato}{falta && <LoQueFalta {...falta} />}
          {lugar && <button type="button" className="np-lugar" title="Elegir otra macro" onMouseDown={(e) => e.preventDefault()} onClick={(e) => lugar.alTocar(e.currentTarget)}>En {lugar.nombre}<IconDesplegar aria-hidden="true" /></button>}
        </span></>;
        return <li key={clave ?? i}>{boton ? <button type="button" {...boton}>{dentro}<IconDesplegar className="np-cambio-abre" aria-hidden="true" /></button> : dentro}{caras.map((r) => <Avatar key={r.id} resp={r} />)}</li>;
      })}
    </ul>
  );
}

export const conSigno = (k) => `${k > 0 ? '+' : '−'}${enDias(k)}`;

// Un punto por conversar (lib/insumo-reunion.js): su icono y lo que lo acompaña,
// qué falta, de quién y para cuándo.
export const ICONO_DE_PUNTO = {
  tema: IconSecReuniones, acuerdo: IconSeleccionar, cambios: IconSecCalendario, abierta: IconEstadoPendiente, espera: IconSecEsperas, riesgo: IconRiesgo, quizas: IconAyuda, respuesta: IconNovedadComentario,
};
export function detalleDePunto(p) {
  const dia = (iso) => conDia(deIso(iso));
  const cuando = p.fecha ? { acuerdo: `${p.tarde ? 'Era para' : 'Para'} el ${dia(p.fecha)}`, abierta: `Previsto: ${dia(p.fecha)}`, espera: `${p.tarde ? 'Debía llegar' : 'Llega'} el ${dia(p.fecha)}`, quizas: `Puede pasar al ${dia(p.fecha)}` }[p.que] ?? dia(p.fecha) : null;
  return [p.detalle, cuando].filter(Boolean);
}

// Muchos cambios del mismo tipo se cuentan: "3 pendientes".
const CAMBIOS_A_LA_VISTA = 4;
export function rotulosDeNota(plan) {
  const propios = plan.filter((c) => !c.arrastre).map((c, i) => ({ c, r: rotuloDeCambio(c), clave: i })).filter(({ r }) => r);
  if (propios.length <= CAMBIOS_A_LA_VISTA) return propios.map(({ r, clave }) => ({ ...r, clave }));
  const juntan = { pendiente: 'pendientes', espera: 'en espera', decision: 'decisiones' };
  const salida = [];
  for (const { c, r, clave } of propios) {
    const iguales = juntan[c.que] ? propios.filter((x) => x.c.que === c.que) : [];
    if (iguales.length < 2) salida.push({ ...r, clave });
    else if (iguales[0].c === c) salida.push({ Icono: r.Icono, que: '', dato: <><b>{iguales.length}</b> {juntan[c.que]}</>, clave });
  }
  return salida;
}
