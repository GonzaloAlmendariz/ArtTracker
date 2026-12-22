// Cómo se dice lo que cambió: un icono, qué y el dato nuevo. Lo usan la nota
// que se está escribiendo, las notas guardadas y lo que hay detrás de una fecha.
import {
  IconAyuda, IconEstadoPendiente, IconHecha, IconNovedadComentario, IconRiesgo, IconSecCalendario, IconSecDecisiones, IconSecEsperas, IconSecReuniones, IconSeleccionar, IconTeclaPersona,
} from '../../../lib/icons.js';
import { conDia, corta, deIso, enDias } from '../../../lib/notas-plan/dias.js';

export const ICONO_DE_TIPO = {
  quiza: IconAyuda, cambia: IconSecCalendario, mover: IconSecCalendario, fin: IconSecCalendario, ini: IconSecCalendario,
  sigue: IconSecEsperas, espera: IconSecEsperas, pend: IconSeleccionar, dec: IconSecDecisiones, resp: IconTeclaPersona,
  abierta: IconEstadoPendiente, siguen: IconSecCalendario, hecho: IconHecha, hechop: IconHecha, llego: IconHecha, sinriesgo: IconHecha, riesgo: IconRiesgo, solo: null,
};

// El color de lo que cambia: el del proyecto; ámbar lo que está en duda o tiene
// un problema, y verde lo que terminó o llegó.
const TONO = {
  sobre: 'var(--text-faint)', quiza: 'var(--warn)', abierta: 'var(--warn)', riesgo: 'var(--warn)',
  llego: 'var(--success)', hecho: 'var(--success)', hechop: 'var(--success)', sinriesgo: 'var(--success)',
};
export const tonoDe = (op) => TONO[op] ?? 'var(--np-color)';

const Paso = ({ de, a }) => <>{de && <s>{de}</s>} <b>{a}</b></>;
const juntos = (r) => [].concat(r ?? []).filter(Boolean).join(' y ');

// Lo que leyó la nota mientras se escribe.
export function rotuloDeLectura(op, plan, base) {
  const t = op.t && plan.t.find((x) => x.id === op.t);
  const antes = op.t && base.t.find((x) => x.id === op.t);
  const suelto = (p) => op.id && [...p.e, ...p.p].find((x) => x.id === op.id);
  const Icono = ICONO_DE_TIPO[op.o];
  switch (op.o) {
    case 'fin': case 'mover': return t && antes ? { Icono, que: t.n, dato: <Paso de={t.b !== antes.b ? corta(antes.b) : ''} a={corta(t.b)} /> } : null;
    case 'ini': return t ? { Icono, que: t.n, dato: <b>desde el {corta(t.a)}</b> } : null;
    case 'quiza': return t ? { Icono, que: t.n, dato: t.quiza ? <b>{corta(t.quiza)}?</b> : null } : null;
    case 'hecho': return t ? { Icono, que: t.n, dato: <b>Terminado</b> } : null;
    case 'abierta': return t ? { Icono, que: t.n, dato: <b>Sigue hasta {op.q}</b> } : null;
    case 'siguen': return { Icono, que: 'Lo que sigue', dato: <b>{op.v === 'igual' ? 'Se mueve igual' : 'Se mantiene'}</b> };
    case 'riesgo': return t ? { Icono, que: t.n, dato: <b>Problema</b> } : null;
    case 'sinriesgo': return t ? { Icono, que: t.n, dato: <b>Resuelto</b> } : null;
    case 'resp': return t ? { Icono, que: t.n, dato: <b>{juntos(op.r)}</b> } : null;
    case 'espera': return { Icono, que: op.q || 'En espera', dato: op.v ? <b>{corta(op.v)}</b> : null };
    case 'llego': return suelto(base) ? { Icono, que: suelto(base).n, dato: <b>Recibido</b> } : null;
    case 'hechop': return suelto(base) ? { Icono, que: suelto(base).n, dato: <b>Terminado</b> } : null;
    case 'cambia': return suelto(plan)?.v ? { Icono, que: suelto(plan).n, dato: <Paso de={suelto(base)?.v ? corta(suelto(base).v) : ''} a={corta(suelto(plan).v)} /> } : null;
    case 'pend': return { Icono, que: op.q || 'Pendiente', dato: op.v ? <b>{corta(op.v)}</b> : null };
    case 'dec': return { Icono, que: 'Decisión', dato: null };
    default: return null;
  }
}

