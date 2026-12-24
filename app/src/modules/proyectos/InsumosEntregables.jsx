import { useToast } from '@astryxdesign/core/Toast';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { senalar } from '../../app/llegada.js';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import {
  ESTADO_ENTREGABLE as ESTADO_ENTREGABLE_ORDEN, ESTADO_ENTREGABLE_LABEL,
  entregableCerrado, entregablePorDefinir, fechaDeEntrega, fmtLargo, hoyISO, macrosDe, microsDe, progresoProyecto,
} from '../../lib/domain.js';
import { faltaParaEnviar, textoFaltaParaEnviar } from '../../lib/antes-de-enviar.js';
import { resolveConnectedFocusTarget } from '../../lib/focus-restoration.js';
import * as mut from '../../lib/mutators.js';
import { anticipacionDe, claseDe, lecturaPlazo, MAX_TEXTO_CAMBIOS, rondaAbierta, textoDeProducto } from '../../lib/revision.js';
import { TextArea } from '@astryxdesign/core/TextArea';
import { motivoValido, pideMotivoFechaEntregable } from '../../lib/motivo-cambio.js';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import LlegadaRonda from '../../components/LlegadaRonda.jsx';
import EntregablesLane from './EntregablesLane.jsx';
import ArchivosDrive, { ElegirArchivo } from '../../components/ArchivosDrive.jsx';
import PautaRevision from '../../components/PautaRevision.jsx';
import { anotarPautaEnRonda, pautaDeEntregable, pautaMarcada } from '../../lib/pautas-revision.js';
import LoQueEntregamos from './LoQueEntregamos.jsx';
import { useCorreoDeDevolucion } from '../../components/useCorreoDeDevolucion.jsx';
import { useStoreOpcional } from '../../lib/store.jsx';
import InsumosCommand from './InsumosCommand.jsx';
import InsumosLane from './InsumosLane.jsx';
import useNavegacionVerticalEntregables from './useNavegacionVerticalEntregables.js';

// Ciclo canónico del entregable: orden y etiquetas vienen del dominio (una
// sola verdad); aquí solo se declara el tono visual de cada paso. El estado
// se gobierna desde el stepper de cada fila: cualquier paso —hacia adelante o
// hacia atrás— exige confirmación explícita antes de persistirse.
const TONO_ESTADO_ENTREGABLE = {
  pendiente: 'neutral',
  en_curso: 'accent',
  en_revision: 'warning',
  aprobado: 'accent',
  entregado: 'success',
};
const ESTADO_ENTREGABLE = Object.fromEntries(ESTADO_ENTREGABLE_ORDEN.map((estado) => [
  estado,
  { label: ESTADO_ENTREGABLE_LABEL[estado], variant: TONO_ESTADO_ENTREGABLE[estado] },
]));

// Nota del diálogo de confirmación: describe la consecuencia real del cambio
// (cierre del compromiso, reapertura, retroceso) sin inventar efectos.
function notaCambioEstado(detalle) {
  if (!detalle) return undefined;
  const conPadre = Boolean(detalle.entregable.macroId || detalle.entregable.microId);
  const padre = detalle.entregable.microId ? 'micro' : 'macro';
  // Rótulos cortos, sin punto final (dueño, 3 oct): solo lo que cambia de verdad.
  if (detalle.a === 'entregado') {
    return conPadre ? `Deja de bloquear el cierre de su ${padre}` : 'Sale del seguimiento de fechas';
  }
  if (detalle.de === 'entregado') {
    return conPadre ? `Se reabre y vuelve a bloquear el cierre de su ${padre}` : 'Se reabre y vuelve al seguimiento de fechas';
  }
  if (ESTADO_ENTREGABLE_ORDEN.indexOf(detalle.a) < ESTADO_ENTREGABLE_ORDEN.indexOf(detalle.de)) {
    return 'Vuelve a un estado anterior';
  }
  return undefined;
}

// El atraso corre contra el plazo de quien tiene el producto: en tu revisión
// no hay atraso del equipo (lib/revision.js, plazoVigente).
const lecturaTemporal = (entregable, hoy = hoyISO()) => lecturaPlazo(entregable, hoy);

function razonEntregableIncompleto(entregable) {
  const faltaNombre = !entregable.nombre.trim();
  const faltaFecha = !entregable.fecha;
  if (faltaNombre && faltaFecha) return 'Completa el nombre y la fecha de entrega.';
  if (faltaNombre) return 'Escribe el nombre del entregable.';
  if (faltaFecha) return 'Selecciona la fecha de entrega.';
  return undefined;
}

