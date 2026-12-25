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
import CorregirNota from './escribir/CorregirNota.jsx';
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
    for (const clave of ['escribir', 'entrada', 'ver', 'evento', 'nota', 'reunion', 'revisar']) siguientes.delete(clave);
    siguientes.set('modo', 'escribir');
    if (proyectoId) siguientes.set('proyecto', proyectoId); else siguientes.delete('proyecto');
    setParametros(siguientes, opciones);
  };
  // Lo que se escribió en el buscador (?frase=) entra una vez en la hoja.
  const quitarFrase = () => { const siguientes = new URLSearchParams(parametros); siguientes.delete('frase'); setParametros(siguientes, { replace: true }); };
  useEffect(() => {
    if (parametros.get('escribir') === '1') irAEscribir(parametros.get('proyecto'), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parametros]);

  // Corregir una nota abre la misma hoja, con esa nota: ?nota=<id>. "Revisar lo
  // acordado" en una reunión sigue con la nota del proyecto siguiente.
  const revisar = parametros.get('revisar') === '1';
  const pedida = seccion !== 'escribir' ? null : parametros.get('nota') ? (n) => n.id === parametros.get('nota')
    : revisar && parametros.get('reunion') ? (n) => n.reunionId === parametros.get('reunion') : null;
  const aCorregir = pedida ? data.bitacora.find(pedida) ?? null : null;
  const abrirNota = (nota, { revisar: entera = false, ...opciones } = {}) => {
    const siguientes = new URLSearchParams(parametros);
    for (const clave of ['escribir', 'entrada', 'ver', 'evento', 'reunion', 'revisar']) siguientes.delete(clave);
    siguientes.set('modo', 'escribir');
    siguientes.set('nota', nota.id);
    if (entera) siguientes.set('revisar', '1');
    setParametros(siguientes, opciones);
  };
  const alCorregir = () => {
    const mismas = revisar && aCorregir.reunionId ? data.bitacora.filter((n) => n.reunionId === aCorregir.reunionId) : [];
    const otra = mismas[mismas.findIndex((n) => n.id === aCorregir.id) + 1];
    if (mismas.length && otra) { abrirNota(otra, { revisar: true, replace: true }); return; }
    const siguientes = new URLSearchParams(parametros);
    for (const clave of ['nota', 'reunion', 'revisar']) siguientes.delete(clave);
    siguientes.set('modo', 'diario');
    siguientes.set('entrada', aCorregir.id);
    setParametros(siguientes, { replace: true });
  };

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
            <button ref={pegarRef} className="btn-ghost bitacora-pegar" onClick={() => setPegando(true)}>
              <IconPegarReporte aria-hidden="true" /> Pegar un correo
            </button>
          </>
        ) : seccion === 'lecciones' ? (
          <button className="btn-cta" onClick={() => setRegistrandoLeccion(true)}>
            <IconAgregar aria-hidden="true" /> Registrar lección
          </button>
        ) : null}
      />
      {aCorregir && <CorregirNota key={`${aCorregir.id}:${revisar}`} data={data} mutate={mutate} nota={aCorregir} revisar={revisar} modos={modos} alTerminar={alCorregir} />}
      {seccion === 'escribir' && !aCorregir && <EscribirConPlan data={data} mutate={mutate} proyectoInicial={bitacoraProyectoId} frase={parametros.get('frase')} alPonerFrase={quitarFrase} modos={modos} />}
      {seccion === 'notas' && (
        <Notas data={data} mutate={mutate} modos={modos} proyectoId={bitacoraProyectoId ?? null} entradaId={bitacoraEntradaId}
          abrirProyecto={abrirProyecto} alEscribir={() => irAEscribir(bitacoraProyectoId)} alAbrirNota={abrirNota} alPegarCorreo={(boton) => { pegarRef.current = boton; setPegando(true); }} />
      )}
      {seccion === 'lecciones' && (
        <LeccionesAprendidas data={data} mutate={mutate} modos={modos} proyectoId={bitacoraProyectoId ?? null} abrirProyecto={abrirProyecto}
          registrando={registrandoLeccion} onCerrarRegistro={() => setRegistrandoLeccion(false)} />
      )}
      {pegando && <PegarYAnotar data={data} alContinuar={irAEscribir} proyectoInicial={bitacoraProyectoId ?? ''} restoreFocusRef={pegarRef} onCerrar={() => setPegando(false)} />}
    </div>
  );
}
