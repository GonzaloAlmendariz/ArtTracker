// Proyectos — datos y alcance, equipo, plan de trabajo, cronograma,
// insumos y entregables, y control de riesgos.
// y bitácora del proyecto. El proyecto se elige en el sidebar (SelectorDeObjeto).
import { descargarArchivo } from '../../lib/descargar-archivo.js';
import { senalar } from '../../app/llegada.js';
import EsperaDeActividad, { rotuloDeEspera } from '../../components/EsperaDeActividad.jsx';
import HojaDetalle from '../../components/HojaDetalle.jsx';
import { estadoDeActividad } from '../../lib/estado-actividad.js';
import { destapar, loQueFalta, loQueSobra } from '../../lib/destapar.js';
import { useReunionAbierta } from '../../lib/entre-ventanas.js';
import { useSalida } from '../../lib/use-salida.js';
import ExplicarCambio from './ExplicarCambio.jsx';
import { useCambioPropuesto } from './useCambioPropuesto.js';
import Reacomodo from '../../components/Reacomodo.jsx';
import { Capsula } from '../../components/Piezas.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore, useStoreOpcional } from '../../lib/store.jsx';
import { marcaRecien, useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { NOMBRE_PARA_EL_EQUIPO, SECCIONES_DEL_EQUIPO } from '../../app/destinos.js';
import PonerAlDia, { pendientesParaPonerAlDia } from '../../components/PonerAlDia.jsx';
import CampoProyecto from '../../components/CampoProyecto.jsx';
import { aplicar } from '../../lib/operaciones/index.js';
import { primerHabil, sumarHabiles } from '../../lib/rondas.js';
import { esDeHoy, macrosTerminadas, plegadoAlAbrir, recordarPlegado } from '../../lib/plan-plegado.js';
import { cifrasDelPlan, fechasDeMicro, fechasDeTramo } from '../../lib/lista-del-plan.js';
import { antesDeCual, mitadDeFila, reordenar } from '../../lib/orden-arrastre.js';
import { cambioDeshacible } from '../../lib/deshacer.js';
import { cambiosDeFila, inversoDeFila } from '../../lib/edicion-en-fila.js';
import { cambiosDelFormulario } from '../../lib/cambios-del-formulario.js';
import { pideConfirmarInicio } from '../../lib/aprobacion-final.js';
import { fechaParaNuevaMicro, fechasParaNuevaFase, fechasParaNuevaMacro } from '../../lib/sugerencias-plan.js';
import { nombreArchivoMarkdown, proyectoComoMarkdown } from '../../lib/proyecto-markdown.js';
import { errorConPaso } from '../../lib/mensaje-error.js';
import {
  cronogramaDicho, enviosPorConfirmar, lecturaDeProyecto, lineasDelActa, reunionesPorAgendar, rolesPorAsignar,
} from '../../lib/reuniones.js';
import {
  contar, hoyISO, addDays, fmtCorto, fmtLargo, progresoProyecto, macrosDe, microsDe, diffDays, rangoMicro,
  ESTADO_LABEL, ROL_LABEL, ETAPA_ESTUDIO_LABEL, ETAPAS_ESTUDIO,
  ESTADO_ENTREGABLE, ESTADO_ENTREGABLE_LABEL, estadoEntregableDicho, entregableCerrado, entregableNoAplica,
  entregablesDeMacro,
  RESPONSABILIDAD_LABEL,
  ESFUERZO_NORMAL, nivelDeEsfuerzo,
  esfuerzoDeActividad, esfuerzoDeActividadPersona, esfuerzoResumenActividad,
  bloqueoFinalizacionActividad, macroTieneMicros, responsablesDeActividad, entregablesDeMicro, OPCIONES_DIAS_MICRO,
} from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { useConsultaMedios, useEnTelefono } from '../../lib/use-en-telefono.js';
import { useRecorridoTeclado } from '../../lib/use-recorrido-teclado.js';
import {
  Avatar, ChipDeadline, ChipCategoria, DetailPanel, EmptyState, EsfuerzoNivel, textoFactorEsfuerzo,
  IconButton, PeopleGroup, QuietAction, ViewRegion, abrirEnlace, PageHeader, Cifras,
} from '../../components/ui.jsx';
import {
  IconActividades, IconAgregar, IconCerrar, IconHecha, IconExportar, IconImportar, IconArrastrar, IconCronograma, IconEditar, IconDuplicar, IconSeleccionar, IconFijar, IconEliminar, IconEntregable, IconAbrir, IconAlerta, IconRepetir,
  IconAyuda, IconMas, IconListaTareas,
  IconActual, IconPendiente, IconReanudar, IconPausar, IconEnCurso, IconHistorial, IconOrdenar,
} from '../../lib/icons.js';
import { PillApilada } from '../../components/graficos.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Selector } from '@astryxdesign/core/Selector';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { Switch } from '@astryxdesign/core/Switch';
import { InstruccionesActividad, PasosActividad } from '../../components/PasosYAprobacion.jsx';
import { progresoPasos, textoProgresoPasos } from '../../lib/pasos.js';
import ScheduleImportDialog from './ScheduleImportDialog.jsx';
import { revertirImportacionCronograma } from '../../lib/schedule-import-apply.js';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { opcionActividad, opcionPersona, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import PasosAlCrear, { textosDePasos } from '../../components/PasosAlCrear.jsx';
import PanelNombrar from '../../components/PanelNombrar.jsx';
import { esInternaEn } from '../../lib/cronograma-oficial.js';
import { EntregaRecibida } from '../../components/SubirArchivos.jsx';
import { detectarProyecto, esEvento, feriadoDe, feriadosSet, horarioEventoTexto } from '../../lib/domain.js';
import LeccionesDeOtros from '../bitacora/LeccionesDeOtros.jsx';
import { cambioDeEtapa, estadoQueSigueALaEtapa } from '../../lib/estado-sigue-etapa.js';
import { fechaFinalConEntrega } from '../../lib/fecha-final.js';
import { revisarLista } from '../../lib/lo-que-entregamos.js';
import { cicloDe } from '../../lib/revision.js';
import { estadoDeSerie, fechasDeSerie, nombreDeEntrega, nombreDeSerie, seriesDeMicros } from '../../lib/serie-entregas.js';
import { claveActividadCronograma } from '../../lib/schedule-critical.js';
import { destinoMacroAMicro, macroAMicro, microAMacro, puedeSerMacro } from '../../lib/convertir-actividad.js';
import {
  ESTADOS_CICLO_PROYECTO, estadoCicloProyecto, proyectoAprobado, proyectoEnPausa, proyectoFinalizado,
} from '../../lib/project-lifecycle.js';
import { formalizarCierreProyecto } from '../../lib/project-closure.js';
import { esFrente, NATURALEZA_FRENTE, resumenDeFrente, seccionAplica, textoResumenFrente } from '../../lib/frentes.js';
import { quienHariaLaActividad } from '../../lib/funciones-a-cargo.js';
import { funcionesNecesarias, personaConFuncion } from '../../lib/funciones-plan.js';
import AusenciaDe, { conAusencias } from '../../components/AusenciaDe.jsx';
import DosPersonas from './DosPersonas.jsx';
import { responsablesActivos } from '../../lib/team-management.js';
import { findNavigationModule } from '../../app/navigation.js';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import Personalizar from '../../components/Personalizar.jsx';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { useFormularioConBorrador } from '../../components/useBorrador.js';
import LineaDeMicro from './LineaDeMicro.jsx';
import AsignacionesProyecto from '../../components/AsignacionesProyecto.jsx';
import ControlProyecto from '../../components/ControlProyecto.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import CampoMotivoCambio, { motivoValido, pideMotivoCambio } from '../../components/CampoMotivoCambio.jsx';
import CampoEspera from '../../components/CampoEspera.jsx';
import { esperaActiva, sugerenciasDeQuien } from '../../lib/esperas.js';
import { MOMENTOS, cuandoMomento, textoMomento, vencioAhora } from '../../lib/momento-dia.js';
import { riesgosDeCascada } from '../../lib/cascada.js';

// «Hora límite» del último día (C3): todo el día o una de tres marcas.
const OPCIONES_MOMENTO = [{ value: 'todo', label: 'Todo el día' }, ...MOMENTOS.map((m) => ({ value: m.id, label: m.etiqueta }))];
import { esOficial, tieneCronogramaOficial } from '../../lib/cronograma-oficial.js';
import AppDateField from '../../components/AppDateField.jsx';
import SelectorHora from '../../components/SelectorHora.jsx';
import { finTrasInicio } from '../../lib/selector-hora.js';
import SelectorEsfuerzo from '../../components/SelectorEsfuerzo.jsx';
import Indicadores from '../../components/Indicadores.jsx';
import { BarraDeFila, EjeDelPlan, FondoDelPlan, NombreDeMicro, TramosDeMacro, useLineaDelPlan } from './LineaEnLista.jsx';
import InicioDelPlan from './InicioDelPlan.jsx';
import OrdenDeActividades from './OrdenDeActividades.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { esVentanaCronograma } from '../../lib/entre-ventanas.js';
import CabeceraDeVentana from './CabeceraDeVentana.jsx';
import Gantt from './Gantt.jsx';
import ProjectClosurePanel from './ProjectClosurePanel.jsx';
import InsumosEntregables from './InsumosEntregables.jsx';
import ActivityCompletionControl from './ActivityCompletionControl.jsx';
import EdicionEnFila from './EdicionEnFila.jsx';
import { accionesRealizacion, anotarLlegada, aplicarConDeshacer, avisarConDeshacer } from '../../components/avisoDeshacer.jsx';
import EliminarMacro, { eliminarActividad, loQueContiene } from './EliminarActividad.jsx';
import MencionesBitacora from '../../components/MencionesBitacora.jsx';
import HistorialActividad from '../../components/HistorialActividad.jsx';
import '../../components/pista-primer-uso.css';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import MotivoLoteDialog from './MotivoLoteDialog.jsx';
import BarraLote, { usePresionLarga } from './BarraLote.jsx';
import { aplicarLote, movidasDelLote, primeraDelLote, resumenLote } from '../../lib/lote.js';
import ProjectStudyPhase from './ProjectStudyPhase.jsx';
import ProjectBudget from './ProjectBudget.jsx';
import FechasDeCabecera from './FechasDeCabecera.jsx';
import PropuestaEconomicaFicha from './PropuestaEconomicaFicha.jsx';
import { moduloActivo } from '../../lib/modulos.js';
import DatosProyectoFicha from './DatosProyectoFicha.jsx';
import PlanEnFicha from './PlanEnFicha.jsx';
import { Destacado, Hueco } from '../../components/Piezas.jsx';
import PropuestaTecnicaFicha from './PropuestaTecnicaFicha.jsx';
import TuParteProyecto, { EquipoDelProyecto } from '../../components/TuParteProyecto.jsx';
import { MarcaEstado, TONO_ENTREGABLE } from '../../components/Estado.jsx';
import './proyectos.css';
import IniciativasFrente from './IniciativasFrente.jsx';
import './project-contracts.css';
import { DURACION_AVISO } from '../../lib/avisos.js';
import { recordarCambio } from '../../lib/ultimo-cambio.js';
import { colorPintado } from '../../lib/colorProyecto.js';

// Proyección del ciclo del entregable en el Plan: el estado pertenece a
// Entregables y aquí se lee. El tono sale de TONO_ENTREGABLE (Estado.jsx),
// igual en todas las vistas.

// Opciones de responsable para los selectores de Astryx (D6). El MultiSelector
// guarda `responsableIds`: varias personas pueden hacer juntas una actividad y
// cada asignada carga el esfuerzo completo (regla del dominio).
const opcionesResponsables = (data, desde, hasta) =>
  conAusencias(data, responsablesActivos(data).map((r) => opcionPersona(r)), desde, hasta);
const finDeMicro = (form) => (form.fecha ? rangoMicro({ fecha: form.fecha, dias: form.dias ?? 1 }).fin : null);

// Esfuerzo declarado de la actividad, del 1 al 10: la duración dice cuántos
// días ocupa la ventana; el esfuerzo dice cuán pesada es cada jornada. El 5 es
// una jornada normal (cada día cuenta como un día de carga). Se elige con la
// regleta de SelectorEsfuerzo.

// Mantiene el mapa de esfuerzo por persona en sincronía con los responsables
// elegidos: siembra 5 (jornada normal) a los nuevos y descarta a los que salieron.
const reconciliarEsfuerzoPersona = (ids, previo = {}) =>
  Object.fromEntries((ids ?? []).map((id) => [
    id,
    nivelDeEsfuerzo(previo?.[id]) ?? ESFUERZO_NORMAL,
  ]));

// Quién hace una actividad nueva: al escribir su nombre se propone a quien
// tiene esa función en el proyecto. Si podrían ser dos, no se pone a nadie y se
// ofrecen las dos. Si se elige a mano, ya no cambia.
const conNombreYQuien = (data, form, nombre) => {
  if (form.id || form.quienElegido || !moduloActivo(data.ajustes, 'equipo')) return { ...form, nombre };
  const { segura: hallada, dudas = null } = quienHariaLaActividad(data, form.proyectoId, nombre, { macroId: form.macroId });
  // Un paso que no es de coordinación queda con todas las personas de su actividad.
  const propuesta = hallada?.funcion ? hallada : null;
  const quienInicial = form.quienInicial ?? { ids: form.responsableIds ?? [], esfuerzo: form.esfuerzoPorResponsable, funcion: form.quienFuncion ?? null };
  const ids = propuesta ? [propuesta.persona.id] : dudas ? [] : quienInicial.ids;
  return {
    ...form, nombre, quienInicial, responsableIds: ids, dudas, quienFuncion: propuesta?.funcion ?? (dudas ? null : quienInicial.funcion),
    esfuerzoPorResponsable: reconciliarEsfuerzoPersona(ids, { ...quienInicial.esfuerzo, ...form.esfuerzoPorResponsable }),
  };
};
// Al cambiar una micro nueva de macro, quién la hace sale de la otra.
const conMacroYQuien = (data, form, macroId) => {
  const macro = data.macros.find((m) => m.id === macroId);
  const ids = responsablesDeActividad(macro);
  if (form.id || form.quienElegido || !ids.length) return { ...form, macroId };
  const quienInicial = { ids, esfuerzo: reconciliarEsfuerzoPersona(ids, macro.esfuerzoPorResponsable), funcion: null };
  return conNombreYQuien(data, { ...form, macroId, quienInicial, responsableIds: ids, esfuerzoPorResponsable: quienInicial.esfuerzo }, form.nombre);
};
const conQuien = (form, ids) => ({
  ...form, responsableIds: ids, quienElegido: true, dudas: null, quienFuncion: null,
  esfuerzoPorResponsable: reconciliarEsfuerzoPersona(ids, form.esfuerzoPorResponsable),
});
// Lo que lleva el formulario de una macro o una micro que ya existe.
const datosDeActividad = (a, editor) => ({
  id: a.id, proyectoId: a.proyectoId, nombre: a.nombre, responsableIds: responsablesDeActividad(a),
  ...(editor === 'cronograma' ? { esfuerzo: esfuerzoDeActividad(a) } : { esfuerzoPorResponsable: esfuerzoPersonaInicial(a, responsablesDeActividad(a)) }),
  predecesoraClave: a.predecesoraClave ?? null, editor,
  ...(a.espera ? { espera: a.espera } : {}), ...(a.momento ? { momento: a.momento } : {}),
});
const datosDeMacro = (m, editor) => ({
  ...datosDeActividad(m, editor), etapaId: m.etapaId, inicio: m.inicio, fin: m.fin, evento: Boolean(m.evento),
  horaInicio: m.horaInicio ?? '', horaFin: m.horaFin ?? '', ...(m.producto ? { producto: m.producto } : {}),
});
const datosDeMicro = (mi, editor) => ({ ...datosDeActividad(mi, editor), macroId: mi.macroId, fecha: mi.fecha, dias: mi.dias ?? 1 });
// `antes`: cómo estaba al abrirlo, para guardar solo lo que se cambia.
const alEditar = (datos, antes = datos) => ({ ...datos, antes });
const ayudaDeQuien = (form) => (form.quienFuncion ? `Por su función: ${RESPONSABILIDAD_LABEL[form.quienFuncion]}` : undefined);
// Sin nada escrito, quien ejecuta el proyecto; si nadie lo hace, la primera persona.
const quienDeEntrada = (data, proyectoId) => {
  const ejecuta = personaConFuncion(data, proyectoId, 'ejecuta');
  const persona = ejecuta?.persona ?? responsablesActivos(data)[0];
  const ids = persona ? [persona.id] : [];
  return { responsableIds: ids, esfuerzoPorResponsable: reconciliarEsfuerzoPersona(ids), quienFuncion: ejecuta?.funcion ?? null };
};

// Semilla del esfuerzo por persona al abrir una actividad en edición: toma el
// valor efectivo de cada responsable (mapa por persona, o fallback al escalar
// legacy), preservando lo declarado.
const esfuerzoPersonaInicial = (actividad, ids) =>
  Object.fromEntries((ids ?? []).map((id) => [id, esfuerzoDeActividadPersona(actividad, id)]));

// Editor de esfuerzo por persona: una fila por responsable elegido. Cada quien
// declara cuánto pesa la actividad en su semana; sin responsables no hay qué
// ponderar.
function EditorEsfuerzoPersona({ nombres, responsableIds, valor, onChange }) {
  return (
    <div className="form-esfuerzo-persona">
      <span className="form-esfuerzo-persona-titulo">Esfuerzo por responsable</span>
      {responsableIds.length === 0 ? (
        <p className="panel-hint">Asigna responsables para declarar cuánto pesa la actividad a cada uno.</p>
      ) : (
        <>
          <p className="panel-hint">Carga de cada día por persona. 5 es una jornada normal.</p>
          <ul className="form-esfuerzo-persona-lista">
            {/* Con varias personas, el mismo nivel para todas de una vez. */}
            {responsableIds.length > 1 && (() => {
              const niveles = new Set(responsableIds.map((rid) => nivelDeEsfuerzo(valor?.[rid]) ?? ESFUERZO_NORMAL));
              return (
                <li className="form-esfuerzo-persona-fila is-todos">
                  <span className="form-esfuerzo-persona-nombre">Todos</span>
                  <SelectorEsfuerzo
                    etiqueta="Esfuerzo para todos los responsables"
                    vacio="Distinto por persona"
                    valor={niveles.size === 1 ? [...niveles][0] : null}
                    onCambio={(v) => onChange(Object.fromEntries(responsableIds.map((rid) => [rid, v])))}
                  />
                </li>
              );
            })()}
            {responsableIds.map((rid) => (
              <li key={rid} className="form-esfuerzo-persona-fila">
                <span className="form-esfuerzo-persona-nombre">{nombres.get(rid) ?? 'Responsable'}</span>
                <SelectorEsfuerzo
                  etiqueta={`Esfuerzo de ${nombres.get(rid) ?? 'responsable'}`}
                  valor={nivelDeEsfuerzo(valor?.[rid]) ?? ESFUERZO_NORMAL}
                  onCambio={(v) => onChange({ ...valor, [rid]: v })}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const opcionesPredecesoras = (data, proyectoId, propiaClave = null) => {
  const actividades = [
    ...macrosDe(data, proyectoId).map((item) => ({
      key: claveActividadCronograma('macro', item.id), predecesoraClave: item.predecesoraClave,
      fecha: item.inicio, label: item.nombre, tipo: 'macro',
    })),
    ...microsDe(data, proyectoId).map((item) => ({
      key: claveActividadCronograma('micro', item.id), predecesoraClave: item.predecesoraClave,
      fecha: item.fecha, label: item.nombre, tipo: 'micro',
    })),
  ];
  const porClave = new Map(actividades.map((item) => [item.key, item]));
  const generariaCiclo = (candidata) => {
    const visitadas = new Set();
    let cursor = candidata;
    while (cursor) {
      if (cursor === propiaClave || visitadas.has(cursor)) return true;
      visitadas.add(cursor);
      cursor = porClave.get(cursor)?.predecesoraClave ?? null;
    }
    return false;
  };
  return actividades
    .filter((item) => item.key !== propiaClave && !generariaCiclo(item.key))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.label.localeCompare(b.label, 'es'))
    .map((item) => opcionActividad(item.tipo, item.key, item.label));
};

// La bitácora NO es sección de este módulo: su dueño único es el módulo
// Bitácora (aquí solo hay un salto pre-filtrado al proyecto abierto).
const SECCIONES = (findNavigationModule('proyectos')?.items ?? [])
  .filter((item) => item.kind === 'section')
  .map((item) => ({ id: item.id, titulo: item.label }));

// Las rutas antiguas siguen abriendo el mismo contenido mientras la navegación
// global adopta los nombres canónicos. No se crean dos hogares funcionales.
const ALIASES_SECCION = {
  'datos-alcance': 'ficha',
  'equipo-roles': 'roles',
  actividades: 'plan-trabajo',
  insumos: 'insumos-entregables',
  control: 'control-riesgos',
  'cierre-aprendizaje': 'cierre',
};
const normalizarSeccion = (valor) => ALIASES_SECCION[valor] ?? valor;

export default function Proyectos({
  proyectoId, setProyectoId, abrirBitacora, entregableId = null, editarEntregable = false, seccion = 'ficha', navegar,
  actividadSolicitada = null, onActividadAtendida,
}) {
  const { data, mutate, setError, soloLectura, vistaDelEquipo = false } = useStore();
  const toastProyecto = useToast();
  // M9: el proyecto como Markdown para Notion u Obsidian (lo guarda el dueño).
  const exportarMarkdown = async (proyecto) => {
    const contenido = proyectoComoMarkdown(data, proyecto.id, hoyISO());
    const nombre = nombreArchivoMarkdown(proyecto);
    try {
      let ok = true;
      if (window.arttracker?.exportMarkdown) ok = await window.arttracker.exportMarkdown(contenido, nombre);
      else descargarArchivo(contenido, nombre, 'text/markdown;charset=utf-8');
      if (ok) toastProyecto({ body: `${proyecto.nombre} exportado como Markdown (${nombre})`, uniqueID: 'proyecto-markdown' });
    } catch (error) {
      setError?.(errorConPaso('No se pudo exportar el proyecto.', 'Elige otra carpeta y vuelve a intentarlo.', error));
    }
  };
  // Enlaces a otra sección con un lugar concreto: dejan volver y señalan.
  // `navegar` sigue para corregir la sección con replace (no es un salto) y
  // pasa el estado de la llegada para no perder el «Volver a …».
  const irA = useIrA();
  const location = useLocation();
  const estadoRutaRef = useRef(location.state);
  estadoRutaRef.current = location.state;
  const [poniendoAlDia, setPoniendoAlDia] = useState(false);
  const ponerAlDiaRef = useRef(null);
  // Diálogos de macro/micro elevados: los abren Actividades Y Cronograma,
  // en modo crear (sin id) o editar (con id).
  const [formMacro, setFormMacro, borradorMacro] = useFormularioConBorrador(
    (macro) => (macro.id ? null : `arttracker:borrador-macro:${macro.proyectoId}:${macro.etapaId ?? 'sin-fase'}`),
    { campos: ['nombre'], sirve: (b) => !b.etapaId || data.proyectos.some((p) => p.etapas?.some((e) => e.id === b.etapaId)) },
  );
  const [formMicro, setFormMicro, borradorMicro] = useFormularioConBorrador(
    (micro) => (micro.id ? null : `arttracker:borrador-micro-nueva:${micro.proyectoId}:${micro.macroId ?? 'sin-macro'}`),
    { campos: ['nombre'], sirve: (b) => !b.macroId || data.macros.some((m) => m.id === b.macroId) },
  );
  const [formEtapaCronograma, setFormEtapaCronograma] = useState(null);
  const [actividadEliminar, setActividadEliminar] = useState(null);
  const seccionActiva = normalizarSeccion(seccion);
  const proyectoEnRuta = data.proyectos.find((p) => p.id === proyectoId) ?? null;
  const proyecto = proyectoEnRuta ?? data.proyectos[0] ?? null;
  // Sin proyecto válido en la ruta pero con proyectos disponibles: fija un id
  // canónico para que URL, sidebar y contenido nunca describan objetos distintos.
  // Un enlace a un proyecto que se eliminó lo dice: sin aviso, el que se abre en
  // su lugar parecía el del enlace.
  const ultimoAbiertoRef = useRef(null);
  if (proyectoEnRuta) ultimoAbiertoRef.current = proyectoId;
  useEffect(() => {
    if ((!proyectoId || !proyectoEnRuta) && proyecto && navegar) {
      if (proyectoId && ultimoAbiertoRef.current !== proyectoId) {
        toastProyecto({ body: `El proyecto de ese enlace ya no está. Se abrió ${proyecto.nombre}.`, uniqueID: 'proyecto-no-esta' });
      }
      navegar(`/proyectos/${proyecto.id}/${seccion}`, { replace: true, state: estadoRutaRef.current });
    }
  }, [proyectoId, proyectoEnRuta, proyecto, seccion, navegar]);
  const proyectoFormMacro = data.proyectos.find((p) => p.id === formMacro?.proyectoId) ?? proyecto;
  const proyectoFormMicro = data.proyectos.find((p) => p.id === formMicro?.proyectoId) ?? proyecto;
  const nombresResponsables = useMemo(
    () => new Map(responsablesActivos(data).map((r) => [r.id, r.nombre])),
    [data],
  );
  // Regla estructural del esfuerzo: solo la macro-hoja lo declara; con micros,
  // el esfuerzo vive en cada micro y la macro muestra la lectura derivada.
  const macroFormConMicros = formMacro?.id ? macroTieneMicros(data, formMacro.id) : false;
  const microsDeMacroForm = formMacro?.id
    ? data.micros.filter((mi) => mi.macroId === formMacro.id).length
    : 0;
  // Contexto de contención fase ⊃ macro ⊃ micro: cada editor lista las
  // actividades relacionadas con su rango real y valida que las fechas queden
  // dentro de la ventana del contenedor, sin salir del editor.
  const ventanaFaseDeMacro = formMacro?.etapaId
    ? (proyectoFormMacro?.etapas ?? []).find((e) => e.id === formMacro.etapaId) ?? null
    : null;
  const macroFueraDeFase = Boolean(ventanaFaseDeMacro && formMacro?.inicio && formMacro?.fin
    && (formMacro.inicio < ventanaFaseDeMacro.inicio || formMacro.fin > ventanaFaseDeMacro.fin));
  // Micros de la macro que se edita, con su rango real (día inicial → último día
  // hábil), para listarlas de forma precisa en el editor de la macro.
  const microsDeMacroFormLista = formMacro?.id
    ? data.micros.filter((mi) => mi.macroId === formMacro.id)
      .map((mi) => ({ ...mi, rango: rangoMicro(mi) }))
      .sort((a, b) => String(a.rango.inicio).localeCompare(String(b.rango.inicio)))
    : [];
  const ventanaMacroDeMicro = formMicro?.macroId
    ? data.macros.find((m) => m.id === formMicro.macroId) ?? null
    : null;
  // Serie de entregas desde «Nueva micro» (reportes semanales).
  const repetirSerie = Boolean(formMicro && !formMicro.id && formMicro.repetir && formMicro.macroId);
  const serieSemanal = Number(formMicro?.cadaSemanas ?? 1) !== 2;
  const fechasSerieForm = repetirSerie
    ? fechasDeSerie({ desde: formMicro.fecha, hasta: formMicro.hasta, cadaSemanas: formMicro.cadaSemanas })
    : [];
  const rangoMicroForm = formMicro?.fecha
    ? rangoMicro({ fecha: formMicro.fecha, dias: formMicro.dias })
    : null;
  const microFueraDeMacro = Boolean(ventanaMacroDeMicro && rangoMicroForm
    && (rangoMicroForm.inicio < ventanaMacroDeMicro.inicio || rangoMicroForm.fin > ventanaMacroDeMicro.fin));
  const macrosDeFaseForm = (formEtapaCronograma?.id
    ? data.macros.filter((m) => m.etapaId === formEtapaCronograma.id)
    : [])
    .slice()
    .sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));
  const rangoMacrosDeFase = macrosDeFaseForm.length
    ? {
      inicio: macrosDeFaseForm.reduce((min, m) => (m.inicio < min ? m.inicio : min), macrosDeFaseForm[0].inicio),
      fin: macrosDeFaseForm.reduce((max, m) => (m.fin > max ? m.fin : max), macrosDeFaseForm[0].fin),
    }
    : null;
  const faseCubreMacros = Boolean(rangoMacrosDeFase && formEtapaCronograma?.inicio && formEtapaCronograma?.fin
    && formEtapaCronograma.inicio <= rangoMacrosDeFase.inicio && formEtapaCronograma.fin >= rangoMacrosDeFase.fin);
  const estaFinalizado = proyectoFinalizado(proyecto);
  // El equipo (tanda 7) lee el plan en el cronograma: el Plan de trabajo es
  // la mesa de edición de coordinación. Las demás secciones que no salen en su
  // menú tampoco se abren con la dirección.
  const esFrenteInterno = esFrente(proyecto);
  const seccionVisible = (estaFinalizado && !['ficha', 'presupuesto', 'cierre'].includes(seccionActiva))
    || !seccionAplica(proyecto, seccionActiva)
    ? 'ficha'
    : !vistaDelEquipo || SECCIONES_DEL_EQUIPO.has(`proyectos:${seccionActiva}`) ? seccionActiva
      : seccionActiva === 'plan-trabajo' ? 'cronograma' : 'ficha';
  const quitarActividad = (actividad, conMicros = false) => {
    setFormMacro(null);
    setFormMicro(null);
    setFormEtapaCronograma(null);
    eliminarActividad({ data, mutate, toast: toastProyecto, actividad, conMicros });
  };
  // Se quita al momento; solo una macro con micros pregunta si se van con ella.
  const pedirEliminar = (actividad) => {
    const { micros } = loQueContiene(data, actividad);
    if (micros.length) setActividadEliminar({ ...actividad, micros });
    else quitarActividad(actividad);
  };

  useEffect(() => {
    if ((estaFinalizado || vistaDelEquipo || esFrenteInterno) && proyecto && seccionVisible !== seccionActiva && navegar) {
      // Corregir la sección no es un salto nuevo: conserva de dónde se vino.
      navegar(`/proyectos/${proyecto.id}/${seccionVisible}`, { replace: true, state: estadoRutaRef.current });
    }
  }, [estaFinalizado, vistaDelEquipo, esFrenteInterno, proyecto?.id, seccionActiva, seccionVisible, navegar]);

  // «Quién» es opcional (núcleo simple): solo con el módulo de equipo
  // encendido se propone a alguien para que cuente en su carga.
  const conEquipo = moduloActivo(data.ajustes, 'equipo');
  const porDefecto = conEquipo && proyecto ? quienDeEntrada(data, proyecto.id)
    : { responsableIds: [], esfuerzoPorResponsable: {}, quienFuncion: null };
  const abrirNuevaMacro = () => {
    setFormMacro({
      proyectoId: proyecto.id,
      etapaId: proyecto.etapas[0]?.id ?? null,
      nombre: '',
      inicio: proyecto.etapas[0]?.inicio ?? hoyISO(),
      fin: proyecto.etapas[0]?.fin ?? hoyISO(),
      ...porDefecto,
      predecesoraClave: null,
    });
  };
  const abrirNuevaMicro = () => {
    const macroInicial = macrosDe(data, proyecto.id)[0];
    const heredados = macroInicial ? responsablesDeActividad(macroInicial) : [];
    setFormMicro({
      proyectoId: proyecto.id,
      macroId: macroInicial?.id ?? null,
      nombre: '',
      fecha: macroInicial?.inicio ?? hoyISO(),
      dias: 1,
      ...(heredados.length
        ? { responsableIds: heredados, esfuerzoPorResponsable: reconciliarEsfuerzoPersona(heredados, macroInicial.esfuerzoPorResponsable) }
        : porDefecto),
      predecesoraClave: null,
    });
  };

  // Desde el Cronograma y el Plan, las fechas no se guardan aquí: el cambio se explica
  // en una nota (ExplicarCambio.jsx, dueño 23 dic). Volver algo un evento de
  // un día no es mover su fecha.
  const [porExplicar, setPorExplicar] = useState(null);
  const seExplica = (form, original) => ['cronograma', 'plan'].includes(form?.editor) && Boolean(original) && Boolean(form.evento) === Boolean(original.evento);
  const fechasMovidas = (form) => {
    if (!form?.antes) return null;
    const ahora = Object.entries(form).filter(([campo, v]) => ['inicio', 'fin', 'fecha', 'dias'].includes(campo) && v !== form.antes[campo]);
    return ahora.length ? Object.fromEntries(ahora) : null;
  };
  // Lo que se guarda en el momento: todo, o todo menos las fechas.
  const sinFechasPorExplicar = (kind, form, original, campos) => {
    if (!seExplica(form, original)) return campos;
    const ahora = fechasMovidas(form);
    if (ahora) setPorExplicar({ kind, id: form.id, ahora });
    return Object.fromEntries(Object.entries(campos).filter(([campo]) => !['inicio', 'fin', 'fecha', 'dias'].includes(campo)));
  };

  const guardarMacro = () => {
    const { id, proyectoId: actividadProyectoId, editor, motivo, ...todos } = formMacro;
    const campos = sinFechasPorExplicar('macro', formMacro, macroOriginal, cambiosDelFormulario({ ...todos, ahora: macroOriginal }));
    if (!id || Object.keys(campos).length) mutate(id ? mut.updMacro(id, campos, motivo?.trim() ? { motivo } : {}) : mut.addMacro({ proyectoId: actividadProyectoId ?? proyecto.id, ...campos }));
    setFormMacro(null);
  };
  // L6: una micro pasa a macro y una macro corta a micro, con Deshacer.
  // Lo que no se guardó en el diálogo se descarta, como al cerrarlo.
  const convertirActividad = (tipo, id) => {
    const lista = tipo === 'macro' ? data.macros : data.micros;
    const nombre = lista.find((a) => a.id === id)?.nombre ?? 'La actividad';
    const padre = tipo === 'macro' ? destinoMacroAMicro(data, id).padre : null;
    aplicarConDeshacer({
      toast: toastProyecto, mutate, colecciones: ['macros', 'micros', 'proyectos', 'bitacora'], uniqueID: 'convertir-actividad',
      cambio: tipo === 'macro' ? macroAMicro(id) : microAMacro(id),
      mensaje: tipo === 'macro' ? `"${nombre}" ahora es micro de "${padre?.nombre}"` : `"${nombre}" ahora es una macro`,
    });
    setFormMacro(null);
    setFormMicro(null);
  };
  const guardarMicro = () => {
    const { id, proyectoId: actividadProyectoId, editor, motivo, repetir, hasta, cadaSemanas, conEntregable, pasosNuevos, ...todos } = formMicro;
    const campos = sinFechasPorExplicar('micro', formMicro, microOriginal, cambiosDelFormulario({ ...todos, ahora: microOriginal }));
    // «Repetir»: una micro de un día por entrega, con su entregable, en un
    // solo cambio que se puede deshacer.
    if (repetirSerie) {
      aplicarConDeshacer({
        toast: toastProyecto, mutate, colecciones: ['macros', 'micros', 'proyectos'], uniqueID: 'serie-entregas',
        cambio: mut.crearSerieDeEntregas({
          proyectoId: actividadProyectoId ?? proyecto.id, macroId: campos.macroId, nombre: campos.nombre,
          fechas: fechasSerieForm, responsableIds: campos.responsableIds ?? [],
          conEntregable: conEntregable !== false, semanal: serieSemanal, pasos: textosDePasos(pasosNuevos),
        }),
        mensaje: fechasSerieForm.length === 1
          ? `1 entrega de "${campos.nombre.trim()}" creada${conEntregable !== false ? ', con su entregable' : ''}`
          : `${fechasSerieForm.length} entregas de "${campos.nombre.trim()}" creadas${conEntregable !== false ? ', cada una con su entregable' : ''}`,
      });
      setFormMicro(null);
      return;
    }
    if (!id || Object.keys(campos).length) mutate(id ? mut.updMicro(id, campos, motivo?.trim() ? { motivo } : {}) : mut.addMicro({ proyectoId: actividadProyectoId ?? proyecto.id, ...campos, pasos: textosDePasos(pasosNuevos) }));
    setFormMicro(null);
  };
  // Cronograma estricto con plan aprobado: al mover una fecha se pide el motivo.
  const macroOriginal = formMacro?.id ? data.macros.find((m) => m.id === formMacro.id) : null;
  // Cambiar la fecha de algo oficial pide el motivo (U5, dueño 1 oct); si en
  // el mismo diálogo se marca como interno, ya no.
  const conOficialDelForm = (original, form) => (original && typeof form?.oficial === 'boolean' ? { ...original, oficial: form.oficial } : original);
  const macroEliminada = Boolean(formMacro?.id) && !macroOriginal;
  const mueveMacro = Boolean(formMacro && fechasMovidas(formMacro));
  const pideMotivoMacro = mueveMacro && !seExplica(formMacro, macroOriginal) && pideMotivoCambio(proyectoFormMacro, conOficialDelForm(macroOriginal, formMacro), 'macro');
  const microOriginal = formMicro?.id ? data.micros.find((mi) => mi.id === formMicro.id) : null;
  const microEliminada = Boolean(formMicro?.id) && !microOriginal;
  const mueveMicro = Boolean(formMicro && fechasMovidas(formMicro));
  const pideMotivoMicro = mueveMicro && !seExplica(formMicro, microOriginal) && pideMotivoCambio(proyectoFormMicro, conOficialDelForm(microOriginal, formMicro), 'micro');
  // Qué falta para guardar cada diálogo (U30): se dice junto al botón.
  // Evento de un día: un solo día y, si se quiere, la hora. La de fin es
  // opcional, pero no sin la de inicio ni antes de ella.
  const eventoForm = Boolean(formMacro?.evento) && !macroFormConMicros;
  const horarioMacroValido = !eventoForm || !formMacro.horaFin
    || Boolean(formMacro.horaInicio && formMacro.horaFin > formMacro.horaInicio);
  const faltantesMacro = formMacro ? [
    !formMacro.nombre && 'nombre',
    !formMacro.inicio && (eventoForm ? 'día' : 'inicio'), !eventoForm && !formMacro.fin && 'fin',
    !horarioMacroValido && (formMacro.horaInicio ? 'que la hora de fin sea posterior a la de inicio' : 'hora de inicio'),
  ] : [];
  const faltantesMicro = formMicro ? [!formMicro.nombre && 'nombre', !formMicro.fecha && 'fecha', repetirSerie && formMicro.fecha && fechasSerieForm.length === 0 && 'la última entrega'] : [];
  // Sin motivo no se guarda el cambio de una fecha oficial.
  if (pideMotivoMacro && !motivoValido(formMacro.motivo)) faltantesMacro.push('el motivo del cambio');
  if (pideMotivoMicro && !motivoValido(formMicro.motivo)) faltantesMicro.push('el motivo del cambio');
  // Una espera encendida dice al menos de quién o qué se espera.
  const esperaIncompleta = (espera) => Boolean(espera && !espera.llegoEn && !String(espera.de ?? '').trim() && !String(espera.que ?? '').trim());
  if (esperaIncompleta(formMacro?.espera)) faltantesMacro.push('de quién o qué se espera');
  if (esperaIncompleta(formMicro?.espera)) faltantesMicro.push('de quién o qué se espera');
  // Marcar a mano si es parte del cronograma oficial (solo al editar, y solo
  // en un proyecto que tiene uno).
  const oficialMacroForm = macroOriginal && tieneCronogramaOficial(data, macroOriginal.proyectoId)
    ? (formMacro.oficial ?? esOficial(macroOriginal, { proyecto: proyectoFormMacro, kind: 'macro' })) : null;
  const oficialMicroForm = microOriginal && tieneCronogramaOficial(data, microOriginal.proyectoId)
    ? (formMicro.oficial ?? esOficial(microOriginal, { proyecto: proyectoFormMicro, kind: 'micro' })) : null;
  const faseEliminada = Boolean(formEtapaCronograma?.id)
    && !data.proyectos.find((p) => p.id === formEtapaCronograma.proyectoId)?.etapas.some((e) => e.id === formEtapaCronograma.id);
  const faltantesFase = formEtapaCronograma ? [
    !formEtapaCronograma.nombre.trim() && 'nombre', !formEtapaCronograma.inicio && 'inicio', !formEtapaCronograma.fin && 'fin',
    formEtapaCronograma.inicio && formEtapaCronograma.fin && formEtapaCronograma.inicio > formEtapaCronograma.fin && 'que la fecha de fin sea posterior al inicio',
  ] : [];

  const tituloSeccion = (vistaDelEquipo && NOMBRE_PARA_EL_EQUIPO[`proyectos:${seccionVisible}`])
    || (SECCIONES.find((item) => item.id === seccionVisible)?.titulo ?? 'Resumen');
  // En Resumen, la etapa, el avance y la fecha final están justo debajo: el
  // encabezado no las repite (22 dic).
  const estadoProyecto = proyecto && !esFrenteInterno && seccionVisible === 'ficha'
    ? null
    : proyecto && esFrenteInterno
    ? <Cifras items={[
      { etiqueta: 'Trabajo interno' },
      proyectoEnPausa(proyecto) && { etiqueta: 'En pausa' },
      { etiqueta: textoResumenFrente(resumenDeFrente(data, proyecto.id)) },
    ]} />
    : proyecto
    ? <Cifras items={[
      // Un solo ciclo a la vista: la etapa del estudio; el estado solo
      // cuando el proyecto ya terminó o está en pausa.
      { etiqueta: proyectoFinalizado(proyecto) ? 'Finalizado' : (ETAPA_ESTUDIO_LABEL[proyecto.etapaEstudio] ?? 'Inicio') },
      proyectoEnPausa(proyecto) && { etiqueta: 'En pausa' },
      // La aprobación es lectura de coordinación (vistas por rol, 16 dic, E3).
      !vistaDelEquipo && (proyecto.fechaAprobacion
        ? { etiqueta: 'aprobado el', valor: fmtCorto(proyecto.fechaAprobacion), etiquetaPrimero: true }
        : { etiqueta: 'sin aprobar' }),
      progresoProyecto(data, proyecto.id) > 0 && { valor: `${progresoProyecto(data, proyecto.id)}%`, etiqueta: 'de avance' },
      // Un proyecto sin fecha final la dice así; fmtCorto(null) rompía la vista (20 dic).
      proyecto.deadline
        ? { etiqueta: 'fecha final', valor: fmtCorto(proyecto.deadline), etiquetaPrimero: true }
        : { etiqueta: 'sin fecha final' },
    ]} />
    : null;

  const porPonerAlDia = proyecto ? pendientesParaPonerAlDia(data, proyecto.id, hoyISO()).length : 0;

  return (
    <div className="page-frame">
      {poniendoAlDia && proyecto && (
        <PonerAlDia data={data} proyecto={proyecto} hoy={hoyISO()} onCerrar={() => setPoniendoAlDia(false)} restoreFocusRef={ponerAlDiaRef} />
      )}
      {/* Nivel 4 del contrato: el antetítulo es el objeto (código y nombre, con
          su color) y el título es la sección. El proyecto se elige en el
          sidebar; aquí no se repite el selector. */}
      {proyecto && seccionVisible === 'cronograma' && esVentanaCronograma() ? <CabeceraDeVentana proyecto={proyecto} /> : <PageHeader
        objeto={proyecto}
        eyebrow="Proyectos"
        title={proyecto ? tituloSeccion : 'Proyectos'}
        meta={estadoProyecto}
        className={proyecto && seccionVisible !== 'ficha' ? 'proy-acciones-en-resumen' : ''}
        action={proyecto ? (
          <>
            {!soloLectura && porPonerAlDia > 0 && (
              <button ref={ponerAlDiaRef} type="button" className="btn-cta" onClick={() => setPoniendoAlDia(true)}
                title="Marca de un toque lo que ya se hizo o se entregó">
                <IconHecha aria-hidden="true" /> Poner al día <span className="tnum">{porPonerAlDia}</span>
              </button>
            )}
            {!soloLectura && (
              <BotonFijarProyecto proyecto={proyecto} fijado={(data.ajustes?.proyectosFijados ?? []).includes(proyecto.id)}
                onAlternar={() => mutate(mut.alternarProyectoFijado(proyecto.id))} />
            )}
            {/* Lo de cada tanto va en «⋯» (dic 2026): el encabezado cabe en una
                línea también con «Poner al día». Al equipo no se le ofrece:
                su única acción, exportar a Markdown, es de quien coordina, y en
                el teléfono ocupaba una fila entera (17 dic). */}
            {!vistaDelEquipo && <DropdownMenu
              placement="below"
              hasChevron={false}
              button={{ label: `Más acciones de ${proyecto.nombre}`, icon: <IconMas aria-hidden="true" />, variant: 'ghost', isIconOnly: true }}
              items={[{
                label: 'Descargar como Markdown',
                description: 'Para Notion u Obsidian: ficha, plan, entregables y bitácora reciente',
                icon: <IconExportar aria-hidden="true" />,
                onClick: () => exportarMarkdown(proyecto),
              }]}
            />}
          </>
        ) : null}
      />}
      {/* Contrato de Armonía v1.0.0 §4: Workbench por defecto; Cierre declara
          el arquetipo Documento (única región de scroll = body de página). */}
      <div className={`page-frame-body proy-body ${seccionVisible === 'cierre' ? 'es-documento' : 'es-workbench'} ${seccionVisible === 'cronograma' ? 'es-cronograma' : ''}`}>
        {/* Sin región viva: el cambio de pestaña ya lo anuncia TituloDeRuta, y
            como región viva releía la vista entera (el Plan, 1249 caracteres
            y 77 botones) con cada cambio. */}
        <section className="proy-contenido">
          {!proyecto ? (
            <EmptyState
              variant="brand"
              title="Registra tu primer proyecto"
              description="Crea un proyecto para definir sus fases, macros, micros y entregables."
              actions={<button className="btn-cta" onClick={() => navegar('?nuevo=1')}><IconAgregar aria-hidden="true" /> Nuevo proyecto</button>}
            />
          ) : (
            <>
              {seccionVisible === 'ficha' && (
                <DatosAlcance data={data} proyecto={proyecto} mutate={mutate}
                  onNavegar={(destino) => irA(`/proyectos/${proyecto.id}/${destino}`)}
                  onAbrirBitacora={abrirBitacora ? () => abrirBitacora(proyecto.id) : null} />
              )}
              {seccionVisible === 'fase-estudio' && (
                <ProjectStudyPhase proyecto={proyecto} mutate={mutate} />
              )}
              {seccionVisible === 'roles' && (
                <EquipoRoles data={data} proyecto={proyecto} mutate={mutate} />
              )}
              {seccionVisible === 'control-riesgos' && (
                <ControlProyecto data={data} proyecto={proyecto} mutate={mutate} />
              )}
              {seccionVisible === 'cronograma' && (
                <Gantt
                  data={data}
                  proyecto={proyecto}
                  readOnly={soloLectura}
                  alcance="proyecto"
                  onCambiarAlcance={(alcance) => alcance === 'todos' && navegar?.('/panorama/linea-tiempo')}
                  onEditarMacro={(m) => setFormMacro(alEditar(datosDeMacro(m, 'cronograma')))}
                  onEditarMicro={(mi) => setFormMicro(alEditar(datosDeMicro(mi, 'cronograma')))}
                  cambioSolicitado={porExplicar} onCambioAtendido={() => setPorExplicar(null)}
                  onEditarEtapa={(etapa) => setFormEtapaCronograma(alEditar({
                    id: etapa.id, proyectoId: etapa.proyectoId, nombre: etapa.nombre,
                    inicio: etapa.inicio, fin: etapa.fin, editor: 'cronograma',
                  }))}
                  onIrAFicha={(actividad, pid) => (pid ?? proyecto?.id) && irA(`/proyectos/${encodeURIComponent(pid ?? proyecto.id)}/plan-trabajo${actividad ? `?actividad=${encodeURIComponent(actividad)}` : ''}`)}
                  onAbrirEntregables={(pid, id, { editar = false } = {}) => irA(`/proyectos/${pid}/insumos-entregables${id ? `?entregable=${encodeURIComponent(id)}${editar ? '&editar=1' : ''}` : ''}`)}
                  onSeleccionarProyecto={setProyectoId}
                  actividadSolicitada={actividadSolicitada} onActividadAtendida={onActividadAtendida}
                />
              )}
              {seccionVisible === 'plan-trabajo' && (
                <PlanTrabajo data={data} proyecto={proyecto} mutate={mutate}
                  actividadSolicitada={actividadSolicitada} onActividadAtendida={onActividadAtendida}
                  cambioSolicitado={porExplicar} onCambioAtendido={() => setPorExplicar(null)}
                  setFormMacro={setFormMacro} setFormMicro={setFormMicro}
                  setFormEtapa={setFormEtapaCronograma}
                  onEliminar={(kind, actividad) => pedirEliminar({ kind, id: actividad.id, nombre: actividad.nombre })}
                  onAbrirCronograma={(actividad) => irA(`/proyectos/${proyecto.id}/cronograma${typeof actividad === 'string' ? `?actividad=${encodeURIComponent(actividad)}` : ''}`)}
                  conExcel
                  onAbrirEntregables={(id) => irA(`/proyectos/${proyecto.id}/insumos-entregables${id ? `?entregable=${encodeURIComponent(id)}` : ''}`)} />
              )}
              {seccionVisible === 'insumos-entregables' && (
                <InsumosEntregables
                  key={proyecto.id}
                  data={data}
                  proyecto={proyecto}
                  mutate={mutate}
                  entregableId={entregableId}
                  editarAlLlegar={editarEntregable}
                />
              )}
              {seccionVisible === 'presupuesto' && (
                <ProjectBudget data={data} proyecto={proyecto} mutate={mutate} />
              )}
              {seccionVisible === 'cierre' && (
                <ProjectClosurePanel
                  proyecto={proyecto}
                  pendientes={(() => {
                    // Lo que sigue abierto al cerrar: se muestra antes de
                    // confirmar, para no finalizar sin haberlo visto.
                    const macrosDelProyecto = (data.macros ?? []).filter((m) => m.proyectoId === proyecto.id);
                    const idsMacros = new Set(macrosDelProyecto.map((m) => m.id));
                    const microsDelProyecto = (data.micros ?? []).filter((m) => idsMacros.has(m.macroId));
                    return {
                      entregables: (proyecto.entregables ?? []).filter((e) => !entregableCerrado(e)).length,
                      actividades: [...macrosDelProyecto, ...microsDelProyecto].filter((a) => a.estado !== 'hecha').length,
                    };
                  })()}
                  onFormalizar={(borrador) => {
                    const cerrado = formalizarCierreProyecto(proyecto, borrador, new Date().toISOString());
                    mutate(mut.aplicarCierreProyecto({ proyectoId: proyecto.id, proyectoCerrado: cerrado }));
                  }}
                  onReabrir={() => mutate(mut.cambiarEstadoProyecto({ proyectoId: proyecto.id, estado: 'ejecucion', fecha: hoyISO() }))}
                />
              )}
            </>
          )}
        </section>
      </div>
      {formMacro && (
        <Dialog isOpen onOpenChange={(open) => !open && setFormMacro(null)} purpose="form" width="var(--dialog-width-form)">
          <AppDialogHeader
            title={esFrente(proyectoFormMacro) ? (formMacro.id ? 'Editar iniciativa' : 'Nueva iniciativa') : (formMacro.id ? 'Editar macro' : 'Nueva macro')}
            subtitle={formMacro.editor === 'plan'
              ? (esFrente(proyectoFormMacro) ? 'Objetivo del área. Las micros son sus sesiones o pasos' : 'Actividad con inicio y fin dentro de una fase')
              : proyectoFormMacro ? `${proyectoFormMacro.nombre} (${proyectoFormMacro.codigo})` : undefined}
            onClose={() => setFormMacro(null)}
          />
          <div className="astryx-dialog-cuerpo form-stack">
            <AvisoBorrador borrador={borradorMacro.borrador} onDescartar={borradorMacro.descartar} />
            {formMacro.editor !== 'cronograma' && <TextInput
              label="Nombre"
              value={formMacro.nombre}
              placeholder={esFrente(proyectoFormMacro) ? 'Guía de uso de la herramienta de campo' : 'Despliegue de campo'}
              onChange={(v) => setFormMacro(conNombreYQuien(data, formMacro, v))}
            />}
            {!macroFormConMicros && (
              <Switch label="Evento de un día"
                description="Sucede en un solo día, con hora opcional. Por ejemplo, una capacitación."
                value={Boolean(formMacro.evento)}
                onChange={(evento) => setFormMacro({
                  ...formMacro, evento,
                  // Un evento dura un día: el que ya tenía de inicio.
                  ...(evento && formMacro.inicio ? { fin: formMacro.inicio } : {}),
                })} />
            )}
            <div className="form-inline is-arriba">
              {eventoForm ? (
                <div className="form-horario">
                  <AppDateField label="Día" value={formMacro.inicio}
                    contexto={ventanaFaseDeMacro?.inicio ? { tipo: 'fase', nombre: ventanaFaseDeMacro.nombre, inicio: ventanaFaseDeMacro.inicio, fin: ventanaFaseDeMacro.fin } : null}
                    fechaFinal={data.proyectos.find((p) => p.id === (formMacro.proyectoId ?? proyecto?.id))?.deadline ?? null}
                    ayuda={rangoTexto('Dentro de la fase', (data.proyectos.find((p) => p.id === (formMacro.proyectoId ?? proyecto?.id))?.etapas ?? []).find((e) => e.id === formMacro.etapaId), esFrente(proyectoFormMacro) ? undefined : 'Dentro de las fechas de su fase')}
                    plazoDe={formMacro.responsableIds ?? []}
                    onChange={(v) => setFormMacro({ ...formMacro, inicio: v ?? '', fin: v ?? '' })} />
                  <div className="field">
                    <label htmlFor="macro-hora-inicio">Hora de inicio</label>
                    <SelectorHora id="macro-hora-inicio" etiqueta="Hora de inicio" valor={formMacro.horaInicio || null} permiteVaciar
                      invalido={!horarioMacroValido} describedBy={!horarioMacroValido ? 'macro-error-horario' : undefined}
                      onCambio={(v) => setFormMacro({ ...formMacro, horaInicio: v ?? '', horaFin: finTrasInicio(formMacro, v, null) })} />
                  </div>
                  <div className="field">
                    <label htmlFor="macro-hora-fin">Hora de fin</label>
                    <SelectorHora id="macro-hora-fin" etiqueta="Hora de fin" valor={formMacro.horaFin || null} min={formMacro.horaInicio || null} permiteVaciar
                      invalido={!horarioMacroValido} describedBy={!horarioMacroValido ? 'macro-error-horario' : undefined}
                      onCambio={(v) => setFormMacro({ ...formMacro, horaFin: v ?? '' })} />
                  </div>
                  {!horarioMacroValido && (
                    <small id="macro-error-horario" className="form-horario-alerta" role="alert">
                      {formMacro.horaInicio ? 'La hora de fin debe ser posterior a la de inicio.' : 'Indica también la hora de inicio.'}
                    </small>
                  )}
                </div>
              ) : (<>
                <AppDateField label="Inicio" value={formMacro.inicio}
                  contexto={ventanaFaseDeMacro?.inicio ? { tipo: 'fase', nombre: ventanaFaseDeMacro.nombre, inicio: ventanaFaseDeMacro.inicio, fin: ventanaFaseDeMacro.fin } : null}
                  fechaFinal={data.proyectos.find((p) => p.id === (formMacro.proyectoId ?? proyecto?.id))?.deadline ?? null}
                  ayuda={rangoTexto('Dentro de la fase', (data.proyectos.find((p) => p.id === (formMacro.proyectoId ?? proyecto?.id))?.etapas ?? []).find((e) => e.id === formMacro.etapaId), esFrente(proyectoFormMacro) ? undefined : 'Dentro de las fechas de su fase')}
                  onChange={(v) => setFormMacro({ ...formMacro, inicio: v ?? '' })} />
                <AppDateField label="Fin" value={formMacro.fin} min={formMacro.inicio || undefined}
                  contexto={ventanaFaseDeMacro?.inicio ? { tipo: 'fase', nombre: ventanaFaseDeMacro.nombre, inicio: ventanaFaseDeMacro.inicio, fin: ventanaFaseDeMacro.fin } : null}
                  fechaFinal={data.proyectos.find((p) => p.id === (formMacro.proyectoId ?? proyecto?.id))?.deadline ?? null}
                  ayuda="No antes del inicio. Los entregables toman esta fecha"
                  plazoDe={formMacro.responsableIds ?? []}
                  onChange={(v) => setFormMacro({ ...formMacro, fin: v ?? '' })} />
                {<Selector label="Hora límite"
                  options={OPCIONES_MOMENTO}
                  value={formMacro.momento ?? 'todo'}
                  onChange={(v) => setFormMacro({ ...formMacro, momento: v === 'todo' ? null : v })} />}
              </>)}
              {formMacro.editor !== 'cronograma' && <div style={{ flex: 1, minWidth: 'var(--field-min-wide)' }}>
                <MultiSelector label="Quién (opcional)" placeholder="Nadie en particular"
                  triggerDisplay="badges"
                  description={ayudaDeQuien(formMacro)}
                  options={opcionesResponsables(data, formMacro.inicio, formMacro.fin)}
                  renderOption={renderOpcionTarjeta}
                  value={formMacro.responsableIds ?? []}
                  onChange={(ids) => setFormMacro(conQuien(formMacro, ids))} />
                <AusenciaDe ids={formMacro.responsableIds} desde={formMacro.inicio} hasta={formMacro.fin} />
                <DosPersonas dudas={formMacro.dudas} onElegir={(id) => setFormMacro(conQuien(formMacro, [id]))} />
              </div>}
            </div>
            {oficialMacroForm !== null && (
              <Switch label="Parte del cronograma oficial" value={oficialMacroForm}
                onChange={(valor) => setFormMacro({ ...formMacro, oficial: valor })} />
            )}
            {pideMotivoMacro && <CampoMotivoCambio valor={formMacro.motivo} onCambio={(motivo) => setFormMacro({ ...formMacro, motivo })} />}
            {!macroFormConMicros && (
              <CampoEspera espera={formMacro.espera ?? null} sugerencias={sugerenciasDeQuien(data, proyectoFormMacro?.id)}
                onCambio={(espera) => setFormMacro({ ...formMacro, espera })} />
            )}
            {/* Frente interno: al cerrar una iniciativa se anota su producto
                (una guía, un cambio de proceso, una herramienta). */}
            {formMacro.id && esFrente(proyectoFormMacro) && (
              <TextArea label="Producto (opcional)" rows={2} maxLength={600} value={formMacro.producto ?? ''}
                placeholder="Por ejemplo: guía de uso, plantilla, procedimiento actualizado"
                onChange={(producto) => setFormMacro({ ...formMacro, producto })} />
            )}
            {(macroFueraDeFase || microsDeMacroFormLista.length > 0) && (
              <div className="form-contexto" data-warn={macroFueraDeFase || undefined}>
                {macroFueraDeFase && (
                  <p className="form-contexto-aviso">Esta macro (del {fmtCorto(formMacro.inicio)} al {fmtCorto(formMacro.fin)}) se sale de las fechas de su fase.</p>
                )}
                {microsDeMacroFormLista.length > 0 && (
                  <div className="form-contexto-grupo">
                    <span className="form-contexto-rol">{microsDeMacroFormLista.length === 1 ? 'Micro que contiene' : `${microsDeMacroFormLista.length} micros que contiene`}</span>
                    <ul className="form-contexto-lista">
                      {microsDeMacroFormLista.map((mi) => (
                        <li key={mi.id}>
                          <strong>{mi.nombre}</strong>
                          <span className="form-contexto-rango tnum">{fmtCorto(mi.rango.inicio)}{mi.rango.inicio !== mi.rango.fin ? ` al ${fmtCorto(mi.rango.fin)}` : ''}</span>
                          <span className="form-contexto-rango tnum">{mi.dias} {mi.dias === 1 ? 'día' : 'días'}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            {conEquipo && formMacro.editor !== 'cronograma' && (macroFormConMicros ? (
              <p className="panel-hint">El esfuerzo se define en {microsDeMacroForm === 1 ? 'su micro' : `sus ${microsDeMacroForm} micros`}, para cada responsable.</p>
            ) : (
              <EditorEsfuerzoPersona
                nombres={nombresResponsables}
                responsableIds={formMacro.responsableIds ?? []}
                valor={formMacro.esfuerzoPorResponsable}
                onChange={(epr) => setFormMacro({ ...formMacro, esfuerzoPorResponsable: epr })} />
            ))}
            {formMacro.editor !== 'cronograma' && proyectoFormMacro?.etapas.length > 0 && (
              <Selector label="Fase" placeholder="Sin fase"
                options={proyectoFormMacro.etapas.map((e) => ({ value: e.id, label: e.nombre }))}
                value={formMacro.etapaId ?? undefined}
                onChange={(v) => setFormMacro({ ...formMacro, etapaId: v })} />
            )}
            {<div className="form-dependency">
              <Selector label="Depende de" placeholder="Sin dependencia" hasClear renderOption={renderOpcionTarjeta}
                options={opcionesPredecesoras(data, proyectoFormMacro?.id ?? '', formMacro.id ? claveActividadCronograma('macro', formMacro.id) : null)}
                value={formMacro.predecesoraClave ?? undefined}
                onChange={(v) => setFormMacro({ ...formMacro, predecesoraClave: v ?? null })} />
              <p className="panel-hint">La dependencia permite identificar macros y micros sin margen antes de la fecha final. No mueve las fechas.</p>
            </div>}
            <div className="dialog-actions">
              {macroOriginal && (
                <Button label="Eliminar" variant="destructive"
                  onClick={() => pedirEliminar({ kind: 'macro', id: formMacro.id, nombre: formMacro.nombre })} />
              )}
              {formMacro.id && destinoMacroAMicro(data, formMacro.id).padre && (
                <Button label="Convertir en micro" variant="ghost" onClick={() => convertirActividad('macro', formMacro.id)} />
              )}
              <AvisoFaltante id="faltante-macro" accion={formMacro.id ? 'guardar' : (esFrente(proyectoFormMacro) ? 'crear la iniciativa' : 'crear la macro')} faltantes={faltantesMacro} yaNoEsta={macroEliminada && 'esta macro'} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormMacro(null)} />
              <Button label={mueveMacro && seExplica(formMacro, macroOriginal) ? 'Continuar' : formMacro.id ? 'Guardar cambios' : (esFrente(proyectoFormMacro) ? 'Crear iniciativa' : 'Crear macro')} variant="primary" {...motivoFaltante('faltante-macro', faltantesMacro)}
                isDisabled={macroEliminada || !formMacro.nombre || !formMacro.inicio || !formMacro.fin || !horarioMacroValido || esperaIncompleta(formMacro.espera)}
                onClick={guardarMacro} />
            </div>
          </div>
        </Dialog>
      )}

      {formMicro && (
        <Dialog isOpen onOpenChange={(open) => !open && setFormMicro(null)} purpose="form" width="var(--dialog-width-form)">
          <AppDialogHeader
            title={formMicro.id ? 'Editar micro' : 'Nueva micro'}
            subtitle={formMicro.editor === 'plan'
              ? (() => {
                // Dice qué es una micro y, sobre todo, de qué macro forma parte.
                const macroPadre = data.macros.find((m) => m.id === formMicro.macroId);
                return macroPadre
                  ? `Actividad de 1 a 4 días dentro de "${macroPadre.nombre}"`
                  : 'Actividad de 1 a 4 días dentro de una macro';
              })()
              : proyectoFormMicro ? `${proyectoFormMicro.nombre} (${proyectoFormMicro.codigo})` : undefined}
            onClose={() => setFormMicro(null)}
          />
          <div className="astryx-dialog-cuerpo form-stack">
            <AvisoBorrador borrador={borradorMicro.borrador} onDescartar={borradorMicro.descartar} />
            {formMicro.editor !== 'cronograma' && <TextInput
              label="Nombre"
              value={formMicro.nombre}
              placeholder="Supervisión de ruta"
              onChange={(v) => setFormMicro(conNombreYQuien(data, formMicro, v))}
            />}
            <div className="form-inline is-arriba">
              <AppDateField label="Fecha" value={formMicro.fecha}
                contexto={ventanaMacroDeMicro?.inicio ? {
                  tipo: 'macro', nombre: ventanaMacroDeMicro.nombre, inicio: ventanaMacroDeMicro.inicio, fin: ventanaMacroDeMicro.fin,
                  micros: data.micros.filter((mi) => mi.macroId === formMicro.macroId && mi.id !== formMicro.id && mi.fecha).map((mi) => ({ fecha: mi.fecha, nombre: mi.nombre })),
                } : null}
                fechaFinal={data.proyectos.find((p) => p.id === (formMicro.proyectoId ?? proyecto?.id))?.deadline ?? null}
                ayuda={rangoTexto('Dentro de la macro', data.macros.find((m) => m.id === formMicro.macroId), 'Dentro de las fechas de su macro')}
                plazoDe={formMicro.responsableIds ?? []}
                onChange={(v) => setFormMicro({ ...formMicro, fecha: v ?? '' })} />
              {!repetirSerie && <Selector label="Duración"
                options={OPCIONES_DIAS_MICRO}
                value={String(formMicro.dias)}
                onChange={(v) => setFormMicro({ ...formMicro, dias: Number(v) })} />}
              {!repetirSerie && <Selector label="Hora límite"
                options={OPCIONES_MOMENTO}
                value={formMicro.momento ?? 'todo'}
                onChange={(v) => setFormMicro({ ...formMicro, momento: v === 'todo' ? null : v })} />}
              {formMicro.editor !== 'cronograma' && <div style={{ flex: '1 1 100%', minWidth: 'var(--field-min-wide)' }}>
                <MultiSelector label="Quién (opcional)" placeholder="Nadie en particular"
                  triggerDisplay="badges"
                  description={ayudaDeQuien(formMicro)}
                  options={opcionesResponsables(data, formMicro.fecha, finDeMicro(formMicro))}
                  renderOption={renderOpcionTarjeta}
                  value={formMicro.responsableIds ?? []}
                  onChange={(ids) => setFormMicro(conQuien(formMicro, ids))} />
                <AusenciaDe ids={formMicro.responsableIds} desde={formMicro.fecha} hasta={finDeMicro(formMicro)} />
                <DosPersonas dudas={formMicro.dudas} onElegir={(id) => setFormMicro(conQuien(formMicro, [id]))} />
              </div>}
            </div>
            {!formMicro.id && formMicro.macroId && formMicro.editor !== 'cronograma' && (
              <Switch label="Repetir"
                description="Para un reporte que se entrega el mismo día cada semana: crea una micro de un día por entrega dentro de esta macro."
                value={Boolean(formMicro.repetir)}
                onChange={(repetir) => setFormMicro({
                  ...formMicro, repetir, dias: repetir ? 1 : formMicro.dias,
                  hasta: formMicro.hasta ?? ventanaMacroDeMicro?.fin ?? formMicro.fecha,
                  cadaSemanas: formMicro.cadaSemanas ?? 1, conEntregable: formMicro.conEntregable ?? true,
                })} />
            )}
            {repetirSerie && (
              <>
                <div className="form-inline is-arriba">
                  <AppDateField label="Última entrega" value={formMicro.hasta ?? ''}
                    min={formMicro.fecha || undefined} max={ventanaMacroDeMicro?.fin || undefined}
                    ayuda="Desde la fecha de arriba hasta el fin de la macro"
                    onChange={(v) => setFormMicro({ ...formMicro, hasta: v ?? '' })} />
                  <Selector label="Frecuencia"
                    options={[{ value: '1', label: 'Cada semana' }, { value: '2', label: 'Cada dos semanas' }]}
                    value={String(formMicro.cadaSemanas ?? 1)}
                    onChange={(v) => setFormMicro({ ...formMicro, cadaSemanas: Number(v) })} />
                </div>
                <Switch label="Cada entrega con su entregable"
                  description="El producto que se revisa y se entrega ese día, como el reporte de avance."
                  value={formMicro.conEntregable !== false}
                  onChange={(conEntregable) => setFormMicro({ ...formMicro, conEntregable })} />
                {fechasSerieForm.length > 0 && (
                  <div className="form-contexto">
                    <div className="form-contexto-grupo">
                      <span className="form-contexto-rol">{fechasSerieForm.length === 1 ? '1 entrega' : `${fechasSerieForm.length} entregas`}</span>
                      <ul className="form-contexto-lista es-serie">
                        {fechasSerieForm.map((fecha, i) => (
                          <li key={fecha}>
                            <strong>{nombreDeEntrega(formMicro.nombre.trim() || 'Entrega', i + 1, serieSemanal)}</strong>
                            <span className="form-contexto-rango tnum">{fmtCorto(fecha)}{feriadoDe(data, fecha) ? `, ${feriadoDe(data, fecha).nombre || 'feriado'}` : ''}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </>
            )}
            {!formMicro.id && (
              <PasosAlCrear data={data} valor={formMicro.pasosNuevos ?? null}
                onCambio={(cambio) => setFormMicro((actual) => (actual ? { ...actual, pasosNuevos: cambio(actual.pasosNuevos ?? null) } : actual))} />
            )}
            {oficialMicroForm !== null && (
              <Switch label="Parte del cronograma oficial" value={oficialMicroForm}
                onChange={(valor) => setFormMicro({ ...formMicro, oficial: valor })} />
            )}
            {pideMotivoMicro && <CampoMotivoCambio valor={formMicro.motivo} onCambio={(motivo) => setFormMicro({ ...formMicro, motivo })} />}
            {!repetirSerie && (
              <CampoEspera espera={formMicro.espera ?? null} sugerencias={sugerenciasDeQuien(data, proyectoFormMicro?.id)}
                onCambio={(espera) => setFormMicro({ ...formMicro, espera })} />
            )}
            {ventanaMacroDeMicro && microFueraDeMacro && rangoMicroForm && (
              <div className="form-contexto" data-warn>
                <p className="form-contexto-aviso">Esta micro ({fmtCorto(rangoMicroForm.inicio)}{rangoMicroForm.inicio !== rangoMicroForm.fin ? ` al ${fmtCorto(rangoMicroForm.fin)}` : ''}) se sale de las fechas de su macro.</p>
              </div>
            )}
            {conEquipo && formMicro.editor !== 'cronograma' && (
              <EditorEsfuerzoPersona
                nombres={nombresResponsables}
                responsableIds={formMicro.responsableIds ?? []}
                valor={formMicro.esfuerzoPorResponsable}
                onChange={(epr) => setFormMicro({ ...formMicro, esfuerzoPorResponsable: epr })} />
            )}
            {formMicro.editor !== 'cronograma' && <Selector label="Macro asociada" placeholder="Sin macro asociada" hasClear
              options={macrosDe(data, proyectoFormMicro?.id ?? '').map((m) => ({ value: m.id, label: m.nombre }))}
              value={formMicro.macroId ?? undefined}
              onChange={(v) => setFormMicro(conMacroYQuien(data, formMicro, v))} />}
            {<div className="form-dependency">
              <Selector label="Depende de" placeholder="Sin dependencia" hasClear renderOption={renderOpcionTarjeta}
                options={opcionesPredecesoras(data, proyectoFormMicro?.id ?? '', formMicro.id ? claveActividadCronograma('micro', formMicro.id) : null)}
                value={formMicro.predecesoraClave ?? undefined}
                onChange={(v) => setFormMicro({ ...formMicro, predecesoraClave: v ?? null })} />
              <p className="panel-hint">La dependencia permite identificar macros y micros sin margen antes de la fecha final. No mueve las fechas.</p>
            </div>}
            <div className="dialog-actions">
              {microOriginal && (
                <Button label="Eliminar" variant="destructive"
                  onClick={() => pedirEliminar({ kind: 'micro', id: formMicro.id, nombre: formMicro.nombre })} />
              )}
              {formMicro.id && puedeSerMacro(data, formMicro.id) && (
                <Button label="Convertir en macro" variant="ghost" onClick={() => convertirActividad('micro', formMicro.id)} />
              )}
              <AvisoFaltante id="faltante-micro" accion={formMicro.id ? 'guardar' : repetirSerie ? 'crear las entregas' : 'crear la micro'} faltantes={faltantesMicro} yaNoEsta={microEliminada && 'esta micro'} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormMicro(null)} />
              <Button label={mueveMicro && seExplica(formMicro, microOriginal) ? 'Continuar' : formMicro.id ? 'Guardar cambios' : repetirSerie ? `Crear ${fechasSerieForm.length === 1 ? '1 entrega' : `${fechasSerieForm.length} entregas`}` : 'Crear micro'} variant="primary" {...motivoFaltante('faltante-micro', faltantesMicro)}
                isDisabled={microEliminada || !formMicro.nombre || !formMicro.fecha || (repetirSerie && fechasSerieForm.length === 0) || esperaIncompleta(formMicro.espera)}
                onClick={guardarMicro} />
            </div>
          </div>
        </Dialog>
      )}

      {formEtapaCronograma && (
        <Dialog isOpen onOpenChange={(open) => !open && setFormEtapaCronograma(null)} purpose="form" width="var(--dialog-width-medium)">
          <AppDialogHeader
            title={formEtapaCronograma.id ? 'Editar fase del proyecto' : 'Nueva fase del proyecto'}
            subtitle={formEtapaCronograma.editor === 'plan'
              ? 'Nombre y fechas. Las dependencias se definen en Cronograma'
              : 'Cambiar las fechas de la fase no mueve sus macros ni micros'}
            onClose={() => setFormEtapaCronograma(null)}
          />
          <div className="astryx-dialog-cuerpo form-stack">
            {formEtapaCronograma.editor !== 'cronograma' && <TextInput
              label="Nombre"
              value={formEtapaCronograma.nombre}
              placeholder="Trabajo de campo"
              onChange={(value) => setFormEtapaCronograma({ ...formEtapaCronograma, nombre: value })}
            />}
            <div className="form-inline is-arriba">
              <AppDateField label="Inicio" value={formEtapaCronograma.inicio}
                fechaFinal={data.proyectos.find((p) => p.id === formEtapaCronograma.proyectoId)?.deadline ?? null}
                onChange={(value) => setFormEtapaCronograma({ ...formEtapaCronograma, inicio: value ?? '' })} />
              <AppDateField label="Fin" value={formEtapaCronograma.fin} min={formEtapaCronograma.inicio || undefined}
                fechaFinal={data.proyectos.find((p) => p.id === formEtapaCronograma.proyectoId)?.deadline ?? null}
                ayuda="No antes del inicio"
                onChange={(value) => setFormEtapaCronograma({ ...formEtapaCronograma, fin: value ?? '' })} />
            </div>
            {macrosDeFaseForm.length > 0
              ? (
                <div className="form-contexto" data-warn={!faseCubreMacros || undefined}>
                  <span className="form-contexto-rol">{macrosDeFaseForm.length === 1 ? 'Macro que contiene' : `${macrosDeFaseForm.length} macros que contiene`}</span>
                  <ul className="form-contexto-lista">
                    {macrosDeFaseForm.map((m) => (
                      <li key={m.id}>
                        <strong>{m.nombre}</strong>
                        <span className="form-contexto-rango tnum">{fmtCorto(m.inicio)} a {fmtCorto(m.fin)}</span>
                      </li>
                    ))}
                  </ul>
                  {!faseCubreMacros && (
                    <p className="form-contexto-aviso">Amplía las fechas para incluirlas: sus macros van del {fmtCorto(rangoMacrosDeFase.inicio)} al {fmtCorto(rangoMacrosDeFase.fin)}.</p>
                  )}
                </div>
              )
              : <p className="panel-hint">Las macros y micros deben quedar dentro de las fechas de la fase.</p>}
            <div className="dialog-actions">
              {formEtapaCronograma.id && !faseEliminada && (
                <IconButton danger label="Eliminar fase" tooltip="Eliminar fase" Icon={IconEliminar}
                  onClick={() => pedirEliminar({ kind: 'fase', id: formEtapaCronograma.id, proyectoId: formEtapaCronograma.proyectoId, nombre: formEtapaCronograma.nombre })} />
              )}
              <AvisoFaltante id="faltante-fase" accion={formEtapaCronograma.id ? 'guardar' : 'crear la fase'} faltantes={faltantesFase} yaNoEsta={faseEliminada && 'esta fase'} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormEtapaCronograma(null)} />
              <Button label={formEtapaCronograma.id ? 'Guardar cambios' : 'Crear fase'} variant="primary" {...motivoFaltante('faltante-fase', faltantesFase)}
                isDisabled={faseEliminada || !formEtapaCronograma.nombre.trim() || !formEtapaCronograma.inicio || !formEtapaCronograma.fin || formEtapaCronograma.inicio > formEtapaCronograma.fin}
                onClick={() => {
                  const campos = cambiosDelFormulario({
                    antes: formEtapaCronograma.antes,
                    ahora: data.proyectos.find((p) => p.id === formEtapaCronograma.proyectoId)?.etapas.find((e) => e.id === formEtapaCronograma.id),
                    nombre: formEtapaCronograma.nombre.trim(),
                    inicio: formEtapaCronograma.inicio,
                    fin: formEtapaCronograma.fin,
                  });
                  mutate(formEtapaCronograma.id
                    ? mut.updSub(formEtapaCronograma.proyectoId, 'etapas', formEtapaCronograma.id, campos)
                    : mut.addEtapa(formEtapaCronograma.proyectoId, campos));
                  setFormEtapaCronograma(null);
                }} />
            </div>
          </div>
        </Dialog>
      )}
      {actividadEliminar && (
        <EliminarMacro macro={actividadEliminar} micros={actividadEliminar.micros} onClose={() => setActividadEliminar(null)}
          onConfirm={(conMicros) => { quitarActividad(actividadEliminar, conMicros); setActividadEliminar(null); }} />
      )}
    </div>
  );
}

// Etapa en que se descartó el estado sugerido de cada proyecto, en este equipo.
const CLAVE_ESTADO_DESCARTADO = 'arttracker-estado-descartado:';
const estadoDescartado = (id) => { try { return localStorage.getItem(CLAVE_ESTADO_DESCARTADO + id); } catch { return null; } };
const descartarEstado = (id, etapa) => { try { localStorage.setItem(CLAVE_ESTADO_DESCARTADO + id, etapa); } catch { /* sin almacenamiento, vuelve al recargar */ } };

/* ---------- Datos y alcance ---------- */
function DatosAlcance({ data, proyecto, mutate, onNavegar, onAbrirBitacora = null }) {
  const [personalizando, setPersonalizando] = useState(false);
  // Edición de «Datos del proyecto»: null = lectura; { foco } = abierta.
  const [edicionDatos, setEdicionDatos] = useState(null);
  // Sin editar: un proyecto finalizado o quien solo consulta (también la
  // vista del equipo, tanda 7). El aviso de «finalizado» es solo del primero.
  const { soloLectura = false, vistaDelEquipo = false } = useStoreOpcional() ?? {};
  const enTelefono = useEnTelefono();
  const finalizado = proyectoFinalizado(proyecto);
  const esLectura = finalizado || soloLectura;
  const palabraProducto = vistaDelEquipo ? 'producto' : 'entregable';
  useEffect(() => {
    setPersonalizando(false);
    setEdicionDatos(null);
    setEscribiendoAlcance(false);
  }, [proyecto.id]);
  const deteccion = detectarProyecto(data, proyecto);
  // Resúmenes con datos reales del expediente; los ceros se muestran, no se
  // rellenan (QA §4).
  const entregablesPor = proyecto.entregables.reduce(
    (acc, item) => ({ ...acc, [item.estado]: (acc[item.estado] ?? 0) + 1 }),
    Object.fromEntries(ESTADO_ENTREGABLE.map((estado) => [estado, 0]))
  );
  const asignaciones = proyecto.asignaciones ?? [];
  const personas = new Set(asignaciones.map((item) => item.responsableId)).size;
  const funcionesCubiertas = new Set(asignaciones.map((item) => item.responsabilidad).filter(Boolean));
  const funcionesPendientes = funcionesNecesarias(data, proyecto).filter((funcion) => !funcionesCubiertas.has(funcion));
  const hoy = hoyISO();
  const entregablesPorFecha = [...proyecto.entregables].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const siguienteEntregable = entregablesPorFecha.find((item) => !entregableCerrado(item)) ?? null;
  // Las fechas que se están mirando en el Plan, antes de guardarlas.
  const [ensayado, setEnsayado] = useState(null);
  const insumosPendientes = proyecto.insumos.filter((item) => item.estado !== 'recibido').length;
  // Lo que se dijo del proyecto en reuniones y notas, sin ir a la bitácora.
  const conversado = useMemo(() => lecturaDeProyecto(data, proyecto.id), [data, proyecto.id]);
  // Lo que una reunión dijo que se envió y el entregable aún no refleja.
  const envios = useMemo(() => enviosPorConfirmar(data, proyecto.id), [data, proyecto.id]);
  // Hitos y dependencias que el acta dice, leídos contra el plan.
  const cronogramaConversado = useMemo(() => cronogramaDicho(data, proyecto.id), [data, proyecto.id]);
  const diferenciaTexto = (dias) => (dias === 0 ? 'igual que el plan'
    : `${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día' : 'días'} ${dias > 0 ? 'después' : 'antes'} del plan`);
  // Reuniones que el acta dejó acordadas y aún no están en el calendario.
  const porAgendar = useMemo(() => reunionesPorAgendar(data, proyecto.id), [data, proyecto.id]);
  // Personas a las que el acta les dio un rol y el proyecto aún no asigna.
  const rolesDichos = useMemo(() => rolesPorAsignar(data, proyecto.id), [data, proyecto.id]);
  // Lo acordado y con quién de fuera se coordina, tal como lo dijo el acta.
  const acuerdos = useMemo(() => lineasDelActa(data, proyecto.id, 'acuerdo'), [data, proyecto.id]);
  const coordinaciones = useMemo(() => lineasDelActa(data, proyecto.id, 'coordinacion'), [data, proyecto.id]);
  // Agendar pide el título del evento, ya limpio y editable (dueño, 1 oct).
  const [agendando, setAgendando] = useState(null);
  const agendar = (reunion, titulo) => {
    mutate(mut.agendarReunionAcordada({ proyectoId: proyecto.id, ...reunion, titulo }));
    setAgendando(null);
  };
  const confirmarEnvio = (envio) => mutate(mut.marcarEntregadoSegunNota({
    proyectoId: proyecto.id, entregableId: envio.entregableId, entradaId: envio.entradaId,
  }));
  const avance = progresoProyecto(data, proyecto.id);
  const estadoCiclo = estadoCicloProyecto(proyecto.estado);
  const etapaActual = ETAPAS_ESTUDIO.includes(proyecto.etapaEstudio) ? proyecto.etapaEstudio : 'inicio';
  const indiceEtapa = ETAPAS_ESTUDIO.indexOf(etapaActual);
  const estadoRef = useRef(null);
  // El foco vuelve al botón de la píldora (no a su envoltura, que no recibe foco).
  const focoEstadoRef = useMemo(() => ({ get current() { return estadoRef.current?.querySelector('button') ?? null; } }), []);
  const etapaRef = useRef(null);
  const toastEtapa = useToast();
  // Cambiar la etapa se deshace desde el aviso, como en su vista propia.
  const cambiarEtapa = (etapaEstudio) => {
    if (esLectura || etapaEstudio === etapaActual) return;
    // L3 (15 dic): el estado sigue a la etapa y se deshace junto con ella.
    const { cambio, mensaje } = cambioDeEtapa(proyecto, etapaEstudio, hoyISO());
    aplicarConDeshacer({
      toast: toastEtapa, mutate, cambio, mensaje,
      uniqueID: 'etapa-estudio',
      colecciones: ['proyectos'],
    });
  };
  const enPausa = proyectoEnPausa(proyecto);
  // Las tarjetas de estado se leen como descripción: un clic propone el
  // cambio y solo se guarda al confirmarlo. Finalizar va al acta de cierre.
  const [estadoPropuesto, setEstadoPropuesto] = useState(null);
  // El plan ya va más adelante que el estado: se ofrece al lado, con un toque.
  // Descartada, no vuelve en este equipo hasta que cambie la etapa.
  const [, repintar] = useState(0);
  const yaDescartado = estadoDescartado(proyecto.id) === etapaActual;
  const sugeridoPorEtapa = estadoQueSigueALaEtapa(proyecto, etapaActual) ?? deteccion.estado;
  const sugerido = !esLectura && !vistaDelEquipo && !enPausa && !yaDescartado && sugeridoPorEtapa && sugeridoPorEtapa !== 'finalizado' && sugeridoPorEtapa !== estadoCiclo.id ? sugeridoPorEtapa : null;
  const aceptarSugerido = () => aplicarConDeshacer({
    toast: toastEtapa, mutate, uniqueID: 'estado-del-proyecto', colecciones: ['proyectos'],
    cambio: mut.cambiarEstadoProyecto({ proyectoId: proyecto.id, estado: sugerido, condicionOperativa: proyecto.condicionOperativa, fecha: hoy }),
    mensaje: `"${proyecto.nombre}" pasó a ${estadoCicloProyecto(sugerido).label}`,
  });
  const descartarSugerido = () => { descartarEstado(proyecto.id, etapaActual); repintar((n) => n + 1); };
  // La fecha final junto a la última entrega. Si la entrega queda después, se pregunta.
  const finConEntrega = finalizado ? null : fechaFinalConEntrega(data, proyecto);
  const moverFechaFinal = () => aplicarConDeshacer({
    toast: toastEtapa, mutate, uniqueID: 'fecha-final', colecciones: ['proyectos'],
    cambio: mut.actualizarFichaProyecto(proyecto.id, { deadline: finConEntrega.fecha }), mensaje: `La fecha final pasó al ${fmtCorto(finConEntrega.fecha)}`,
  });
  // Sin el módulo de cierre formal, finalizar es un cambio de estado más
  // (sin acta) y reabrir se hace desde la ficha.
  const conCierre = moduloActivo(data.ajustes, 'cierre');
  const reabrir = () => mutate(mut.cambiarEstadoProyecto({ proyectoId: proyecto.id, estado: 'ejecucion', fecha: hoyISO() }));
  const cambiarEstadoCiclo = (estado) => {
    if ((estado === 'finalizado' && conCierre) || (esLectura && conCierre)) {
      onNavegar('cierre');
      return;
    }
    if (esLectura) return;
    setEstadoPropuesto(estado);
  };
  const confirmarEstado = () => {
    mutate(mut.cambiarEstadoProyecto({ proyectoId: proyecto.id, estado: estadoPropuesto, fecha: hoyISO(), sinActa: !conCierre }));
    setEstadoPropuesto(null);
  };
  // La pausa es una condición ortogonal: no compite con el ciclo de cuatro
  // estados y se aplica o retira sin mover el estado vigente.
  const alternarPausa = () => {
    if (esLectura) return;
    mutate(mut.cambiarEstadoProyecto({
      proyectoId: proyecto.id,
      estado: estadoCiclo.id,
      condicionOperativa: enPausa ? 'operativo' : 'pausado',
      fecha: hoyISO(),
    }));
  };

  // Aprobado el proyecto, la lista de lo que se entrega tiene que estar completa.
  const revisionEntregamos = revisarLista(data, proyecto);
  const faltaEntregamos = revisionEntregamos.faltaDefinir ? revisionEntregamos.motivo : null;
  // «Lo conversado» va junto al alcance en un proyecto; en un frente, que no
  // tiene alcance ni fechas pactadas, ocupa el carril derecho (16 dic 2026).
  const sinConversar = !conversado.estado && ![conversado.compromisosAbiertos, cronogramaConversado.hitos,
    cronogramaConversado.dependencias, rolesDichos, porAgendar, envios, acuerdos, coordinaciones].some((lista) => lista.length > 0);
  const botonBitacora = onAbrirBitacora && !vistaDelEquipo;
  // Sin nada conversado, una sola fila: el título y el paso a la bitácora.
  const regionConversado = sinConversar ? (
    <ViewRegion title="Último estado" className="ficha-solo-titulo"
      meta={<span>Sin notas</span>}
      actions={botonBitacora && <button type="button" className="btn-ghost" onClick={onAbrirBitacora}>Abrir bitácora</button>} />
  ) : (
      <ViewRegion
        // Revisión estética 16 dic, punto 10: «Sin estado registrado» como
        // título grande parecía contenido. El título es siempre el mismo
        // y el vacío se dice en tono apagado dentro de la tarjeta.
        title="Último estado"
        meta={conversado.estado && <span className="tnum">{fmtCorto(conversado.estado.fecha)}</span>}
        className="ficha-resumen-card ficha-conversado"
      >
        {(cronogramaConversado.hitos.length > 0 || cronogramaConversado.dependencias.length > 0) && (
          <ul className="ficha-conversado-envios ficha-conversado-cronograma" aria-label="Hitos y dependencias dichos en reuniones">
            {cronogramaConversado.dependencias.map((dependencia) => (
              <li key={`dep-${dependencia.actividadId}`} className={dependencia.llegaTarde ? 'is-riesgo' : ''}>
                <span><strong>Depende: {dependencia.nombre}</strong><small>{dependencia.texto || 'Dependencia externa'}, para el {fmtCorto(dependencia.fechaExterna)}{dependencia.llegaTarde ? `, ${contar(dependencia.dias, 'día', 'días')} después del inicio` : ', a tiempo'}</small></span>
                <button type="button" className="btn-quiet" onClick={() => onNavegar('cronograma')}>Ver en cronograma</button>
              </li>
            ))}
            {cronogramaConversado.hitos.map((hito) => (
              <li key={`hito-${hito.actividadId}`} className={hito.diferencia > 0 ? 'is-riesgo' : ''}>
                <span><strong>Hito: {hito.nombre}</strong><small>Dicho para el {fmtCorto(hito.fechaDicha)}, {diferenciaTexto(hito.diferencia)}</small></span>
                <button type="button" className="btn-quiet" onClick={() => onNavegar('cronograma')}>Ver en cronograma</button>
              </li>
            ))}
          </ul>
        )}
        {moduloActivo(data.ajustes, 'equipo') && rolesDichos.length > 0 && (
          <ul className="ficha-conversado-envios ficha-conversado-roles" aria-label="Funciones dichas en reuniones, sin asignar en el proyecto">
            {rolesDichos.map((rol) => (
              <li key={rol.responsableId}>
                <span><strong>Función: {rol.nombre}</strong><small>{rol.texto ? `${rol.texto}. ` : ''}Registrado el {fmtCorto(rol.fecha)}, sin asignar en el proyecto</small></span>
                {!esLectura && (
                  <button type="button" className="btn-quiet" onClick={() => onNavegar('roles')}>Asignar en Funciones</button>
                )}
              </li>
            ))}
          </ul>
        )}
        {porAgendar.length > 0 && (
          <ul className="ficha-conversado-envios ficha-conversado-agenda" aria-label="Reuniones acordadas por agendar">
            {porAgendar.map((reunion) => (
              <li key={reunion.clave} className={reunion.fecha ? '' : 'is-sin-fecha'}>
                <span><strong>Reunión: {reunion.titulo}</strong><small>{reunion.fecha ? `Acordada para el ${fmtCorto(reunion.fecha)}${reunion.hora ? ` a las ${reunion.hora}` : ''}` : 'Acordada sin fecha'}</small></span>
                {!esLectura && reunion.fecha && agendando !== reunion.clave && (
                  <button type="button" className="btn-quiet" onClick={() => setAgendando(reunion.clave)}>Agendar</button>
                )}
                {agendando === reunion.clave && (
                  <PanelNombrar
                    etiqueta="Título del evento"
                    nombreInicial={reunion.titulo}
                    detalle={`Se agenda en el calendario el ${fmtCorto(reunion.fecha)}${reunion.hora ? ` a las ${reunion.hora}` : ''}.`}
                    textoConfirmar="Agendar"
                    ariaLabel={`Agendar la reunión: ${reunion.titulo}`}
                    onConfirmar={(titulo) => agendar(reunion, titulo)}
                    onCancelar={() => setAgendando(null)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {envios.length > 0 && (
        <ul className="ficha-conversado-envios" aria-label="Enviados según reuniones, por confirmar">
          {envios.map((envio) => (
            <li key={envio.entregableId}>
              <span><strong>{envio.nombre}</strong><small>Registrado como enviado el {fmtCorto(envio.fecha)}. Estado actual: {ESTADO_ENTREGABLE_LABEL[envio.estado]?.toLocaleLowerCase('es')}</small></span>
              {!esLectura && (envio.falta
                ? <span>{envio.falta}</span>
                : <button type="button" className="btn-quiet" onClick={() => confirmarEnvio(envio)}>Marcar entregado</button>)}
            </li>
          ))}
        </ul>
      )}
        {conversado.estado && <p className="ficha-conversado-estado">{conversado.estado.texto}</p>}
        {conversado.compromisosAbiertos.length > 0 ? (
          <div className="ficha-conversado-compromisos">
            <span className="micro-label">
              {conversado.compromisosAbiertos.length} {conversado.compromisosAbiertos.length === 1 ? 'compromiso abierto' : 'compromisos abiertos'}
              {conversado.sueltos.length > 0 && `, ${conversado.sueltos.length} sin dueño o plazo`}
            </span>
            <ul>
              {conversado.compromisosAbiertos.slice(0, 4).map((compromiso) => {
                const suelto = conversado.sueltos.some((item) => item.id === compromiso.id);
                return (
                  <li key={compromiso.id} className={suelto ? 'is-suelto' : ''}>
                    <span>{compromiso.etiqueta}</span>
                    {compromiso.fecha && !compromiso.etiqueta.includes(fmtCorto(compromiso.fecha)) && <small className="tnum">{fmtCorto(compromiso.fecha)}</small>}
                  </li>
                );
              })}
            </ul>
            {conversado.compromisosAbiertos.length > 4 && (
              <small>y {conversado.compromisosAbiertos.length - 4} más</small>
            )}
          </div>
        ) : (
          conversado.estado && <p>Sin compromisos abiertos.</p>
        )}
        {[['Acuerdos', acuerdos], ['Coordinación externa', coordinaciones]].map(([titulo, lineas]) => lineas.length > 0 && (
          <div className="ficha-conversado-compromisos ficha-conversado-memoria" key={titulo}>
            <span className="micro-label">{titulo}</span>
            <ul>
              {lineas.map((linea) => (
                <li key={linea.clave}>
                  <span>{linea.texto}</span>
                  <small className="tnum">{fmtCorto(linea.fecha)}</small>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {botonBitacora && <QuietAction onClick={onAbrirBitacora}>Abrir bitácora del proyecto</QuietAction>}
      </ViewRegion>
  );

  // Lo que todavía no existe no ocupa una tarjeta: va junto, en una fila.
  const [escribiendoAlcance, setEscribiendoAlcance] = useState(false);
  const conAlcance = Boolean(proyecto.propuesta?.trim()) || escribiendoAlcance;
  const conEquipoAsignado = asignaciones.length > 0;
  const porAgregar = esLectura || vistaDelEquipo || esFrente(proyecto) ? [] : [
    !conAlcance && { texto: 'Alcance', alTocar: () => setEscribiendoAlcance(true) },
    !conEquipoAsignado && moduloActivo(data.ajustes, 'equipo') && { texto: 'Equipo', alTocar: () => onNavegar('roles') },
    proyecto.entregables.length === 0 && !faltaEntregamos && { texto: 'Entregables', alTocar: () => onNavegar('insumos-entregables') },
    !proyectoAprobado(proyecto) && { texto: 'Fecha de aprobación', alTocar: () => setEdicionDatos({ foco: 'f-aprobacion' }) },
  ].filter(Boolean);

  const datosFicha = (
    <DatosProyectoFicha data={data} proyecto={proyecto} esLectura={esLectura} mutate={mutate} onNavegar={onNavegar}
      edicion={edicionDatos} setEdicion={setEdicionDatos} />
  );

  return (
    <div className={`ficha ${finalizado ? 'tiene-aviso' : ''}`}>
      {finalizado && (
        <aside className="panel proyecto-finalizado-aviso" role="status">
          <span><span className="micro-label">Histórico protegido</span><strong>Proyecto finalizado: datos en solo lectura</strong><p>{conCierre ? 'Para volver a editarlo, reábrelo desde su acta de cierre.' : 'Para volver a editarlo, reábrelo.'}</p></span>
          {conCierre
            ? <button className="btn-cta" onClick={() => onNavegar('cierre')}>Revisar cierre y reabrir</button>
            : <button className="btn-cta" onClick={reabrir}>Reabrir proyecto</button>}
        </aside>
      )}
      {/* En el teléfono, el equipo abre en lo suyo antes que en la etapa (23 dic). */}
      {vistaDelEquipo && enTelefono && <TuParteProyecto data={data} proyecto={proyecto} />}
      {/* Lo primero del Resumen (22 dic): en qué etapa está, qué se entrega
          después y cuándo termina, en una sola región. Antes la etapa, el
          cliente y la fecha final iban en dos tarjetas seguidas. */}
      <section className="panel ficha-cabecera" style={{ '--p-color': colorPintado(proyecto.color) }} aria-label="Encabezado del proyecto">
        <div className="ficha-cabecera-alto">
          {soloLectura && !finalizado ? (
            <span className="ficha-identidad-btn"><IconoProyecto proyecto={proyecto} size="hero" /></span>
          ) : (
            <button className="ficha-identidad-btn" title={esLectura ? 'Reabre el proyecto para personalizarlo' : 'Personalizar icono y color del proyecto'}
              aria-label="Personalizar icono y color del proyecto" disabled={esLectura} onClick={() => setPersonalizando(true)}>
              <IconoProyecto proyecto={proyecto} size="hero" />
            </button>
          )}
          {(!esFrente(proyecto) || !proyecto.categoriaId) && <span className="ficha-cabecera-sub">{esFrente(proyecto) ? 'Trabajo interno' : (proyecto.cliente || 'Sin cliente')}</span>}
          <ChipCategoria proyecto={proyecto} data={data} />
          {enPausa && <span className="chip chip--warn" title="Pausar no cambia el estado del proyecto">En pausa</span>}
          <span className="ficha-cabecera-acciones">
            {/* Enlaces externos como acciones de primera clase del expediente.
                Solo los que existen (tanda de estética, 12 dic): dos botones
                apagados «Sin enlace» eran ruido; se pegan en Datos del proyecto. */}
            {(proyecto.driveUrl || proyecto.cronogramaUrl) && (
              <div className="ficha-cabecera-links">
                {proyecto.driveUrl && (
                  <button type="button" className="ficha-link" title="Abrir la carpeta de Drive" onClick={() => abrirEnlace(proyecto.driveUrl)}>
                    <IconAbrir aria-hidden="true" />
                    <span><strong>Drive</strong><small>Abrir carpeta</small></span>
                  </button>
                )}
                {proyecto.cronogramaUrl && (
                  <button type="button" className="ficha-link" title="Abrir el cronograma externo" onClick={() => abrirEnlace(proyecto.cronogramaUrl)}>
                    <IconAbrir aria-hidden="true" />
                    <span><strong>Cronograma</strong><small>Enlace externo</small></span>
                  </button>
                )}
              </div>
            )}
            {!esFrente(proyecto) && (
              <div className="ficha-ciclo-condicion">
                {finalizado ? (
                  <span className="chip chip--success">Finalizado, solo lectura</span>
                ) : soloLectura ? (
                  <span className="chip">{estadoCiclo.label}{enPausa ? ', en pausa' : ''}</span>
                ) : (
                  <span ref={estadoRef} className="ficha-ciclo-estado">
                    <DropdownMenu
                      button={{
                        label: `Estado: ${estadoCiclo.label}${enPausa ? ', en pausa' : ''}`,
                        variant: 'ghost',
                        size: 'sm',
                        tooltip: 'Estado del proyecto',
                      }}
                      menuWidth="var(--popover-menu-width)"
                      items={[
                        // Todos en orden, con el actual marcado: se ve dónde está y qué sigue.
                        ...ESTADOS_CICLO_PROYECTO.map((estado) => {
                          const actual = estado.id === estadoCiclo.id;
                          return {
                            label: `${estado.label}${actual ? ' (actual)' : deteccion.estado === estado.id ? ' (sugerido)' : ''}`,
                            icon: actual ? <IconActual aria-hidden="true" /> : <IconPendiente aria-hidden="true" />,
                            onClick: () => { if (!actual) cambiarEstadoCiclo(estado.id); },
                          };
                        }),
                        { type: 'divider' },
                        { label: enPausa ? 'Reanudar proyecto' : 'Pausar proyecto', icon: enPausa ? <IconReanudar aria-hidden="true" /> : <IconPausar aria-hidden="true" />, onClick: alternarPausa },
                      ]}
                    />
                  </span>
                )}
                {sugerido && (
                  <span className="ficha-sugerido">
                    <button type="button" onClick={aceptarSugerido} title={`El estado dice ${estadoCiclo.label} y el plan ya empezó`}><IconEnCurso aria-hidden="true" />Pasar a {estadoCicloProyecto(sugerido).label}</button>
                    <IconButton Icon={IconCerrar} label="Descartar la sugerencia" onClick={descartarSugerido} />
                  </span>
                )}
                {!vistaDelEquipo && (
                <span ref={etapaRef} className="ficha-ciclo-estado">
                  <DropdownMenu
                    button={{ label: esLectura ? 'Etapas' : 'Cambiar etapa', variant: 'ghost', size: 'sm' }}
                    menuWidth="var(--popover-menu-width)"
                    items={[
                      ...(esLectura ? [] : [
                        ...(proyecto.etapaEstudioRevisionPendiente
                          ? [{ label: `Confirmar ${ETAPA_ESTUDIO_LABEL[etapaActual]}`, icon: <IconActual aria-hidden="true" />, onClick: () => mutate(mut.confirmarEtapaImportada({ proyectoId: proyecto.id })) }]
                          : []),
                        // El recorrido completo: lo ya pasado, la actual y lo que falta.
                        ...ETAPAS_ESTUDIO.map((etapa, i) => ({
                          label: `${ETAPA_ESTUDIO_LABEL[etapa]}${i === indiceEtapa ? ' (actual)' : ''}`,
                          icon: i < indiceEtapa ? <IconHecha aria-hidden="true" /> : i === indiceEtapa ? <IconEnCurso aria-hidden="true" /> : <IconPendiente aria-hidden="true" />,
                          onClick: () => cambiarEtapa(etapa),
                        })),
                        { type: 'divider' },
                      ]),
                      { label: 'Ver el historial de etapas', icon: <IconHistorial aria-hidden="true" />, onClick: () => onNavegar('fase-estudio') },
                    ]}
                  />
                </span>
                )}
              </div>
            )}
          </span>
        </div>
        {!esFrente(proyecto) && (
          <div className="ficha-cabecera-datos">
            <Destacado etiqueta="Etapa" valor={ETAPA_ESTUDIO_LABEL[etapaActual]} className="ficha-dato-etapa">
              <small className="tnum">{indiceEtapa + 1} de {ETAPAS_ESTUDIO.length}{proyecto.etapaEstudioRevisionPendiente ? ', por confirmar' : ''}</small>
            <ol className="ficha-etapas" aria-label={`Etapa ${indiceEtapa + 1} de ${ETAPAS_ESTUDIO.length}: ${ETAPA_ESTUDIO_LABEL[etapaActual]}`}>
              {ETAPAS_ESTUDIO.map((etapa, indice) => (
                <li key={etapa} title={ETAPA_ESTUDIO_LABEL[etapa]}
                  data-activo={indice === indiceEtapa || undefined}
                  data-recorrido={indice < indiceEtapa || undefined} />
              ))}
            </ol>
            </Destacado>
            <FechasDeCabecera data={data} proyecto={proyecto} ensayo={ensayado} hoy={hoy} finalizado={finalizado} esLectura={esLectura} delEquipo={vistaDelEquipo}
              avance={avance} union={finConEntrega} alMoverFinal={moverFechaFinal} mutate={mutate} onNavegar={onNavegar} />
          </div>
        )}
        {/* Dentro de la cabecera: al cambiar de proyecto no empuja lo demás. */}
        {faltaEntregamos && (
          <div className="ficha-aviso-entregamos" role="status">
            <span><strong>Falta definir lo que entregamos</strong><p>{faltaEntregamos}</p></span>
            <button type="button" className="btn-ghost" onClick={() => onNavegar('insumos-entregables')}>Ir a lo que entregamos</button>
          </div>
        )}
        {estadoPropuesto && (
          <ConfirmActionDialog
            title={`Pasar a ${estadoCicloProyecto(estadoPropuesto).label}`}
            subtitle="Cambia el estado del proyecto"
            confirmLabel={`Pasar a ${estadoCicloProyecto(estadoPropuesto).label}`}
            onClose={() => setEstadoPropuesto(null)}
            onConfirm={confirmarEstado}
            restoreFocusRef={focoEstadoRef}
            details={[
              { label: 'Estado actual', value: estadoCiclo.label },
              { label: 'Nuevo estado', value: estadoCicloProyecto(estadoPropuesto).label },
            ]}
            note={estadoPropuesto === 'finalizado' && !conCierre
              ? 'Los datos quedan en solo lectura. Se puede reabrir desde esta ficha.'
              : 'Puedes volver al estado anterior desde este mismo menú.'}
          >
            {estadoCicloProyecto(estadoPropuesto).description}
          </ConfirmActionDialog>
        )}
      </section>

      {/* El plan es la única lista de fechas y usa todo el ancho (25 dic). */}
      {/* Vistas por rol (16 dic, E3): el equipo abre en lo suyo. */}
      {vistaDelEquipo && !enTelefono && <TuParteProyecto data={data} proyecto={proyecto} />}
      {!vistaDelEquipo && !esLectura && <LeccionesDeOtros data={data} proyecto={proyecto} mutate={mutate} />}
      {!esFrente(proyecto) && <CampoProyecto key={proyecto.id} data={data} proyecto={proyecto} mutate={mutate} soloLectura={finalizado || (soloLectura && !vistaDelEquipo)} />}
      {esFrente(proyecto) && <IniciativasFrente data={data} proyecto={proyecto} onNavegar={onNavegar} enPausa={enPausa} onAlternarPausa={esLectura || finalizado ? null : alternarPausa} />}
      {!esFrente(proyecto) && <PlanEnFicha key={`plan-${proyecto.id}`} data={data} proyecto={proyecto} mutate={mutate} esLectura={esLectura || vistaDelEquipo} delEquipo={vistaDelEquipo} onNavegar={onNavegar} alEnsayar={setEnsayado} />}

      <div className="ficha-columnas">
        <div className="ficha-col-main">
          {/* La última fila se reparte: el alcance que se pactó y lo que se
              viene conversando del proyecto, lado a lado. Un frente interno
              no tiene alcance pactado con nadie. */}
          {/* Hacia el equipo, el alcance solo si está escrito; «Lo conversado»
              es lectura de coordinación (vistas por rol, 16 dic, E3). */}
          {!esFrente(proyecto) && !vistaDelEquipo && (conAlcance || !sinConversar) && (
            <div className="ficha-fila-final" data-apilada={(!conAlcance || sinConversar) || undefined}>
              {conAlcance && <PropuestaTecnicaFicha key={proyecto.id} data={data} proyecto={proyecto} esLectura={esLectura} mutate={mutate} abierta={escribiendoAlcance} onCerrar={() => setEscribiendoAlcance(false)} />}
              {!sinConversar && regionConversado}
            </div>
          )}
          {porAgregar.length > 0 && (
            <section className="ficha-agregar" aria-label="Agregar al proyecto">
              {porAgregar.map(({ texto, alTocar }) => <Hueco key={texto} Icon={IconAgregar} onClick={alTocar}>{texto}</Hueco>)}
            </section>
          )}
          {!esFrente(proyecto) && vistaDelEquipo && proyecto.propuesta?.trim() && (
            <PropuestaTecnicaFicha proyecto={proyecto} esLectura mutate={mutate} />
          )}

          {!esFrente(proyecto) && !vistaDelEquipo && datosFicha}
          {/* Revisión estética 16 dic, punto 8: Equipo y funciones va bajo
              los datos; en la columna lateral dejaba un hueco grande aquí. */}
          {vistaDelEquipo && !esFrente(proyecto) && <EquipoDelProyecto data={data} proyecto={proyecto} />}
          {moduloActivo(data.ajustes, 'equipo') && !esFrente(proyecto) && !vistaDelEquipo && (conEquipoAsignado || esLectura) && <ViewRegion
            // Un proyecto recién creado decía «0 personas asignadas», una barra
            // toda gris y las siete funciones en fila: tres veces lo mismo.
            title="Equipo"
            className="ficha-resumen-card"
          >
            {/* Quiénes son, con su avatar y su nombre (18 dic). */}
            {personas > 0 && (
              <ul className="ficha-equipo-personas" aria-label="Personas asignadas">
                {[...new Set(asignaciones.map((item) => item.responsableId))]
                  .map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean)
                  .map((persona) => (
                    <li key={persona.id}><Avatar resp={persona} title={persona.nombre} /><span>{persona.nombre}</span></li>
                  ))}
              </ul>
            )}
            {funcionesCubiertas.size === 0 ? (
              <p className="ficha-resumen-alerta"><IconAlerta aria-hidden="true" /><span>Falta asignar quién coordina y quién ejecuta</span></p>
            ) : funcionesPendientes.length > 0 ? (
              <p className="ficha-resumen-alerta">
                <IconAlerta aria-hidden="true" />
                <span>Sin responsable: {funcionesPendientes.map((funcion) => RESPONSABILIDAD_LABEL[funcion]).join(', ')}</span>
              </p>
            ) : null}
            {!esLectura && <QuietAction onClick={() => onNavegar?.('roles')}>Abrir funciones</QuietAction>}
          </ViewRegion>}
        </div>

        <aside className="ficha-resumenes" aria-label="Resumen del proyecto">
          {esFrente(proyecto) && regionConversado}
          {esFrente(proyecto) && datosFicha}
          {moduloActivo(data.ajustes, 'presupuesto') && !esFrente(proyecto) && <PropuestaEconomicaFicha data={data} proyecto={proyecto} onNavegar={onNavegar} />}
          {/* Con todo pendiente y sin insumos, repetía la cuenta del Plan. */}
          {(esFrente(proyecto) ? proyecto.entregables.length > 0
            : proyecto.entregables.length > 0 && (insumosPendientes > 0 || entregablesPor.pendiente !== proyecto.entregables.length)) && <ViewRegion
            title={proyecto.entregables.length === 0 ? `Sin ${palabraProducto}s todavía` : `${proyecto.entregables.length} ${proyecto.entregables.length === 1 ? palabraProducto : `${palabraProducto}s`}`}
            meta={insumosPendientes > 0
              ? <span className="tnum">{`${insumosPendientes} ${insumosPendientes === 1 ? 'insumo pendiente' : 'insumos pendientes'}`}</span>
              : null}
            className="ficha-resumen-card"
          >
            {proyecto.entregables.length === 0 ? (
              <p className="ficha-resumen-alerta">{vistaDelEquipo ? 'Aparecerán aquí cuando se registren.' : 'Registra el primero para seguir su avance.'}</p>
            ) : (
              <>
                {(entregablesPor.entregado ?? 0) > 0 && <div className="ficha-resumen-medidor">
                  <span className="micro-label">{vistaDelEquipo ? 'Productos' : 'Entregables'}</span>
                  <PillApilada
                    size="compact"
                    titulo="Entregados frente a pendientes"
                    partes={[
                      { nombre: 'Entregados', valor: entregablesPor.entregado ?? 0, color: 'var(--success)' },
                      { nombre: 'Por entregar', valor: proyecto.entregables.length - (entregablesPor.entregado ?? 0), color: 'var(--dato-resto)' },
                    ]}
                  />
                </div>}
                {/* Todos pendientes: «6 pendientes» bajo «6 entregables» repite la cifra. */}
                {entregablesPor.pendiente !== proyecto.entregables.length && <div className="ficha-entregables-chips">
                  {ESTADO_ENTREGABLE.map((estado) => entregablesPor[estado] > 0 && (
                    <MarcaEstado key={estado} tono={TONO_ENTREGABLE[estado]} className="tnum">
                      {entregablesPor[estado]} {pluralEstado(ESTADO_ENTREGABLE_LABEL[estado]?.toLocaleLowerCase('es') ?? '', entregablesPor[estado])}
                    </MarcaEstado>
                  ))}
                </div>}
                {/* El próximo ya va arriba, con su fecha y su plazo. */}
                {!siguienteEntregable && <p>Todos los {palabraProducto}s se entregaron.</p>}
              </>
            )}
            {!finalizado && <QuietAction onClick={() => onNavegar?.('insumos-entregables')}>{vistaDelEquipo ? 'Ver los productos' : 'Abrir Entregables'}</QuietAction>}
          </ViewRegion>}
        </aside>
      </div>

      {personalizando && !esLectura && <Personalizar proyecto={proyecto} onCambiar={(cambio) => mutate(mut.actualizarFichaProyecto(proyecto.id, cambio))} onCerrar={() => setPersonalizando(false)} />}
    </div>
  );
}

/* ---------- Equipo y roles ---------- */
function EquipoRoles({ data, proyecto, mutate }) {
  return <div className="equipo-roles"><AsignacionesProyecto data={data} proyecto={proyecto} mutate={mutate} /></div>;
}

// Un botón apagado sin motivo confunde: junto a las acciones del diálogo se
// dice qué falta. Sin faltantes ocupa el hueco que empuja los botones.
// Fijar un proyecto (U23): sale primero en el selector de proyectos y en ⌘K.
function BotonFijarProyecto({ proyecto, fijado, onAlternar }) {
  return (
    <button type="button" className={`btn-ghost proy-fijar ${fijado ? 'is-fijado' : ''}`.trim()} aria-pressed={fijado}
      onClick={onAlternar}
      title={fijado ? `Quitar ${proyecto.nombre} de los fijados` : `Fijar ${proyecto.nombre}: sale primero al cambiar de proyecto y en ⌘K`}>
      <IconFijar aria-hidden="true" /> <span className="proy-fijar-texto">{fijado ? 'Fijado' : 'Fijar'}</span>
    </button>
  );
}

// Ayuda de un campo de fecha (U16): el rango en que debe caer.
const rangoTexto = (prefijo, contenedor, sinRango) => (contenedor?.inicio && contenedor?.fin
  ? `${prefijo}: del ${fmtCorto(contenedor.inicio)} al ${fmtCorto(contenedor.fin)}`
  : sinRango);


/* ---------- Plan de trabajo ---------- */
// Una actividad sin entregables no necesita una franja entera que lo diga: la
// fila ofrece una acción discreta para vincular uno.
function VincularEntregableMini({ nombre, onAbrir }) {
  return (
    <button type="button" className="acts-vincular-mini" onClick={() => onAbrir?.()}
      aria-label={`Vincular un entregable a ${nombre}`} title="Sin entregable: vincular uno">
      <IconEntregable aria-hidden="true" />
    </button>
  );
}

// Mismo ancho que el botón de arriba cuando la fila ya tiene entregable: el
// responsable y el esfuerzo quedan en la misma columna en todas las filas
// (17 dic; a 1920 saltaban 40 px de una fila a otra).
function HuecoVincular() {
  return <span className="acts-vincular-hueco" aria-hidden="true" />;
}

// El detalle, a un lado o en una hoja.
const EnHoja = ({ hoja, children, ...resto }) => (hoja ? <HojaDetalle {...resto}>{children}</HojaDetalle> : children);

const CAMPOS_DE_FECHA = ['inicio', 'fin', 'fecha', 'dias'];

function PlanTrabajo({ data: guardada, proyecto: proyectoGuardado, mutate, actividadSolicitada = null, onActividadAtendida, cambioSolicitado = null, onCambioAtendido, setFormMacro, setFormMicro, setFormEtapa, onAbrirEntregables, onAbrirCronograma, conExcel = false, onEliminar }) {
  const [verGlosario, setVerGlosario] = useState(false);
  // El esfuerzo por persona es del módulo de equipo (Ajustes › Módulos).
  const conEquipo = moduloActivo(guardada.ajustes, 'equipo');
  // Sin sitio a un lado, el detalle es una hoja que sube desde abajo.
  const enHoja = useConsultaMedios('(max-width: 1100px)');
  const [inspeccionPedida, setInspeccion] = useState(null);
  const { mostrado: inspeccion, saliendo: detalleSaliendo, terminar: quitarDetalle } = useSalida(inspeccionPedida, { anima: enHoja });
  // Cambiar una fecha se explica en una nota antes de guardarse: mientras
  // tanto el plan se ve como va a quedar, con lo que se mueve con ella.
  const toast = useToast();
  const cambio = useCambioPropuesto({ data: guardada, hoy: hoyISO(), toast, donde: `plan:${proyectoGuardado.id}` });
  const data = cambio.dibujo;
  const proyecto = data === guardada ? proyectoGuardado : data.proyectos.find((p) => p.id === proyectoGuardado.id) ?? proyectoGuardado;
  const reunion = useReunionAbierta();
  const proponer = (que) => { setInspeccion(null); cambio.proponer(que); };
  useEffect(() => {
    if (!cambioSolicitado) return;
    proponer(cambioSolicitado);
    onCambioAtendido?.();
  }, [cambioSolicitado]); // eslint-disable-line react-hooks/exhaustive-deps
  // La hoja no tapa la fila tocada: si es de las últimas, se abre sitio debajo.
  const [aire, setAire] = useState(0);
  const filaDe = (clave) => document.querySelector(`[data-fila-id="${CSS.escape(clave.slice(clave.indexOf(':') + 1))}"]`);
  const porDestapar = useRef(null);
  // Sin transición: con "Reducir movimiento" todo lleva una mínima, y el aire
  // recién puesto todavía mide cero cuando se vuelve a medir.
  const aireRef = useRef(null);
  const dejarALaVista = (fila, borde) => {
    const falta = loQueFalta(fila, borde);
    if (falta > 0) { porDestapar.current = { fila, borde, vueltas: 0 }; setAire((a) => a + falta); } else destapar(fila, borde);
  };
  useLayoutEffect(() => {
    if (!porDestapar.current) return;
    const { fila, borde, vueltas } = porDestapar.current;
    // Si a la lista le sobraba sitio, ese hueco se come parte del aire: se completa
    // de una vez. Con tope: sin él, si el aire no llega a medirse, la sección se cae.
    const falta = loQueFalta(fila, borde);
    if (falta > 1 && vueltas < 5) {
      porDestapar.current.vueltas += 1;
      setAire((a) => a + falta + loQueSobra(aireRef.current));
      return;
    }
    porDestapar.current = null;
    destapar(fila, borde);
  }, [aire]);
  useEffect(() => { if (!inspeccion && !cambio.hay) setAire(0); }, [inspeccion, cambio.hay]);
  // Quien abrió el detalle recibe el foco al cerrarlo.
  const disparadorInspeccionRef = useRef(null);
  // Reordenamiento por arrastre entre pares del mismo tipo: fases entre sí,
  // macros en cualquier fase y micros en cualquier macro. Soltar sobre otra
  // actividad la deja antes o después de ella, según la mitad bajo el mouse;
  // sobre el contenedor (fase o macro), al final de él.
  const [arrastre, setArrastre] = useState(null); // { tipo, id, parentId }
  const [sobre, setSobre] = useState(null); // { tipo, id, parentId, posicion }
  // Colapso por fase y por macro: reduce el ruido visual y facilita el arrastre.
  // Duplicar pide confirmación: el botón queda junto a Editar y un clic
  // accidental sumaba una fila al plan sin aviso previo.
  const [porDuplicar, setPorDuplicar] = useState(null); // { kind, actividad, disparador }
  // El Excel se carga aquí mismo y el plan nuevo queda a la vista. Desde el
  // Resumen se llega con `?importar=1`.
  const [importando, setImportando] = useState(false);
  const onImportarExcel = conExcel ? () => setImportando(true) : undefined;
  useEffect(() => {
    if (!conExcel || !window.location.hash.includes('importar=1')) return;
    setImportando(true);
    const limpio = window.location.hash.replace(/[?&]importar=1\b/, '').replace(/\?$/, '');
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${limpio}`);
  }, [conExcel]);
  const aplicarExcel = ({ next, count, mode }) => {
    mutate(() => next);
    setImportando(false);
    setInspeccion(null);
    const importId = next.proyectos.find((p) => p.id === proyecto.id)?.cronogramaFuenteActual;
    avisarConDeshacer({
      toast, uniqueID: 'plan-del-excel', nombre: 'el plan del Excel',
      mensaje: mode === 'create' ? { titulo: 'Plan creado', detalle: `${count} macros y micros del Excel` } : { titulo: 'Plan actualizado', detalle: 'Con los cambios del Excel' },
      deshacer: () => mutate((actual) => {
        try { return revertirImportacionCronograma(actual, { projectId: proyecto.id, importId }); } catch { return actual; }
      }),
    });
  };
  const macros = macrosDe(data, proyecto.id);
  const micros = microsDe(data, proyecto.id);
  // Lo terminado abre en una línea; lo contraído a mano se recuerda en el aparato.
  const [plegado, setPlegado] = useState(() => ({ proyectoId: proyecto.id, ids: plegadoAlAbrir(proyecto.id, macrosTerminadas(macros, micros)) }));
  if (plegado.proyectoId !== proyecto.id) setPlegado({ proyectoId: proyecto.id, ids: plegadoAlAbrir(proyecto.id, macrosTerminadas(macros, micros)) });
  const colapsadas = plegado.ids;
  const setColapsadas = (cambiar) => setPlegado((previo) => ({ ...previo, ids: cambiar(previo.ids) }));
  const plegarAMano = (ids) => { setColapsadas(() => ids); recordarPlegado(proyecto.id, ids, macrosTerminadas(macros, micros)); };
  const microsSinMacro = micros.filter((mi) => !mi.macroId || !macros.some((m) => m.id === mi.macroId));
  const macrosSinFase = macros.filter((m) => !proyecto.etapas.some((e) => e.id === m.etapaId));
  // Encabezado: cuánto va hecho, qué termina hasta el viernes (tocarlo deja solo
  // eso en la lista) y qué se entrega ahora.
  const cifras = cifrasDelPlan(proyecto, macros, micros, hoyISO());
  const [hastaViernes, setHastaViernes] = useState(false);
  const filtrando = hastaViernes && cifras.ids.size > 0;
  const microALaVista = (mi) => !filtrando || cifras.ids.has(mi.id);
  const macroALaVista = (m) => !filtrando || cifras.ids.has(m.id) || micros.some((mi) => mi.macroId === m.id && cifras.ids.has(mi.id));
  const ventana = useLineaDelPlan(data, proyecto);
  // Las macros sin fase van en un grupo propio, al final. En un plan que todavía
  // no usa fases es el único grupo (dueño, 23 dic 2026: la fase se agrega después).
  const grupos = [...proyecto.etapas, ...(macrosSinFase.length ? [{ id: null }] : [])];
  const macrosDeFase = (e) => (e.id ? macros.filter((m) => m.etapaId === e.id) : macrosSinFase);
  // Lo recién creado (fase, macro o micro) llega con una marca y queda a la vista.
  const recientes = useRecienAgregados([...proyecto.etapas.map((e) => e.id), ...macros.map((m) => m.id), ...micros.map((mi) => mi.id)]);
  // Frente interno: el plan son iniciativas (macros) sin fases obligatorias.
  const frente = esFrente(proyecto);
  const nuevaIniciativa = () => setFormMacro({
    proyectoId: proyecto.id, etapaId: null, nombre: '', inicio: hoyISO(), fin: addDays(hoyISO(), 13),
    responsableIds: [], esfuerzoPorResponsable: reconciliarEsfuerzoPersona([]), predecesoraClave: null, editor: 'plan',
  });
  const nuevaFase = () => setFormEtapa({
    id: null, proyectoId: proyecto.id, nombre: '', ...fechasParaNuevaFase(proyecto.etapas ?? [], hoyISO(), proyecto.deadline, feriadosSet(data)), editor: 'plan',
  });
  const nuevaMacroEn = (e) => setFormMacro({ proyectoId: proyecto.id, etapaId: e?.id ?? null, nombre: '', ...(e?.id ? fechasParaNuevaMacro(e, macrosDeFase(e), feriadosSet(data)) ?? { inicio: e.inicio, fin: e.fin } : fechasSinFase()), ...quienDeEntrada(data, proyecto.id), predecesoraClave: null, editor: 'plan' });
  // Sin fase: después de la última macro o, si no hay, desde el próximo día hábil.
  const fechasSinFase = () => {
    const feriados = feriadosSet(data);
    const ultimo = macros.map((m) => m.fin).filter(Boolean).sort().at(-1);
    const inicio = primerHabil(ultimo && ultimo >= hoyISO() ? addDays(ultimo, 1) : hoyISO(), feriados);
    return { inicio, fin: sumarHabiles(inicio, 4, feriados) };
  };
  // "Agregar" propone la fase y la macro que corren hoy; el formulario deja cambiarlas.
  const deAhora = (lista) => lista.find((x) => x.estado !== 'hecha' && x.inicio <= hoyISO() && x.fin >= hoyISO()) ?? lista.findLast((x) => x.estado !== 'hecha') ?? lista.at(-1);
  const faseDeAhora = deAhora(proyecto.etapas);
  const macroDeAhora = deAhora(macros);
  const nuevaMicroEn = (m) => setFormMicro({
    ...microEnMacro(m, { nombre: '', fecha: fechaParaNuevaMicro(m, micros.filter((mi) => mi.macroId === m.id), hoyISO(), feriadosSet(data)) ?? m.inicio, dias: 1, responsableIds: responsablesDeActividad(m) }),
    macroId: m.id, predecesoraClave: null, editor: 'plan',
  });
  // Acciones en lote (U8, decisión del dueño 2026-09-26): «Seleccionar» muestra
  // una casilla por fila; Mayús + clic marca un tramo (y, fuera del modo, lo
  // abre). En el modo, un clic en la fila marca en vez de abrir el detalle.
  const [seleccionando, setSeleccionando] = useState(false);
  const [lote, setLote] = useState(() => new Set());
  const anclaLoteRef = useRef(null);
  const claveLote = (kind, id) => `${kind}:${id}`;
  const itemsLote = [...lote].map((clave) => {
    const [kind, id] = clave.split(':');
    return { kind, id };
  }).filter(({ kind, id }) => (kind === 'macro' ? macros : micros).some((item) => item.id === id));
  const terminarSeleccion = () => { setSeleccionando(false); setLote(new Set()); anclaLoteRef.current = null; };
  useEffect(() => { setSeleccionando(false); setLote(new Set()); anclaLoteRef.current = null; }, [proyecto.id]);
  useEffect(() => {
    if (!seleccionando) return undefined;
    const alTeclear = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.target.closest?.('input, select, textarea, dialog, [role="dialog"]')) return;
      terminarSeleccion();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [seleccionando]); // eslint-disable-line react-hooks/exhaustive-deps
  const alternarLote = (kind, actividad, extender) => {
    const clave = claveLote(kind, actividad.id);
    const ancla = anclaLoteRef.current;
    setLote((previa) => {
      const siguiente = new Set(previa);
      if (extender && ancla) {
        const orden = [...document.querySelectorAll('.acts [data-lote-clave]')].map((el) => el.dataset.loteClave);
        const a = orden.indexOf(ancla);
        const b = orden.indexOf(clave);
        if (a >= 0 && b >= 0) {
          for (const k of orden.slice(Math.min(a, b), Math.max(a, b) + 1)) siguiente.add(k);
          return siguiente;
        }
      }
      if (siguiente.has(clave)) siguiente.delete(clave); else siguiente.add(clave);
      return siguiente;
    });
    anclaLoteRef.current = clave;
  };

  const estaColapsada = (id) => !filtrando && colapsadas.has(id);
  const alternarColapso = (id) => {
    const next = new Set(colapsadas);
    if (next.has(id)) next.delete(id); else next.add(id);
    plegarAMano(next);
  };
  const quienesHicieron = (m) => [...new Set([...responsablesDeActividad(m), ...micros.filter((mi) => mi.macroId === m.id).flatMap(responsablesDeActividad)])];
  const puedeCerrarse = (m) => {
    const suyas = micros.filter((mi) => mi.macroId === m.id && !mi.noAplica);
    return m.estado !== 'hecha' && suyas.length > 0 && suyas.every((mi) => mi.estado === 'hecha') && quienesHicieron(m).length > 0
      && !bloqueoFinalizacionActividad(data, 'macro', m.id).bloqueada && !pideConfirmarInicio(data, m);
  };
  const cerrarMacro = (m) => realizacion.confirmar({
    kind: 'macro', id: m.id, ejecutor: 'pulso', responsableIds: responsablesDeActividad(m).length ? responsablesDeActividad(m) : quienesHicieron(m), confirmadoEn: new Date().toISOString(),
  });
  // Al cerrarse, la macro se recoge en su línea; si se deshace o se reabre,
  // vuelve a abrirse.
  const macrosHechas = macrosTerminadas(macros, micros).join();
  const hechasAntes = useRef(null);
  useEffect(() => {
    const ahora = new Set(macrosHechas.split(',').filter(Boolean));
    const antes = hechasAntes.current;
    hechasAntes.current = { proyectoId: proyecto.id, ids: ahora };
    if (!antes || antes.proyectoId !== proyecto.id) return undefined;
    const cerradas = [...ahora].filter((id) => !antes.ids.has(id));
    const abiertas = [...antes.ids].filter((id) => !ahora.has(id));
    if (!cerradas.length && !abiertas.length) return undefined;
    // Primero se ve el visto; después se recoge.
    const reloj = window.setTimeout(() => setColapsadas((prev) => {
      const next = new Set(prev);
      cerradas.forEach((id) => next.add(id));
      abiertas.forEach((id) => next.delete(id));
      return next;
    }), cerradas.length ? 650 : 0);
    return () => window.clearTimeout(reloj);
  }, [macrosHechas, proyecto.id]);
  const todoColapsado = proyecto.etapas.length > 0 && proyecto.etapas.every((e) => colapsadas.has(e.id));
  const alternarTodo = () => plegarAMano((todoColapsado ? new Set() : new Set([...colapsadas, ...proyecto.etapas.map((e) => e.id)])));
  const propsColapso = (id, etiqueta) => ({
    type: 'button',
    className: `acts-colapso ${estaColapsada(id) ? '' : 'is-abierta'}`,
    'aria-expanded': !estaColapsada(id),
    'aria-label': `${estaColapsada(id) ? 'Expandir' : 'Contraer'} ${etiqueta}`,
    title: estaColapsada(id) ? 'Expandir' : 'Contraer',
    onClick: () => alternarColapso(id),
  });

  const ordenActual = (tipo, parentId) => {
    if (tipo === 'etapa') return proyecto.etapas.map((e) => e.id);
    if (tipo === 'macro') return macros.filter((m) => m.etapaId === parentId).map((m) => m.id);
    return micros.filter((mi) => mi.macroId === parentId).map((mi) => mi.id);
  };
  const limpiarArrastre = () => { setArrastre(null); setSobre(null); };
  // Tras soltar, la actividad movida destella un instante en su nuevo lugar:
  // confirma dónde quedó sin retrasar nada (la mutación ya se aplicó).
  const [recienMovida, setRecienMovida] = useState(null);
  useEffect(() => {
    if (!recienMovida) return undefined;
    const timer = window.setTimeout(() => setRecienMovida(null), 900);
    return () => window.clearTimeout(timer);
  }, [recienMovida]);
  const iniciarArrastre = (event, tipo, id, parentId) => {
    event.dataTransfer.effectAllowed = 'move';
    // Firefox exige un payload para iniciar el arrastre.
    try { event.dataTransfer.setData('text/plain', id); } catch { /* noop */ }
    // Lo que viaja bajo el mouse es la fila entera, tomada del punto donde se
    // agarró: se ve qué se mueve y queda alineada con el cursor. Sin esto el
    // navegador arrastraba solo el ícono ⠿.
    const fila = event.currentTarget.closest('.acts-fila, .acts-etapa-head');
    if (fila && event.dataTransfer.setDragImage) {
      const caja = fila.getBoundingClientRect();
      event.dataTransfer.setDragImage(fila, event.clientX - caja.left, event.clientY - caja.top);
    }
    setArrastre({ tipo, id, parentId });
  };
  const macroHaciaFase = (tipo) => arrastre?.tipo === 'macro' && tipo === 'etapa';
  const microHaciaMacro = (tipo) => arrastre?.tipo === 'micro' && tipo === 'macro';
  const permiteSoltar = (tipo, parentId) => Boolean(arrastre) && (
    macroHaciaFase(tipo) || microHaciaMacro(tipo)
    || (arrastre.tipo === tipo && (arrastre.parentId === parentId || (tipo !== 'etapa' && parentId !== null)))
  );
  const arrastrarSobre = (event, tipo, id, parentId) => {
    if (!permiteSoltar(tipo, parentId)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    // Antes o después según la mitad de la fila (su primera línea, no el
    // bloque con sus micros) en que está el mouse.
    const fila = event.currentTarget.firstElementChild ?? event.currentTarget;
    const cabecera = fila.getBoundingClientRect();
    let destino = { tipo, id, parentId, posicion: mitadDeFila(event.clientY, cabecera) };
    // Sobre un contenedor pero por debajo de su encabezado (entre dos micros
    // de la macro, o entre dos macros de la fase): cuenta la fila hija más
    // cercana. Si no, el pequeño espacio entre filas la mandaba al final.
    if (arrastre.tipo !== tipo && event.clientY > cabecera.bottom) {
      const hijos = [...event.currentTarget.querySelectorAll(`[data-zona-tipo="${arrastre.tipo}"][data-zona-padre="${id}"]`)];
      const cercano = hijos
        .map((hijo) => {
          const caja = (hijo.firstElementChild ?? hijo).getBoundingClientRect();
          const distancia = event.clientY < caja.top ? caja.top - event.clientY : event.clientY > caja.bottom ? event.clientY - caja.bottom : 0;
          return { hijo, caja, distancia };
        })
        .sort((a, b) => a.distancia - b.distancia)[0];
      if (cercano) {
        destino = {
          tipo: arrastre.tipo, id: cercano.hijo.dataset.zonaId, parentId: id,
          posicion: mitadDeFila(event.clientY, cercano.caja),
        };
      }
    }
    if (sobre?.id !== destino.id || sobre?.tipo !== destino.tipo || sobre?.posicion !== destino.posicion) setSobre(destino);
  };
  // Cada arrastre se puede deshacer desde el aviso: vuelve al orden exacto si
  // nada cambió después; si no, hace el movimiento inverso.
  const moverConDeshacer = (cambio, inverso, movidaId, mensaje = null) => {
    const deshacible = cambioDeshacible(cambio, { siCambioDespues: inverso });
    mutate(deshacible.aplicar);
    setRecienMovida(movidaId);
    const nombre = [...proyecto.etapas, ...macros, ...micros].find((item) => item.id === movidaId)?.nombre ?? '';
    avisarConDeshacer({
      toast, nombre: nombre || null, uniqueID: 'plan-movida', mensaje: mensaje ?? `Se movió "${nombre}"`,
      deshacer: () => { mutate(deshacible.deshacer); setRecienMovida(movidaId); },
    });
  };
  // Las fases se muestran en el orden en que se crearon o se arrastraron. Si
  // ese orden no sigue sus fechas, se ofrece ordenarlas (y deshacerlo).
  const idsEtapas = proyecto.etapas.map((e) => e.id);
  const idsPorFecha = [...proyecto.etapas]
    .sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? '') || (a.fin ?? '').localeCompare(b.fin ?? ''))
    .map((e) => e.id);
  const fasesDesordenadas = idsEtapas.join() !== idsPorFecha.join();
  const ordenarFasesPorFecha = () => moverConDeshacer(
    mut.reordenarEtapas(proyecto.id, idsPorFecha),
    mut.reordenarEtapas(proyecto.id, idsEtapas),
    idsPorFecha.find((id, i) => id !== idsEtapas[i]),
    'Fases ordenadas por fecha de inicio',
  );
  // El lugar de origen: su contenedor y la fila que la seguía.
  const origenDe = (tipo, id, parentId) => ({ parentId, siguiente: antesDeCual(ordenActual(tipo, parentId), id, 'despues') });

  const soltar = (event, tipo, targetId, parentId) => {
    if (!permiteSoltar(tipo, parentId)) return;
    event.preventDefault();
    event.stopPropagation();
    // Si la línea marcaba una fila hija del contenedor (se soltó entre dos
    // filas), se suelta sobre esa fila: cae donde se vio la línea.
    if (sobre && sobre.tipo !== tipo && sobre.parentId === targetId) {
      tipo = sobre.tipo;
      targetId = sobre.id;
      parentId = sobre.parentId;
    }
    const dragId = arrastre.id;
    if (dragId === targetId) { limpiarArrastre(); return; }
    // La posición es la que marcó la línea mientras se arrastraba.
    const posicion = sobre?.tipo === tipo && sobre?.id === targetId ? sobre.posicion : 'antes';
    // Macro soltada en otra fase (sobre la fase o sobre una de sus macros).
    if (macroHaciaFase(tipo) || (arrastre.tipo === 'macro' && tipo === 'macro' && arrastre.parentId !== parentId)) {
      const etapaDestino = tipo === 'etapa' ? targetId : parentId;
      // Sobre la propia fase también vale: la lleva al final de ella.
      const origen = origenDe('macro', dragId, arrastre.parentId);
      moverConDeshacer(
        mut.moverMacroAFase(proyecto.id, dragId, etapaDestino, tipo === 'macro' ? antesDeCual(ordenActual('macro', parentId), targetId, posicion) : null),
        mut.moverMacroAFase(proyecto.id, dragId, origen.parentId, origen.siguiente),
        dragId,
      );
      limpiarArrastre();
      return;
    }
    // Micro soltada en otra macro (sobre la macro o sobre una de sus micros).
    if (microHaciaMacro(tipo) || (arrastre.tipo === 'micro' && tipo === 'micro' && arrastre.parentId !== parentId)) {
      const macroDestino = tipo === 'macro' ? targetId : parentId;
      // Sobre la propia macro también vale: la lleva al final de ella.
      const origen = origenDe('micro', dragId, arrastre.parentId);
      moverConDeshacer(
        mut.moverMicroAMacro(proyecto.id, dragId, macroDestino, tipo === 'micro' ? antesDeCual(ordenActual('micro', parentId), targetId, posicion) : null),
        mut.moverMicroAMacro(proyecto.id, dragId, origen.parentId, origen.siguiente),
        dragId,
      );
      limpiarArrastre();
      return;
    }
    const actual = ordenActual(tipo, parentId);
    if (!actual.includes(dragId) || !actual.includes(targetId)) { limpiarArrastre(); return; }
    const orden = reordenar(actual, dragId, targetId, posicion);
    if (orden.join() === actual.join()) { limpiarArrastre(); return; }
    const reordenarCon = (ids) => (tipo === 'etapa' ? mut.reordenarEtapas(proyecto.id, ids)
      : tipo === 'macro' ? mut.reordenarMacros(proyecto.id, parentId, ids)
        : mut.reordenarMicros(proyecto.id, parentId, ids));
    moverConDeshacer(reordenarCon(orden), reordenarCon(actual), dragId);
    limpiarArrastre();
  };
  // Con el teclado, ↑/↓ en el asa mueven la actividad un lugar entre sus pares
  // (el arrastre no es la única vía). El foco sigue al asa en su nuevo lugar.
  const moverConTeclado = (event, tipo, id, parentId) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const actual = ordenActual(tipo, parentId);
    const orden = [...actual];
    const desde = orden.indexOf(id);
    const hasta = desde + (event.key === 'ArrowUp' ? -1 : 1);
    if (desde < 0 || hasta < 0 || hasta >= orden.length) return;
    orden.splice(hasta, 0, orden.splice(desde, 1)[0]);
    const reordenarCon = (ids) => (tipo === 'etapa' ? mut.reordenarEtapas(proyecto.id, ids)
      : tipo === 'macro' ? mut.reordenarMacros(proyecto.id, parentId, ids)
        : mut.reordenarMicros(proyecto.id, parentId, ids));
    // Sin aviso (la flecha contraria ya lo revierte), pero ⌘Z también lo deshace.
    const deshacible = cambioDeshacible(reordenarCon(orden), { siCambioDespues: reordenarCon(actual) });
    mutate(deshacible.aplicar);
    recordarCambio({
      nombre: [...proyecto.etapas, ...macros, ...micros].find((item) => item.id === id)?.nombre ?? null,
      deshacer: () => { mutate(deshacible.deshacer); setRecienMovida(id); },
    });
    setRecienMovida(id);
    const etiqueta = event.currentTarget.getAttribute('aria-label');
    requestAnimationFrame(() => document.querySelector(`.acts-drag[aria-label="${CSS.escape(etiqueta)}"]`)?.focus());
  };
  const propsArrastre = (tipo, id, parentId, etiqueta) => ({
    className: 'acts-drag',
    role: 'button',
    tabIndex: 0,
    'aria-label': etiqueta,
    'aria-keyshortcuts': 'ArrowUp ArrowDown',
    title: `${{ macro: 'Arrástrala para cambiar su orden o llevarla a otra fase', micro: 'Arrástrala para cambiar su orden o llevarla a otra macro' }[tipo] ?? 'Arrástrala para cambiar el orden de las fases'}. Con el teclado, flechas arriba y abajo. ⌘Z deshace el último movimiento`,
    draggable: true,
    onDragStart: (event) => iniciarArrastre(event, tipo, id, parentId),
    onDragEnd: limpiarArrastre,
    onKeyDown: (event) => moverConTeclado(event, tipo, id, parentId),
    onClick: (event) => event.stopPropagation(),
  });
  const propsZona = (tipo, id, parentId) => ({
    onDragOver: (event) => arrastrarSobre(event, tipo, id, parentId),
    onDrop: (event) => soltar(event, tipo, id, parentId),
    'data-drop-activa': sobre?.tipo === tipo && sobre?.id === id ? '' : undefined,
    // «antes»/«despues»: la actividad arrastrada caerá antes o después de
    // esta, según la mitad bajo el mouse; «final»: al final
    // de este contenedor (fase que recibe una macro, macro que recibe una micro).
    'data-drop-modo': sobre?.tipo === tipo && sobre?.id === id && arrastre?.id !== id
      ? (arrastre?.tipo === tipo ? sobre.posicion : 'final') : undefined,
    'data-arrastrando': arrastre?.tipo === tipo && arrastre?.id === id ? '' : undefined,
    'data-zona-tipo': tipo,
    'data-zona-id': id,
    'data-zona-padre': parentId,
    'data-recien-movida': recienMovida === id ? '' : undefined,
    ...marcaRecien(recientes, id),
  });
  const resp = (id) => data.responsables.find((r) => r.id === id);
  const asignadosDe = (actividad) => responsablesDeActividad(actividad).map(resp).filter(Boolean);
  // `guardada`: cómo está hoy, si se abre con algo ya cambiado en la fila.
  const editarMacro = (m, guardada = m) => setFormMacro(alEditar(datosDeMacro(m, 'plan'), datosDeMacro(guardada, 'plan')));
  const editarMicro = (mi, guardada = mi) => setFormMicro(alEditar(datosDeMicro(mi, 'plan'), datosDeMicro(guardada, 'plan')));
  const editarEtapa = (etapa) => setFormEtapa(alEditar({
    id: etapa.id, proyectoId: proyecto.id, nombre: etapa.nombre, inicio: etapa.inicio, fin: etapa.fin, editor: 'plan',
  }));
  // Realizada, reabierta o cambio de estado: aviso con Deshacer (U6).
  const realizacion = accionesRealizacion({ toast, mutate, data });
  // Micros escritas en una línea, al final de su macro.
  const [escribiendoEn, setEscribiendoEn] = useState(null);
  const escribirEn = (macroId) => {
    setColapsadas((previas) => { const abiertas = new Set(previas); abiertas.delete(macroId); return abiertas; });
    setEscribiendoEn(macroId);
  };
  const microEnMacro = (m, { nombre, fecha, dias, responsableIds, espera }) => ({
    proyectoId: proyecto.id, nombre, fecha, dias, responsableIds,
    ...(espera ? { espera: { de: espera.de, que: nombre, desde: hoyISO(), hasta: espera.hasta } } : {}),
    ...(m.esfuerzoPorResponsable ? { esfuerzoPorResponsable: reconciliarEsfuerzoPersona(responsableIds, m.esfuerzoPorResponsable) } : {}),
  });
  // Pasa por la misma operación que la API y el chat. Devuelve si se agregó.
  const agregarMicroEscrita = (m, { nombre, fecha, dias, responsableIds, espera }) => {
    const pedido = { op: 'micro.crear', args: { macroId: m.id, nombre, fecha, dias, responsableIds, ...(espera ? { esperaDe: espera.de, esperaHasta: espera.hasta } : {}) } };
    const crear = (d) => aplicar(d, pedido, { canal: 'interfaz' });
    const ensayo = crear(data);
    if (!ensayo.ok) { toast({ body: nombre.length > 200 ? 'El nombre es muy largo: hasta 200 letras' : 'No se pudo agregar la micro', uniqueID: 'micro-escrita' }); return false; }
    aplicarConDeshacer({
      toast, mutate, colecciones: ['macros', 'micros', 'proyectos'], uniqueID: 'micro-escrita',
      cambio: (d) => { const r = crear(d); return r.ok ? r.datos : d; },
      mensaje: `"${nombre}" se agregó para el ${fmtCorto(fecha)}`,
    });
    return true;
  };
  // Edición en la fila (U9): F2, doble clic o el lápiz; guarda con Deshacer.
  const [editandoFila, setEditandoFila] = useState(null);
  // Plegar, ordenar o agregar: lo demás se desliza a su nuevo lugar.
  const clavePlan = [
    proyecto.etapas, macros, micros, proyecto.entregables,
  ].map((lista) => lista.map((x) => `${x.id}${x.etapaId ?? ''}${x.macroId ?? ''}${x.microId ?? ''}`).join()).concat(filtrando, seleccionando, editandoFila?.id, escribiendoEn).join('|');
  const enfocarFila = (id) => requestAnimationFrame(() => document.querySelector(`[data-fila-id="${id}"]`)?.focus());
  const empezarEdicion = (kind, actividad) => { setInspeccion(null); setEditandoFila({ kind, id: actividad.id }); };
  // `pedirMotivo`: quien pregunta el motivo si la fila se guarda desde "Cambios sin guardar".
  const guardarEnFila = (kind, actividad, borrador, { pedirMotivo = null } = {}) => {
    const patch = cambiosDeFila(kind, actividad, borrador);
    if (patch.responsableIds) {
      // El nuevo responsable hereda el esfuerzo que tenía la actividad.
      const previo = responsablesDeActividad(actividad)[0] ?? patch.responsableIds[0];
      patch.esfuerzoPorResponsable = { [patch.responsableIds[0]]: esfuerzoDeActividadPersona(actividad, previo) };
    }
    if (pedirMotivo) {
      // Desde "Cambios sin guardar" ya se va a otra parte: se guarda todo junto
      // y el motivo se pide ahí mismo.
      const deshacible = cambioDeshacible((kind === 'macro' ? mut.updMacro : mut.updMicro)(actividad.id, patch));
      if (!Object.keys(patch).length) return;
      mutate(deshacible.aplicar);
      if (CAMPOS_DE_FECHA.some((campo) => Object.hasOwn(patch, campo)) && pideMotivoCambio(proyecto, actividad, kind)) {
        pedirMotivo({ nombre: patch.nombre ?? actividad.nombre, alCancelar: () => mutate(deshacible.deshacer), alGuardar: (motivo) => mutate(mut.anotarMotivoUltimoCambio({ kind, id: actividad.id, motivo })) });
      }
      return;
    }
    setEditandoFila(null);
    enfocarFila(actividad.id);
    // Las fechas se explican antes de guardarse, como en el Cronograma; lo
    // demás se guarda ya.
    const fechas = Object.fromEntries(CAMPOS_DE_FECHA.filter((campo) => Object.hasOwn(patch, campo)).map((campo) => [campo, patch[campo]]));
    if (Object.keys(fechas).length) proponer({ kind, id: actividad.id, ahora: fechas });
    for (const campo of CAMPOS_DE_FECHA) delete patch[campo];
    if (!Object.keys(patch).length) return;
    const actualizar = kind === 'macro' ? mut.updMacro : mut.updMicro;
    const deshacible = cambioDeshacible(actualizar(actividad.id, patch), {
      siCambioDespues: actualizar(actividad.id, inversoDeFila(actividad, patch)),
    });
    mutate(deshacible.aplicar);
    avisarConDeshacer({
      toast, uniqueID: 'plan-edicion-fila', mensaje: `Se guardó "${patch.nombre ?? actividad.nombre}"`,
      deshacer: () => mutate(deshacible.deshacer),
    });
  };
  const presionLarga = usePresionLarga(({ kind, actividad }) => {
    setSeleccionando(true);
    alternarLote(kind, actividad, false);
  });
  const propsEdicion = (kind, actividad) => ({
    ...presionLarga({ kind, actividad }),
    'data-fila-id': actividad.id,
    'data-destacable': `${kind}:${actividad.id}`,
    'aria-keyshortcuts': 'F2',
    onDoubleClick: () => empezarEdicion(kind, actividad),
    onKeyDown: (event) => { if (event.key === 'F2') { event.preventDefault(); empezarEdicion(kind, actividad); } },
  });
  // Dónde vive la actividad editada en la fila: su fase o su macro.
  const contextoDeFila = (kind, actividad) => {
    if (kind === 'macro') {
      const fase = (proyecto.etapas ?? []).find((e) => e.id === actividad.etapaId);
      return fase?.inicio && fase?.fin ? { tipo: 'fase', nombre: fase.nombre, inicio: fase.inicio, fin: fase.fin } : null;
    }
    const macro = macros.find((m) => m.id === actividad.macroId);
    if (!macro?.inicio || !macro?.fin) return null;
    return {
      tipo: 'macro', nombre: macro.nombre, inicio: macro.inicio, fin: macro.fin,
      micros: micros.filter((mi) => mi.macroId === macro.id && mi.id !== actividad.id && mi.fecha).map((mi) => ({ fecha: mi.fecha, nombre: mi.nombre })),
    };
  };
  const infoOEdicion = (kind, actividad, boton) => (editandoFila?.id === actividad.id ? (
    <EdicionEnFila
      kind={kind}
      actividad={actividad}
      contexto={contextoDeFila(kind, actividad)}
      fechaFinal={proyecto.deadline ?? null}
      responsables={responsablesActivos(data)}
      predecesoras={opcionesPredecesoras(data, proyecto.id, claveActividadCronograma(kind, actividad.id))}
      sugerenciasEspera={sugerenciasDeQuien(data, proyecto.id)}
      onGuardar={(borrador, opciones) => guardarEnFila(kind, actividad, borrador, opciones)}
      onCancelar={() => { setEditandoFila(null); enfocarFila(actividad.id); }}
      onMasOpciones={(borrador) => { setEditandoFila(null); (kind === 'macro' ? editarMacro : editarMicro)({ ...actividad, ...cambiosDeFila(kind, actividad, borrador) }, actividad); }}
    />
  ) : (
    <>
      {boton}
      <span className="acts-acciones">
      <button type="button" className="icon-btn acts-editar" aria-label={`Editar ${kind === 'macro' ? 'la macro' : 'la micro'} ${actividad.nombre} en la fila`}
        title="Editar aquí (F2 o doble clic)" onClick={() => empezarEdicion(kind, actividad)}>
        <IconEditar aria-hidden="true" />
      </button>
      {(kind === 'micro' || !micros.some((mi) => mi.macroId === actividad.id)) && (
        <button type="button" className="icon-btn acts-rapida" aria-label={`Duplicar ${kind === 'macro' ? 'la macro' : 'la micro'} ${actividad.nombre}`}
          title="Duplicar: crea una copia pendiente justo debajo" onClick={(ev) => setPorDuplicar({ kind, actividad, disparador: ev.currentTarget })}>
          <IconDuplicar aria-hidden="true" />
        </button>
      )}
      <button type="button" className="icon-btn acts-rapida" aria-label={`Ver ${kind === 'macro' ? 'la macro' : 'la micro'} ${actividad.nombre} en el cronograma`}
        title="Ver en el cronograma" onClick={() => onAbrirCronograma?.(`${kind}:${actividad.id}`)}>
        <IconCronograma aria-hidden="true" />
      </button>
      {onEliminar && (
        <button type="button" className="icon-btn acts-rapida acts-eliminar" aria-label={`Eliminar ${kind === 'macro' ? 'la macro' : 'la micro'} ${actividad.nombre}`}
          title="Eliminar: pide confirmación" onClick={() => onEliminar(kind, actividad)}>
          <IconEliminar aria-hidden="true" />
        </button>
      )}
      </span>
    </>
  ));
  const casillaLote = (kind, actividad) => seleccionando && (
    <input type="checkbox" className="acts-lote-casilla"
      checked={lote.has(claveLote(kind, actividad.id))}
      aria-label={`Seleccionar ${kind === 'macro' ? 'la macro' : 'la micro'} ${actividad.nombre}`}
      title="Mayús + clic marca todo el tramo desde la última fila marcada"
      onChange={() => {}}
      onClick={(ev) => alternarLote(kind, actividad, ev.shiftKey)} />
  );
  const planRef = useRef(null);
  useRecorridoTeclado(planRef, {
    filas: ':is(.acts-etapa-head, .acts-fila, .acts-result):not([data-plegandose] *)',
    principales: ['button.acts-fila-info', '.acts-result-open', '.acts-colapso'],
    alternar: '.acts-colapso',
    conFlechas: '.acts-colapso',
    alPasar: inspeccion ? (fila, principal) => { if (principal.matches('.acts-fila-info')) principal.click(); } : null,
    teclas: seleccionando ? null : {
      ' ': (fila) => fila.querySelector('.activity-completion-trigger')?.click(),
      n: (fila) => fila.closest('.acts-macro')?.querySelector('.acts-mini')?.click(),
    },
  });
  const clicFila = (ev, kind, actividad) => {
    if (seleccionando || ev.shiftKey) {
      if (!seleccionando) setSeleccionando(true);
      alternarLote(kind, actividad, ev.shiftKey && seleccionando);
      return;
    }
    disparadorInspeccionRef.current = ev.currentTarget;
    setInspeccion({ kind, id: actividad.id });
  };
  // Mover pide el motivo antes de guardar, igual que al mover una sola.
  const [moverLote, setMoverLote] = useState(null); // { fecha, movidas }
  const aplicarEnLote = (pedido) => {
    const cambio = pedido.tipo === 'hecha' ? { ...pedido, ahora: new Date().toISOString() } : pedido;
    const resumen = resumenLote(data, itemsLote, cambio);
    if (!resumen.aplica) {
      toast({ body: resumen.texto, uniqueID: 'plan-lote', autoHideDuration: DURACION_AVISO });
      return;
    }
    if (cambio.tipo === 'mover' && !cambio.motivo) {
      setMoverLote({ fecha: cambio.fecha, movidas: movidasDelLote(data, itemsLote, cambio) });
      return;
    }
    aplicarConDeshacer({
      toast,
      mutate,
      cambio: aplicarLote(itemsLote, cambio),
      colecciones: ['proyectos', 'macros', 'micros'],
      mensaje: resumen.texto,
      uniqueID: 'plan-lote',
    });
    if (cambio.tipo === 'hecha') terminarSeleccion();
  };
  // Acción rápida de la fila (U20): duplicar sin abrir el diálogo, con aviso
  // y Deshacer; la copia queda debajo de la original y recibe el foco.
  const duplicar = (kind, actividad) => {
    const antes = new Set([...macros, ...micros].map((item) => item.id));
    const deshacible = aplicarConDeshacer({
      toast,
      mutate,
      cambio: mut.duplicarActividad(kind, actividad.id),
      mensaje: `Se creó "${actividad.nombre} (copia)"`,
      uniqueID: 'plan-duplicar',
    });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const nueva = [...document.querySelectorAll('[data-fila-id]')].find((fila) => !antes.has(fila.dataset.filaId) && fila.closest('.acts'));
      nueva?.focus({ preventScroll: false });
    }));
    return deshacible;
  };
  // ?actividad=macro:ID o micro:ID (paleta ⌘K, U1): abre su detalle, despliega
  // lo que la contiene y lleva la fila a la vista con el foco.
  useEffect(() => {
    if (!actividadSolicitada) return;
    const [kind, id] = actividadSolicitada.split(':');
    // Desde el Resumen de un proyecto sin plan: escribir la primera macro.
    if (id === 'nueva') { nuevaMacroEn(null); onActividadAtendida?.(); return; }
    const actividad = (kind === 'macro' ? macros : micros).find((item) => item.id === id);
    onActividadAtendida?.();
    if (!actividad || !['macro', 'micro'].includes(kind)) return;
    const macroPadre = kind === 'micro' ? macros.find((m) => m.id === actividad.macroId) : actividad;
    setColapsadas((previas) => {
      const siguientes = new Set(previas);
      siguientes.delete(macroPadre?.etapaId);
      if (kind === 'micro') siguientes.delete(macroPadre?.id);
      return siguientes;
    });
    setInspeccion({ kind, id });
    requestAnimationFrame(() => {
      const fila = document.querySelector(`[data-fila-id="${id}"]`);
      if (fila) senalar(fila, { nombre: actividad.nombre });
    });
  }, [actividadSolicitada]); // eslint-disable-line react-hooks/exhaustive-deps

  const esInspeccion = (kind, id) => (inspeccion?.kind === kind && inspeccion.id === id) || undefined;
  const itemInspeccion = inspeccion?.kind === 'etapa'
    ? proyecto.etapas.find((item) => item.id === inspeccion.id)
    : inspeccion?.kind === 'macro'
      ? macros.find((item) => item.id === inspeccion.id)
      : micros.find((item) => item.id === inspeccion?.id);
  const faseInspeccion = inspeccion?.kind === 'etapa'
    ? itemInspeccion
    : proyecto.etapas.find((item) => item.id === (itemInspeccion?.etapaId
      ?? macros.find((macro) => macro.id === itemInspeccion?.macroId)?.etapaId));
  const macroInspeccion = inspeccion?.kind === 'micro'
    ? macros.find((item) => item.id === itemInspeccion?.macroId)
    : null;
  // El detalle dice lo mismo que las marcas de la fila, en una frase.
  const rangoInspeccion = itemInspeccion && inspeccion?.kind === 'micro'
    ? rangoMicro(itemInspeccion)
    : itemInspeccion ? { inicio: itemInspeccion.inicio, fin: itemInspeccion.fin } : null;
  const hoyInspeccion = hoyISO();
  const diasVencida = inspeccion?.kind !== 'etapa' && itemInspeccion?.estado !== 'hecha'
    && rangoInspeccion?.fin && rangoInspeccion.fin < hoyInspeccion
    ? diffDays(rangoInspeccion.fin, hoyInspeccion) : 0;
  const avisoVencida = diasVencida && !esperaActiva(itemInspeccion)
    ? `Vencida hace ${diasVencida} ${diasVencida === 1 ? 'día' : 'días'}`
    : null;
  const fuera = (dentroDe) => Boolean(rangoInspeccion?.inicio && dentroDe?.inicio && dentroDe?.fin
    && (rangoInspeccion.inicio < dentroDe.inicio || rangoInspeccion.fin > dentroDe.fin));
  const avisoFueraDeMacro = inspeccion?.kind === 'micro' && fuera(macroInspeccion)
    ? `Sus días quedan fuera de la macro, que va del ${fmtCorto(macroInspeccion.inicio)} al ${fmtCorto(macroInspeccion.fin)}`
    : null;
  // Lo interno puede adelantarse o salirse de su fase sin aviso (dueño, 1 oct).
  const avisoFueraDeFase = inspeccion?.kind === 'macro' && fuera(faseInspeccion)
    && !esInternaEn(data, proyecto, itemInspeccion, 'macro')
    ? `Sus fechas quedan fuera de la fase, que va del ${fmtCorto(faseInspeccion.inicio)} al ${fmtCorto(faseInspeccion.fin)}`
    : null;
  const responsablesInspeccion = inspeccion && inspeccion.kind !== 'etapa' && itemInspeccion
    ? asignadosDe(itemInspeccion)
    : [];
  const macroInspeccionConMicros = inspeccion?.kind === 'macro' && itemInspeccion
    ? micros.filter((micro) => micro.macroId === itemInspeccion.id).length
    : 0;
  const entregablesInspeccion = inspeccion?.kind === 'macro'
    ? entregablesDeMacro(proyecto, itemInspeccion?.id)
    : [];
  // Lo que pidió corregir la devolución de la que nació esta subsanación.
  const observacionesInspeccion = (() => {
    const vuelta = inspeccion?.kind === 'micro' ? itemInspeccion?.vuelta : null;
    if (vuelta?.tipo !== 'subsanacion') return null;
    const ronda = proyecto.entregables.find((e) => e.id === vuelta.entregableId)?.rondas?.[vuelta.ronda - 1];
    return ronda?.observaciones?.length ? ronda.observaciones : null;
  })();
  // Lo último que el equipo entregó (nota y archivos): la micro muestra solo lo
  // entregado para ella y la macro, lo de todas, con el nombre de cada entregable.
  const entregasInspeccion = (() => {
    if (inspeccion?.kind !== 'micro' && inspeccion?.kind !== 'macro') return [];
    const suyos = inspeccion.kind === 'micro' ? entregablesDeMicro(proyecto, itemInspeccion?.id)
      : [...entregablesDeMacro(proyecto, itemInspeccion?.id), ...micros.filter((mi) => mi.macroId === itemInspeccion?.id).flatMap((mi) => entregablesDeMicro(proyecto, mi.id))];
    const vistos = new Map(suyos.map((e) => [e.id, e]));
    return [...vistos.values()].map((e) => ({ entregable: e, ronda: (e.rondas ?? []).at(-1) ?? null }))
      .filter(({ ronda }) => ronda && ((ronda.adjuntos ?? []).length || String(ronda.cambios ?? '').trim()));
  })();
  const macrosFaseInspeccion = inspeccion?.kind === 'etapa'
    ? macros.filter((item) => item.etapaId === itemInspeccion?.id)
    : [];

  const abrirEdicion = () => {
    if (!itemInspeccion) return;
    if (inspeccion.kind === 'etapa') editarEtapa(itemInspeccion);
    else if (inspeccion.kind === 'macro') editarMacro(itemInspeccion);
    else editarMicro(itemInspeccion);
    setInspeccion(null);
  };

  const mostrarInspector = Boolean(inspeccion && itemInspeccion);

  // Un resultado (entregable) se pinta igual cuelgue de una macro-hoja o de una
  // micro; su leyenda declara de qué actividad depende su cierre.
  // Tocar un entregable lo abre; su estado se lee aquí y se cambia allí.
  const pintarResultado = (entregable) => {
    // Si se llama igual que su actividad, el nombre ya está en la fila de arriba.
    const suya = micros.find((x) => x.id === entregable.microId) ?? macros.find((x) => x.id === entregable.macroId);
    const repite = suya?.nombre.trim().toLocaleLowerCase('es') === entregable.nombre.trim().toLocaleLowerCase('es');
    return (
    <span key={entregable.id} className="acts-result" data-estado={entregable.estado}>
      <button type="button" className="acts-result-open"
        title="Abrir en Entregables"
        onClick={() => onAbrirEntregables?.(entregable.id)}>
        <i aria-hidden="true" />
        <span><strong>{repite ? 'Entregable' : entregable.nombre}</strong></span>
        <MarcaEstado tono={TONO_ENTREGABLE[entregableNoAplica(entregable) ? 'pendiente' : entregable.estado] ?? 'pendiente'} className="acts-result-estado">
          {cicloDe(entregable).fase === 'comentarios' ? 'En subsanación' : estadoEntregableDicho(entregable)}
        </MarcaEstado>
      </button>
    </span>
    );
  };

  return (
    <div className={`acts ${mostrarInspector && !enHoja ? 'tiene-inspector' : ''}`} style={{ '--p-color': colorPintado(proyecto.color) }}>
      {/* Las cifras primero y un solo botón para agregar (dueño, 23 dic 2026). */}
      {(frente || grupos.length > 0 || micros.length > 0) && <header className="panel acts-overview">
        <div className="acts-barra">
          {cifras.total > 0 && (
            <Indicadores enLinea label="Avance del plan" items={[
              { etiqueta: 'Hecho', valor: `${cifras.hechas} de ${cifras.total}` },
              cifras.ids.size > 0 && {
                etiqueta: 'Hasta el viernes', valor: cifras.ids.size, activo: filtrando,
                alTocar: () => setHastaViernes((v) => !v), ayuda: filtrando ? 'Ver todo el plan' : 'Ver solo lo que termina hasta el viernes',
              },
              cifras.entrega && {
                etiqueta: 'Próxima entrega', valor: fmtCorto(cifras.entrega.fecha), ayuda: cifras.entrega.nombre,
                alTocar: onAbrirEntregables && (() => onAbrirEntregables(cifras.entrega.id)),
              },
            ]} />
          )}
          <span className="acts-barra-grupo acts-barra-acciones" role="toolbar" aria-label="Acciones del plan">
            <DropdownMenu
              hasChevron={false}
              menuWidth="var(--popover-menu-width)"
              button={{ label: 'Más acciones del plan', icon: <IconMas aria-hidden="true" />, variant: 'ghost', isIconOnly: true, className: 'acts-barra-mas' }}
              items={[
                ...(onImportarExcel && !frente ? [{ label: macros.length ? 'Actualizar desde Excel' : 'Importar desde Excel', icon: <IconImportar aria-hidden="true" />, onClick: onImportarExcel }] : []),
                ...(proyecto.etapas.length > 0 ? [{ label: todoColapsado ? 'Expandir todo' : 'Contraer todo', icon: <IconAbrir aria-hidden="true" />, onClick: alternarTodo }] : []),
                ...((macros.length + micros.length) > 1 && !seleccionando ? [{ label: 'Seleccionar varias', icon: <IconSeleccionar aria-hidden="true" />, onClick: () => setSeleccionando(true) }] : []),
                ...(fasesDesordenadas ? [{ label: 'Ordenar fases por fecha', icon: <IconOrdenar aria-hidden="true" />, onClick: ordenarFasesPorFecha }] : []),
                { label: 'Programar fechas y dependencias', icon: <IconCronograma aria-hidden="true" />, onClick: onAbrirCronograma },
                { label: verGlosario ? 'Ocultar conceptos del plan' : 'Conceptos del plan', icon: <IconAyuda aria-hidden="true" />, onClick: () => setVerGlosario((v) => !v) },
              ]}
            />
            {frente ? (
              <button className="btn-cta" onClick={nuevaIniciativa}>
                <IconAgregar aria-hidden="true" /> Nueva iniciativa
              </button>
            ) : grupos.length > 0 ? (
              <DropdownMenu
                hasChevron={false}
                menuWidth="var(--popover-menu-width)"
                button={{ label: 'Agregar', icon: <IconAgregar aria-hidden="true" />, variant: 'primary', className: 'acts-agregar' }}
                items={[
                  ...(macros.length ? [{ label: 'Micro', description: 'De 1 a 4 días, dentro de una macro', onClick: () => nuevaMicroEn(macroDeAhora) }] : []),
                  { label: 'Macro', description: 'Con inicio y fin', onClick: () => nuevaMacroEn(faseDeAhora) },
                  { label: 'Fase', description: 'Agrupa macros', onClick: nuevaFase },
                ]}
              />
            ) : null}
          </span>
        </div>
        {/* Qué es cada pieza del plan (docs/producto/plan-trabajo-y-revision.md, §1). */}
        {verGlosario && (
          <p className="pista-glosario acts-glosario">
            <span><b>Fase</b> agrupa macros</span>
            <span><b>Macro</b> proceso con inicio y fin</span>
            <span><b>Evento</b> macro de un día que habilita lo siguiente, como una capacitación</span>
            <span><b>Micro</b> de 1 a 4 días dentro de una macro</span>
            <span><b>Repetir</b> crea un reporte de cada semana</span>
            <span><b>Entregable</b> lo que se revisa o se entrega</span>
            {conEquipo && <span className="acts-glosario-esfuerzo"><EsfuerzoNivel esfuerzo={5} /> esfuerzo del 1 al 10: carga de cada día por persona (5 es una jornada normal)</span>}
            <span><b>⠿</b> arrastra para ordenar o mover</span>
            <span><b>F2 o doble clic</b> edita la fila en el lugar</span>
          </p>
        )}
      </header>}

      <div className="acts-cuerpo" ref={planRef}>
      <Reacomodo clave={clavePlan} pliegue={[...colapsadas].join()} raiz=".acts-region" piezas=".acts-etapa, .acts-macro, .acts-micro-grupo, .acts-results" />
      <ViewRegion
        className="acts-region"
        flush={grupos.length > 0}
        center={frente && grupos.length === 0}
        label="Estructura del plan de trabajo"
      >
      {macros.length + micros.length > 0 && <EjeDelPlan ventana={ventana} />}
      {grupos.filter((e) => !filtrando || macrosDeFase(e).some(macroALaVista)).map((e) => (
        <section key={e.id ?? 'sin-fase'} className="acts-etapa" {...(e.id ? propsZona('etapa', e.id, proyecto.id) : {})}>
          <FondoDelPlan ventana={ventana} />
          <div className="acts-etapa-head">
            {e.id ? <>
            {proyecto.etapas.length > 1 && <span {...propsArrastre('etapa', e.id, proyecto.id, `Mover la fase ${e.nombre}`)}><IconArrastrar aria-hidden="true" /></span>}
            <button {...propsColapso(e.id, `la fase ${e.nombre}`)}><IconAbrir aria-hidden="true" /></button>
            <button className="acts-etapa-title" onClick={(ev) => { disparadorInspeccionRef.current = ev.currentTarget; setInspeccion({ kind: 'etapa', id: e.id }); }} title="Ver detalle de la fase">
              <h2 className="section-title">{e.nombre}</h2>
            </button>
            </> : <h2 className="section-title acts-etapa-title">{frente ? 'Iniciativas' : proyecto.etapas.length ? 'Macros sin fase' : 'Macros'}</h2>}
            {estaColapsada(e.id) && <span className="acts-colapso-count tnum">{macrosDeFase(e).length} {macrosDeFase(e).length === 1 ? 'macro' : 'macros'}</span>}
            {estaColapsada(e.id) && <VencidasOcultas cantidad={vencidasOcultas([
              ...macrosDeFase(e),
              ...micros.filter((mi) => macrosDeFase(e).some((m) => m.id === mi.macroId)),
            ])} />}
            {e.id && <span className="acts-etapa-rango tnum">{fechasDeTramo(e.inicio, e.fin)}</span>}
            <button className="btn-ghost" title="Agregar una macro: actividad con inicio y fin" onClick={() => (frente && !e.id ? nuevaIniciativa() : nuevaMacroEn(e))}>
              <IconAgregar aria-hidden="true" /> {frente && !e.id ? 'Iniciativa' : 'Macro'}
            </button>
          </div>
          {!estaColapsada(e.id) && macrosDeFase(e).filter(macroALaVista).map((m) => {
            const entregables = entregablesDeMacro(proyecto, m.id);
            const asignadosMacro = asignadosDe(m);
            const esHoja = !micros.some((mi) => mi.macroId === m.id);
            const zona = propsZona('macro', m.id, e.id);
            // Sin fase no hay orden que cambiar: la macro recibe micros, no otras macros.
            if (!e.id && arrastre?.tipo === 'macro') { delete zona.onDragOver; delete zona.onDrop; }
            return <div key={m.id} className="acts-macro" {...zona}>
              <div className={`acts-fila fila-tinte${lote.has(claveLote('macro', m.id)) ? ' is-en-lote' : ''}`} data-elegida={esInspeccion('macro', m.id)} data-hoy={(esHoja && esDeHoy(m, hoyISO())) || undefined} data-lote-clave={claveLote('macro', m.id)}>
                {casillaLote('macro', m)}
                {(macrosDeFase(e).length > 1 || proyecto.etapas.length > 1) && <span {...propsArrastre('macro', m.id, e.id, `Mover la macro ${m.nombre}`)}><IconArrastrar aria-hidden="true" /></span>}
                {!esHoja && <button {...propsColapso(m.id, `la macro ${m.nombre}`)}><IconAbrir aria-hidden="true" /></button>}
                <ActivityCompletionControl
                  actividad={m}
                  kind="macro"
                  mode="compacto"
                  responsables={data.responsables}
                  onConfirmar={realizacion.confirmar}
                  onReabrir={realizacion.reabrir}
                  onCambiarEstado={realizacion.cambiarEstado}
                />
                {infoOEdicion('macro', m, (
<button className="acts-fila-info es-clic" {...propsEdicion('macro', m)} onClick={(ev) => clicFila(ev, 'macro', m)}
                  title="Ver detalle de la macro. F2 o doble clic para editarla aquí">
                  <span className="acts-fila-copy">{/* Que es macro lo dicen el peso y la sangría; el rótulo, solo si es un evento (22 dic). */}<small className={esEvento(m) ? undefined : 'sr-only'}>{esEvento(m) ? ['Evento de un día', horarioEventoTexto(m)].filter(Boolean).join(' ') : 'Macro'}</small><strong>{m.nombre}</strong><TramosDeMacro micros={micros.filter((mi) => mi.macroId === m.id)} /></span>
                  <span className="tnum">{fechasDeTramo(m.inicio, m.fin)}{m.momento ? `, ${textoMomento(m.momento)}` : ''}</span>
                  <MarcaVencida espera={m.espera} momento={m.momento} estado={m.estado} fin={m.fin} />
                  <BarraDeFila ventana={ventana} actividad={m} kind="macro" entregables={entregablesDeMacro(proyecto, m.id)} />
                  {e.id && !esInternaEn(data, proyecto, m, 'macro') && <MarcaFueraDeFase macro={m} fase={e} />}
                </button>
))}
                <button className="btn-ghost acts-mini" title="Agregar una micro: actividad de 1 a 4 días dentro de esta macro" aria-label={`Agregar micro a ${m.nombre}`} aria-expanded={escribiendoEn === m.id} onClick={() => escribirEn(m.id)}>
                  <IconAgregar aria-hidden="true" /> Micro
                </button>
                {conEquipo && esHoja && <EsfuerzoNivel {...esfuerzoParaFila(m)} />}
                {asignadosMacro.length > 0 && <Quien people={asignadosMacro} />}
                {esHoja && (entregables.length === 0 ? <VincularEntregableMini nombre={m.nombre} onAbrir={onAbrirEntregables} /> : <HuecoVincular />)}
                {!esHoja && <HuecoVincular />}
                {!esHoja && estaColapsada(m.id) && micros.filter((mi) => mi.macroId === m.id && !mi.noAplica).length < 2 && <span className="acts-colapso-count tnum">{micros.filter((mi) => mi.macroId === m.id).length} {micros.filter((mi) => mi.macroId === m.id).length === 1 ? 'micro' : 'micros'}</span>}
                {!esHoja && estaColapsada(m.id) && <VencidasOcultas cantidad={vencidasOcultas(micros.filter((mi) => mi.macroId === m.id))} />}
              </div>
              {!estaColapsada(m.id) && (() => {
                // Lo que se repite va en una sola fila: la serie, con una fecha
                // por entrega; cada fecha abre su micro.
                const seriesMacro = seriesDeMicros(micros.filter((mi) => mi.macroId === m.id));
                const serieDe = new Map(seriesMacro.flatMap((serie) => serie.micros.map((mi) => [mi.id, serie])));
                return micros.filter((mi) => mi.macroId === m.id).map((mi) => {
                const serie = serieDe.get(mi.id);
                if (serie ? serie.micros[0].id !== mi.id || !serie.micros.some(microALaVista) : !microALaVista(mi)) return null;
                if (serie) {
                  const hechas = serie.micros.filter((x) => x.estado === 'hecha').length;
                  return (
                    <div key={`serie-${serie.clave}`} className="acts-micro-grupo acts-serie">
                      <div className="acts-fila is-micro is-serie" data-estado={estadoDeSerie(serie.micros)}>
                        <span className="acts-serie-icono" aria-hidden="true"><IconRepetir /></span>
                        <span className="acts-fila-info acts-serie-info">
                          <span className="acts-fila-copy"><span>{nombreDeSerie(serie)}</span></span>
                          <span className="tnum">{hechas} de {serie.micros.length} hechas</span>
                          <BarraDeFila ventana={ventana} serie={serie.micros} />
                        </span>
                        {conEquipo && <span className="acts-hueco-esfuerzo" aria-hidden="true"><EsfuerzoNivel {...esfuerzoParaFila(serie.micros[0])} /></span>}
                        {asignadosDe(serie.micros[0]).length > 0 && <Quien people={asignadosDe(serie.micros[0])} />}
                        <HuecoVincular />
                      </div>
                      <div className="acts-results is-micro acts-serie-fechas">
                        <span className="acts-results-label"><IconEntregable aria-hidden="true" />Entregas</span>
                        <div className="acts-results-list">
                          {serie.micros.map((x) => {
                            const entregable = entregablesDeMicro(proyecto, x.id)[0];
                            const estado = entregable ? estadoEntregableDicho(entregable) : (ESTADO_LABEL[x.estado] ?? x.estado);
                            return (
                              <button key={x.id} type="button" className="acts-serie-fecha tnum"
                                data-estado={entregable?.estado ?? x.estado}
                                title={`${x.nombre}. ${estado}`}
                                aria-label={`${x.nombre}, ${fmtCorto(x.fecha)}. ${estado}. Ver detalle`}
                                onClick={(ev) => clicFila(ev, 'micro', x)}>
                                {fmtCorto(x.fecha)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                }
                const entregablesMicro = entregablesDeMicro(proyecto, mi.id);
                return (
                <div key={mi.id} className="acts-micro-grupo" {...propsZona('micro', mi.id, m.id)}>
                  <div className={`acts-fila fila-tinte is-micro${lote.has(claveLote('micro', mi.id)) ? ' is-en-lote' : ''}`} data-elegida={esInspeccion('micro', mi.id)} data-hoy={esDeHoy({ ...mi, ...rangoMicro(mi) }, hoyISO()) || undefined} data-lote-clave={claveLote('micro', mi.id)}>
                    {casillaLote('micro', mi)}
                    {(micros.filter((x) => x.macroId === m.id).length > 1 || macros.length > 1) && <span {...propsArrastre('micro', mi.id, m.id, `Mover la micro ${mi.nombre}`)}><IconArrastrar aria-hidden="true" /></span>}
                    <ActivityCompletionControl
                      actividad={mi}
                      kind="micro"
                      mode="compacto"
                      responsables={data.responsables}
                      onConfirmar={realizacion.confirmar}
                      onReabrir={realizacion.reabrir}
                      onCambiarEstado={realizacion.cambiarEstado}
                    />
                    {infoOEdicion('micro', mi, (
<button className="acts-fila-info es-clic" {...propsEdicion('micro', mi)} onClick={(ev) => clicFila(ev, 'micro', mi)}
                      title="Ver detalle de la micro. F2 o doble clic para editarla aquí">
                      <span className="acts-fila-copy"><NombreDeMicro nombre={mi.nombre} macro={m.nombre} /><CuentaDePasos actividad={mi} /></span>
                      <span className="tnum">{fechasDeMicro(mi)}{mi.momento ? `, ${textoMomento(mi.momento)}` : ''}</span>
                      <MarcaVencida espera={mi.espera} momento={mi.momento} estado={mi.estado} fin={rangoMicro(mi).fin} />
                      <BarraDeFila ventana={ventana} actividad={mi} kind="micro" entregables={entregablesDeMicro(proyecto, mi.id)} />
                      <MarcaFueraDeMacro micro={mi} macro={m} />
                    </button>
))}
                    {conEquipo && <EsfuerzoNivel {...esfuerzoParaFila(mi)} />}
                    {asignadosDe(mi).length > 0 && <Quien people={asignadosDe(mi)} />}
                    {entregablesMicro.length === 0 ? <VincularEntregableMini nombre={mi.nombre} onAbrir={onAbrirEntregables} /> : <HuecoVincular />}
                  </div>
                  {entregablesMicro.length > 0 ? (
                    <div className="acts-results acts-results--linea is-micro">
                      <span className="acts-results-label"><IconEntregable aria-hidden="true" /><span className="sr-only">Entregables</span></span>
                      <div className="acts-results-list">{entregablesMicro.map(pintarResultado)}</div>
                    </div>
                  ) : null}
                </div>
                );
              });
              })()}
              {/* La macro no se cierra sola antes de su fecha: puede faltarle otra micro. */}
              {puedeCerrarse(m) && escribiendoEn !== m.id && (
                <div className="acts-cerrar-macro">
                  <button type="button" className="btn-ghost" onClick={() => cerrarMacro(m)}><IconHecha aria-hidden="true" /> Cerrar la macro</button>
                </div>
              )}
              {escribiendoEn === m.id && !estaColapsada(m.id) && (
                <LineaDeMicro data={data} macro={m} micros={micros.filter((mi) => mi.macroId === m.id)}
                  responsableIds={responsablesDeActividad(m)} hoy={hoyISO()}
                  onAgregar={(nueva) => agregarMicroEscrita(m, nueva)}
                  onMasOpciones={(nueva) => { setEscribiendoEn(null); setFormMicro({ ...microEnMacro(m, nueva), macroId: m.id, predecesoraClave: null, editor: 'plan' }); }}
                  onCerrar={() => { setEscribiendoEn(null); enfocarFila(m.id); }} />
              )}
              {!estaColapsada(m.id) && (esHoja ? (
                entregables.length > 0 ? (
                  <div className="acts-results acts-results--linea">
                    <span className="acts-results-label"><IconEntregable aria-hidden="true" /><span className="sr-only">Entregables</span></span>
                    <div className="acts-results-list">{entregables.map(pintarResultado)}</div>
                  </div>
                ) : null
              ) : entregables.length > 0 ? (
                // Macro con micros: sus resultados viven en las micros. Los
                // entregables que aún cuelgan de la macro quedaron fuera de la
                // regla y se marcan para reasignar a una micro.
                // Dueño, 29 sep: «no entiendo la razón de la alerta». Se dice por
                // qué y se ofrece pasarlo a una de sus micros con un clic.
                <div className="acts-results acts-results--reasignar">
                  <span className="acts-results-label"><IconAlerta aria-hidden="true" />Entregable por ubicar</span>
                  <div className="acts-results-list">
                    {entregables.map((entregable) => (
                      <span key={entregable.id} className="acts-result" data-reasignar data-estado={entregable.estado}>
                        <span className="acts-result-open acts-result-explica">
                          <i aria-hidden="true" />
                          <span><strong>{entregable.nombre}</strong><small>{micros.filter((mi) => mi.macroId === m.id).length === 1 ? 'Esta macro ahora tiene una micro: el entregable tiene que salir de ella.' : 'Esta macro ya tiene micros: el entregable tiene que salir de una de ellas. Elige cuál.'}</small></span>
                        </span>
                        {!proyectoFinalizado(proyecto) && micros.filter((mi) => mi.macroId === m.id).map((mi) => (
                          <button key={mi.id} type="button" className="btn-quiet acts-result-pasar"
                            title="Su fecha pasa a ser el fin de esa micro"
                            onClick={() => mutate(mut.updSub(proyecto.id, 'entregables', entregable.id, { microId: mi.id }))}>
                            Pasar a "{mi.nombre}"
                          </button>
                        ))}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null)}
            </div>
          })}
          {!estaColapsada(e.id) && macrosDeFase(e).length === 0 && (
            <p className={`celda-vacia acts-fase-vacia ${arrastre?.tipo === 'macro' ? 'is-receptora' : ''}`}>
              {arrastre?.tipo === 'macro'
                ? 'Suelta aquí para llevar la macro a esta fase'
                : 'Sin macros en esta fase. Arrastra una aquí o usa "+ Macro".'}
            </p>
          )}
        </section>
      ))}
      {/* Una micro sin macro (creada o importada así) no cuelga de ninguna
          fila del plan y quedaba invisible, aunque se contaba arriba. Aquí se
          ve y se puede arrastrar a una macro. */}
      {microsSinMacro.some(microALaVista) && (
        <section className="acts-etapa acts-sin-macro" aria-label="Micros sin macro">
          <FondoDelPlan ventana={ventana} />
          <div className="acts-etapa-head">
            <span className="section-title">Micros sin macro</span>
            <span className="acts-etapa-rango">Falta ponerlas en una macro</span>
          </div>
          {/* Misma tarjeta que una macro (U25): las columnas de esfuerzo,
              responsables y entregables quedan alineadas con las demás micros. */}
          <div className="acts-macro acts-macro--sueltas">
          {microsSinMacro.filter(microALaVista).map((mi) => {
            const entregablesMicro = entregablesDeMicro(proyecto, mi.id);
            return (
            <div key={mi.id} className="acts-micro-grupo" data-recien-movida={recienMovida === mi.id ? '' : undefined} {...marcaRecien(recientes, mi.id)}>
              <div className={`acts-fila fila-tinte is-micro${lote.has(claveLote('micro', mi.id)) ? ' is-en-lote' : ''}`} data-elegida={esInspeccion('micro', mi.id)} data-hoy={esDeHoy({ ...mi, ...rangoMicro(mi) }, hoyISO()) || undefined} data-lote-clave={claveLote('micro', mi.id)}>
                {casillaLote('micro', mi)}
                {macros.length > 0 && <span {...propsArrastre('micro', mi.id, null, `Mover la micro ${mi.nombre}`)}><IconArrastrar aria-hidden="true" /></span>}
                <ActivityCompletionControl
                  actividad={mi}
                  kind="micro"
                  mode="compacto"
                  responsables={data.responsables}
                  onConfirmar={realizacion.confirmar}
                  onReabrir={realizacion.reabrir}
                  onCambiarEstado={realizacion.cambiarEstado}
                />
                {infoOEdicion('micro', mi, (
<button className="acts-fila-info es-clic" {...propsEdicion('micro', mi)} onClick={(ev) => clicFila(ev, 'micro', mi)}
                  title="Ver detalle de la micro. F2 o doble clic para editarla aquí">
                  <span className="acts-fila-copy"><span>{mi.nombre}</span><CuentaDePasos actividad={mi} /></span>
                  <span className="tnum">{fechasDeMicro(mi)}</span>
                  <MarcaVencida espera={mi.espera} momento={mi.momento} estado={mi.estado} fin={rangoMicro(mi).fin} />
                      <BarraDeFila ventana={ventana} actividad={mi} kind="micro" entregables={entregablesDeMicro(proyecto, mi.id)} />
                </button>
))}
                {conEquipo && <EsfuerzoNivel {...esfuerzoParaFila(mi)} />}
                {asignadosDe(mi).length > 0 && <Quien people={asignadosDe(mi)} />}
                {entregablesMicro.length === 0 ? <VincularEntregableMini nombre={mi.nombre} onAbrir={onAbrirEntregables} /> : <HuecoVincular />}
              </div>
              {entregablesMicro.length > 0 && (
                <div className="acts-results acts-results--linea is-micro">
                  <span className="acts-results-label"><IconEntregable aria-hidden="true" /><span className="sr-only">Entregables</span></span>
                  <div className="acts-results-list">{entregablesMicro.map(pintarResultado)}</div>
                </div>
              )}
            </div>
            );
          })}
          </div>
        </section>
      )}
      {frente && grupos.length === 0 && (
        <EmptyState
          Icon={IconActividades}
          title="Crea la primera iniciativa"
          description="Una iniciativa es un trabajo del área con inicio y fin, como una serie de capacitaciones o una guía de uso. Sus micros son las sesiones o pasos. Al terminarla, anota su producto."
          actions={<button className="btn-cta" onClick={nuevaIniciativa}><IconAgregar aria-hidden="true" /> Nueva iniciativa</button>}
        />
      )}
      {!frente && grupos.length === 0 && microsSinMacro.length === 0 && (
        <InicioDelPlan data={data} proyecto={proyecto} onPlantilla={onAbrirCronograma} onExcel={onImportarExcel} onEscribir={() => nuevaMacroEn(null)}
          onCrear={(cambio, mensaje) => aplicarConDeshacer({ toast, mutate, cambio, colecciones: ['proyectos', 'macros', 'micros'], mensaje, uniqueID: 'plan-desde-otro' })} />
      )}
      {seleccionando && (
        <BarraLote cantidad={itemsLote.length} primera={primeraDelLote(data, itemsLote)} responsables={responsablesActivos(data)}
          onAplicar={aplicarEnLote} onTerminar={terminarSeleccion} />
      )}
      {moverLote && (
        <MotivoLoteDialog movidas={moverLote.movidas} onClose={() => setMoverLote(null)}
          onMover={(motivo) => { setMoverLote(null); aplicarEnLote({ tipo: 'mover', fecha: moverLote.fecha, motivo }); }} />
      )}
      {aire > 0 && <div ref={aireRef} aria-hidden="true" style={{ height: aire, transitionProperty: 'none' }} />}
      </ViewRegion>

      {mostrarInspector && (
        <EnHoja hoja={enHoja} clave={`${inspeccion.kind}:${inspeccion.id}`} saliendo={detalleSaliendo}
          alSubir={(borde) => dejarALaVista(filaDe(`${inspeccion.kind}:${inspeccion.id}`), borde)}
          alSalir={quitarDetalle} onClose={() => setInspeccion(null)}>
        <DetailPanel
          // Sin el código: ya está en el encabezado y partía el antetítulo en
          // «SAT-» / «2026» a 1180 (V15).
          eyebrow={inspeccion.kind === 'etapa' ? 'Fase' : inspeccion.kind === 'macro' ? 'Macro' : 'Micro'}
          title={itemInspeccion.nombre}
          lead={macroInspeccion ? <span>{macroInspeccion.nombre}</span> : null}
          onClose={() => setInspeccion(null)}
          returnFocusRef={disparadorInspeccionRef}
          closeLabel="Cerrar detalle"
          className="acts-detail"
          footer={(
            <>
              {/* Lo que no se usa a diario va en un menú, con su nombre: los
                  iconos sueltos no se entendían (dueño, 25 dic). */}
              {inspeccion.kind !== 'etapa' && (
                <DropdownMenu
                  hasChevron={false}
                  menuWidth="var(--popover-menu-width)"
                  button={{ label: 'Más acciones', icon: <IconMas aria-hidden="true" />, variant: 'ghost', isIconOnly: true }}
                  items={[
                    ...(inspeccion.kind === 'micro' || !micros.some((mi) => mi.macroId === itemInspeccion.id) ? [{ label: 'Duplicar', icon: <IconDuplicar aria-hidden="true" />, onClick: () => setPorDuplicar({ kind: inspeccion.kind, actividad: itemInspeccion, disparador: disparadorInspeccionRef.current }) }] : []),
                    ...(onAbrirCronograma ? [{ label: 'Ver en el cronograma', icon: <IconCronograma aria-hidden="true" />, onClick: () => onAbrirCronograma(`${inspeccion.kind}:${itemInspeccion.id}`) }] : []),
                    ...(onEliminar ? [{ label: 'Eliminar', icon: <IconEliminar aria-hidden="true" />, onClick: () => { const { kind } = inspeccion; setInspeccion(null); onEliminar(kind, itemInspeccion); } }] : []),
                  ]}
                />
              )}
              <button className="btn-cta" onClick={abrirEdicion}>
                <IconEditar aria-hidden="true" /> Editar
              </button>
            </>
          )}
        >
          <div className="acts-inspector">
            {inspeccion.kind !== 'etapa' && (
              <div className="acts-inspector-estado">
                <span className={`acts-inspector-state estado-${itemInspeccion.estado}`}>
                  <i aria-hidden="true" />{ESTADO_LABEL[itemInspeccion.estado]}
                </span>
                {itemInspeccion.estado !== 'hecha' && !pideConfirmarInicio(data, itemInspeccion) && (
                  <button type="button" className="btn-quiet"
                    onClick={() => realizacion.cambiarEstado({ kind: inspeccion.kind, id: itemInspeccion.id, estado: itemInspeccion.estado === 'en_curso' ? 'pendiente' : 'en_curso' })}>
                    {itemInspeccion.estado === 'en_curso' ? 'Volver a pendiente' : 'Marcar en curso'}
                  </button>
                )}
              </div>
            )}
            <dl>
              <div>
                <dt>Fechas</dt>
                <dd className="tnum">{inspeccion.kind === 'micro'
                  ? fechasDeMicro(itemInspeccion)
                  : fechasDeTramo(itemInspeccion.inicio, itemInspeccion.fin)}
                  {itemInspeccion.momento ? `, ${textoMomento(itemInspeccion.momento)}` : ''}
                  {avisoVencida && <small className="acts-inspector-aviso">{avisoVencida}</small>}</dd>
              </div>
              {inspeccion.kind !== 'etapa' && <div><dt>Responsable</dt><dd>
                {responsablesInspeccion.length
                  ? (
                    <span className="acts-inspector-quien">
                      {responsablesInspeccion.map((persona) => (
                        <Capsula key={persona.id} tipo="persona" persona={persona} title={ROL_LABEL[persona.rol]}>{persona.nombre}</Capsula>
                      ))}
                    </span>
                  )
                  : 'Sin responsable'}
              </dd></div>}
              {inspeccion.kind !== 'etapa' && (() => {
                // Cadena atrasada que alcanza una fecha fija (C2): qué se pasa,
                // por qué y qué se puede mover a continuación.
                const clave = claveActividadCronograma(inspeccion.kind, itemInspeccion.id);
                const riesgo = riesgosDeCascada(data, proyecto.id).find((r) => r.clave === clave || r.porMover.some((p) => p.clave === clave));
                if (!riesgo) return null;
                const movibles = riesgo.porMover.filter((p) => !p.oficial);
                return (
                  <div><dt>Cadena</dt><dd>
                    {riesgo.causa.motivo === 'espera' ? `"${riesgo.causa.nombre}" espera una respuesta` : `"${riesgo.causa.nombre}" está atrasada`};
                    {' '}"{riesgo.nombre}" del {fmtCorto(riesgo.inicio)} {riesgo.margen < 0 ? `se pasa ${-riesgo.margen} ${riesgo.margen === -1 ? 'día hábil' : 'días hábiles'}` : 'queda sin margen'}.
                    {movibles.map((p) => (
                      <small key={p.clave} className="acts-inspector-nota tnum">{p.nombre}: pasaría al {fmtCorto(p.inicio)}{p.fin !== p.inicio ? ` al ${fmtCorto(p.fin)}` : ''}</small>
                    ))}
                    {riesgo.porMover.some((p) => p.oficial) && <small className="acts-inspector-aviso">Lo oficial se mueve aparte, con su motivo</small>}
                    {movibles.length > 0 && (
                      <button type="button" className="btn-ghost acts-inspector-accion"
                        onClick={() => aplicarConDeshacer({
                          toast, mutate, colecciones: ['macros', 'micros', 'proyectos'], uniqueID: 'mover-cadena',
                          cambio: mut.moverCadenaAContinuacion({ proyectoId: proyecto.id, clave: riesgo.clave }),
                          mensaje: movibles.length === 1 ? `"${movibles[0].nombre}" pasó al ${fmtCorto(movibles[0].inicio)}` : `Se movieron ${movibles.length} actividades`,
                        })}>
                        Mover a continuación
                      </button>
                    )}
                  </dd></div>
                );
              })()}
              {inspeccion.kind !== 'etapa' && itemInspeccion.espera && (
                <div><dt>{rotuloDeEspera(itemInspeccion.espera)}</dt><dd>
                  <EsperaDeActividad actividad={itemInspeccion}
                    onLlego={() => anotarLlegada({ toast, mutate, data, kind: inspeccion.kind, id: itemInspeccion.id })} />
                </dd></div>
              )}
              {faseInspeccion && avisoFueraDeFase && <div><dt>Fase</dt><dd>{faseInspeccion.nombre}
                <small className="acts-inspector-aviso">{avisoFueraDeFase}</small></dd></div>}
              {inspeccion.kind === 'micro' && !macroInspeccion && <div><dt>Macro</dt><dd>Sin macro
                <small className="acts-inspector-aviso">Arrástrala a una macro en el plan para ubicarla en una fase y en el cronograma</small></dd></div>}
              {avisoFueraDeMacro && <div><dt>Macro</dt><dd>
                <small className="acts-inspector-aviso">{avisoFueraDeMacro}</small></dd></div>}
              {observacionesInspeccion && (
                <div><dt>Observaciones</dt><dd>
                  <ul className="acts-inspector-micros acts-inspector-observaciones">
                    {observacionesInspeccion.map((o) => <li key={o.id}><span>{o.texto}</span>{o.estado === 'resuelta' && <small>Resuelta</small>}</li>)}
                  </ul>
                </dd></div>
              )}
              {entregasInspeccion.map(({ entregable, ronda }) => (
                <div key={`entrega-${entregable.id}`} className="acts-inspector-entrega"><dt>{(() => { const quien = data.responsables.find((r) => r.id === ronda.enviadoPor)?.nombre; return `${quien ? `Entrega de ${quien}` : 'Entrega'}, versión ${ronda.n ?? (entregable.rondas ?? []).length}`; })()}</dt><dd>
                  {inspeccion.kind === 'macro' && <b>{entregable.nombre}</b>}
                  <EntregaRecibida producto={entregable.nombre} ronda={ronda} anterior={(entregable.rondas ?? [])[(entregable.rondas ?? []).indexOf(ronda) - 1]} />
                  <button type="button" className="btn-ghost acts-inspector-accion"
                    onClick={() => onAbrirEntregables?.(entregable.id)}>
                    {ronda.resultado ? 'Abrir el entregable' : 'Abrir para revisar'}
                  </button>
                </dd></div>
              ))}
              {inspeccion.kind === 'macro' && <div><dt>Contiene</dt><dd>
                {(() => {
                  // Qué contiene la macro, a la vista: sus micros por nombre y fecha.
                  const propias = micros.filter((mi) => mi.macroId === itemInspeccion.id);
                  if (propias.length === 0) return 'Sin micros: se avanza como una sola actividad';
                  return (
                    propias.length > 1 ? (
                      <OrdenDeActividades label="Micros, en orden" actividades={propias.map((mi) => ({ id: mi.id, nombre: mi.nombre, ...rangoMicro(mi) }))} hecho="Micros ordenadas por fecha" onOrdenar={(orden, movida, mensaje) => moverConDeshacer(
                        mut.reordenarMicros(proyecto.id, itemInspeccion.id, orden),
                        mut.reordenarMicros(proyecto.id, itemInspeccion.id, propias.map((mi) => mi.id)),
                        movida, mensaje,
                      )} />
                    ) : <ul className="acts-inspector-micros"><li><span>{propias[0].nombre}</span><small className="tnum">{fechasDeMicro(propias[0])}</small></li></ul>
                  );
                })()}
              </dd></div>}
              {conEquipo && inspeccion.kind !== 'etapa' && macroInspeccionConMicros === 0 && !esfuerzoParaFila(itemInspeccion).supuesto && <div><dt>Esfuerzo</dt><dd>
                {esfuerzoResumenActividad(itemInspeccion).mixto
                    ? `Distinto por persona: ${responsablesDeActividad(itemInspeccion).map((id) => `${data.responsables.find((r) => r.id === id)?.nombre ?? 'Responsable'} ${esfuerzoDeActividadPersona(itemInspeccion, id)}`).join(', ')} (de 10)`
                    : `${esfuerzoParaFila(itemInspeccion).esfuerzo} de 10. Cada día cuenta como ${textoFactorEsfuerzo(esfuerzoParaFila(itemInspeccion).esfuerzo)} de carga`}
              </dd></div>}
              {inspeccion.kind === 'etapa' && (
                <div><dt>Macros</dt><dd>
                  {macrosFaseInspeccion.length === 0 ? 'Sin macros' : (
                    <OrdenDeActividades label="Macros, en orden" actividades={macrosFaseInspeccion} hecho="Macros ordenadas por fecha" onOrdenar={(orden, movida, mensaje) => moverConDeshacer(
                      mut.reordenarMacros(proyecto.id, itemInspeccion.id, orden),
                      mut.reordenarMacros(proyecto.id, itemInspeccion.id, macrosFaseInspeccion.map((m) => m.id)),
                      movida, mensaje,
                    )} />
                  )}
                </dd></div>
              )}
            </dl>
            {inspeccion.kind !== 'etapa' && <InstruccionesActividad actividad={itemInspeccion} kind={inspeccion.kind} />}
            {inspeccion.kind !== 'etapa' && <PasosActividad key={`pasos:${itemInspeccion.id}`} actividad={itemInspeccion} kind={inspeccion.kind} />}
            {inspeccion.kind === 'macro' && entregablesInspeccion.length > 0 && (
              <div className="acts-inspector-results">
                {entregablesInspeccion.map((entregable) => <button key={entregable.id} type="button" onClick={() => onAbrirEntregables?.(entregable.id)}>
                  <IconEntregable aria-hidden="true" /><span><strong>{entregable.nombre}</strong><small>{entregableCerrado(entregable)
                    ? estadoEntregableDicho(entregable)
                    : `${estadoEntregableDicho(entregable)}. Debe entregarse antes de cerrar la macro`}</small></span>
                </button>)}
              </div>
            )}
            {inspeccion.kind !== 'etapa' && (
              <MencionesBitacora data={data} clase={inspeccion.kind} id={itemInspeccion.id} nombre={itemInspeccion.nombre} />
            )}
            {inspeccion.kind !== 'etapa' && (
              <HistorialActividad key={`cambios:${itemInspeccion.id}`} data={data} actividad={itemInspeccion} sinVacio contraido />
            )}
          </div>
        </DetailPanel>
        </EnHoja>
      )}
      </div>
      {importando && <ScheduleImportDialog data={guardada} defaultProjectId={proyecto.id} onClose={() => setImportando(false)} onApplied={aplicarExcel} />}
      {porDuplicar && (
        <ConfirmActionDialog
          title={`Duplicar ${porDuplicar.kind}`}
          subtitle={`Plan de ${proyecto.codigo ?? 'este proyecto'}`}
          confirmLabel={`Duplicar ${porDuplicar.kind}`}
          details={[
            { label: 'Original', value: porDuplicar.actividad.nombre },
            { label: 'Copia', value: `${porDuplicar.actividad.nombre} (copia)` },
          ]}
          note="La copia conserva fechas, responsables y esfuerzo. Queda pendiente y sin predecesora."
          restoreFocusRef={{ current: porDuplicar.disparador }}
          onClose={() => setPorDuplicar(null)}
          onConfirm={() => {
            const { kind, actividad } = porDuplicar;
            setPorDuplicar(null);
            duplicar(kind, actividad);
          }}
        >
          Se creará una copia justo debajo de la original.
        </ConfirmActionDialog>
      )}
      {cambio.hay && (
        <ExplicarCambio key={cambio.borrador.vez} borrador={cambio.borrador} data={guardada} mutate={mutate} taller={cambio.taller} movidas={cambio.movidas} hoy={cambio.hoy} reunion={reunion} seVa={cambio.seVa}
          anclaDe={(clave) => { const r = filaDe(clave)?.getBoundingClientRect(); return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom, columna: r.left, dias: 0 } : null; }}
          alTapar={(clave, borde) => dejarALaVista(filaDe(clave), borde)}
          alProponer={cambio.proponer} alVer={cambio.setVisto}
          alCerrar={() => { const { id } = cambio.movidas.at(-1) ?? {}; cambio.cerrar(); if (id) enfocarFila(id); }} />
      )}
    </div>
  );
}

// Una macro o micro abierta cuyo último día ya pasó se ve igual que una al
// día si nada lo dice; la marca lo dice en la fila, sin abrir el detalle.
// Quién, a la vista (uso real: las micros llevaban responsable 24 de 24).
// Con una persona se lee su nombre; con varias, sus avatares.
function Quien({ people = [] }) {
  const personas = people.filter(Boolean);
  if (personas.length !== 1) return <PeopleGroup people={personas} limit={3} className="acts-personas" />;
  return (
    <span className="acts-quien">
      <PeopleGroup people={personas} limit={1} className="acts-personas" />
      <span className="acts-quien-nombre" aria-hidden="true">{String(personas[0].nombre ?? '').split(' ')[0]}</span>
    </span>
  );
}

function MarcaVencida({ estado, fin, espera = null, momento = null }) {
  const hoy = hoyISO();
  // Lo que espera a alguien de fuera no está vencido: dice a quién espera.
  if (esperaActiva({ estado, espera })) {
    const { clave, texto } = estadoDeActividad({ estado, espera }, { fin, hoy });
    return (
      <MarcaEstado tono="espera" className="acts-vencida tnum" data-espera={clave === 'sin-respuesta' ? 'tarde' : 'activa'}
        title={[espera.de ? `Se espera a ${espera.de}` : null, espera.que, espera.hasta ? `Respuesta esperada hasta el ${fmtLargo(espera.hasta)}` : null].filter(Boolean).join('. ')}>
        {texto}
      </MarcaEstado>
    );
  }
  // Con hora límite, vence ese mismo día a esa hora («Venció hoy al mediodía»).
  if (estado !== 'hecha' && fin === hoy && momento && vencioAhora({ fecha: fin, momento, hoy, ahora: new Date() })) {
    return <MarcaEstado tono="vencido" className="acts-vencida tnum" title={`Vencía hoy ${cuandoMomento(momento)}`}>Venció hoy {cuandoMomento(momento)}</MarcaEstado>;
  }
  if (estado === 'hecha' || !fin || fin >= hoy) return null;
  const dias = diffDays(fin, hoy);
  return (
    <MarcaEstado tono="vencido" className="acts-vencida tnum" title={`Terminaba el ${fmtLargo(fin)} y sigue abierta`}>
      Vencida hace {dias} {dias === 1 ? 'día' : 'días'}
    </MarcaEstado>
  );
}

// Una micro vive dentro de las fechas de su macro. Si queda fuera (por
// ejemplo, tras arrastrarla a otra macro), la fila lo dice y el detalle de
// la macro queda a un clic.
function MarcaFueraDeMacro({ micro, macro }) {
  const { inicio, fin } = rangoMicro(micro);
  if (!macro?.inicio || !macro?.fin || (inicio >= macro.inicio && fin <= macro.fin)) return null;
  return (
    <span className="acts-fuera-macro" title={`La macro "${macro.nombre}" va del ${fmtCorto(macro.inicio)} al ${fmtCorto(macro.fin)}`}>
      Fuera de su macro
    </span>
  );
}

// Lo mismo un nivel arriba: una macro oficial vive dentro de las fechas de su
// fase. Lo interno puede adelantarse a su fase («a la interna siempre se
// pueden ir avanzando cosas para ganar tiempo»), así que no se marca.
function MarcaFueraDeFase({ macro, fase }) {
  if (!fase?.inicio || !fase?.fin || !macro?.inicio || !macro?.fin) return null;
  if (macro.inicio >= fase.inicio && macro.fin <= fase.fin) return null;
  return (
    <span className="acts-fuera-macro" title={`La fase "${fase.nombre}" va del ${fmtCorto(fase.inicio)} al ${fmtCorto(fase.fin)}`}>
      Fuera de su fase
    </span>
  );
}

// Al contraer una fase o una macro, sus filas (y sus marcas «Vencida») se
// ocultan: el resumen dice cuántas vencidas quedaron dentro.
function vencidasOcultas(actividades) {
  const hoy = hoyISO();
  return actividades.filter((a) => {
    const fin = a.macroId !== undefined && a.fecha ? rangoMicro(a).fin : a.fin;
    return a.estado !== 'hecha' && !esperaActiva(a) && fin && fin < hoy;
  }).length;
}
function VencidasOcultas({ cantidad }) {
  if (!cantidad) return null;
  return <MarcaEstado tono="vencido" className="acts-vencida acts-colapso-vencidas tnum">{cantidad} {cantidad === 1 ? 'vencida' : 'vencidas'}</MarcaEstado>;
}

// Lo que muestran la fila y el detalle: el nivel de sus responsables (que es
// lo que pesa en la carga); si no coinciden, se dice que varía por persona.
// «6 pendiente» → «6 pendientes»; los estados de dos palabras no cambian.
function pluralEstado(texto, n) {
  return n > 1 && !texto.includes(' ') && /[aeo]$/.test(texto) ? `${texto}s` : texto;
}

// "2 de 4": solo si la actividad tiene pasos y le falta alguno.
function CuentaDePasos({ actividad }) {
  const { hechos, total } = progresoPasos(actividad);
  if (!total || actividad.estado === 'hecha') return null;
  return <span className="acts-pasos tnum" title={textoProgresoPasos(actividad)}><IconListaTareas aria-hidden="true" />{hechos} de {total}<span className="sr-only"> pasos</span></span>;
}

function esfuerzoParaFila(actividad) {
  const { nivel, mixto } = esfuerzoResumenActividad(actividad);
  // Sin esfuerzo declarado la actividad pesa lo normal: el medidor va tenue
  // (18 dic), para que el «5» repetido en cada fila no compita con los que sí
  // se declararon.
  const supuesto = !mixto && nivelDeEsfuerzo(actividad?.esfuerzo) == null
    && !Object.values(actividad?.esfuerzoPorResponsable ?? {}).some((v) => nivelDeEsfuerzo(v) != null);
  return { esfuerzo: nivel ?? esfuerzoDeActividad(actividad), mixto, supuesto };
}