function borradorTieneCambios(kind, item, borrador) {
  if (!borrador) return false;
  const cambioNombre = borrador.nombre !== item.nombre
    && borrador.nombre.trim() !== item.nombre;
  if (kind === 'insumo') return cambioNombre;
  return cambioNombre || borrador.fecha !== (fechaDeEntrega(item) ?? '')
    || (borrador.macroId ?? null) !== (item.macroId ?? null)
    || (borrador.microId ?? null) !== (item.microId ?? null)
    || (borrador.clase ?? 'interno') !== claseDe(item)
    || (borrador.anticipacionDias ?? anticipacionDe(item)) !== anticipacionDe(item)
    || (borrador.encargadoEntregaId ?? null) !== (item.encargadoEntregaId ?? null)
    || (borrador.avanceDe ?? null) !== (item.avanceDe ?? null)
    || (borrador.carpeta ?? null) !== (item.carpeta ?? null);
}

function razonEdicionNoGuardable(kind, item, borrador) {
  if (kind === 'insumo' && !borrador.nombre.trim()) return 'Escribe el nombre del insumo para guardar.';
  if (kind === 'entregable') {
    // Con la fecha por definir se puede cambiar lo demás sin elegirla.
    const razonIncompleta = razonEntregableIncompleto(entregablePorDefinir(item) ? { ...borrador, fecha: borrador.fecha || item.fecha } : borrador);
    if (razonIncompleta) return razonIncompleta;
  }
  return borradorTieneCambios(kind, item, borrador) ? undefined : 'No hay cambios por guardar.';
}

