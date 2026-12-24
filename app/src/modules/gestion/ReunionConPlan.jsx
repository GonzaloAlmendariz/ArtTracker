// La reunión de estatus, proyecto por proyecto: lo que pasó en la semana, lo que
// viene y los acuerdos, que se escriben como cualquier nota con el plan al lado.
// El plan parte de cómo estaba en la reunión anterior.
// Cada nota se guarda al pasar al siguiente y queda en la sesión; al volver a
// abrirla se sigue donde quedó.
// El cronograma puede ir al lado, en su propia ventana (dueño, 23 dic): muestra
// el proyecto del que se conversa y lo que se mueva ahí queda en esta reunión.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { PageHeader } from '../../components/ui.jsx';
import { addDays, hoyISO, uid } from '../../lib/domain.js';
import { abrirCronograma, anunciarReunion, AVISO_SIN_VENTANA } from '../../lib/entre-ventanas.js';
import { IconPegarReporte, IconVentana } from '../../lib/icons.js';
import { insumoDeReunion, tituloDePaso, vieneHasta } from '../../lib/insumo-reunion.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { reunionEnCurso, reunionParticularEnCurso } from '../../lib/notas-plan/reunion.js';
import { propuestaDeAgendada, puntosDeAgenda } from '../../lib/reuniones-agendadas.js';
import EscribirConPlan from '../bitacora/escribir/EscribirConPlan.jsx';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
// Cuánto hay que quedarse en un proyecto para darlo por visto.
const PARA_DARLO_POR_VISTO = 5000;
// Una reunión de hace un par de días todavía se anota con su resumen.
const DIAS_CON_RESUMEN = 2;

// Lo que ya se recorrió y en qué orden: dura lo que dura la reunión y sigue
// igual si se recarga la página.
function recorridoDe(id) {
  try { return JSON.parse(sessionStorage.getItem(`arttracker:recorrido:${id}`)) ?? {}; } catch { return {}; }
}
function recordarRecorrido(id, recorrido) {
  try { sessionStorage.setItem(`arttracker:recorrido:${id}`, JSON.stringify(recorrido)); } catch { /* Sin espacio: se vuelve a contar. */ }
}

