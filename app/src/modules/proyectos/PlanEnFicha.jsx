// El plan del proyecto en su Resumen, la única lista de fechas (dueño, 25 dic
// 2026): una fila por macro con quién la lleva, qué se entrega y cuándo termina.
// Lo que no cuelga de una actividad tiene su propia fila. Tocar una fila lleva a
// donde se edita; debajo se escribe la nota, que mueve estas mismas barras.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import LineaProyecto, { EjeLinea } from '../../components/LineaProyecto.jsx';
import { Avatar, ViewRegion } from '../../components/ui.jsx';
import { fmtCorto, hoyISO, microsDe, responsablesDeActividad } from '../../lib/domain.js';
import { entregaDeFila, lineaDeProyecto, planPorMacro, ventanaDeLineas } from '../../lib/linea-proyecto.js';
import { IconDesplegar } from '../../lib/icons.js';
import { cambiosDelPlan } from '../../lib/cambios-del-plan.js';
import { fechasClaveAbiertas } from '../../lib/fechas-clave.js';
import { fechaDeReferencia } from '../../lib/resumen-operativo.js';
import { moduloActivo } from '../../lib/modulos.js';
import { turnoDeEntrega } from '../../lib/turno-de-entrega.js';
import { preguntaDeMacro } from '../../lib/pregunta-de-cierre.js';
import { useDescartadas } from '../../lib/use-descartadas.js';
import { usePersonaDelEquipo } from '../../lib/use-persona-sesion.js';
import { proyectoFinalizado } from '../../lib/project-lifecycle.js';
import { entregaEnRiesgo, faltaMarcarEntregas, fechasNuevas } from '../../lib/entregas-al-cliente.js';
import { EntregaEnRiesgo, PedirMarca } from './EntregasAlCliente.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import PreguntaDeCierre from '../../components/PreguntaDeCierre.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import InicioDelPlan from './InicioDelPlan.jsx';
import NotaEnPlan from './NotaEnPlan.jsx';
import { dejarLinea, traerLinea } from '../../lib/viaje-de-linea.js';
import './plan-en-ficha.css';

const TOPE = 8;
const NADA = [];
const entregaA = (id) => `insumos-entregables?entregable=${encodeURIComponent(id)}`;

// Los controles con fecha, si el equipo usa ese módulo.
function filasDeControles(data, proyecto, hoy) {
  if (!moduloActivo(data.ajustes, 'riesgos') || proyectoFinalizado(proyecto)) return NADA;
  return fechasClaveAbiertas(proyecto, hoy).filter((x) => x.tipo === 'control').map((x) => ({
    id: `control:${x.id}`, nombre: x.titulo, inicio: x.fecha, fin: x.fecha, estado: x.estado === 'vencida' ? 'atrasada' : 'por-venir',
    responsableIds: x.responsableIds, entregas: [], suelta: 'control', refId: x.id,
  }));
}

const destinoDe = (fila) => (fila.suelta === 'entregable' ? entregaA(fila.refId)
  : fila.suelta === 'control' ? `control-riesgos?control=${encodeURIComponent(fila.refId)}`
    : fila.fase ? 'cronograma' : `cronograma?actividad=${encodeURIComponent(`macro:${fila.id}`)}`);

const pasoMovido = (c) => `${c.nombre} pasó del ${fmtCorto(c.antes.fin)} al ${fmtCorto(c.ahora.fin)}`;