export default function InsumosEntregables({ data, proyecto, mutate, entregableId = null, editarAlLlegar = false }) {
  const vistaDelEquipo = Boolean(useStoreOpcional()?.vistaDelEquipo);
  const toast = useToast();
  const [nuevoInsumo, setNuevoInsumo] = useState('');
  const [nuevoEntregable, setNuevoEntregable] = useState({ nombre: '', fecha: '', macroId: null, microId: null });
  const [modoCreacion, setModoCreacion] = useState(null);
  const [edicionActiva, setEdicionActiva] = useState(null);
  const [borradoresEdicion, setBorradoresEdicion] = useState({});
  const [elementoEliminar, setElementoEliminar] = useState(null);
  const [cambioEstado, setCambioEstado] = useState(null);
  // Al registrar que te lo entregaron: cuándo llegó de verdad (puede ser ayer).
  const [llegada, setLlegada] = useState({ dia: null, hora: null });
  // El archivo de Drive de la versión que llega (tanda 6), si se elige.
  const [archivoEnviado, setArchivoEnviado] = useState(null);
  // Los puntos de la pauta de revisión que se marcaron al recibirla.
  const [pautaMarcados, setPautaMarcados] = useState([]);
  // Qué trae la versión que llega (historial de versiones, tanda 11).
  const [cambiosVersion, setCambiosVersion] = useState('');
  const [anuncio, setAnuncioState] = useState({ id: 0, texto: '' });
  const workbenchRef = useRef(null);
  const cicloFocusRef = useRef(null);
  const nuevoInsumoRef = useRef(null);
  const nuevoEntregableRef = useRef(null);
  const primerInsumoRef = useRef(null);
  const primerEntregableRef = useRef(null);
  const origenCreacionInsumoRef = useRef('header');
  const origenCreacionEntregableRef = useRef('header');
  const nombresInsumoRef = useRef(new Map());
  const nombresEntregableRef = useRef(new Map());
  const macros = macrosDe(data, proyecto.id);
  const micros = microsDe(data, proyecto.id);

  const setAnuncio = useCallback((texto) => {
    setAnuncioState((actual) => ({ id: actual.id + 1, texto }));
  }, []);
  // Mover la fecha de algo oficial pide su motivo (U5). Cambiar de actividad
  // no es mover la fecha: el entregable toma la del nuevo padre.
  const pideMotivoFecha = (entregable, borrador) => {
    if (!entregable || !borrador?.fecha || borrador.fecha === entregable.fecha) return false;
    const conPadreNuevo = Boolean(borrador.macroId || borrador.microId)
      && ((borrador.macroId ?? null) !== (entregable.macroId ?? null) || (borrador.microId ?? null) !== (entregable.microId ?? null));
    return !conPadreNuevo && pideMotivoFechaEntregable(data, proyecto, entregable);
  };
  const razonEdicionEntregable = (kind, item, borrador) => razonEdicionNoGuardable(kind, item, borrador)
    ?? (kind === 'entregable' && pideMotivoFecha(item, borrador) && !motivoValido(borrador.motivo)
      ? 'Elige el motivo del cambio de fecha.' : undefined);

  useLayoutEffect(() => {
    workbenchRef.current?.closest('.proy-contenido')?.scrollTo({
      top: 0,
      behavior: 'auto',
    });
  }, []);

  useEffect(() => {
    if (!entregableId || !proyecto.entregables.some((item) => item.id === entregableId)) return;
    const frame = requestAnimationFrame(() => {
      const objetivo = nombresEntregableRef.current.get(entregableId);
      const fila = objetivo?.closest('li');
      if (!objetivo || !fila) return;
      // La señal de llegada de siempre (centra, levita); el foco va al nombre.
      senalar(fila, { nombre: proyecto.entregables.find((item) => item.id === entregableId)?.nombre });
      objetivo.focus({ preventScroll: true });
      setAnuncio(`Entregable enfocado: ${proyecto.entregables.find((item) => item.id === entregableId)?.nombre}.`);
      // Desde «Editar entregable» del cronograma llega con su editor abierto.
      if (editarAlLlegar) abrirEdicionEntregable(proyecto.entregables.find((item) => item.id === entregableId));
    });
    return () => cancelAnimationFrame(frame);
  }, [entregableId, proyecto.id, setAnuncio]);

  const insumosRecibidos = proyecto.insumos.filter((item) => item.estado === 'recibido').length;
  const insumosPendientes = proyecto.insumos.length - insumosRecibidos;
  const entregablesOrdenados = [...proyecto.entregables]
    .sort((a, b) => Number(entregablePorDefinir(a)) - Number(entregablePorDefinir(b)) || a.fecha.localeCompare(b.fecha));
  const ultimoEntregable = entregablesOrdenados.findLast((item) => !entregablePorDefinir(item)) ?? null;
  const entregablesCerrados = proyecto.entregables.filter(entregableCerrado).length;
  const entregablesPorCerrar = proyecto.entregables.length - entregablesCerrados;
  const siguienteEntregable = entregablesOrdenados.find((item) => !entregableCerrado(item) && !entregablePorDefinir(item)) ?? null;
  const fechaReferencia = hoyISO();
  const siguienteTemporal = siguienteEntregable
    ? (() => {
      const lectura = lecturaTemporal(siguienteEntregable, fechaReferencia);
      return { ...lectura, texto: lectura.texto ?? textoDeProducto(siguienteEntregable, fechaReferencia, { delEquipo: vistaDelEquipo }) };
    })()
    : null;
  const avanceEjecucion = progresoProyecto(data, proyecto.id);
  const creandoInsumo = modoCreacion === 'insumo';
  const creandoEntregable = modoCreacion === 'entregable';
  const hayBorradorNuevoInsumo = !creandoInsumo && Boolean(nuevoInsumo.trim());
  const hayBorradorNuevoEntregable = !creandoEntregable
    && Boolean(nuevoEntregable.nombre.trim() || nuevoEntregable.fecha);
  const claveEdicionActiva = edicionActiva ? `${edicionActiva.kind}:${edicionActiva.id}` : null;
  const borradorEdicionActiva = claveEdicionActiva ? borradoresEdicion[claveEdicionActiva] ?? null : null;
  const edicionInsumo = edicionActiva?.kind === 'insumo' ? borradorEdicionActiva : null;
  const edicionEntregable = edicionActiva?.kind === 'entregable' ? borradorEdicionActiva : null;
  const modoTrabajoActivo = Boolean(modoCreacion || edicionActiva);
  const razonNuevoEntregable = razonEntregableIncompleto(nuevoEntregable);
  const elementoEliminarBorrador = elementoEliminar
    ? borradoresEdicion[`${elementoEliminar.kind}:${elementoEliminar.item.id}`]
    : null;
  const elementoEliminarTieneBorrador = Boolean(elementoEliminar
    && borradorTieneCambios(elementoEliminar.kind, elementoEliminar.item, elementoEliminarBorrador));
  const fallbackEliminacionRef = elementoEliminar?.kind === 'insumo'
    ? (proyecto.insumos.length === 1 ? primerInsumoRef : nuevoInsumoRef)
    : (proyecto.entregables.length === 1 ? primerEntregableRef : nuevoEntregableRef);
  // El cambio de estado se resuelve siempre contra el dato vivo del proyecto:
  // si el entregable desapareció o ya está en el destino, no hay nada que
  // confirmar y el diálogo no se presenta.
  const entregableCambio = cambioEstado
    ? proyecto.entregables.find((item) => item.id === cambioEstado.id) ?? null
    : null;
  const cambioEstadoDetalle = entregableCambio && entregableCambio.estado !== cambioEstado.a
    ? { entregable: entregableCambio, de: entregableCambio.estado, a: cambioEstado.a }
    : null;
  // Volver a revisión algo con visto bueno es retirarlo: la misma versión.
  const retiraVisto = cambioEstadoDetalle?.a === 'en_revision' && cambioEstadoDetalle.entregable.rondas?.at(-1)?.resultado === 'visto_bueno';
  const reabre = retiraVisto ? mut.pasosQueReabre(data, proyecto.id, cambioEstadoDetalle.entregable).filter((p) => p.micro.estado === 'hecha') : [];
  // Sin borrador o sin visto bueno, no se puede marcar como entregado.
  const faltaEnviar = cambioEstadoDetalle?.a === 'entregado'
    ? textoFaltaParaEnviar(faltaParaEnviar(data, proyecto.id, cambioEstadoDetalle.entregable)) : '';
  const pideLlegada = Boolean(cambioEstadoDetalle) && !retiraVisto && ['en_revision', 'aprobado'].includes(cambioEstadoDetalle.a)
    && !rondaAbierta(cambioEstadoDetalle.entregable);
  const macroCambio = cambioEstadoDetalle?.entregable.macroId
    ? macros.find((macro) => macro.id === cambioEstadoDetalle.entregable.macroId) ?? null
    : null;
  const microCambio = cambioEstadoDetalle?.entregable.microId
    ? micros.find((micro) => micro.id === cambioEstadoDetalle.entregable.microId) ?? null
    : null;
  const {
    listaRef: entregablesListaRef,
    estado: scrollEntregables,
    medir: medirScrollEntregables,
    recorrer: recorrerEntregables,
  } = useNavegacionVerticalEntregables(
    `${proyecto.id}:${entregablesOrdenados.length}:${claveEdicionActiva ?? ''}:${creandoEntregable}`,
  );

  const pausarEdicion = () => setEdicionActiva(null);
  const abrirEliminacion = (elemento) => {
    setModoCreacion(null);
    pausarEdicion();
    setElementoEliminar(elemento);
  };
  const activarBorradorEdicion = (kind, item, borradorInicial) => {
    const clave = `${kind}:${item.id}`;
    setBorradoresEdicion((actuales) => actuales[clave]
      ? actuales
      : { ...actuales, [clave]: { id: item.id, ...borradorInicial } });
    setEdicionActiva({ kind, id: item.id });
  };
  const actualizarEdicionActiva = (cambios) => {
    if (!claveEdicionActiva) return;
    setBorradoresEdicion((actuales) => ({
      ...actuales,
      [claveEdicionActiva]: { ...actuales[claveEdicionActiva], ...cambios },
    }));
  };
  const retirarBorradorEdicion = (kind, id) => {
    const clave = `${kind}:${id}`;
    setEdicionActiva((actual) => actual?.kind === kind && actual.id === id ? null : actual);
    setBorradoresEdicion((actuales) => {
      if (!actuales[clave]) return actuales;
      const siguientes = { ...actuales };
      delete siguientes[clave];
      return siguientes;
    });
  };

  const abrirCreacionInsumo = (origen) => {
    origenCreacionInsumoRef.current = origen;
    pausarEdicion();
    setModoCreacion('insumo');
  };
  const abrirCreacionEntregable = (origen) => {
    origenCreacionEntregableRef.current = origen;
    pausarEdicion();
    setModoCreacion('entregable');
  };
  const abrirEdicionInsumo = (insumo) => {
    setModoCreacion(null);
    activarBorradorEdicion('insumo', insumo, { nombre: insumo.nombre });
  };
  const abrirEdicionEntregable = (entregable) => {
    setModoCreacion(null);
    activarBorradorEdicion('entregable', entregable, {
      nombre: entregable.nombre,
      fecha: fechaDeEntrega(entregable) ?? '',
      macroId: entregable.macroId ?? null,
      microId: entregable.microId ?? null,
      clase: claseDe(entregable),
      anticipacionDias: anticipacionDe(entregable),
      encargadoEntregaId: entregable.encargadoEntregaId ?? null,
      avanceDe: entregable.avanceDe ?? null,
      carpeta: entregable.carpeta ?? null,
    });
  };

  const cerrarCreacionInsumo = () => {
    setModoCreacion(null);
    setNuevoInsumo('');
    requestAnimationFrame(() => resolveConnectedFocusTarget(
      origenCreacionInsumoRef.current === 'empty' ? primerInsumoRef.current : nuevoInsumoRef.current,
      nuevoInsumoRef.current,
    )?.focus());
  };
  const cerrarCreacionEntregable = () => {
    setModoCreacion(null);
    setNuevoEntregable({ nombre: '', fecha: '', macroId: null, microId: null });
    requestAnimationFrame(() => resolveConnectedFocusTarget(
      origenCreacionEntregableRef.current === 'empty' ? primerEntregableRef.current : nuevoEntregableRef.current,
      nuevoEntregableRef.current,
    )?.focus());
  };
  const cerrarEdicionInsumo = (id) => {
    retirarBorradorEdicion('insumo', id);
    requestAnimationFrame(() => nombresInsumoRef.current.get(id)?.focus());
  };
  const cerrarEdicionEntregable = (id) => {
    retirarBorradorEdicion('entregable', id);
    requestAnimationFrame(() => nombresEntregableRef.current.get(id)?.focus());
  };
  const enfocarSiguienteEntregable = (event) => {
    const objetivo = siguienteEntregable
      ? nombresEntregableRef.current.get(siguienteEntregable.id)
      : null;
    if (!objetivo) return;

    const movimientoReducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const comportamiento = movimientoReducido || event.detail === 0 ? 'auto' : 'smooth';
    const lista = entregablesListaRef.current;
    const hayDesbordeInterno = lista && lista.scrollHeight > lista.clientHeight + 1;
    const fila = objetivo.closest('li');
    objetivo.focus({ preventScroll: true });
    if (hayDesbordeInterno) {
      const destino = lista.scrollTop
        + fila.getBoundingClientRect().top
        - lista.getBoundingClientRect().top;
      lista.scrollTo({ top: Math.max(0, destino), behavior: comportamiento });
    } else {
      fila.scrollIntoView({ block: 'nearest', behavior: comportamiento });
    }
  };
  const guardarEdicionInsumo = (event, id) => {
    event.preventDefault();
    const insumo = proyecto.insumos.find((item) => item.id === id);
    const razon = insumo && edicionInsumo
      ? razonEdicionNoGuardable('insumo', insumo, edicionInsumo)
      : 'El insumo ya no está disponible.';
    if (razon) {
      setAnuncio(razon);
      return;
    }
    const nombre = edicionInsumo.nombre.trim();
    mutate(mut.updSub(proyecto.id, 'insumos', id, { nombre }));
    setAnuncio(`Insumo actualizado: ${nombre}.`);
    cerrarEdicionInsumo(id);
  };
  const guardarEdicionEntregable = (event, id) => {
    event.preventDefault();
    const entregable = proyecto.entregables.find((item) => item.id === id);
    const razon = entregable && edicionEntregable
      ? razonEdicionEntregable('entregable', entregable, edicionEntregable)
      : 'El entregable ya no está disponible.';
    if (razon) {
      setAnuncio(razon);
      return;
    }
    const nombre = edicionEntregable.nombre.trim();
    const fecha = edicionEntregable.fecha || entregable.fecha;
    // Elegir una fecha la define, aunque sea la provisional que ya tenía.
    const eligioFecha = entregablePorDefinir(entregable) && Boolean(edicionEntregable.fecha);
    const macroId = edicionEntregable.macroId ?? null;
    const microId = edicionEntregable.microId ?? null;
    // La fecha de un entregable vinculado es el fin de su actividad (dueño,
    // 29 sep: «no me deja cambiar la fecha»): cambiarla mueve ese fin, y el
    // entregable la sigue. Si el plan no lo permite, se avisa y no se cambia.
    const vinculada = (microId && data.micros.find((item) => item.id === microId)) || (macroId && data.macros.find((item) => item.id === macroId)) || null;
    // Solo se mueve si el vínculo no cambió en esta edición (si cambió, manda el nuevo padre).
    const mismoVinculo = (entregable.macroId ?? null) === macroId && (entregable.microId ?? null) === microId;
    const motivo = pideMotivoFecha(entregable, edicionEntregable) ? edicionEntregable.motivo : '';
    const moverPadre = vinculada && mismoVinculo && fecha && fecha !== entregable.fecha
      ? mut.moverFinDeActividadDeEntregable(proyecto.id, id, fecha, motivo) : null;
    // Si el plan no deja mover la actividad (fase, reglas), se dice antes de
    // guardar y no se cambia nada.
    if (moverPadre && moverPadre(data) === data) {
      const razonVisible = `No se puede mover "${vinculada.nombre}" a esa fecha. Revísala en el Cronograma.`;
      setAnuncio(razonVisible);
      toast({ body: razonVisible, uniqueID: 'entregable-fecha' });
      return;
    }
    // Revisión: clase, anticipación y quién lo envía (lib/revision.js).
    const revision = {
      clase: edicionEntregable.clase ?? 'interno',
      anticipacionDias: edicionEntregable.anticipacionDias ?? anticipacionDe(entregable),
      encargadoEntregaId: edicionEntregable.encargadoEntregaId ?? null,
      avanceDe: edicionEntregable.avanceDe ?? null,
    };
    // La carpeta de Drive (tanda 6): null la quita y vuelve a la de su actividad.
    const carpeta = edicionEntregable.carpeta ?? null;
    mutate((d) => mut.fijarCarpetaEntregable({ proyectoId: proyecto.id, entregableId: id, carpeta })(
      mut.updSub(proyecto.id, 'entregables', id, { nombre, fecha, macroId, microId, ...revision, ...(eligioFecha ? { porDefinir: false } : {}) }, { motivo })(moverPadre ? moverPadre(d) : d),
    ));
    setAnuncio(`Entregable actualizado: ${nombre}.${moverPadre ? ` También se movió "${vinculada.nombre}".` : ''}`);
    if (moverPadre) toast({ body: `Se movió "${vinculada.nombre}" al ${fmtLargo(fecha)} y el entregable también cambió de fecha.`, uniqueID: 'entregable-fecha' });
    cerrarEdicionEntregable(id);
  };
  // Regla anti falsos positivos: elegir un paso del ciclo solo ABRE la
  // confirmación; nada se persiste hasta confirmar y cancelar no muta.
  // Revisión (dueño, 2 oct 2026): volver a «En curso» un producto que está en
  // tu revisión es devolverlo, y eso pide observaciones: se abre el panel.
  const [devolviendoId, setDevolviendoId] = useState(null);
  const solicitarCambioEstado = (entregable, estadoDestino) => {
    if (!ESTADO_ENTREGABLE_ORDEN.includes(estadoDestino) || entregable.estado === estadoDestino) return;
    if (estadoDestino === 'en_curso' && rondaAbierta(entregable)) { setDevolviendoId(entregable.id); return; }
    cicloFocusRef.current = nombresEntregableRef.current.get(entregable.id) ?? null;
    setLlegada({ dia: hoyISO(), hora: null });
    setArchivoEnviado(null);
    setPautaMarcados([]);
    setCambiosVersion('');
    setCambioEstado({ id: entregable.id, a: estadoDestino });
  };
  const avisarPorCorreo = useCorreoDeDevolucion();
  const confirmarCambioEstado = () => {
    if (!cambioEstado) return;
    const entregable = proyecto.entregables.find((item) => item.id === cambioEstado.id);
    if (!entregable || entregable.estado === cambioEstado.a) {
      setAnuncio('El entregable ya no está disponible para ese cambio.');
      setCambioEstado(null);
      return;
    }
    // «En revisión» y «Aprobado» siguen el ciclo de rondas, como en Panorama ›
    // Por revisar: así los dos lugares dicen lo mismo.
    const ids = { proyectoId: proyecto.id, entregableId: cambioEstado.id };
    // La pauta repasada va a la versión que se acaba de abrir, nunca a una anterior.
    const pauta = pautaMarcada(pautaDeEntregable(data, entregable), pautaMarcados);
    const recibir = (d) => {
      const recibido = mut.recibirParaRevision({ ...ids, llegoEl: llegada.dia, llegoA: llegada.hora, archivo: archivoEnviado, cambios: cambiosVersion })(d);
      return recibido === d ? d : anotarPautaEnRonda({ ...ids, pauta })(recibido);
    };
    if (retiraVisto) mutate(mut.retirarVistoBueno(ids));
    else if (cambioEstado.a === 'en_revision') mutate(recibir);
    else if (cambioEstado.a === 'aprobado') {
      mutate((d) => {
        const abierta = d.proyectos.find((p) => p.id === proyecto.id)?.entregables.find((e) => e.id === cambioEstado.id);
        return mut.darVistoBueno(ids)(abierta && rondaAbierta(abierta) ? d : recibir(d));
      });
      // Con el visto bueno a la versión abierta o, si no la había, a la que se registra ahora.
      avisarPorCorreo({ ...ids, tipo: 'visto_bueno', ronda: (entregable.rondas?.length ?? 0) + (rondaAbierta(entregable) ? 0 : 1) });
    } else mutate(mut.updSub(proyecto.id, 'entregables', cambioEstado.id, { estado: cambioEstado.a }));
    setAnuncio(`${entregable.nombre}: ${ESTADO_ENTREGABLE[cambioEstado.a].label}.`);
    setCambioEstado(null);
  };
  const confirmarEliminacion = () => {
    if (!elementoEliminar) return;

    const coleccion = elementoEliminar.kind === 'insumo' ? 'insumos' : 'entregables';
    const existe = proyecto[coleccion].some((item) => item.id === elementoEliminar.item.id);
    if (!existe) {
      setAnuncio(`${elementoEliminar.kind === 'insumo' ? 'El insumo' : 'El entregable'} ya no está disponible.`);
      setElementoEliminar(null);
      return;
    }

    retirarBorradorEdicion(elementoEliminar.kind, elementoEliminar.item.id);
    mutate(mut.delSub(proyecto.id, coleccion, elementoEliminar.item.id));
    setAnuncio(`${elementoEliminar.kind === 'insumo' ? 'Insumo' : 'Entregable'} eliminado: ${elementoEliminar.item.nombre}.`);
    setElementoEliminar(null);
  };

  return (
    <section
      ref={workbenchRef}
      className="insumos-workbench"
      aria-label={vistaDelEquipo ? 'Productos' : 'Entregables'}
    >
      <VisuallyHidden as="div" role="status" aria-live="polite" aria-atomic="true">
        <span key={anuncio.id}>{anuncio.texto}</span>
      </VisuallyHidden>
      <InsumosCommand
        avanceEjecucion={avanceEjecucion}
        entregablesCerrados={entregablesCerrados}
        entregablesPorCerrar={entregablesPorCerrar}
        insumosPendientes={insumosPendientes}
        insumosRecibidos={insumosRecibidos}
        modoTrabajoActivo={modoTrabajoActivo}
        onEnfocarSiguiente={enfocarSiguienteEntregable}
        proyecto={proyecto}
        siguienteEntregable={siguienteEntregable}
        siguienteTemporal={siguienteTemporal}
      />

      <div
        className="insumos-lanes"
        data-insumos-vacio={proyecto.insumos.length === 0 || undefined}
      >
        <InsumosLane
          creacion={{
            abrir: abrirCreacionInsumo,
            cerrar: cerrarCreacionInsumo,
            creando: creandoInsumo,
            hayBorrador: hayBorradorNuevoInsumo,
            nuevo: nuevoInsumo,
            nuevoRef: nuevoInsumoRef,
            primerRef: primerInsumoRef,
            setNuevo: setNuevoInsumo,
          }}
          edicion={{
            abrir: abrirEdicionInsumo,
            activa: edicionInsumo,
            actualizar: actualizarEdicionActiva,
            borradores: borradoresEdicion,
            cerrar: cerrarEdicionInsumo,
            guardar: guardarEdicionInsumo,
            nombresRef: nombresInsumoRef,
            razonNoGuardable: razonEdicionNoGuardable,
            tieneCambios: borradorTieneCambios,
          }}
          data={data}
          mutate={mutate}
          onSolicitarEliminacion={abrirEliminacion}
          proyecto={proyecto}
          setAnuncio={setAnuncio}
        />

        <EntregablesLane
          cabeceraExtra={<LoQueEntregamos data={data} proyecto={proyecto} mutate={mutate} enCabecera />}
          creacion={{
            abrir: abrirCreacionEntregable,
            cerrar: cerrarCreacionEntregable,
            creando: creandoEntregable,
            hayBorrador: hayBorradorNuevoEntregable,
            nuevo: nuevoEntregable,
            nuevoRef: nuevoEntregableRef,
            primerRef: primerEntregableRef,
            razonNuevo: razonNuevoEntregable,
            setNuevo: setNuevoEntregable,
          }}
          datos={{
            entregablesOrdenados,
            entregableId,
            insumosPendientes,
            macros,
            micros,
            proyecto,
            responsables: data.responsables ?? [],
            bitacora: data.bitacora ?? [],
            siguienteEntregable,
            ultimoEntregable,
          }}
          edicion={{
            abrir: abrirEdicionEntregable,
            activa: edicionEntregable,
            actualizar: actualizarEdicionActiva,
            borradores: borradoresEdicion,
            cerrar: cerrarEdicionEntregable,
            guardar: guardarEdicionEntregable,
            nombresRef: nombresEntregableRef,
            pideMotivo: pideMotivoFecha,
            razonNoGuardable: razonEdicionEntregable,
            tieneCambios: borradorTieneCambios,
          }}
          estadoCiclo={{ solicitar: solicitarCambioEstado }}
          revision={{ data, hoy: hoyISO(), devolviendoId, setDevolviendoId }}
          modelo={{ estados: ESTADO_ENTREGABLE, fechaReferencia, lecturaTemporal }}
          mutate={mutate}
          onSolicitarEliminacion={abrirEliminacion}
          recorrido={{
            estado: scrollEntregables,
            listaRef: entregablesListaRef,
            medir: medirScrollEntregables,
            recorrer: recorrerEntregables,
          }}
          setAnuncio={setAnuncio}
        />
      </div>

      {cambioEstadoDetalle && (
        <ConfirmActionDialog
          title={retiraVisto ? 'Retirar visto bueno' : 'Cambiar estado del entregable'}
          subtitle={`Entregables de ${proyecto.codigo}`}
          eyebrow="Confirmar cambio"
          confirmLabel={retiraVisto ? 'Retirar visto bueno' : `Cambiar a ${ESTADO_ENTREGABLE[cambioEstadoDetalle.a].label.toLowerCase()}`}
          fallbackFocusRef={cicloFocusRef}
          // El nombre y el cambio ya los dice la frase; aquí, lo que no se ve en
          // ella. La macro o micro solo si se llama distinto que el entregable.
          details={[
            { label: 'Fecha de entrega', value: fechaDeEntrega(cambioEstadoDetalle.entregable) ? fmtLargo(cambioEstadoDetalle.entregable.fecha) : 'Por definir' },
            ...(macroCambio && macroCambio.nombre !== cambioEstadoDetalle.entregable.nombre ? [{ label: 'Macro vinculada', value: macroCambio.nombre }] : []),
            ...(microCambio && microCambio.nombre !== cambioEstadoDetalle.entregable.nombre ? [{ label: 'Micro vinculada', value: microCambio.nombre }] : []),
            ...(reabre.length ? [{ label: 'Se reabre en el plan', value: reabre.map((p) => p.micro.nombre).join(', ') }] : []),
          ]}
          note={retiraVisto ? undefined : faltaEnviar || notaCambioEstado(cambioEstadoDetalle)}
          confirmDisabled={Boolean(faltaEnviar)}
          onClose={() => setCambioEstado(null)}
          onConfirm={confirmarCambioEstado}
        >
          {/* Confirmar es el botón: no hace falta decir que nada se guarda antes. */}
          {retiraVisto ? `La versión ${cambioEstadoDetalle.entregable.rondas.length} de "${cambioEstadoDetalle.entregable.nombre}" vuelve a revisión, con sus archivos y observaciones` : `"${cambioEstadoDetalle.entregable.nombre}" pasa de ${ESTADO_ENTREGABLE[cambioEstadoDetalle.de].label.toLowerCase()} a ${ESTADO_ENTREGABLE[cambioEstadoDetalle.a].label.toLowerCase()}`}
          {/* Registrarlo abre una ronda: su llegada dice si cumplió con lo pactado. */}
          {pideLlegada && (
            <LlegadaRonda value={llegada} onChange={setLlegada} hoy={hoyISO()} className="llegada-ronda-dialogo" />
          )}
          {pideLlegada && (
            <ElegirArchivo proyecto={proyecto} entregable={cambioEstadoDetalle.entregable} data={data}
              value={archivoEnviado} onChange={setArchivoEnviado} />
          )}
          {pideLlegada && (
            <TextArea
              label={(cambioEstadoDetalle.entregable.rondas ?? []).length ? 'Cambios de esta versión' : 'Descripción de esta versión'}
              placeholder="Opcional, una idea por línea"
              value={cambiosVersion}
              rows={2}
              onChange={setCambiosVersion}
              status={cambiosVersion.trim().length > MAX_TEXTO_CAMBIOS ? { type: 'error', message: `Máximo ${MAX_TEXTO_CAMBIOS} caracteres.` } : undefined}
            />
          )}
          {pideLlegada && (
            <PautaRevision puntos={pautaDeEntregable(data, cambioEstadoDetalle.entregable)} marcados={pautaMarcados} onChange={setPautaMarcados} />
          )}
        </ConfirmActionDialog>
      )}

      <ArchivosDrive proyecto={proyecto} hoy={hoyISO()} />

      {elementoEliminar && (
        <ConfirmActionDialog
          title={`Eliminar ${elementoEliminar.kind}`}
          subtitle={`Entregables de ${proyecto.codigo}`}
          tone="destructive"
          confirmLabel={`Eliminar ${elementoEliminar.kind}`}
          fallbackFocusRef={fallbackEliminacionRef}
          details={[
            { label: elementoEliminar.kind === 'insumo' ? 'Insumo' : 'Entregable', value: elementoEliminar.item.nombre },
            ...(elementoEliminar.kind === 'entregable' ? [{ label: 'Fecha', value: fechaDeEntrega(elementoEliminar.item) ? fmtLargo(elementoEliminar.item.fecha) : 'Por definir' }] : []),
            ...(elementoEliminarTieneBorrador ? [{ label: 'Borrador', value: 'Se descartará junto con el registro' }] : []),
          ]}
          note={elementoEliminarTieneBorrador
            ? 'Esta acción retira el elemento y descarta su borrador local. No se puede deshacer.'
            : 'Esta acción retira el elemento del proyecto y no se puede deshacer.'}
          onClose={() => setElementoEliminar(null)}
          onConfirm={confirmarEliminacion}
        >
          Confirma que este elemento ya no forma parte del proyecto.
        </ConfirmActionDialog>
      )}
    </section>
  );
}
