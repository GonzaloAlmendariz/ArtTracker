// Bitácora: escribir la nota con el plan al lado, leer las notas con lo que
// dejaron pendiente y las lecciones aprendidas. Es el único lugar donde viven
// las notas de todos los proyectos.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import PegarYAnotar from '../../components/PegarYAnotar.jsx';
import { PageHeader, ViewSwitch } from '../../components/ui.jsx';
import { IconAgregar, IconPegarReporte } from '../../lib/icons.js';
import { MODOS_BITACORA } from '../../lib/modos-bitacora.js';
import { automaticasEnBitacora, devolverAutomaticas } from '../../lib/operaciones/historial-sistema.js';
import { aplicarLote } from '../../lib/operaciones/index.js';
import { useStore } from '../../lib/store.jsx';
import LeccionesAprendidas from './LeccionesAprendidas.jsx';
import EscribirConPlan from './escribir/EscribirConPlan.jsx';
import Notas from './notas/Notas.jsx';
import './bitacora.css';

export default function Bitacora({
  abrirProyecto, bitacoraProyectoId, bitacoraEntradaId = null, bitacoraSeccion = 'notas', onCambiarSeccion,
}) {
  const { data, mutate } = useStore();
  const toast = useToast();
  // Lo que la app escribió sola (importaciones, funciones) sale a un historial
  // aparte; aquí queda lo que escribe la persona.
  const automaticas = useMemo(() => automaticasEnBitacora(data).total, [data]);
  const separarAutomaticas = () => {
    const pedidos = [{ op: 'bitacora.separar_automaticas', args: {} }];
    const ctx = { canal: 'interfaz' };
    if (!aplicarLote(data, pedidos, ctx).ok) return;
    // Deshacer después de otro cambio (p. ej. guardar una nota): vuelven justo
    // las que se movieron y lo escrito después se queda.
    const movidas = automaticasEnBitacora(data).ids;
    aplicarConDeshacer({
      toast,
      mutate,
      cambio: (d) => {
        const r = aplicarLote(d, pedidos, ctx);
        return r.ok ? r.datos : d;
      },
      siCambioDespues: devolverAutomaticas({ ids: movidas }),
      mensaje: automaticas === 1 ? 'Se pasó 1 nota automática al historial aparte' : `Se pasaron ${automaticas} notas automáticas al historial aparte`,
      uniqueID: 'separar-automaticas',
    });
  };
  const seccion = MODOS_BITACORA.some((m) => m.id === bitacoraSeccion) ? bitacoraSeccion : 'notas';
  const [registrandoLeccion, setRegistrandoLeccion] = useState(false);
  const [pegando, setPegando] = useState(false);
  const pegarRef = useRef(null);
  // Los enlaces guardados con ?escribir=1 (antes abrían un diálogo) llegan a
  // Escribir.
  const [parametros, setParametros] = useSearchParams();
  const irAEscribir = (proyectoId, opciones) => {
    const siguientes = new URLSearchParams(parametros);
    for (const clave of ['escribir', 'entrada', 'ver', 'evento']) siguientes.delete(clave);
    siguientes.set('modo', 'escribir');
    if (proyectoId) siguientes.set('proyecto', proyectoId); else siguientes.delete('proyecto');
    setParametros(siguientes, opciones);
  };
  useEffect(() => {
    if (parametros.get('escribir') === '1') irAEscribir(parametros.get('proyecto'), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parametros]);

  const modos = (
    <ViewSwitch label="Modo de la bitácora" value={seccion} onChange={(valor) => onCambiarSeccion?.(valor)} options={MODOS_BITACORA} />
  );

  return (
    <div className="page-frame has-toolbar bitacora-frame">
      <PageHeader
        eyebrow="Notas"
        title="Bitácora"
        action={seccion === 'notas' ? (
          <>
            {automaticas > 0 && (
              <button className="btn-ghost" onClick={separarAutomaticas}
                title="Las notas que escribió la app (importación del cronograma, funciones del equipo) pasan a un historial aparte. No se borran y se puede deshacer.">
                Sacar {automaticas} {automaticas === 1 ? 'nota automática' : 'notas automáticas'}
              </button>
            )}
            <button ref={pegarRef} className="btn-ghost" onClick={() => setPegando(true)}>
              <IconPegarReporte aria-hidden="true" /> Pegar un correo
            </button>
          </>
        ) : seccion === 'lecciones' ? (
          <button className="btn-cta" onClick={() => setRegistrandoLeccion(true)}>
            <IconAgregar aria-hidden="true" /> Registrar lección
          </button>
        ) : null}
      />
      {seccion === 'escribir' && <EscribirConPlan data={data} mutate={mutate} proyectoInicial={bitacoraProyectoId} modos={modos} />}
      {seccion === 'notas' && (
        <Notas data={data} mutate={mutate} modos={modos} proyectoId={bitacoraProyectoId ?? null} entradaId={bitacoraEntradaId}
          abrirProyecto={abrirProyecto} alEscribir={() => irAEscribir(bitacoraProyectoId)} />
      )}
      {seccion === 'lecciones' && (
        <LeccionesAprendidas data={data} mutate={mutate} modos={modos} proyectoId={bitacoraProyectoId ?? null} abrirProyecto={abrirProyecto}
          registrando={registrandoLeccion} onCerrarRegistro={() => setRegistrandoLeccion(false)} />
      )}
      {pegando && <PegarYAnotar data={data} mutate={mutate} proyectoInicial={bitacoraProyectoId ?? ''} restoreFocusRef={pegarRef} onCerrar={() => setPegando(false)} />}
    </div>
  );
}