// `sesionId`: 'nueva' o la reunión que se retoma. `fechaInicial`: la de una
// reunión pasada que se anota ahora. `evento` o `propuesta` ({ titulo, fecha,
// proyectoIds }): una reunión sobre un tema, agendada o no. Es la misma vista con
// sus proyectos y su agenda (dueño, 24 dic).
export default function ReunionConPlan({ data, mutate, sesionId, fechaInicial = null, proyectoInicial = null, evento = null, propuesta = null, alPegar = null, alGuardar, alTerminar: salir }) {
  const [id] = useState(() => (sesionId === 'nueva' ? uid('reu') : sesionId));
  const hoy = hoyISO();
  const [suFecha] = useState(() => (ISO.test(fechaInicial ?? '') && fechaInicial <= hoy ? fechaInicial : hoy));
  const particular = Boolean(evento || propuesta);
  const sesion = useMemo(() => (particular
    ? reunionParticularEnCurso(data, { id, propuesta: propuesta ?? propuestaDeAgendada(evento, hoy) }) : reunionEnCurso(data, { id, hoy: suFecha })),
  [data, id, suFecha, particular, propuesta, evento, hoy]);
  // "Terminar" guarda antes lo que se está escribiendo. Si falta confirmar algo o
  // no se pudo guardar, la reunión sigue abierta para verlo.
  const escritura = useRef(null);
  const alTerminar = useCallback((reunionId) => {
    if (escritura.current?.pendiente()) escritura.current.guardarYTerminar(); else salir(reunionId);
  }, [salir]);
  // El resumen y lo que hay que conversar son de la reunión de hoy; a una pasada
  // solo se le agregan notas.
  const conResumen = sesion.fecha >= addDays(hoy, -DIAS_CON_RESUMEN);
  const insumo = useMemo(() => (conResumen ? insumoDeReunion(data, { hoy, fecha: sesion.fecha }) : null), [data, hoy, conResumen, sesion.fecha]);
  const [mirado, alMirar] = useState(proyectoInicial);
  // Primero lo que necesita conversación. El orden se fija al empezar: las
  // pestañas no se mueven durante la reunión.
  const [recorrido, setRecorrido] = useState(() => {
    const previo = recorridoDe(id);
    return { orden: previo.orden ?? (particular ? sesion.orden : (insumo?.proyectos ?? []).map((p) => p.id)), vistos: previo.vistos ?? [] };
  });
  useEffect(() => { recordarRecorrido(id, recorrido); }, [id, recorrido]);
  const alVer = useCallback((pid) => setRecorrido((r) => (!pid || r.vistos.includes(pid) ? r : { ...r, vistos: [...r.vistos, pid] })), []);
  useEffect(() => {
    if (!mirado) return undefined;
    const espera = window.setTimeout(() => alVer(mirado), PARA_DARLO_POR_VISTO);
    return () => window.clearTimeout(espera);
  }, [mirado, alVer]);
  const vistos = useMemo(() => new Set([...recorrido.vistos, ...sesion.conNota]), [recorrido.vistos, sesion.conNota]);
  const cuantosVistos = sesion.enMarcha.filter((pid) => vistos.has(pid)).length;
  const reunion = useMemo(() => {
    const lugar = new Map(recorrido.orden.map((pid, i) => [pid, i]));
    const enSuOrden = (ids) => ids.toSorted((a, b) => (lugar.get(a) ?? 99) - (lugar.get(b) ?? 99));
    const filas = new Map((insumo?.proyectos ?? []).map((p) => [p.id, p]));
    return {
      ...sesion, alMirar, alVer, vistos,
      orden: enSuOrden(sesion.orden), enMarcha: enSuOrden(sesion.enMarcha),
      puntosDe: (pid) => (particular ? puntosDeAgenda(evento, sesion.escrito) : filas.get(pid)?.puntos ?? []),
      semanaDe: (pid) => {
        const fila = filas.get(pid);
        return fila ? { titulo: tituloDePaso(insumo), paso: fila.paso, viene: vieneHasta(fila, insumo.hasta), salud: fila.salud, equipo: fila.equipo } : null;
      },
      alGuardar: () => alGuardar(id), alTerminar: () => alTerminar(id),
    };
  }, [sesion, insumo, id, alGuardar, alTerminar, alVer, vistos, recorrido.orden, particular, evento]);
  // Lo primero que se guarda puede venir de la otra ventana.
  const guardada = sesion.conNota.size > 0;
  useEffect(() => { if (guardada && sesionId === 'nueva') alGuardar(id); }, [guardada, sesionId, alGuardar, id]);
  useEffect(() => {
    const decir = () => { if (document.visibilityState === 'visible') anunciarReunion({ id, fecha: sesion.fecha, proyectoId: mirado, ...(sesion.titulo ? { titulo: sesion.titulo } : {}) }); };
    const callar = () => anunciarReunion(null);
    decir();
    window.addEventListener('pagehide', callar);
    window.addEventListener('pageshow', decir);
    window.addEventListener('focus', decir);
    return () => {
      window.removeEventListener('pagehide', callar);
      window.removeEventListener('pageshow', decir);
      window.removeEventListener('focus', decir);
    };
  }, [id, sesion.fecha, sesion.titulo, mirado]);
  useEffect(() => () => anunciarReunion(null), []);
  const toast = useToast();
  const alLado = () => {
    if (!abrirCronograma(mirado)) toast({ body: AVISO_SIN_VENTANA, uniqueID: 'ventana-cronograma' });
  };
  return (
    <div className="page-frame has-toolbar gestion-frame">
      <PageHeader
        className="reu-encabezado"
        eyebrow="Reuniones"
        title={particular
          ? <>{sesion.titulo}<small className="reu-de-que">{conDia(deIso(sesion.fecha))}{evento?.reunionParticular.contraparte ? `, con ${evento.reunionParticular.contraparte}` : ''}</small></>
          : `Reunión del ${conDia(deIso(sesion.fecha))}`}
        action={(
          <>
            {conResumen && sesion.enMarcha.length > 1 && (
              <span className="reu-vistos tnum" role="status">Vistos <b>{cuantosVistos} de {sesion.enMarcha.length}</b></span>
            )}
            {alPegar && !guardada && <button type="button" className="btn-ghost" onClick={alPegar}><IconPegarReporte aria-hidden="true" />Pegar transcripción</button>}
            {mirado && (
              <button type="button" className="btn-ghost reu-al-lado" title="Abrir el cronograma en otra ventana" onClick={alLado}>
                <IconVentana aria-hidden="true" /> Cronograma
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={() => alTerminar(id)}>Terminar</button>
          </>
        )}
      />
      <EscribirConPlan data={data} mutate={mutate} proyectoInicial={proyectoInicial} reunion={reunion} escritura={escritura} />
    </div>
  );
}
