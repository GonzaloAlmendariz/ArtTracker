import { useEffect, useRef, useState } from 'react';
import { useNavigationType } from 'react-router-dom';
import Reacomodo from '../../components/Reacomodo.jsx';
import { useRelevo } from '../../lib/use-relevo.js';
import { marcaRecien, useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { IconButton as AstryxIconButton } from '@astryxdesign/core/IconButton';
import { HStack } from '@astryxdesign/core/Stack';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppDateField from '../../components/AppDateField.jsx';
import MencionesBitacora from '../../components/MencionesBitacora.jsx';
import HistorialEntregable from '../../components/HistorialEntregable.jsx';
import ConversacionEntregable from '../../components/ConversacionEntregable.jsx';
import HistorialVersiones from '../../components/HistorialVersiones.jsx';
import { useStoreOpcional } from '../../lib/store.jsx';
import { esVistaDelEquipo } from '../../lib/como-equipo.js';
import AccionesDelEquipo, { usePersonaDelEquipo } from '../../components/AccionesDelEquipo.jsx';
import { IconButton, PeopleGroup, ViewSwitch } from '../../components/ui.jsx';
import {
  ESTADO_ENTREGABLE as ESTADO_ENTREGABLE_ORDEN,
  entregableCerrado, entregableNoAplica,
  fechaDeEntrega,
  feriadosSet,
  fmtLargo,
  fmtSegunAnio,
  hoyISO,
  rangoMicro,
  responsablesDeEntregable,
} from '../../lib/domain.js';
import {
  IconAgregar,
  IconArchivo,
  IconCerrar,
  IconCronograma,
  IconDesplegar,
  IconEditar,
  IconEliminar,
  IconEntregable,
  IconInsumos,
  IconMoverFecha,
  IconSiguiente,
} from '../../lib/icons.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import HojaDetalle from '../../components/HojaDetalle.jsx';
import { entregablesPorPlan } from '../../lib/entregables-plan.js';
import { entregablesPorFecha, loTieneCoordinacion } from '../../lib/entregables-por-fecha.js';
import { fechaAcordada } from '../../lib/fecha-acordada.js';
import { useConsultaMedios } from '../../lib/use-en-telefono.js';
import { useOrdenDeEntregables } from '../../lib/use-orden-de-entregables.js';
import { useSalida } from '../../lib/use-salida.js';
import { rangoLegible } from '../../lib/selector-fecha.js';
import * as mut from '../../lib/mutators.js';
import {
  CLASE_ENTREGABLE_LABEL, avancesDe, cicloDe, claseDe, fechaRevision, resumenDeAvances,
} from '../../lib/revision.js';
import NombreListaEditable from './NombreListaEditable.jsx';
import DatosEntregable from './DatosEntregable.jsx';
import EntregablesDelPlan from './EntregablesDelPlan.jsx';
import NombreDelDetalle from './NombreDelDetalle.jsx';
import PuntosDeSerie from './PuntosDeSerie.jsx';
import TipoPorNombre from './TipoPorNombre.jsx';
import { avancePropuesto } from '../../lib/avance-por-nombre.js';
import { entregablesDelPlan } from '../../lib/entregables-del-plan.js';
import { leerEspacio } from '../../lib/espacio.js';
import { alFrente, conSusAvances, filasDeEntregables, parteDeSerie } from '../../lib/filas-entregables.js';
import { tipoSugerido, tiposPorProponer } from '../../lib/lo-que-entregamos.js';
import { useDescartadas } from '../../lib/use-descartadas.js';
import './entregables-mejoras.css';
import { esOficial, tieneCronogramaOficial } from '../../lib/cronograma-oficial.js';
import PanelRevision, { FASES_CON_PANEL } from './PanelRevision.jsx';
import SeguimientoCliente from '../../components/SeguimientoCliente.jsx';
import { seguimientoDelCliente, textoDelCliente } from '../../lib/con-el-cliente.js';
import LoQueToca from '../../components/LoQueToca.jsx';
import ParaQuienEs from '../../components/ParaQuienEs.jsx';
import ContenidoEntrega from '../../components/ContenidoEntrega.jsx';
import { aplicar } from '../../lib/operaciones/index.js';
import { piezasDe } from '../../lib/piezas-de-entrega.js';
import MenuMas from '../../components/MenuMas.jsx';
import { loQueToca, porRevisar, siguientePorRevisar } from '../../lib/lo-que-toca.js';
import VersionEnDrive from '../../components/VersionEnDrive.jsx';
import { AccionesRapidas, FechaRapida, useCierreRapido } from '../../components/CierreRapido.jsx';
import useFormularioVisible from './useFormularioVisible.js';

// En qué parte del ciclo está, dicho para el dueño.
// En la vista del equipo, la revisión es de coordinación, no «tuya».
function textoCiclo(ciclo, delEquipo = false) {
  if (!ciclo.ronda) return null;
  // La primera versión no se numera: solo hay una.
  const version = ciclo.ronda > 1 ? `, versión ${ciclo.ronda}` : '';
  return {
    listo: `${delEquipo ? 'Espera la revisión de coordinación' : 'Espera tu revisión'}${version}`,
    revision: `${delEquipo ? 'En revisión de coordinación' : 'En tu revisión'}${version}`,
    // La fecha no se parte («19» / «dic 2026» quedaban en renglones distintos).
    comentarios: `En subsanación${ciclo.plazo ? `, hasta el ${fmtSegunAnio(ciclo.plazo, hoyISO()).replace(/ /g, '\u00a0')}` : ''}`,
    visto_bueno: `Con visto bueno${version}`,
    entregado: `Entregado${version}`,
    elaboracion: null,
  }[ciclo.fase];
}

// Si el entregable ya empieza como su macro («1er entregable: …»), nombrar
// la macro en la cabecera del grupo solo lo repite.
const primerasPalabras = (texto) => String(texto ?? '').toLocaleLowerCase('es')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .split(/[^a-z0-9]+/).filter(Boolean).slice(0, 3).join(' ');
const macroRepetidaEn = (macroNombre, entregables) => {
  const clave = primerasPalabras(macroNombre);
  return Boolean(clave) && entregables.some((e) => primerasPalabras(e.nombre) === clave);
};

// De qué actividad sale, bajo su nombre: una línea tenue en vez de un rótulo
// por grupo («Micro», «Macro», «Serie») que duplicaba el alto de cada fila.
// Lo que el nombre del entregable ya dice no se repite.
function origenDe(grupo) {
  if (grupo.tipo === 'sin') return null;
  const macro = grupo.tipo === 'macro' ? grupo.actividad : grupo.macro;
  return [
    grupo.tipo === 'micro' ? grupo.actividad.nombre : null,
    macro && !macroRepetidaEn(macro.nombre, grupo.entregables) ? macro.nombre : null,
  ].filter(Boolean).join(', ') || null;
}

// El último entregable elegido de cada proyecto, mientras la app sigue abierta.
const ULTIMO_ELEGIDO = new Map();

export default function EntregablesLane({
  cabeceraExtra = null,
  creacion: {
    abrir: abrirCreacionEntregable,
    cerrar: cerrarCreacionEntregable,
    creando: creandoEntregable,
    hayBorrador: hayBorradorNuevoEntregable,
    nuevo: nuevoEntregable,
    nuevoRef: nuevoEntregableRef,
    razonNuevo: razonNuevoEntregable,
    setNuevo: setNuevoEntregable,
  },
  datos: {
    entregablesOrdenados,
    entregableId,
    insumosPendientes,
    macros,
    micros,
    proyecto,
    responsables = [],
    bitacora = [],
    siguienteEntregable,
    ultimoEntregable,
  },
  edicion: {
    agregarDelPlan,
    asignarTipo,
    editarAlLlegar = false,
    guardar: guardarDatos,
    nombresRef: nombresEntregableRef,
    pideMotivo: pideMotivoFecha = () => false,
  },
  estadoCiclo: {
    solicitar: onSolicitarCambioEstado,
  },
  modelo: {
    estados: ESTADO_ENTREGABLE,
    fechaReferencia,
    lecturaTemporal,
  },
  mutate,
  onSolicitarEliminacion,
  recorrido: {
    estado: scrollEntregables,
    listaRef: entregablesListaRef,
    medir: medirScrollEntregables,
    recorrer: recorrerEntregables,
  },
  setAnuncio,
  // Panel de revisión bajo el entregable (dueño, 2 oct 2026).
  revision = null,
}) {
  // Los datos completos (macros y micros) para el camino de cada entregable.
  // Quien solo consulta (también la vista del equipo, tanda 7) lee: sin
  // crear, editar, borrar ni cambiar estado. Lo del equipo va por
  // AccionesDelEquipo y la conversación.
  const store = useStoreOpcional();
  const delEquipo = Boolean(store?.vistaDelEquipo) || esVistaDelEquipo(store?.data);
  // Quién lee en la vista del equipo: lo que envió se cuenta en segunda persona.
  const yo = usePersonaDelEquipo(store?.data);
  const { soloLectura = false, vistaDelEquipo = false } = store ?? {};
  const palabra = vistaDelEquipo ? 'producto' : 'entregable';
  const datosCamino = revision?.data ?? store?.data ?? { proyectos: [proyecto], macros: [], micros: [] };
  // Selección del inspector: por omisión, lo que espera tu revisión y, si no
  // hay nada, el próximo entregable. Llegar con uno señalado lo selecciona.
  // Al volver con Atrás sigue elegido el que se estaba leyendo.
  const alVolver = useNavigationType() === 'POP';
  const [elegidoId, setElegidoId] = useState(entregableId ?? (alVolver ? ULTIMO_ELEGIDO.get(proyecto.id) : null) ?? null);
  useEffect(() => { ULTIMO_ELEGIDO.set(proyecto.id, elegidoId); }, [proyecto.id, elegidoId]);
  // El entregable recién creado llega con una marca y queda a la vista.
  const recientes = useRecienAgregados((proyecto.entregables ?? []).map((item) => item.id));
  const [nombrando, setNombrando] = useState(null);
  // Sin sitio a un lado, el detalle sube como hoja sobre la lista: se abre al
  // tocar una entrega (o al llegar con una señalada), nunca solo.
  const enHoja = useConsultaMedios('(max-width: 1160px)');
  const [hojaAbierta, setHojaAbierta] = useState(Boolean(entregableId));
  const seleccionar = (id, { quieto = false } = {}) => {
    setElegidoId(id);
    if (!quieto) setHojaAbierta(true);
  };
  useEffect(() => {
    if (entregableId) { setElegidoId(entregableId); setHojaAbierta(true); }
  }, [entregableId]);
  const porOmision = entregablesOrdenados.find(porRevisar) ?? entregablesOrdenados.find((item) => FASES_CON_PANEL.has(cicloDe(item).fase))
    ?? siguienteEntregable ?? entregablesOrdenados[0] ?? null;
  // El que se abrió solo se queda: tras el visto bueno se ve lo que sigue en
  // él, sin saltar al próximo por revisar.
  const abiertoSolo = useRef(null);
  if (!proyecto.entregables.some((item) => item.id === abiertoSolo.current)) abiertoSolo.current = porOmision?.id ?? null;
  const seleccionadoId = proyecto.entregables.some((item) => item.id === elegidoId) ? elegidoId : abiertoSolo.current;
  const [contenidoDe, setContenidoDe] = useState(null);
  const inspectorRef = useRef(null);
  const sinRelevo = useRef(false);
  useRelevo(inspectorRef, seleccionadoId, sinRelevo);
  const formularioCreacionRef = useFormularioVisible(creandoEntregable);
  const guiaDependencias = siguienteEntregable
    ? 'Confirma su recepción antes del próximo entregable para no atrasar el cronograma.'
    : 'Confirma su recepción y define el próximo entregable.';
  // Regla estructural: un entregable se sujeta a una macro-hoja completa o a
  // una micro. El selector ofrece exactamente esos padres válidos; la macro con
  // micros no aparece porque sus resultados viven en las micros.
  const listaMicros = micros ?? [];
  const macrosPorId = new Map(macros.map((macro) => [macro.id, macro]));
  const microsPorId = new Map(listaMicros.map((micro) => [micro.id, micro]));
  const finMicro = (micro) => rangoMicro(micro).fin;
  const macrosConMicros = new Set(listaMicros.map((micro) => micro.macroId));
  const macrosHoja = macros.filter((macro) => !macrosConMicros.has(macro.id));
  const opcionesPadre = [
    ...macrosHoja.map((macro) => ({
      value: `macro:${macro.id}`,
      label: `${macro.nombre}, finaliza el ${fmtLargo(macro.fin)}`,
    })),
    ...listaMicros.map((micro) => ({
      value: `micro:${micro.id}`,
      label: `${micro.nombre} (${macrosPorId.get(micro.macroId)?.nombre ?? 'macro'}), finaliza el ${fmtLargo(finMicro(micro))}`,
    })),
  ];
  // Codifica/decodifica el padre elegido en el selector (macro-hoja o micro),
  // manteniendo la exclusividad y arrastrando la fecha del fin del padre.
  const valorPadre = (item) => (item?.microId
    ? `micro:${item.microId}`
    : item?.macroId ? `macro:${item.macroId}` : undefined);
  const patchPadre = (valor) => {
    if (!valor) return { macroId: null, microId: null };
    const [tipo, id] = valor.split(':');
    if (tipo === 'micro') {
      const micro = microsPorId.get(id);
      return micro ? { microId: id, macroId: null, fecha: finMicro(micro) } : { macroId: null, microId: null };
    }
    const macro = macrosPorId.get(id);
    return macro ? { macroId: id, microId: null, fecha: macro.fin } : { macroId: null, microId: null };
  };
  // Orden profesional (dueño, 1 oct): por fase y, dentro, por la macro o micro
  // de la que sale cada entregable; lo que no cuelga de nada, al final.
  // Por fecha, lo que pide algo va primero (dueño, 25 dic 2026).
  const [orden, setOrden] = useOrdenDeEntregables();
  const plan = conSusAvances(entregablesPorPlan({
    etapas: proyecto.etapas, macros, micros: listaMicros, entregables: entregablesOrdenados,
  }));
  const porFecha = orden === 'fecha';
  const origenes = new Map(plan.secciones.flatMap((s) => s.grupos.flatMap((g) => g.entregables.map((e) => [e.id, g]))));
  const { secciones, avances: sangrados } = porFecha ? { secciones: entregablesPorFecha(entregablesOrdenados, fechaReferencia), avances: new Set() } : plan;
  const coordinacion = responsables.find((r) => r.id === datosCamino.ajustes?.miResponsableId) ?? null;
  // Propuestas: el tipo que dice el nombre y los envíos del plan sin entregable.
  const [descartadas, descartar] = useDescartadas(proyecto.id);
  const [tipoUnoPorUno, setTipoUnoPorUno] = useState(false);
  const puedeEditar = !soloLectura && !delEquipo;
  const tiposPropuestos = !puedeEditar ? [] : tiposPorProponer(datosCamino, proyecto.entregables.filter((e) => !descartadas.includes(`tipo:${e.id}`)));
  const tipoPropuestoDe = new Map(tiposPropuestos.flatMap((g) => g.ids.map((id) => [id, g])));
  const delPlan = !puedeEditar ? [] : entregablesDelPlan(datosCamino, proyecto.id, { soloEnvios: proyecto.entregables.length > 0 })
    .filter((p) => !descartadas.includes(p.clave));

  // La lista se recorre con las flechas y el detalle la sigue. Enter entra al
  // detalle y Esc vuelve a la fila. De lado, las fechas de una serie.
  const entrarAlDetalle = () => requestAnimationFrame(() => inspectorRef.current?.focus());
  const alTeclear = (evento) => {
    const nombre = evento.target.closest?.('.lista-nombre-editable');
    if (!nombre || evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    const deLado = { ArrowLeft: -1, ArrowRight: 1 }[evento.key];
    let id = null;
    let foco = null;
    if (deLado) {
      const puntos = [...nombre.closest('li').querySelectorAll('[data-entrega]')];
      id = puntos[puntos.findIndex((p) => p.ariaCurrent === 'true' || p.getAttribute('aria-current') === 'true') + deLado]?.dataset.entrega;
    } else {
      const nombres = [...evento.currentTarget.querySelectorAll('.lista-nombre-editable')];
      const i = nombres.indexOf(nombre);
      foco = { ArrowUp: nombres[i - 1], ArrowDown: nombres[i + 1], Home: nombres[0], End: nombres.at(-1) }[evento.key];
      id = foco?.closest('li')?.dataset.entregableId;
    }
    if (!id) return;
    evento.preventDefault();
    sinRelevo.current = evento.repeat;
    seleccionar(id, { quieto: true });
    foco?.focus();
  };

  // Al escribir el nombre se proponen su tipo y, si es un avance, de cuál.
  const tipoNuevo = nuevoEntregable.tipo === undefined ? tipoSugerido(datosCamino, nuevoEntregable.nombre) : nuevoEntregable.tipo;
  const avanceNuevo = avancePropuesto(proyecto, nuevoEntregable.nombre);
  const personaDe = (id) => responsables.find((persona) => persona.id === id) ?? null;
  // Con un cronograma oficial en el proyecto, lo interno se marca (1 oct).
  const marcarInternos = tieneCronogramaOficial({ proyectos: [proyecto], macros, micros: listaMicros }, proyecto.id);

  const macroDe = (entregable) => microsPorId.get(entregable.microId) ?? macrosPorId.get(entregable.macroId) ?? null;
  // Lo que una fila y el inspector leen de cada entregable.
  const vistaDe = (entregable) => {
    const temporal = lecturaTemporal(entregable, fechaReferencia);
    const estado = ESTADO_ENTREGABLE[entregable.estado] ?? ESTADO_ENTREGABLE.pendiente;
    const esSiguiente = entregable.id === siguienteEntregable?.id;
    const indiceActual = ESTADO_ENTREGABLE_ORDEN.indexOf(entregable.estado);
    const ciclo = cicloDe(entregable);
    const cicloTexto = textoDelCliente(entregable) ?? textoCiclo(ciclo, delEquipo);
    // La revisión prevista solo informa antes de la primera ronda; luego lo dice el ciclo.
    const revisionDesde = ciclo.fase === 'elaboracion' && !entregableCerrado(entregable) ? fechaRevision(entregable, feriadosSet(revision?.data)) : null;
    return { temporal, estado, esSiguiente, indiceActual, ciclo, cicloTexto, revisionDesde };
  };
  // Inspector (dic 2026): seleccionar muestra el detalle a la derecha, sin
  // desplegar la fila. Cambiar de estado y revisar se hace desde aquí.
  // En la línea de cinco pasos solo cabe la forma corta.
  const rotuloPaso = (paso) => (paso === 'aprobado' ? 'Visto bueno' : ESTADO_ENTREGABLE[paso].label);
  const seleccionado = proyecto.entregables.find((item) => item.id === seleccionadoId) ?? null;
  const { mostrado: enLaHoja, saliendo: hojaSaliendo, terminar: quitarHoja } = useSalida(enHoja && hojaAbierta ? seleccionado?.id ?? null : null);
  const cerrarHoja = () => { setHojaAbierta(false); nombresEntregableRef.current.get(seleccionadoId)?.focus({ preventScroll: true }); };
  const hoyCierre = revision?.hoy ?? hoyISO();
  const cierreRapido = useCierreRapido({ data: revision?.data ?? { proyectos: [proyecto] }, hoy: hoyCierre });
  const renderInspector = (entregable) => {
    const { temporal, estado, indiceActual, ciclo, revisionDesde } = vistaDe(entregable);
    const nuevaFecha = !entregableCerrado(entregable) && temporal.plazo && temporal.plazo.fecha !== fechaDeEntrega(entregable) ? temporal.plazo.fecha : null;
    const toca = soloLectura || delEquipo ? null : loQueToca(datosCamino, proyecto, entregable, hoyCierre);
    const itemRapido = {
      clave: `entregable:${entregable.id}`, titulo: entregable.nombre, grupo: temporal.vencido ? 'atrasado' : 'hoy',
      desde: fechaDeEntrega(entregable),
      textoBoton: toca?.clave === 'enviar' ? 'Ya se envió' : 'Entregado',
      lote: { tipo: 'entregable', proyectoId: proyecto.id, entregableId: entregable.id },
    };
    const avances = avancesDe(proyecto, entregable.id);
    // Lo interno termina con el visto bueno: no hay paso de entrega.
    const sinEnvio = entregable.clase === 'interno' && entregable.estado !== 'entregado';
    // Solo al terminar con este: devuelto o con el visto bueno.
    const conPanel = revision && !soloLectura && !delEquipo && FASES_CON_PANEL.has(ciclo.fase);
    // Con una sola versión, sus archivos ya están arriba (en la revisión o en
    // la versión aprobada). Si apunta a un archivo de Drive, se ve en Versiones.
    const unica = entregable.rondas?.length === 1 ? entregable.rondas[0] : null;
    const yaArriba = Boolean(unica) && !unica.archivo && !soloLectura && !delEquipo && Boolean(revision)
      && ((conPanel && ciclo.fase !== 'comentarios') || (['visto_bueno', 'entregado'].includes(ciclo.fase) && unica.adjuntos?.length > 0));
    // Con varias, la que se revisa ya está arriba: abajo van solo las anteriores.
    const siguePorRevisar = revision && !soloLectura && !delEquipo && !porRevisar(entregable)
      ? siguientePorRevisar(entregablesOrdenados, entregable.id) : null;
    const enRevisionArriba = conPanel && ciclo.fase !== 'comentarios' && entregable.rondas?.length > 1 && !entregable.rondas.at(-1).archivo;
    return (
      <aside ref={inspectorRef} id="entregables-inspector" className="entregables-inspector" tabIndex={-1} aria-label={`Detalle de ${entregable.nombre}`}
        onKeyDown={(evento) => {
          // Los diálogos y menús que se abren desde aquí cierran lo suyo.
          if (evento.key !== 'Escape' || evento.defaultPrevented || !evento.currentTarget.contains(evento.target) || evento.target.closest('input, textarea, select, [aria-expanded="true"]')) return;
          if (enHoja) cerrarHoja();
          else nombresEntregableRef.current.get(entregable.id)?.focus();
        }}>
        <header className="entregables-inspector-cabeza">
          <NombreDelDetalle key={entregable.id} nombre={entregable.nombre} palabra={palabra} editando={nombrando === entregable.id}
            onCerrar={() => setNombrando(null)} onGuardar={(cambios) => guardarDatos(entregable.id, cambios)} />
          {/* Al dedo la fila queda limpia: editar y eliminar van en el detalle. */}
          {(!soloLectura || enHoja) && nombrando !== entregable.id && (
            <span className="entregables-inspector-acciones">
              {!soloLectura && (<>
              <IconButton label={`Cambiar el nombre de ${entregable.nombre}`} tooltip="Cambiar el nombre" Icon={IconEditar} onClick={() => setNombrando(entregable.id)} />
              <MenuMas label={`Más acciones para ${entregable.nombre}`} items={[
                ...(entregableCerrado(entregable) ? [] : [{ label: 'Mover fecha', icon: <IconMoverFecha aria-hidden="true" />, onClick: () => cierreRapido.abrirMover(itemRapido) }]),
                ...(entregableCerrado(entregable) || piezasDe(entregable).length ? [] : [{ label: 'Archivos que incluye', icon: <IconArchivo aria-hidden="true" />, onClick: () => setContenidoDe(entregable.id) }]),
                ...(entregableNoAplica(entregable) ? [] : [{ type: 'section', title: 'Cambiar estado', items: ESTADO_ENTREGABLE_ORDEN.filter((paso) => paso !== entregable.estado && (paso !== 'entregado' || !sinEnvio))
                  .map((paso) => ({ label: ESTADO_ENTREGABLE[paso].label, onClick: () => onSolicitarCambioEstado(entregable, paso) })) }, { type: 'divider' }]),
                { label: `Eliminar ${palabra}`, icon: <IconEliminar aria-hidden="true" />, onClick: () => onSolicitarEliminacion({ kind: 'entregable', item: entregable }) },
              ]} />
              </>)}
              {enHoja && <IconButton label="Cerrar el detalle" tooltip="Cerrar" Icon={IconCerrar} onClick={cerrarHoja} />}
            </span>
          )}
        </header>
        <DatosEntregable
          key={`datos-${entregable.id}`}
          data={datosCamino}
          proyecto={proyecto}
          entregable={entregable}
          personas={responsables}
          personaDe={personaDe}
          soloLectura={soloLectura || delEquipo}
          hoy={fechaReferencia}
          abrirEn={editarAlLlegar && entregable.id === entregableId ? 'fecha' : null}
          vencido={temporal.vencido}
          lecturaFecha={fechaDeEntrega(entregable) ? fmtSegunAnio(entregable.fecha, fechaReferencia) : 'Por definir'}
          detalleFecha={(
            <>
              {/* Con una nueva fecha de corrección, cuánto falta va con esa fecha. */}
              {entregable.conformidad?.en ? <small>Conforme el {fmtSegunAnio(entregable.conformidad.en, fechaReferencia)}</small>
                : temporal.texto && !nuevaFecha && !conPanel && !textoDelCliente(entregable) && <small>{temporal.texto}</small>}
              {nuevaFecha && !conPanel && <small>{[`Nueva fecha: ${fmtSegunAnio(nuevaFecha, fechaReferencia)}`, temporal.texto && temporal.texto.charAt(0).toLowerCase() + temporal.texto.slice(1)].filter(Boolean).join(', ')}</small>}
              {revisionDesde && !toca && <small>Revisión desde el {fmtSegunAnio(revisionDesde, fechaReferencia)}</small>}
            </>
          )}
          opcionesPadre={opcionesPadre}
          padre={valorPadre(entregable)}
          patchPadre={patchPadre}
          actividad={macroDe(entregable) && { nombre: macroDe(entregable).nombre, detalle: entregable.microId ? macrosPorId.get(macroDe(entregable).macroId)?.nombre : null }}
          pideMotivo={pideMotivoFecha}
          onGuardar={(cambios) => guardarDatos(entregable.id, cambios)}
          onTipo={asignarTipo}
        />
      {/* Lo que ya no se hará no tiene paso siguiente: se reabre desde su actividad. */}
      {entregableNoAplica(entregable) ? entregable.noAplica.motivo && (
        <p className="entregable-no-aplica">Motivo: {entregable.noAplica.motivo}</p>
      ) : <div
        className="entregable-ciclo"
        role="group"
        aria-label={`Estados del ${palabra} ${entregable.nombre}, estado actual ${estado.label}`}
      >
        {/* Una línea con sus estados, igual para todos y solo de lectura:
            el estado se cambia desde el menú de tres puntos (dueño, 23 dic). */}
        <ol className="entregable-stepper">
          {ESTADO_ENTREGABLE_ORDEN.filter((paso) => paso !== 'entregado' || !sinEnvio).map((paso, indice) => {
            const esActual = paso === entregable.estado;
            // Volvió con cambios del cliente: no se pinta de terminado.
            const conCambios = seguimientoDelCliente(entregable)?.clave === 'cambios';
            return (
              <li key={paso}>
                  <span className="entregable-paso" data-tono={esActual && conCambios ? 'en_curso' : paso} data-actual={esActual || undefined}
                    data-recorrido={indice < indiceActual || undefined} aria-current={esActual ? 'step' : undefined}>
                    {esActual && conCambios ? 'Cambios' : rotuloPaso(paso)}
                  </span>
              </li>
            );
          })}
        </ol>
      </div>}

        {/* Una sola acción principal, según el momento. En revisión la pone el
            panel. */}
        {toca && (
          <LoQueToca clave={toca.clave} titulo={toca.titulo} detalle={toca.detalle}>
            <div className="lo-que-toca-acciones hoy-li-rapido" data-principal={toca.clave !== 'esperar' || undefined}>
              {toca.clave === 'esperar'
                ? <Button label="La recibí por otro medio" variant="secondary" size="sm" onClick={() => onSolicitarCambioEstado(entregable, 'en_revision')} />
                : toca.clave === 'para_quien' ? <ParaQuienEs onElegir={(clase) => guardarDatos(entregable.id, { clase })} />
                  : <AccionesRapidas item={itemRapido} ctl={cierreRapido} hoy={hoyCierre} />}
            </div>
          </LoQueToca>
        )}
        {!soloLectura && !delEquipo && <SeguimientoCliente key={`cliente-${entregable.id}`} data={datosCamino} proyecto={proyecto} entregable={entregable} hoy={hoyCierre} mutate={mutate} />}
        {!soloLectura && !delEquipo && <FechaRapida item={itemRapido} ctl={cierreRapido} hoy={hoyCierre} />}

      {/* Lo que el equipo hace con su producto va primero: es para lo que entra. */}
      {revision?.data && (
        <AccionesDelEquipo key={`equipo-${proyecto.id}:${entregable.id}`} data={revision.data} proyecto={proyecto} entregable={entregable} hoy={hoyISO()} />
      )}

      {/* Aprobado: la versión final va a Drive (la sube coordinación; aquí se comprueba). */}
      {revision && !soloLectura && !delEquipo && (ciclo.fase === 'visto_bueno' || ciclo.fase === 'entregado') && (
        <VersionEnDrive data={revision.data} proyecto={proyecto} entregable={entregable} />
      )}

      {revision && !soloLectura && (FASES_CON_PANEL.has(ciclo.fase) || revision.devolviendoId === entregable.id) && (
        <PanelRevision
          key={`revision-${proyecto.id}:${entregable.id}`}
          data={revision.data}
          proyecto={proyecto}
          entregable={entregable}
          hoy={revision.hoy}
          mutate={mutate}
          personaDe={personaDe}
          devolviendo={revision.devolviendoId === entregable.id}
          onDevolviendo={(abrir) => revision.setDevolviendoId(abrir ? entregable.id : null)}
        />
      )}

        <div
          className="entregable-historial"
          role="region"
          aria-label={`Detalle de ${entregable.nombre}`}
        >
          {!delEquipo && !entregableCerrado(entregable) && (
            <ContenidoEntrega key={`contenido-${entregable.id}`} entregable={entregable} editando={contenidoDe === entregable.id}
              onEditar={soloLectura ? null : (abrir) => setContenidoDe(abrir ? entregable.id : null)}
              onGuardar={soloLectura ? null : (incluye) => mutate((d) => {
                const r = aplicar(d, { op: 'entregable.fijar_contenido', args: { proyectoId: proyecto.id, entregableId: entregable.id, incluye } }, { canal: 'interfaz' });
                return r.ok ? r.datos : d;
              })} />
          )}
          {/* La fecha, para quién es y quién lo hace ya van bajo el título. */}
          {avances.length > 0 && (
            <dl className="entregable-ficha">
              <div>
                <dt>Avances</dt>
                <dd>
                  <strong>{resumenDeAvances(avances, fechaReferencia)}</strong>
                  <span>{avances.map((item) => item.nombre).join(', ')}</span>
                </dd>
              </div>
            </dl>
          )}
          {!yaArriba && (
            <HistorialVersiones
              key={`versiones-${proyecto.id}:${entregable.id}`}
              proyectoId={proyecto.id}
              entregable={entregable}
              hoy={fechaReferencia}
              mutate={mutate}
              perfilId={revision?.data?.ajustes?.miResponsableId || null}
              nombreDe={(id) => personaDe(id)?.nombre ?? null}
              soloAnteriores={enRevisionArriba}
            />
          )}
          <ConversacionEntregable
            key={`conversacion-${proyecto.id}:${entregable.id}`}
            proyectoId={proyecto.id}
            entregable={entregable}
            hoy={fechaReferencia}
            mutate={mutate}
            perfilId={revision?.data?.ajustes?.miResponsableId || null}
            nombreDe={(id) => personaDe(id)?.nombre ?? null}
          />
          {/* Lo que ya pasó se abre cuando hace falta (dueño, 21 dic: «no se
              vuelva algo demasiado complejo»). */}
          <HistorialEntregable
            key={`historial-${proyecto.id}:${entregable.id}`}
            datos={datosCamino}
            proyecto={proyecto}
            entregable={entregable}
            hoy={fechaReferencia}
            nombreDe={(id) => personaDe(id)?.nombre ?? null}
            delEquipo={delEquipo}
            yo={yo}
          />
          <MencionesBitacora data={{ bitacora, responsables }} clase="entregable" id={entregable.id} nombre={entregable.nombre} />
        </div>
      {siguePorRevisar && (
        <button type="button" className="entregables-inspector-sigue" onClick={() => seleccionar(siguePorRevisar.id)}>
          <span><small>Siguiente por revisar</small><strong>{siguePorRevisar.nombre}</strong></span>
          <IconSiguiente aria-hidden="true" />
        </button>
      )}
      </aside>
    );
  };

  return (
    <>
    <section className="insumos-lane insumos-lane--deliverables" style={{ '--p-color': colorPintado(proyecto.color) }} aria-labelledby="entregables-title">
      <header className="insumos-lane-header">
        <div>
          {/* Solo hace falta distinguirlos cuando también hay insumos. */}
          {proyecto.insumos?.length > 0 && <span className="micro-label">Del equipo</span>}
          <h2 id="entregables-title">{vistaDelEquipo ? 'Productos' : 'Entregables'}{proyecto.entregables.length > 0 && <> <span className="tnum">{proyecto.entregables.length}</span></>}</h2>
        </div>
        {proyecto.entregables.length > 0 && (
          <HStack
            gap={1}
            vAlign="center"
            hAlign="end"
            role="group"
            aria-label={`Recorrido y acciones de ${palabra}s`}
          >
            {scrollEntregables.hayDesborde && (
              <>
                <Text
                  type="supporting"
                  color="secondary"
                  textWrap="nowrap"
                  hasTabularNumbers
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {scrollEntregables.inicioVisible}–{scrollEntregables.finVisible} de {scrollEntregables.total}
                </Text>
                <AstryxIconButton
                  label={scrollEntregables.puedeSubir
                    ? 'Ver entregables anteriores'
                    : 'Inicio de la lista de entregables'}
                  tooltip={scrollEntregables.puedeSubir
                    ? 'Entregables anteriores'
                    : 'Inicio de la lista'}
                  icon={<IconDesplegar className="entregables-scroll-icon--up" aria-hidden="true" />}
                  size="sm"
                  variant="ghost"
                  aria-controls="lista-entregables"
                  isDisabled={!scrollEntregables.puedeSubir}
                  tabIndex={scrollEntregables.puedeSubir ? 0 : -1}
                  onClick={() => recorrerEntregables(-1)}
                />
                <AstryxIconButton
                  label={scrollEntregables.puedeBajar
                    ? 'Ver más entregables'
                    : 'Fin de la lista de entregables'}
                  tooltip={scrollEntregables.puedeBajar
                    ? 'Más entregables'
                    : 'Fin de la lista'}
                  icon={<IconDesplegar aria-hidden="true" />}
                  size="sm"
                  variant="ghost"
                  aria-controls="lista-entregables"
                  isDisabled={!scrollEntregables.puedeBajar}
                  tabIndex={scrollEntregables.puedeBajar ? 0 : -1}
                  onClick={() => recorrerEntregables(1)}
                />
              </>
            )}
            {!soloLectura && (
            <Button
              ref={nuevoEntregableRef}
              label={creandoEntregable ? 'Descartar' : hayBorradorNuevoEntregable ? 'Continuar entregable' : 'Nuevo entregable'}
              type="button"
              size="sm"
              variant="ghost"
              className="con-cuerpo"
              icon={creandoEntregable ? <IconCerrar /> : <IconAgregar />}
              endContent={hayBorradorNuevoEntregable ? <Badge variant="neutral" label="Borrador" /> : undefined}
              aria-label={creandoEntregable
                ? 'Descartar registro de entregable'
                : hayBorradorNuevoEntregable
                  ? 'Continuar creación de entregable, borrador sin guardar'
                  : undefined}
              aria-expanded={creandoEntregable}
              aria-controls={creandoEntregable ? 'form-nuevo-entregable' : undefined}
              onClick={() => {
                if (creandoEntregable) cerrarCreacionEntregable();
                else abrirCreacionEntregable();
              }}
            />
            )}
          </HStack>
        )}
        {cabeceraExtra}
      </header>

      {/* Revisión estética 16 dic, punto 16: el formulario abría al final de
          la lista, lejos del botón que lo abre. Va arriba, bajo el encabezado. */}
      {creandoEntregable && (
        <form
          ref={formularioCreacionRef}
          id="form-nuevo-entregable"
          className="insumos-create-form entregable-create-form"
          aria-labelledby="form-nuevo-entregable-title"
          onKeyDown={(event) => {
            // Con un avance propuesto, Tab lo acepta; después sigue su camino.
            if (event.key === 'Tab' && !event.shiftKey && avanceNuevo && !nuevoEntregable.avanceDe && event.target.matches('input') && event.target.value === nuevoEntregable.nombre) {
              event.preventDefault();
              setNuevoEntregable({ ...nuevoEntregable, avanceDe: avanceNuevo.id });
              return;
            }
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            cerrarCreacionEntregable();
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (razonNuevoEntregable) {
              setAnuncio(razonNuevoEntregable);
              return;
            }
            const entregable = { ...nuevoEntregable, nombre: nuevoEntregable.nombre.trim(), tipo: tipoNuevo };
            mutate(mut.addEntregable(proyecto.id, entregable));
            setAnuncio(`Entregable agregado: ${entregable.nombre}.`);
            cerrarCreacionEntregable();
          }}
        >
          <div className="insumos-create-copy">
            <span className="micro-label">Nuevo</span>
            <strong id="form-nuevo-entregable-title">Registrar entregable</strong>
          </div>
          <TextInput
            label="Nombre del entregable"
            placeholder="Informe final con hallazgos"
            value={nuevoEntregable.nombre}
            onChange={(nombre) => setNuevoEntregable({ ...nuevoEntregable, nombre, ...(nuevoEntregable.avanceDe ? { avanceDe: null } : {}) })}
            hasAutoFocus
            size="sm"
          />
          {avanceNuevo && (
            <button type="button" className={`${nuevoEntregable.avanceDe ? 'capsula' : 'hueco'} entregable-avance-propuesto`} aria-pressed={Boolean(nuevoEntregable.avanceDe)}
              onClick={() => setNuevoEntregable({ ...nuevoEntregable, avanceDe: nuevoEntregable.avanceDe ? null : avanceNuevo.id })}>
              Avance de {avanceNuevo.nombre}{!nuevoEntregable.avanceDe && <kbd>Tab</kbd>}
            </button>
          )}
          <Selector
            label="Tipo"
            placeholder="Sin tipo"
            hasClear
            size="sm"
            options={leerEspacio(datosCamino).tiposEntregable.map((t) => ({ value: t.id, label: t.nombre }))}
            value={tipoNuevo}
            onChange={(tipo) => setNuevoEntregable({ ...nuevoEntregable, tipo: tipo ?? null })}
          />
          <Selector
            label="Actividad vinculada"
            placeholder="Sin actividad"
            hasClear
            size="sm"
            options={opcionesPadre}
            value={valorPadre(nuevoEntregable)}
            onChange={(valor) => setNuevoEntregable({ ...nuevoEntregable, macroId: null, microId: null, ...patchPadre(valor) })}
          />
          <AppDateField
            className="entrega-date-field"
            label={nuevoEntregable.microId ? 'Fecha (fin de la micro)' : nuevoEntregable.macroId ? 'Fecha (fin de la macro)' : 'Fecha de entrega'}
            value={nuevoEntregable.fecha}
            onChange={(fecha) => setNuevoEntregable({ ...nuevoEntregable, fecha: fecha ?? '' })}
            plazoDe={nuevoEntregable.responsableId ?? null}
            isDisabled={Boolean(nuevoEntregable.macroId || nuevoEntregable.microId)}
          />
          <p className="entregable-link-hint">{nuevoEntregable.microId
            ? 'Este entregable se mostrará en su micro y deberá entregarse antes de cerrarla.'
            : nuevoEntregable.macroId
              ? 'Este entregable se mostrará al final de la macro y deberá entregarse antes de cerrarla.'
              : 'Sin actividad vinculada, el entregable tiene su propia fecha.'}</p>
          <div className="insumos-create-actions">
            <Button
              label="Cancelar registro de entregable"
              type="button"
              size="sm"
              variant="ghost"
              onClick={cerrarCreacionEntregable}
            >
              Cancelar
            </Button>
            <Button
              label="Agregar entregable"
              type="submit"
              size="sm"
              variant="secondary"
              icon={<IconAgregar />}
              isDisabled={!nuevoEntregable.nombre.trim() || !nuevoEntregable.fecha}
              tooltip={razonNuevoEntregable}
            />
          </div>
        </form>
      )}

      {entregablesOrdenados.length > 1 && !creandoEntregable && (
        <ViewSwitch className="entregables-orden" label="Orden de la lista" value={orden} onChange={setOrden}
          options={[{ id: 'fecha', label: 'Por fecha' }, { id: 'fase', label: 'Por fase' }]} />
      )}

      {tiposPropuestos.length > 0 && !creandoEntregable && (
        <TipoPorNombre propuesta={tiposPropuestos[0]} unoPorUno={tipoUnoPorUno} onAsignar={asignarTipo} onUnoPorUno={setTipoUnoPorUno}
          onAhoraNo={() => {
            descartar((tipoUnoPorUno ? [...tipoPropuestoDe.keys()] : tiposPropuestos[0].ids).map((id) => `tipo:${id}`));
            setTipoUnoPorUno(false);
          }} />
      )}

      {entregablesOrdenados.length > 0 ? (
        <div
          id="lista-entregables"
          ref={entregablesListaRef}
          className="entregables-plan"
          role="region"
          aria-label={`${vistaDelEquipo ? 'Productos' : 'Entregables'} ${porFecha ? 'por fecha' : 'por fase y actividad'}`}
          onScroll={medirScrollEntregables}
          onKeyDown={alTeclear}
          onKeyUp={() => { sinRelevo.current = false; }}
        >
          <Reacomodo
            clave={`${secciones.map((s) => `${s.clave}:${s.grupos.map((g) => g.entregables.map((e) => e.id).join()).join('/')}`).join('|')}`}
            raiz="#lista-entregables" piezas=".entregables-fase, .entregables-actividad, .entregables-rows > li"
          />
          {secciones.map((seccion) => {
            const cantidad = seccion.grupos.reduce((total, grupo) => total + grupo.entregables.length, 0);
            const tituloSeccion = seccion.titulo ?? (seccion.sinActividad ? 'Sin actividad vinculada' : seccion.etapa?.nombre ?? 'Sin fase');
            return (
              <section key={seccion.clave} className="entregables-fase" aria-label={`${seccion.etapa ? 'Fase ' : ''}${tituloSeccion}`}>
                <header className="entregables-fase-cabeza">
                  <span className="entregables-fase-copia">
                    {!seccion.titulo && <span className="micro-label">{seccion.etapa ? 'Fase' : seccion.sinActividad ? 'Aparte' : 'Fuera de las fases'}</span>}
                    <strong>{tituloSeccion}</strong>
                  </span>
                  {seccion.etapa?.inicio && seccion.etapa?.fin && (
                    <small className="tnum">{rangoLegible(seccion.etapa.inicio, seccion.etapa.fin, fechaReferencia)}</small>
                  )}
                  <span className="entregables-fase-cantidad tnum">{cantidad === 1 ? `1 ${palabra}` : `${cantidad} ${palabra}s`}</span>
                </header>
                {seccion.grupos.map((grupo) => (
                  <div key={grupo.clave} className="entregables-actividad">
                    <ol
                      className="entregables-rows"
                      aria-label={grupo.tipo === 'fecha' ? `${tituloSeccion}, por fecha` : grupo.tipo === 'sin' ? `${vistaDelEquipo ? 'Productos' : 'Entregables'} sin actividad vinculada` : `${vistaDelEquipo ? 'Productos' : 'Entregables'} de ${grupo.actividad.nombre}, ordenados por fecha`}
                    >
                      {filasDeEntregables(grupo.entregables, fechaReferencia).map((fila) => {
                        const serie = fila.tipo === 'serie' ? fila : null;
                        const entregable = serie ? alFrente(serie, seleccionadoId) : fila.entregable;
                        const { temporal, estado, esSiguiente, ciclo, cicloTexto } = vistaDe(entregable);
                        const elegida = seleccionadoId === entregable.id;
                        const esAvance = sangrados.has(entregable.id);
                        const acordada = soloLectura || delEquipo ? null : fechaAcordada(entregable);
                        const parte = serie ? parteDeSerie(entregable.nombre) : null;
                        const tipoPropuesto = tipoUnoPorUno ? tipoPropuestoDe.get(entregable.id) : null;
                        const deLaFila = serie ? serie.entregables.map((e) => e.id) : [entregable.id];
                        return (
                          <li
                            key={serie ? `serie:${grupo.clave}:${serie.clave}` : entregable.id}
                            className="fila-tinte"
                            data-elegida={elegida || undefined}
                            data-serie={serie ? true : undefined}
                            data-avance={esAvance || undefined}
                            data-entregable-id={entregable.id}
                            data-estado={entregable.estado}
                            data-vencido={temporal.vencido || undefined}
                            data-prioritario={esSiguiente || undefined}
                            data-destacable={`entregable:${entregable.id}`}
                            {...marcaRecien(recientes, entregable.id)}
                          >
                            <NombreListaEditable
                              nombre={serie ? serie.base : entregable.nombre}
                              detalle={esAvance ? null : origenDe(porFecha ? origenes.get(entregable.id) : grupo)}
                              tipo={palabra}
                              Icon={IconEntregable}
                              tabIndex={elegida ? 0 : -1}
                              buttonRef={(node) => {
                                for (const id of deLaFila) {
                                  if (node) nombresEntregableRef.current.set(id, node);
                                  else nombresEntregableRef.current.delete(id);
                                }
                              }}
                              // Con Enter, el foco entra al detalle; con el puntero, no se mueve.
                              onAbrir={(evento) => { seleccionar(entregable.id); if (evento.detail === 0) entrarAlDetalle(); }}
                              abierto={elegida}
                              detalleId="entregables-inspector"
                              modo="seleccionar"
                            />
                            {serie && <PuntosDeSerie serie={serie} frente={entregable} onElegir={seleccionar} />}
                            <span className="entregable-deadline">
                              <StatusDot
                                variant={temporal.vencido && !vistaDelEquipo ? 'error' : estado.variant}
                                label={`${estado.label}: ${esSiguiente ? `próximo ${palabra}, ` : ''}${temporal.texto ?? cicloTexto ?? ''}`}
                              />
                              {/* Dos renglones: cuándo y para quién; y debajo en qué va o
                                  cuánto falta. Desde cuándo se revisa va en el detalle. */}
                              <span>
                                <span className="entregable-cuando">
                                  {fechaDeEntrega(entregable)
                                    ? <time className="tnum" dateTime={entregable.fecha}>{fmtSegunAnio(entregable.fecha, fechaReferencia)}</time>
                                    : <span className="entregable-por-definir">Por definir</span>}
                                  {claseDe(entregable) === 'cliente' && <small className="entregable-clase">{CLASE_ENTREGABLE_LABEL.cliente}</small>}
                                  {/* Con cronograma oficial, lo interno se dice. */}
                                  {marcarInternos && !esOficial(entregable) && <small className="entregable-clase" data-clase="interna">Interno</small>}
                                </span>
                                {serie && !cicloTexto && <small className="entregable-meta"><span>{`${parte.unidad.charAt(0).toUpperCase()}${parte.unidad.slice(1)} ${parte.n} de ${serie.total}`}</span></small>}
                                {!serie && temporal.texto && (temporal.vencido || !cicloTexto) && <small className="entregable-meta"><span>{temporal.texto}</span></small>}
                                {acordada?.dias > 0 && <small className="entregable-meta"><span>{`Acordada: ${fmtSegunAnio(acordada.fecha, fechaReferencia)}`}</span></small>}
                                {cicloTexto && <small className="entregable-ciclo-texto" data-fase={ciclo.fase}>{cicloTexto}</small>}
                              </span>
                              {/* Quién lo tiene ahora, junto a su fecha: en revisión o por
                                  enviar, coordinación; si no, quien lo entrega (U19). */}
                              <PeopleGroup
                                people={coordinacion && loTieneCoordinacion(entregable) ? [coordinacion]
                                  : responsablesDeEntregable(entregable).map((id) => responsables.find((persona) => persona.id === id)).filter(Boolean)}
                                limit={2}
                                className="entregable-responsables"
                                empty={<span className="entregable-sin-responsable">Sin responsable</span>}
                              />
                            </span>
                            {tipoPropuesto && (
                              <button type="button" className="hueco entregable-tipo-propuesto" aria-label={`Asignar el tipo ${tipoPropuesto.nombre} a ${serie ? serie.base : entregable.nombre}`}
                                onClick={() => asignarTipo(deLaFila.filter((id) => tipoPropuestoDe.has(id)), tipoPropuesto.tipo)}>
                                {tipoPropuesto.nombre}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      ) : !creandoEntregable && soloLectura ? (
        <EmptyState
          icon={<IconEntregable />}
          title={vistaDelEquipo ? 'Aún no hay productos' : 'Aún no hay entregables'}
          description="Coordinación los define al armar el proyecto."
          headingLevel={3}
          isCompact
        />
      ) : null}

      {puedeEditar && !creandoEntregable && (delPlan.length > 0 || !entregablesOrdenados.length) && (
        <EntregablesDelPlan propuestas={delPlan} hoy={fechaReferencia} vacio={!entregablesOrdenados.length} onAgregar={agregarDelPlan}
          onDescartar={(clave) => descartar([clave])}
          onLibre={(nombre) => { setNuevoEntregable({ ...nuevoEntregable, nombre }); abrirCreacionEntregable(); }} />
      )}

      {/* Con toda la lista a la vista, la última entrega es la última fila
          (18 dic): el pie solo aparece cuando la lista se desplaza. */}
      {ultimoEntregable && scrollEntregables.hayDesborde && !creandoEntregable && insumosPendientes === 0 && (
        <footer className="entregables-horizon">
          <span className="entregables-horizon-copy">
            <IconCronograma aria-hidden="true" />
            <span>
              <small>Última entrega</small>
              <strong>{entregablesOrdenados.length === 1 ? `Único ${palabra}` : `Último de ${entregablesOrdenados.length} ${palabra}s`}</strong>
            </span>
          </span>
          <time className="tnum" dateTime={ultimoEntregable.fecha}>{fmtSegunAnio(ultimoEntregable.fecha, fechaReferencia)}</time>
        </footer>
      )}

      {insumosPendientes > 0 && (
        <footer className="insumos-dependency-note">
          <IconInsumos aria-hidden="true" />
          <span><strong>{insumosPendientes} {insumosPendientes === 1 ? 'insumo pendiente' : 'insumos pendientes'}.</strong> {guiaDependencias}</span>
        </footer>
      )}
    </section>
    {enHoja ? enLaHoja && proyecto.entregables.some((e) => e.id === enLaHoja) && (
      <HojaDetalle clave={enLaHoja} saliendo={hojaSaliendo} alSalir={quitarHoja} onClose={cerrarHoja}>
        {renderInspector(proyecto.entregables.find((e) => e.id === enLaHoja))}
      </HojaDetalle>
    ) : seleccionado ? renderInspector(seleccionado) : proyecto.entregables.length > 0 && (
      <aside id="entregables-inspector" className="entregables-inspector entregables-inspector--vacio" aria-label="Detalle del entregable">
        <p>Elige un entregable para ver su detalle, su revisión y cambiar su estado.</p>
      </aside>
    )}
    </>
  );
}