// Una opción de lo que se pregunta: todavía no está en el plan.
export function rotuloDeOpcion(op, base, mas) {
  const t = base.t.find((x) => x.id === op.t);
  if (!t) return null;
  const Icono = ICONO_DE_TIPO[op.o];
  const fin = op.o === 'fin' ? op.v : op.o === 'mover' ? mas(t.b, op.k) : null;
  const dato = fin != null ? (fin === t.b ? <b>{corta(fin)}</b> : <Paso de={corta(t.b)} a={corta(fin)} />)
    : op.o === 'ini' ? <Paso de={corta(t.a)} a={corta(op.v)} />
      : op.o === 'hecho' ? <b>Terminado</b>
        : op.o === 'resp' ? <b>{juntos(op.r)}</b>
          : op.o === 'abierta' ? <b>Sigue hasta {op.q}</b> : null;
  return { Icono, que: t.n, dato, quien: op.o === 'resp' ? [] : t.rs };
}

// Lo que quedó guardado con la nota (lib/plan-de-nota.js).
const diaValido = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') ? deIso(iso) : null);
const enCorto = (iso) => (diaValido(iso) == null ? iso ?? '' : corta(diaValido(iso)));
export function rotuloDeCambio(c, { sinNombre = false } = {}) {
  const que = sinNombre ? '' : c.nombre ?? '';
  switch (c.que) {
    case 'fecha': return { Icono: IconSecCalendario, que, dato: <Paso de={enCorto(c.de)} a={enCorto(c.a)} /> };
    case 'inicio': return { Icono: IconSecCalendario, que: que || 'Inicio', dato: <Paso de={enCorto(c.de)} a={enCorto(c.a)} /> };
    case 'empezo': return { Icono: IconSecCalendario, que, dato: <b>En marcha</b> };
    case 'hecha': return { Icono: IconHecha, que, dato: <b>Terminado</b> };
    case 'responsable': return { Icono: IconTeclaPersona, que, dato: <b>{c.a}</b> };
    case 'riesgo': return { Icono: IconRiesgo, que, dato: <b>Problema</b> };
    case 'sin_riesgo': return { Icono: IconHecha, que, dato: <b>Resuelto</b> };
    case 'abierta': return { Icono: IconEstadoPendiente, que, dato: c.a ? <b>Sigue hasta {c.a}</b> : null };
    case 'quizas': return { Icono: IconAyuda, que, dato: c.a ? <b>{enCorto(c.a)}?</b> : null };
    case 'espera': return { Icono: IconSecEsperas, que: que || 'En espera', dato: c.a ? <b>{enCorto(c.a)}</b> : null };
    case 'llego': return { Icono: IconHecha, que, dato: <b>Recibido</b> };
    case 'pendiente': return { Icono: IconSeleccionar, que: que || 'Pendiente', dato: c.a ? <b>{enCorto(c.a)}</b> : null };
    case 'decision': return { Icono: IconSecDecisiones, que: c.texto ?? 'Decisión', dato: null };
    default: return null;
  }
}

export function ListaDeCambios({ rotulos }) {
  if (!rotulos.length) return null;
  return (
    <ul className="np-cambios">
      {rotulos.map(({ Icono, que, dato, clave }, i) => (
        <li key={clave ?? i}><Icono aria-hidden="true" /><span>{que}{que && dato ? ' ' : ''}{dato}</span></li>
      ))}
    </ul>
  );
}

export const conSigno = (k) => `${k > 0 ? '+' : '−'}${enDias(k)}`;

// Un punto por conversar (lib/insumo-reunion.js): su icono y lo que lo acompaña,
// qué falta, de quién y para cuándo.
export const ICONO_DE_PUNTO = {
  tema: IconSecReuniones, abierta: IconEstadoPendiente, espera: IconSecEsperas, riesgo: IconRiesgo, quizas: IconAyuda, respuesta: IconNovedadComentario,
};
export function detalleDePunto(p) {
  const dia = (iso) => conDia(deIso(iso));
  const cuando = p.fecha ? { abierta: `Previsto: ${dia(p.fecha)}`, espera: `${p.tarde ? 'Debía llegar' : 'Llega'} el ${dia(p.fecha)}`, quizas: `Puede pasar al ${dia(p.fecha)}` }[p.que] ?? dia(p.fecha) : null;
  return [p.detalle, cuando].filter(Boolean);
}