// `alEnsayar(datos | null)`: cómo quedarían las fechas que se están mirando, para
// que la cabecera del Resumen las muestre a la vez.
export default function PlanEnFicha({ data, proyecto, mutate, esLectura = false, delEquipo = false, onNavegar, alEnsayar }) {
  const hoy = hoyISO();
  const toast = useToast();
  const yo = usePersonaDelEquipo(data);
  const [todas, setTodas] = useState(false);
  const [viendo, setViendo] = useState(false);
  const [deLaNota, setDeLaNota] = useState(null);
  const [comparando, setComparando] = useState(false);
  const [conEntregas, setConEntregas] = useState(null);
  const [descartadas, descartar] = useDescartadas('cierres');
  const micros = useMemo(() => microsDe(data, proyecto.id), [data, proyecto.id]);
  const controles = useMemo(() => filasDeControles(data, proyecto, hoy), [data, proyecto, hoy]);
  const linea = useMemo(() => lineaDeProyecto(data, proyecto, hoy), [data, proyecto, hoy]);
  const filas = useMemo(() => planPorMacro(linea, proyecto, micros, controles), [linea, micros, proyecto, controles]);
  // La entrega al cliente que no llega, solo para quien coordina, y el plan con
  // las fechas nuevas: se ve aquí mismo antes de guardarlo.
  const riesgo = useMemo(() => (esLectura ? null : entregaEnRiesgo(data, proyecto, hoy)), [data, proyecto, hoy, esLectura]);
  const nuevas = useMemo(() => fechasNuevas(data, proyecto, riesgo, hoy), [data, proyecto, riesgo, hoy]);
  const datosEnsayo = deLaNota ?? (viendo && nuevas ? nuevas.datos : null);
  const ensayo = useMemo(() => {
    if (!datosEnsayo) return null;
    const suyo = datosEnsayo.proyectos.find((p) => p.id === proyecto.id);
    const suLinea = lineaDeProyecto(datosEnsayo, suyo, hoy);
    // Cada entrega se queda en su fila: lo que se mueve es la fecha.
    const entregas = new Map(suLinea.entregas.map((e) => [e.id, e]));
    const nuevasFilas = new Map(planPorMacro(suLinea, suyo, microsDe(datosEnsayo, proyecto.id)).map((f) => [f.id, f]));
    return { linea: suLinea, filas: new Map(filas.map((f) => {
      const suyas = f.entregas.map((e) => entregas.get(e.id) ?? e);
      const nueva = f.suelta === 'entregable' ? { ...f, inicio: suyas[0].fecha, fin: suyas[0].fecha } : nuevasFilas.get(f.id) ?? f;
      return [f.id, { ...nueva, entregas: suyas }];
    })) };
  }, [datosEnsayo, proyecto.id, hoy, filas]);
  useEffect(() => { alEnsayar?.(datosEnsayo); return () => alEnsayar?.(null); }, [alEnsayar, datosEnsayo]);
  const seMueve = (f) => { const n = ensayo?.filas.get(f.id); return Boolean(n) && (n.inicio !== f.inicio || n.fin !== f.fin); };

  // Lo que cambió desde la última reunión: solo las filas de este plan.
  const referencia = useMemo(() => fechaDeReferencia(data, hoy), [data, hoy]);
  const cambios = useMemo(() => {
    const salida = new Map();
    for (const c of cambiosDelPlan(data, proyecto.id, referencia.desde).values()) {
      const fila = c.kind === 'macro' ? c.id : c.macroId;
      if (!filas.some((f) => f.id === fila)) continue;
      const suya = salida.get(fila) ?? { barra: null, pasos: [] };
      salida.set(fila, c.kind === 'macro' ? { ...suya, barra: c } : { ...suya, pasos: [...suya.pasos, c] });
    }
    return salida;
  }, [data, proyecto.id, referencia, filas]);
  const compara = comparando && cambios.size > 0 && !ensayo;
  const cuantos = [...cambios.values()].reduce((n, c) => n + Number(Boolean(c.barra)) + c.pasos.length, 0);

  const eras = compara ? [...cambios.values()].flatMap((c) => (c.barra ? [{ inicio: c.barra.antes.inicio, fin: c.barra.antes.fin }] : [])) : NADA;
  const ventana = useMemo(() => ventanaDeLineas([linea, ...(ensayo ? [ensayo.linea] : []), ...eras, ...controles], hoy, { entera: proyectoFinalizado(proyecto) }), [linea, ensayo, hoy, proyecto, compara, controles]); // eslint-disable-line react-hooks/exhaustive-deps
  // La línea llega desde la lista de proyectos y vuelve a ella.
  const lineasRef = useRef(null);
  useLayoutEffect(() => {
    const lineas = lineasRef.current;
    const linea = () => lineas?.querySelector('li .linea');
    traerLinea(proyecto.id, linea());
    return () => dejarLinea(proyecto.id, linea());
  }, [proyecto.id]);
  const personaDe = (id) => data.responsables.find((r) => r.id === id);
  // De cada entrega, quien la tiene ahora, igual que en la cabecera.
  const quienTiene = (e) => {
    const entregable = proyecto.entregables.find((x) => x.id === e.id);
    const turno = e.estado !== 'hecha' && entregable ? turnoDeEntrega(data, proyecto, entregable)[0]?.persona : null;
    return turno ? [turno] : e.responsableIds.slice(0, 3).map(personaDe).filter(Boolean);
  };
  // Hacia una persona del equipo, lo suyo se lee primero y lo demás baja de tono.
  const suyas = useMemo(() => {
    if (!delEquipo || !yo) return null;
    const ids = new Set([...data.macros, ...micros].filter((a) => a.proyectoId === proyecto.id && responsablesDeActividad(a).includes(yo)).map((a) => a.macroId ?? a.id));
    for (const f of filas) if (f.responsableIds.includes(yo) || f.entregas.some((e) => e.responsableIds.includes(yo))) ids.add(f.id);
    return ids;
  }, [delEquipo, yo, data, micros, proyecto.id, filas]);
  // Lo terminado se guarda detrás de "Ver todo": aquí manda lo que falta.
  const abiertas = filas.filter((f) => f.estado !== 'hecha');
  const hechas = filas.length - abiertas.length;
  const primeras = (abiertas.length ? abiertas : filas).slice(0, TOPE);
  const antesALaVista = new Set(primeras.map((f) => f.id));
  // Al comparar se ve todo lo que cambió, aunque ya esté terminado.
  const visibles = todas ? filas : compara ? filas.filter((f) => antesALaVista.has(f.id) || cambios.has(f.id)) : primeras;
  const resto = filas.length - visibles.length;
  const restoSeMueve = ensayo ? filas.filter((f) => !visibles.includes(f) && seMueve(f)).length : 0;
  // Una pregunta a la vez: la de la fila vencida de más arriba.
  const pregunta = useMemo(() => {
    if (esLectura) return null;
    for (const f of filas) {
      if (f.suelta || f.fase || f.estado === 'hecha') continue;
      const p = preguntaDeMacro(data, proyecto, f.id, hoy, descartadas);
      if (p) return { fila: f.id, p };
    }
    return null;
  }, [data, proyecto, filas, hoy, descartadas, esLectura]);
  const alVerNota = useCallback((datos) => setDeLaNota(datos), []);

  const sinPlan = !micros.length && !data.macros.some((m) => m.proyectoId === proyecto.id);
  if (!esLectura && sinPlan && !filas.length) {
    return (
      <section className="panel ficha-plan-inicio">
        <InicioDelPlan data={data} proyecto={proyecto} onPlantilla={() => onNavegar?.('cronograma')} onExcel={() => onNavegar?.('plan-trabajo?importar=1')}
          onEscribir={() => onNavegar?.('plan-trabajo?actividad=macro:nueva')} onCrear={(cambio, mensaje) => aplicarConDeshacer({ toast, mutate, cambio, mensaje, uniqueID: 'plan-nuevo' })} />
      </section>
    );
  }
  if (!filas.length || !ventana) {
    return (
      <ViewRegion title="Plan" className="ficha-plan">
        <p className="ficha-vacio">Sin actividades con fecha</p>
      </ViewRegion>
    );
  }
  return (
    <ViewRegion
      title="Plan"
      meta={hechas > 0 ? <span className="tnum">{hechas} de {filas.length} terminadas</span> : null}
      className={`ficha-plan${ensayo || compara ? ' con-fechas-nuevas' : ''}`}
      flush
      actions={(
        <>
          {cuantos > 0 && !ensayo && (
            <button type="button" className="btn-ghost tnum" aria-pressed={compara} onClick={() => setComparando((v) => !v)}>
              {cuantos} {cuantos === 1 ? 'cambio' : 'cambios'} desde el {fmtCorto(referencia.desde)}
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={() => onNavegar?.('cronograma')}>Ver cronograma</button>
        </>
      )}
    >
      {riesgo ? (
        <EntregaEnRiesgo riesgo={riesgo} nuevas={nuevas} viendo={viendo && Boolean(ensayo)} mutate={mutate}
          alVer={() => setViendo(true)} alCancelar={() => setViendo(false)}
          alAbrir={() => onNavegar?.(`cronograma?actividad=${encodeURIComponent(riesgo.causa.clave)}`)} />
      ) : !esLectura && faltaMarcarEntregas(proyecto) && <PedirMarca proyecto={proyecto} mutate={mutate} />}
      {!esLectura && sinPlan && !linea.tramos.length && (
        <div className="plan-ficha-sin-actividades"><span>Sin actividades todavía</span>
          <button type="button" className="btn-ghost" onClick={() => onNavegar?.('cronograma')}>Crear el plan</button></div>
      )}
      <div className="plan-ficha-fila plan-ficha-cabeza" aria-hidden="true">
        <span /><EjeLinea ventana={ventana} hoy={hoy} /><span>Termina</span>
      </div>
      <Reacomodo raiz=".ficha" piezas=".view-region" clave={`${todas}|${compara}|${conEntregas}|${pregunta?.p.id}`} />
      <ul ref={lineasRef}>
        {visibles.map((antes, indice) => {
          const fila = ensayo?.filas.get(antes.id) ?? antes;
          const cambio = compara ? cambios.get(fila.id) : null;
          const finAntes = cambio?.barra ? cambio.barra.antes.fin : antes.fin;
          const entrega = entregaDeFila(fila);
          // Con varias entregas, tocar la fila las muestra una por una.
          const varias = fila.entregas.length > 1;
          const abierta = varias && conEntregas === fila.id;
          const notas = cambio ? [cambio.barra?.motivo && `Motivo: ${cambio.barra.motivo}`, ...cambio.pasos.map(pasoMovido)].filter(Boolean) : NADA;
          return (
            <li key={fila.id} data-ajena={suyas && !suyas.has(fila.id) ? '' : undefined} className={todas && !antesALaVista.has(fila.id) ? 'llega-en-orden' : undefined} style={{ '--orden': Math.min(indice, 6) }}>
              <button type="button" className="plan-ficha-fila fila-tinte" aria-expanded={varias ? abierta : undefined}
                onClick={() => (varias ? setConEntregas(abierta ? null : fila.id) : onNavegar?.(destinoDe(fila)))}>
                <span className="plan-ficha-nombre">
                  <span className="plan-ficha-texto">{fila.nombre}
                    {entrega && <small>{entrega}{varias && <IconDesplegar className="plan-ficha-chev" aria-hidden="true" />}</small>}
                    {!esLectura && !fila.fase && fila.estado !== 'hecha' && !fila.responsableIds.length && <small>Sin responsable</small>}
                    {notas.map((n) => <small key={n} className="plan-ficha-motivo">{n}</small>)}
                  </span>
                  <span className="plan-ficha-quien">
                    {fila.responsableIds.slice(0, 3).map(personaDe).filter(Boolean).map((p) => <Avatar key={p.id} resp={p} title={p.nombre} />)}
                  </span>
                </span>
                <LineaProyecto linea={{ ...linea, tramos: fila.suelta === 'entregable' ? NADA : [fila], entregas: fila.entregas, inicio: null, fin: null, final: fila.fin > linea.final ? linea.final : null }}
                  era={cambio?.barra?.antes} ventana={ventana} hoy={hoy} color={proyecto.color} orden={indice} />
                <span className="plan-ficha-fin tnum" data-estado={fila.estado}>
                  {fila.fin === finAntes ? fmtCorto(fila.fin) : <><s>{fmtCorto(finAntes)}</s><b>{fmtCorto(fila.fin)}</b></>}
                </span>
              </button>
              {abierta && (
                <ul className="plan-ficha-entregas" aria-label={`Entregas de ${fila.nombre}`}>
                  {fila.entregas.map((e, i) => (
                    <li key={e.id} className="llega-en-orden" style={{ '--orden': Math.min(i, 6) }}>
                      <button type="button" className="plan-ficha-fila fila-tinte" onClick={() => onNavegar?.(entregaA(e.id))}>
                        <span className="plan-ficha-nombre">
                          <span className="plan-ficha-texto">{e.nombre}</span>
                          <span className="plan-ficha-quien">
                            {quienTiene(e).map((p) => <Avatar key={p.id} resp={p} title={p.nombre} />)}
                          </span>
                        </span>
                        <LineaProyecto linea={{ ...linea, tramos: NADA, entregas: [e], inicio: null, fin: null, final: null }} ventana={ventana} hoy={hoy} color={proyecto.color} />
                        <span className="plan-ficha-fin tnum" data-estado={e.estado}>{fmtCorto(e.fecha)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {pregunta?.fila === fila.id && !ensayo && !compara && (
                <PreguntaDeCierre pregunta={pregunta.p} hoy={hoy} mutate={mutate} alDescartar={(clave) => descartar([clave])} />
              )}
            </li>
          );
        })}
      </ul>
      {(resto > 0 || todas) && filas.length > 1 && (
        <button type="button" className="btn-quiet plan-ficha-mas" aria-expanded={todas} onClick={() => setTodas((v) => !v)}>
          {todas ? 'Ver menos' : `Ver ${resto} más${restoSeMueve ? `, ${restoSeMueve} ${restoSeMueve === 1 ? 'se mueve' : 'se mueven'}` : ''}`}
        </button>
      )}
      {!esLectura && <NotaEnPlan data={data} proyecto={proyecto} hoy={hoy} mutate={mutate} alVer={alVerNota} />}
    </ViewRegion>
  );
}
