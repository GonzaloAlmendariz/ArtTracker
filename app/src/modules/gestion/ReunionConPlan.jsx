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
import { hoyISO, uid } from '../../lib/domain.js';
import { abrirCronograma, anunciarReunion, AVISO_SIN_VENTANA } from '../../lib/entre-ventanas.js';
import { IconVentana } from '../../lib/icons.js';
import { insumoDeReunion, tituloDePaso, vieneHasta } from '../../lib/insumo-reunion.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { reunionEnCurso } from '../../lib/notas-plan/reunion.js';
import EscribirConPlan from '../bitacora/escribir/EscribirConPlan.jsx';

// `sesionId`: 'nueva' o la reunión que se retoma.
export default function ReunionConPlan({ data, mutate, sesionId, proyectoInicial = null, alGuardar, alTerminar: salir }) {
  const [id] = useState(() => (sesionId === 'nueva' ? uid('reu') : sesionId));
  const sesion = useMemo(() => reunionEnCurso(data, { id, hoy: hoyISO() }), [data, id]);
  // "Terminar" guarda antes lo que se está escribiendo. Si falta confirmar algo o
  // no se pudo guardar, la reunión sigue abierta para verlo.
  const escritura = useRef(null);
  const alTerminar = useCallback((reunionId) => {
    if (escritura.current?.pendiente()) escritura.current.guardarYTerminar(); else salir(reunionId);
  }, [salir]);
  // El resumen y lo que hay que conversar son de la reunión de hoy; a una pasada
  // solo se le agregan notas.
  const hoy = hoyISO();
  const insumo = useMemo(() => (sesion.fecha === hoy ? insumoDeReunion(data, { hoy, fecha: hoy }) : null), [data, hoy, sesion.fecha]);
  const [mirado, alMirar] = useState(proyectoInicial);
  const reunion = useMemo(() => {
    const filas = new Map((insumo?.proyectos ?? []).map((p) => [p.id, p]));
    return {
      ...sesion, alMirar,
      puntosDe: (pid) => filas.get(pid)?.puntos ?? [],
      semanaDe: (pid) => {
        const fila = filas.get(pid);
        return fila ? { titulo: tituloDePaso(insumo), paso: fila.paso, viene: vieneHasta(fila, insumo.hasta) } : null;
      },
      alGuardar: () => alGuardar(id), alTerminar: () => alTerminar(id),
    };
  }, [sesion, insumo, id, alGuardar, alTerminar]);
  // Lo primero que se guarda puede venir de la otra ventana.
  const guardada = sesion.conNota.size > 0;
  useEffect(() => { if (guardada && sesionId === 'nueva') alGuardar(id); }, [guardada, sesionId, alGuardar, id]);
  useEffect(() => {
    const decir = () => { if (document.visibilityState === 'visible') anunciarReunion({ id, fecha: sesion.fecha, proyectoId: mirado }); };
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
  }, [id, sesion.fecha, mirado]);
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
        title={`Reunión del ${conDia(deIso(sesion.fecha))}`}
        action={(
          <>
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
