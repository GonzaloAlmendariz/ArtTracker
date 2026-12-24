// Proyectos — datos y alcance, equipo, plan de trabajo, cronograma,
// insumos y entregables, y control de riesgos.
// y bitácora del proyecto. El proyecto se elige en el sidebar (SelectorDeObjeto).
import { senalar } from '../../app/llegada.js';
import Reacomodo from '../../components/Reacomodo.jsx';
import { Capsula } from '../../components/Piezas.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore, useStoreOpcional } from '../../lib/store.jsx';
import { marcaRecien, useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { NOMBRE_PARA_EL_EQUIPO } from '../../app/destinos.js';
import PonerAlDia, { pendientesParaPonerAlDia } from '../../components/PonerAlDia.jsx';
import CampoProyecto from '../../components/CampoProyecto.jsx';
import { antesDeCual, mitadDeFila, reordenar } from '../../lib/orden-arrastre.js';
import { cambioDeshacible } from '../../lib/deshacer.js';
import { cambiosDeFila, inversoDeFila } from '../../lib/edicion-en-fila.js';
import { fechaParaNuevaMicro, fechasParaNuevaFase, fechasParaNuevaMacro } from '../../lib/sugerencias-plan.js';
import { nombreArchivoMarkdown, proyectoComoMarkdown } from '../../lib/proyecto-markdown.js';
import { errorConPaso } from '../../lib/mensaje-error.js';
import {
  cronogramaDicho, enviosPorConfirmar, lecturaDeProyecto, lineasDelActa, reunionesPorAgendar, rolesPorAsignar,
} from '../../lib/reuniones.js';
import {
  contar, hoyISO, addDays, fmtCorto, fmtLargo, progresoProyecto, macrosDe, microsDe, diffDays, rangoMicro,
  ESTADO_LABEL, ROL_LABEL, ETAPA_ESTUDIO_LABEL, ETAPAS_ESTUDIO,
  ESTADO_ENTREGABLE, ESTADO_ENTREGABLE_LABEL, entregableCerrado,
  entregablesDeMacro,
  RESPONSABILIDADES_PROYECTO, RESPONSABILIDAD_LABEL,
  ESFUERZO_NORMAL, nivelDeEsfuerzo,
  esfuerzoDeActividad, esfuerzoDeActividadPersona, esfuerzoResumenActividad,
  macroTieneMicros, responsablesDeActividad, entregablesDeMicro, OPCIONES_DIAS_MICRO,
} from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { useEnTelefono } from '../../lib/use-en-telefono.js';
import {
  Avatar, ChipDeadline, ChipCategoria, DetailPanel, EmptyState, EsfuerzoNivel, textoFactorEsfuerzo,
  IconButton, PeopleGroup, Progress, QuietAction, ViewRegion, abrirEnlace, PageHeader, Cifras,
} from '../../components/ui.jsx';
import {
  IconActividades, IconAgregar, IconHecha, IconExportar, IconImportar, IconArrastrar, IconCronograma, IconEditar, IconDuplicar, IconSeleccionar, IconFijar, IconEliminar, IconEntregable, IconAbrir, IconAlerta, IconRepetir,
  IconAyuda, IconMas,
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
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { opcionActividad, opcionPersona, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import PasosAlCrear, { textosDePasos } from '../../components/PasosAlCrear.jsx';
import PanelNombrar from '../../components/PanelNombrar.jsx';
import { esInternaEn } from '../../lib/cronograma-oficial.js';
import { EntregaRecibida } from '../../components/SubirArchivos.jsx';
import { detectarProyecto, esEvento, feriadosSet, horarioEventoTexto } from '../../lib/domain.js';
import { cambioDeEtapa } from '../../lib/estado-sigue-etapa.js';
import { revisarLista } from '../../lib/lo-que-entregamos.js';
import { cicloDe } from '../../lib/revision.js';
import { estadoDeSerie, fechasDeSerie, nombreDeEntrega, nombreDeSerie, seriesDeMicros } from '../../lib/serie-entregas.js';
import { claveActividadCronograma } from '../../lib/schedule-critical.js';
import { destinoMacroAMicro, macroAMicro, microAMacro, puedeSerMacro } from '../../lib/convertir-actividad.js';
import {
  ESTADOS_CICLO_PROYECTO, estadoCicloProyecto, proyectoAprobado, proyectoEnPausa, proyectoFinalizado,
} from '../../lib/project-lifecycle.js';
import { formalizarCierreProyecto } from '../../lib/project-closure.js';
import { validarIdentidadProyecto } from '../../lib/project-identity.js';
import { esFrente, NATURALEZA_FRENTE, resumenDeFrente, seccionAplica, textoResumenFrente } from '../../lib/frentes.js';
import { personaConFuncion, responsablePorFuncion } from '../../lib/funciones-plan.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { findNavigationModule } from '../../app/navigation.js';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import Personalizar from '../../components/Personalizar.jsx';
import SelectorIconoColor from '../../components/SelectorIconoColor.jsx';
import { iconoDeProyecto } from '../../lib/icono-sugerido.js';
import AsignacionesProyecto from '../../components/AsignacionesProyecto.jsx';
import ControlProyecto from '../../components/ControlProyecto.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import CampoMotivoCambio, { motivoValido, pideMotivoCambio } from '../../components/CampoMotivoCambio.jsx';
import CampoEspera from '../../components/CampoEspera.jsx';
import { esperaActiva, esperaVencida, sugerenciasDeQuien, textoEspera } from '../../lib/esperas.js';
import { MOMENTOS, cuandoMomento, textoMomento, vencioAhora } from '../../lib/momento-dia.js';
import { riesgosDeCascada } from '../../lib/cascada.js';

// «Hora límite» del último día (C3): todo el día o una de tres marcas.
const OPCIONES_MOMENTO = [{ value: 'todo', label: 'Todo el día' }, ...MOMENTOS.map((m) => ({ value: m.id, label: m.etiqueta }))];
import MotivoCambioDialog from './MotivoCambioDialog.jsx';
import { esOficial, tieneCronogramaOficial } from '../../lib/cronograma-oficial.js';
import AppDateField from '../../components/AppDateField.jsx';
import SelectorHora from '../../components/SelectorHora.jsx';
import SelectorEsfuerzo from '../../components/SelectorEsfuerzo.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { esVentanaCronograma } from '../../lib/entre-ventanas.js';
import CabeceraDeVentana from './CabeceraDeVentana.jsx';
import Gantt from './Gantt.jsx';
import ProjectClosurePanel from './ProjectClosurePanel.jsx';
import InsumosEntregables from './InsumosEntregables.jsx';
import ActivityCompletionControl from './ActivityCompletionControl.jsx';
import EdicionEnFila from './EdicionEnFila.jsx';
import { accionesRealizacion, aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import MencionesBitacora from '../../components/MencionesBitacora.jsx';
import HistorialActividad from '../../components/HistorialActividad.jsx';
import '../../components/pista-primer-uso.css';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import BarraLote from './BarraLote.jsx';
import { aplicarLote, resumenLote } from '../../lib/lote.js';
import ProjectStudyPhase from './ProjectStudyPhase.jsx';
import ProjectBudget from './ProjectBudget.jsx';
import FechasClaveFicha from './FechasClaveFicha.jsx';
import PropuestaEconomicaFicha from './PropuestaEconomicaFicha.jsx';
import { moduloActivo } from '../../lib/modulos.js';
import DatosProyectoFicha from './DatosProyectoFicha.jsx';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import PlanEnFicha from './PlanEnFicha.jsx';
import { Destacado } from '../../components/Piezas.jsx';
import PropuestaTecnicaFicha from './PropuestaTecnicaFicha.jsx';
import TuParteProyecto, { EquipoDelProyecto } from '../../components/TuParteProyecto.jsx';
import { MarcaEstado, TONO_ENTREGABLE } from '../../components/Estado.jsx';
import './proyectos.css';
import IniciativasFrente from './IniciativasFrente.jsx';
import './project-contracts.css';
import { DURACION_AVISO } from '../../lib/avisos.js';
import { colorPintado } from '../../lib/colorProyecto.js';

// Proyección del ciclo del entregable en el Plan: el estado pertenece a
// Entregables, pero aquí se avanza con el MISMO mutador (updSub). El tono sale
// de TONO_ENTREGABLE (Estado.jsx), igual en todas las vistas.
const siguienteEstadoEntregable = (estado) => {
  const indice = ESTADO_ENTREGABLE.indexOf(estado);
  return ESTADO_ENTREGABLE[(indice + 1) % ESTADO_ENTREGABLE.length];
};

// Opciones de responsable para los selectores de Astryx (D6). El MultiSelector
// guarda `responsableIds`: varias personas pueden hacer juntas una actividad y
// cada asignada carga el esfuerzo completo (regla del dominio).
const opcionesResponsables = (data) =>
  responsablesActivos(data).map((r) => opcionPersona(r));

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
// tiene esa función en el proyecto. Si se elige a mano, ya no cambia.
const conNombreYQuien = (data, form, nombre) => {
  if (form.id || form.quienElegido || !moduloActivo(data.ajustes, 'equipo')) return { ...form, nombre };
  const propuesta = responsablePorFuncion(data, form.proyectoId, nombre);
  const quienInicial = form.quienInicial ?? { ids: form.responsableIds ?? [], esfuerzo: form.esfuerzoPorResponsable, funcion: form.quienFuncion ?? null };
  const ids = propuesta ? [propuesta.persona.id] : quienInicial.ids;
  return {
    ...form, nombre, quienInicial, responsableIds: ids, quienFuncion: propuesta?.funcion ?? quienInicial.funcion,
    esfuerzoPorResponsable: reconciliarEsfuerzoPersona(ids, { ...quienInicial.esfuerzo, ...form.esfuerzoPorResponsable }),
  };
};
const conQuien = (form, ids) => ({
  ...form, responsableIds: ids, quienElegido: true, quienFuncion: null,
  esfuerzoPorResponsable: reconciliarEsfuerzoPersona(ids, form.esfuerzoPorResponsable),
});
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
  nuevoSolicitado = false, onNuevoAtendido, actividadSolicitada = null, onActividadAtendida,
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
      else {
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(new Blob([contenido], { type: 'text/markdown;charset=utf-8' }));
        enlace.download = nombre;
        enlace.click();
        setTimeout(() => URL.revokeObjectURL(enlace.href), 0);
      }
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
  const [dialogoNuevo, setDialogoNuevo] = useState(false);
  const [poniendoAlDia, setPoniendoAlDia] = useState(false);
  const ponerAlDiaRef = useRef(null);
  // Diálogos de macro/micro elevados: los abren Actividades Y Cronograma,
  // en modo crear (sin id) o editar (con id).
  const [formMacro, setFormMacro] = useState(null);
  const [formMicro, setFormMicro] = useState(null);
  const [formEtapaCronograma, setFormEtapaCronograma] = useState(null);
  const [actividadEliminar, setActividadEliminar] = useState(null);
  const seccionActiva = normalizarSeccion(seccion);
  // «Nuevo proyecto» vive en el selector del sidebar; llega como ?nuevo=1.
  useEffect(() => {
    if (!nuevoSolicitado) return;
    setDialogoNuevo(true);
    onNuevoAtendido?.();
  }, [nuevoSolicitado, onNuevoAtendido]);

  const proyectoEnRuta = data.proyectos.find((p) => p.id === proyectoId) ?? null;
  const proyecto = proyectoEnRuta ?? data.proyectos[0] ?? null;
  // Sin proyecto válido en la ruta pero con proyectos disponibles: fija un id
  // canónico para que URL, sidebar y contenido nunca describan objetos distintos.
  useEffect(() => {
    if ((!proyectoId || !proyectoEnRuta) && proyecto && navegar) {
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
  // la mesa de edición de coordinación.
  const esFrenteInterno = esFrente(proyecto);
  const seccionVisible = (estaFinalizado && !['ficha', 'presupuesto', 'cierre'].includes(seccionActiva))
    || !seccionAplica(proyecto, seccionActiva)
    ? 'ficha'
    : vistaDelEquipo && seccionActiva === 'plan-trabajo' ? 'cronograma' : seccionActiva;
  const entregablesActividadEliminar = actividadEliminar?.kind === 'macro' && proyecto
    ? entregablesDeMacro(proyecto, actividadEliminar.id)
    : [];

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

  // Desde el cronograma, las fechas no se guardan aquí: el cambio se explica
  // en una nota (ExplicarCambio.jsx, dueño 23 dic). Volver algo un evento de
  // un día no es mover su fecha.
  const [porExplicar, setPorExplicar] = useState(null);
  const seExplica = (form, original) => form?.editor === 'cronograma' && Boolean(original) && Boolean(form.evento) === Boolean(original.evento);
  const fechasMovidas = (kind, form, original) => {
    if (!original) return null;
    const ahora = kind === 'macro' ? { inicio: form.inicio, fin: form.fin } : { fecha: form.fecha, dias: form.dias ?? 1 };
    return Object.entries(ahora).some(([campo, v]) => (original[campo] ?? 1) !== v) ? ahora : null;
  };
  // Lo que se guarda en el momento: todo, o todo menos las fechas.
  const sinFechasPorExplicar = (kind, form, original, campos) => {
    if (!seExplica(form, original)) return campos;
    const ahora = fechasMovidas(kind, form, original);
    if (ahora) setPorExplicar({ kind, id: form.id, ahora });
    return Object.fromEntries(Object.entries(campos).filter(([campo]) => !['inicio', 'fin', 'fecha', 'dias'].includes(campo)));
  };

  const guardarMacro = () => {
    const { id, proyectoId: actividadProyectoId, editor, motivo, ...todos } = formMacro;
    const campos = sinFechasPorExplicar('macro', formMacro, macroOriginal, todos);
    mutate(id ? mut.updMacro(id, campos, motivo?.trim() ? { motivo } : {}) : mut.addMacro({ proyectoId: actividadProyectoId ?? proyecto.id, ...campos }));
    setFormMacro(null);
  };
  // L6: una micro pasa a macro y una macro corta a micro, con Deshacer.
  // Lo que no se guardó en el diálogo se descarta, como al cerrarlo.
  const convertirActividad = (tipo, id) => {
    const lista = tipo === 'macro' ? data.macros : data.micros;
    const nombre = lista.find((a) => a.id === id)?.nombre ?? 'La actividad';
    const padre = tipo === 'macro' ? destinoMacroAMicro(data, id).padre : null;
    aplicarConDeshacer({
      toast: toastProyecto, mutate, colecciones: ['macros', 'micros', 'proyectos'], uniqueID: 'convertir-actividad',
      cambio: tipo === 'macro' ? macroAMicro(id) : microAMacro(id),
      mensaje: tipo === 'macro' ? `"${nombre}" ahora es micro de "${padre?.nombre}"` : `"${nombre}" ahora es una macro`,
    });
    setFormMacro(null);
    setFormMicro(null);
  };
  const guardarMicro = () => {
    const { id, proyectoId: actividadProyectoId, editor, motivo, repetir, hasta, cadaSemanas, conEntregable, pasosNuevos, ...todos } = formMicro;
    const campos = sinFechasPorExplicar('micro', formMicro, microOriginal, todos);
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
        mensaje: `${fechasSerieForm.length} entregas de "${campos.nombre.trim()}" creadas${conEntregable !== false ? ', cada una con su entregable' : ''}`,
      });
      setFormMicro(null);
      return;
    }
    mutate(id ? mut.updMicro(id, campos, motivo?.trim() ? { motivo } : {}) : mut.addMicro({ proyectoId: actividadProyectoId ?? proyecto.id, ...campos, pasos: textosDePasos(pasosNuevos) }));
    setFormMicro(null);
  };
  // Cronograma estricto con plan aprobado: al mover una fecha se pide el motivo.
  const macroOriginal = formMacro?.id ? data.macros.find((m) => m.id === formMacro.id) : null;
  // Cambiar la fecha de algo oficial pide el motivo (U5, dueño 1 oct); si en
  // el mismo diálogo se marca como interno, ya no.
  const conOficialDelForm = (original, form) => (original && typeof form?.oficial === 'boolean' ? { ...original, oficial: form.oficial } : original);
  const mueveMacro = Boolean(formMacro && fechasMovidas('macro', formMacro, macroOriginal));
  const pideMotivoMacro = mueveMacro && !seExplica(formMacro, macroOriginal) && pideMotivoCambio(proyectoFormMacro, conOficialDelForm(macroOriginal, formMacro), 'macro');
  const microOriginal = formMicro?.id ? data.micros.find((mi) => mi.id === formMicro.id) : null;
  const mueveMicro = Boolean(formMicro && fechasMovidas('micro', formMicro, microOriginal));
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
      { valor: `${progresoProyecto(data, proyecto.id)}%`, etiqueta: 'de avance' },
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
              actions={<button className="btn-cta" onClick={() => setDialogoNuevo(true)}><IconAgregar aria-hidden="true" /> Nuevo proyecto</button>}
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
                  onEditarMacro={(m) => setFormMacro({
                    id: m.id, proyectoId: m.proyectoId, etapaId: m.etapaId, nombre: m.nombre,
                    inicio: m.inicio, fin: m.fin, responsableIds: responsablesDeActividad(m),
                    esfuerzo: esfuerzoDeActividad(m),
                    predecesoraClave: m.predecesoraClave ?? null, evento: Boolean(m.evento),
                    horaInicio: m.horaInicio ?? '', horaFin: m.horaFin ?? '', editor: 'cronograma',
                    ...(m.espera ? { espera: m.espera } : {}), ...(m.momento ? { momento: m.momento } : {}),
                    ...(m.producto ? { producto: m.producto } : {}),
                  })}
                  onEditarMicro={(mi) => setFormMicro({
                    id: mi.id, proyectoId: mi.proyectoId, macroId: mi.macroId, nombre: mi.nombre,
                    fecha: mi.fecha, dias: mi.dias ?? 1, responsableIds: responsablesDeActividad(mi),
                    esfuerzo: esfuerzoDeActividad(mi),
                    predecesoraClave: mi.predecesoraClave ?? null, editor: 'cronograma',
                    ...(mi.espera ? { espera: mi.espera } : {}), ...(mi.momento ? { momento: mi.momento } : {}),
                  })}
                  cambioSolicitado={porExplicar} onCambioAtendido={() => setPorExplicar(null)}
                  onEditarEtapa={(etapa) => setFormEtapaCronograma({
                    id: etapa.id, proyectoId: etapa.proyectoId, nombre: etapa.nombre,
                    inicio: etapa.inicio, fin: etapa.fin, editor: 'cronograma',
                  })}
                  onIrAFicha={(actividad, pid) => (pid ?? proyecto?.id) && irA(`/proyectos/${encodeURIComponent(pid ?? proyecto.id)}/plan-trabajo${actividad ? `?actividad=${encodeURIComponent(actividad)}` : ''}`)}
                  onAbrirEntregables={(pid, id, { editar = false } = {}) => irA(`/proyectos/${pid}/insumos-entregables${id ? `?entregable=${encodeURIComponent(id)}${editar ? '&editar=1' : ''}` : ''}`)}
                  onSeleccionarProyecto={setProyectoId}
                  actividadSolicitada={actividadSolicitada} onActividadAtendida={onActividadAtendida}
                />
              )}
              {seccionVisible === 'plan-trabajo' && (
                <PlanTrabajo data={data} proyecto={proyecto} mutate={mutate}
                  actividadSolicitada={actividadSolicitada} onActividadAtendida={onActividadAtendida}
                  setFormMacro={setFormMacro} setFormMicro={setFormMicro}
                  setFormEtapa={setFormEtapaCronograma}
                  onEliminar={(kind, actividad) => setActividadEliminar({ kind, id: actividad.id, nombre: actividad.nombre })}
                  onAbrirCronograma={(actividad) => irA(`/proyectos/${proyecto.id}/cronograma${typeof actividad === 'string' ? `?actividad=${encodeURIComponent(actividad)}` : ''}`)}
                  onImportarExcel={() => navegar?.(`/proyectos/${proyecto.id}/cronograma?importar=1`)}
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
      {dialogoNuevo && (
        <DialogoNuevoProyecto
          data={data}
          onCrear={(campos) => {
            let nuevoId = null;
            mutate((d) => {
              const nd = mut.addProyecto(campos)(d);
              // React puede volver a correr esta función (modo estricto) y
              // crear otro id: vale el primero, que es el que queda guardado.
              nuevoId ??= nd._nuevoProyectoId;
              const { _nuevoProyectoId, ...limpio } = nd;
              return limpio;
            });
            const idCreado = nuevoId;
            if (idCreado) {
              navegar(`/proyectos/${idCreado}/ficha`);
              // El siguiente paso de un proyecto nuevo es su plan: se ofrece
              // en el aviso, sin sacar al dueño de la ficha.
              let cerrar = null;
              cerrar = toastProyecto({
                body: campos.naturaleza === NATURALEZA_FRENTE
                  ? 'Frente creado. El siguiente paso es crear su primera iniciativa.'
                  : 'Proyecto creado. El siguiente paso es definir sus fases.',
                uniqueID: 'proyecto-creado',
                autoHideDuration: DURACION_AVISO,
                endContent: <Button label={campos.naturaleza === NATURALEZA_FRENTE ? 'Ir al plan' : 'Definir fases'} variant="ghost" onClick={() => { cerrar?.(); irA(`/proyectos/${idCreado}/plan-trabajo`); }} />,
              });
            }
            setDialogoNuevo(false);
          }}
          onCerrar={() => setDialogoNuevo(false)}
        />
      )}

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
            {formMacro.editor !== 'cronograma' && <TextInput
              label="Nombre"
              value={formMacro.nombre}
              placeholder={esFrente(proyectoFormMacro) ? 'Guía de uso de la herramienta de campo' : 'Despliegue de campo en la zona norte'}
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
                      onCambio={(v) => setFormMacro({ ...formMacro, horaInicio: v ?? '' })} />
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
                  options={opcionesResponsables(data)}
                  renderOption={renderOpcionTarjeta}
                  value={formMacro.responsableIds ?? []}
                  onChange={(ids) => setFormMacro(conQuien(formMacro, ids))} />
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
              {formMacro.id && (
                <Button label="Eliminar" variant="destructive"
                  onClick={() => setActividadEliminar({ kind: 'macro', id: formMacro.id, nombre: formMacro.nombre })} />
              )}
              {formMacro.id && destinoMacroAMicro(data, formMacro.id).padre && (
                <Button label="Convertir en micro" variant="ghost" onClick={() => convertirActividad('macro', formMacro.id)} />
              )}
              <AvisoFaltante id="faltante-macro" accion={formMacro.id ? 'guardar' : (esFrente(proyectoFormMacro) ? 'crear la iniciativa' : 'crear la macro')} faltantes={faltantesMacro} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormMacro(null)} />
              <Button label={mueveMacro && seExplica(formMacro, macroOriginal) ? 'Continuar' : formMacro.id ? 'Guardar cambios' : (esFrente(proyectoFormMacro) ? 'Crear iniciativa' : 'Crear macro')} variant="primary" {...motivoFaltante('faltante-macro', faltantesMacro)}
                isDisabled={!formMacro.nombre || !formMacro.inicio || !formMacro.fin || !horarioMacroValido || esperaIncompleta(formMacro.espera)}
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
                  options={opcionesResponsables(data)}
                  renderOption={renderOpcionTarjeta}
                  value={formMicro.responsableIds ?? []}
                  onChange={(ids) => setFormMicro(conQuien(formMicro, ids))} />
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
                            <span className="form-contexto-rango tnum">{fmtCorto(fecha)}{feriadosSet(data).has(fecha) ? ', feriado' : ''}</span>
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
              onChange={(v) => setFormMicro({ ...formMicro, macroId: v })} />}
            {<div className="form-dependency">
              <Selector label="Depende de" placeholder="Sin dependencia" hasClear renderOption={renderOpcionTarjeta}
                options={opcionesPredecesoras(data, proyectoFormMicro?.id ?? '', formMicro.id ? claveActividadCronograma('micro', formMicro.id) : null)}
                value={formMicro.predecesoraClave ?? undefined}
                onChange={(v) => setFormMicro({ ...formMicro, predecesoraClave: v ?? null })} />
              <p className="panel-hint">La dependencia permite identificar macros y micros sin margen antes de la fecha final. No mueve las fechas.</p>
            </div>}
            <div className="dialog-actions">
              {formMicro.id && (
                <Button label="Eliminar" variant="destructive"
                  onClick={() => setActividadEliminar({ kind: 'micro', id: formMicro.id, nombre: formMicro.nombre })} />
              )}
              {formMicro.id && puedeSerMacro(data, formMicro.id) && (
                <Button label="Convertir en macro" variant="ghost" onClick={() => convertirActividad('micro', formMicro.id)} />
              )}
              <AvisoFaltante id="faltante-micro" accion={formMicro.id ? 'guardar' : repetirSerie ? 'crear las entregas' : 'crear la micro'} faltantes={faltantesMicro} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormMicro(null)} />
              <Button label={mueveMicro && seExplica(formMicro, microOriginal) ? 'Continuar' : formMicro.id ? 'Guardar cambios' : repetirSerie ? `Crear ${fechasSerieForm.length === 1 ? '1 entrega' : `${fechasSerieForm.length} entregas`}` : 'Crear micro'} variant="primary" {...motivoFaltante('faltante-micro', faltantesMicro)}
                isDisabled={!formMicro.nombre || !formMicro.fecha || (repetirSerie && fechasSerieForm.length === 0) || esperaIncompleta(formMicro.espera)}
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
              {formEtapaCronograma.id && (
                <IconButton danger label="Eliminar fase" tooltip="Eliminar fase" Icon={IconEliminar}
                  onClick={() => setActividadEliminar({ kind: 'fase', id: formEtapaCronograma.id, proyectoId: formEtapaCronograma.proyectoId, nombre: formEtapaCronograma.nombre })} />
              )}
              <AvisoFaltante id="faltante-fase" accion={formEtapaCronograma.id ? 'guardar' : 'crear la fase'} faltantes={faltantesFase} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormEtapaCronograma(null)} />
              <Button label={formEtapaCronograma.id ? 'Guardar cambios' : 'Crear fase'} variant="primary" {...motivoFaltante('faltante-fase', faltantesFase)}
                isDisabled={!formEtapaCronograma.nombre.trim() || !formEtapaCronograma.inicio || !formEtapaCronograma.fin || formEtapaCronograma.inicio > formEtapaCronograma.fin}
                onClick={() => {
                  const campos = {
                    nombre: formEtapaCronograma.nombre.trim(),
                    inicio: formEtapaCronograma.inicio,
                    fin: formEtapaCronograma.fin,
                  };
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
        <ConfirmActionDialog
          title={`Eliminar ${actividadEliminar.kind}`}
          subtitle={`Plan de ${proyecto?.codigo ?? 'este proyecto'}`}
          tone="destructive"
          confirmLabel={`Eliminar ${actividadEliminar.kind}`}
          details={[
            { label: 'Elemento', value: actividadEliminar.nombre },
            ...(entregablesActividadEliminar.length ? [{ label: 'Entregables vinculados', value: `${entregablesActividadEliminar.length} quedarán sin actividad vinculada` }] : []),
          ]}
          note={entregablesActividadEliminar.length
            ? 'Se quitarán sus dependencias. Los entregables se conservan con la última fecha de la macro, pero ya no impedirán cerrarla.'
            : 'Se quitarán sus dependencias. Esta acción no se puede deshacer.'}
          onClose={() => setActividadEliminar(null)}
          onConfirm={() => {
            if (actividadEliminar.kind === 'macro') {
              mutate(mut.delMacro(actividadEliminar.id));
              setFormMacro(null);
            } else if (actividadEliminar.kind === 'micro') {
              mutate(mut.delMicro(actividadEliminar.id));
              setFormMicro(null);
            } else {
              mutate(mut.delSub(actividadEliminar.proyectoId, 'etapas', actividadEliminar.id));
              setFormEtapaCronograma(null);
            }
            setActividadEliminar(null);
          }}
        >
          Revisa el nombre y confirma que este elemento ya no forma parte del plan de trabajo.
        </ConfirmActionDialog>
      )}
    </div>
  );
}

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
  const funcionesPendientes = RESPONSABILIDADES_PROYECTO.filter((funcion) => !funcionesCubiertas.has(funcion));
  const hoy = hoyISO();
  const entregablesPorFecha = [...proyecto.entregables].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const siguienteEntregable = entregablesPorFecha.find((item) => !entregableCerrado(item)) ?? null;
  // Con la fecha por definir, la guardada es provisional: no se anuncia.
  const proximaEntrega = entregablesPorFecha.find((item) => !entregableCerrado(item) && !item.porDefinir) ?? null;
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
                    {compromiso.fecha && <small className="tnum">{fmtCorto(compromiso.fecha)}</small>}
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

  const datosFicha = (
    <DatosProyectoFicha data={data} proyecto={proyecto} esLectura={esLectura} mutate={mutate} onNavegar={onNavegar}
      edicion={edicionDatos} setEdicion={setEdicionDatos} />
  );

  return (
    <div className={`ficha ${finalizado || faltaEntregamos ? 'tiene-aviso' : ''}`}>
      {finalizado && (
        <aside className="panel proyecto-finalizado-aviso" role="status">
          <span><span className="micro-label">Histórico protegido</span><strong>Proyecto finalizado: datos en solo lectura</strong><p>{conCierre ? 'Para volver a editarlo, reábrelo desde su acta de cierre.' : 'Para volver a editarlo, reábrelo.'}</p></span>
          {conCierre
            ? <button className="btn-cta" onClick={() => onNavegar('cierre')}>Revisar cierre y reabrir</button>
            : <button className="btn-cta" onClick={reabrir}>Reabrir proyecto</button>}
        </aside>
      )}
      {faltaEntregamos && (
        <aside className="panel ficha-aviso-entregamos" role="status">
          <span><strong>Falta definir lo que entregamos</strong><p>{faltaEntregamos}</p></span>
          <button className="btn-ghost" onClick={() => onNavegar('insumos-entregables')}>Ir a lo que entregamos</button>
        </aside>
      )}
      {/* En el teléfono, el equipo abre en lo suyo antes que en la etapa (23 dic). */}
      {vistaDelEquipo && enTelefono && <TuParteProyecto data={data} proyecto={proyecto} onNavegar={onNavegar} />}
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
          <span className="ficha-cabecera-sub">{esFrente(proyecto) ? 'Trabajo interno' : (proyecto.cliente || 'Sin cliente')}</span>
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
            {proximaEntrega && !finalizado && (
              <Destacado etiqueta="Próxima entrega" valor={conDia(deIso(proximaEntrega.fecha))} tono={proximaEntrega.fecha < hoy ? 'danger' : undefined} className="ficha-dato-entrega">
                <small className="tnum">{textoFalta(diffDays(hoy, proximaEntrega.fecha))}</small>
                <button type="button" className="ficha-dato-nombre" onClick={() => onNavegar(`insumos-entregables?entregable=${encodeURIComponent(proximaEntrega.id)}`)}>{proximaEntrega.nombre}</button>
              </Destacado>
            )}
            {proyecto.deadline && (
              <Destacado etiqueta={proyecto.confianzaFin === 'confirmada' ? 'Fecha final' : 'Fecha final estimada'} valor={conDia(deIso(proyecto.deadline))}
                tono={finalizado ? undefined : proyecto.deadline < hoy ? 'danger' : undefined}>
                {!finalizado && <small className="tnum">{textoFalta(diffDays(hoy, proyecto.deadline))}</small>}
                {avance > 0 && <span className="ficha-dato-avance"><Progress pct={avance} /><span className="tnum">{avance} % de avance</span></span>}
              </Destacado>
            )}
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

      <div className="ficha-columnas">
        <div className="ficha-col-main">
          {/* Vistas por rol (16 dic, E3): el equipo abre en lo suyo. */}
          {vistaDelEquipo && !enTelefono && <TuParteProyecto data={data} proyecto={proyecto} onNavegar={onNavegar} />}
          {!esFrente(proyecto) && <CampoProyecto key={proyecto.id} data={data} proyecto={proyecto} mutate={mutate} soloLectura={finalizado || (soloLectura && !vistaDelEquipo)} />}
          {esFrente(proyecto) && <IniciativasFrente data={data} proyecto={proyecto} onNavegar={onNavegar} enPausa={enPausa} onAlternarPausa={esLectura || finalizado ? null : alternarPausa} />}
          {!esFrente(proyecto) && <PlanEnFicha data={data} proyecto={proyecto} esLectura={esLectura || vistaDelEquipo} onNavegar={onNavegar} />}
          {/* La última fila se reparte: el alcance que se pactó y lo que se
              viene conversando del proyecto, lado a lado. Un frente interno
              no tiene alcance pactado con nadie. */}
          {/* Hacia el equipo, el alcance solo si está escrito; «Lo conversado»
              es lectura de coordinación (vistas por rol, 16 dic, E3). */}
          {!esFrente(proyecto) && !vistaDelEquipo && (
            <div className="ficha-fila-final" data-apilada={(sinConversar && Boolean(proyecto.propuesta?.trim())) || undefined}>
              <PropuestaTecnicaFicha proyecto={proyecto} esLectura={esLectura} mutate={mutate} />
              {regionConversado}
            </div>
          )}
          {!esFrente(proyecto) && vistaDelEquipo && proyecto.propuesta?.trim() && (
            <PropuestaTecnicaFicha proyecto={proyecto} esLectura mutate={mutate} />
          )}

          {!esFrente(proyecto) && !vistaDelEquipo && datosFicha}
          {/* Revisión estética 16 dic, punto 8: Equipo y funciones va bajo
              los datos; en la columna lateral dejaba un hueco grande aquí. */}
          {vistaDelEquipo && !esFrente(proyecto) && <EquipoDelProyecto data={data} proyecto={proyecto} />}
          {moduloActivo(data.ajustes, 'equipo') && !esFrente(proyecto) && !vistaDelEquipo && <ViewRegion
            // Un proyecto recién creado decía «0 personas asignadas», una barra
            // toda gris y las siete funciones en fila: tres veces lo mismo.
            title="Equipo"
            meta={funcionesCubiertas.size > 0 ? <span className="tnum">{funcionesCubiertas.size}/{RESPONSABILIDADES_PROYECTO.length} funciones</span> : null}
            className="ficha-resumen-card"
          >
            {/* Quiénes son, con su avatar y su nombre (18 dic): la barra con su
                leyenda («Con responsable 4 · Sin asignar 3») repetía «4/7
                funciones» y el título decía cuántas personas sin decir quiénes. */}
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
              <p className="ficha-resumen-alerta">Falta asignar quién coordina y quién ejecuta</p>
            ) : funcionesPendientes.length > 0 ? (
              <p className="ficha-resumen-alerta">
                Funciones sin responsable: {funcionesPendientes.map((funcion) => RESPONSABILIDAD_LABEL[funcion]).join(', ')}
              </p>
            ) : (
              <p>Las siete funciones tienen responsable.</p>
            )}
            {!esLectura && <QuietAction onClick={() => onNavegar?.('roles')}>Abrir funciones</QuietAction>}
          </ViewRegion>}
        </div>

        <aside className="ficha-resumenes" aria-label="Resumen del proyecto">
          {esFrente(proyecto) && regionConversado}
          {esFrente(proyecto) && datosFicha}
          {!esFrente(proyecto) && <FechasClaveFicha data={data} proyecto={proyecto} aprobado={proyectoAprobado(proyecto)} onNavegar={onNavegar}
            onEditarCampo={esLectura ? null : (campo) => setEdicionDatos({ foco: campo })} />}
          {moduloActivo(data.ajustes, 'presupuesto') && !esFrente(proyecto) && <PropuestaEconomicaFicha data={data} proyecto={proyecto} onNavegar={onNavegar} />}
          {/* Con todo pendiente y sin insumos, repetía la cuenta de "Fechas clave". */}
          {(esFrente(proyecto) ? proyecto.entregables.length > 0
            : proyecto.entregables.length === 0 || insumosPendientes > 0 || entregablesPor.pendiente !== proyecto.entregables.length) && <ViewRegion
            title={proyecto.entregables.length === 0 ? `Sin ${palabraProducto}s todavía` : `${proyecto.entregables.length} ${proyecto.entregables.length === 1 ? palabraProducto : `${palabraProducto}s`}`}
            meta={proyecto.insumos.length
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
                {/* El próximo ya encabeza «Fechas clave», con su fecha y su plazo. */}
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

const textoFalta = (dias) => (dias === 0 ? 'hoy' : dias === 1 ? 'mañana'
  : dias > 0 ? `en ${dias} días` : `venció hace ${-dias} ${dias === -1 ? 'día' : 'días'}`);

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

function PlanTrabajo({ data, proyecto, mutate, actividadSolicitada = null, onActividadAtendida, setFormMacro, setFormMicro, setFormEtapa, onAbrirEntregables, onAbrirCronograma, onImportarExcel, onEliminar }) {
  const [verGlosario, setVerGlosario] = useState(false);
  // El esfuerzo por persona es del módulo de equipo (Ajustes › Módulos).
  const conEquipo = moduloActivo(data.ajustes, 'equipo');
  const [inspeccion, setInspeccion] = useState(null);
  // Quien abrió el detalle recibe el foco al cerrarlo.
  const disparadorInspeccionRef = useRef(null);
  // Reordenamiento por arrastre entre pares del mismo tipo: fases entre sí,
  // macros en cualquier fase y micros en cualquier macro. Soltar sobre otra
  // actividad la deja antes o después de ella, según la mitad bajo el mouse;
  // sobre el contenedor (fase o macro), al final de él.
  const [arrastre, setArrastre] = useState(null); // { tipo, id, parentId }
  const [sobre, setSobre] = useState(null); // { tipo, id, parentId, posicion }
  // Colapso por fase y por macro: reduce el ruido visual y facilita el arrastre.
  const [colapsadas, setColapsadas] = useState(() => new Set());
  // Duplicar pide confirmación: el botón queda junto a Editar y un clic
  // accidental sumaba una fila al plan sin aviso previo.
  const [porDuplicar, setPorDuplicar] = useState(null); // { kind, actividad, disparador }
  const macros = macrosDe(data, proyecto.id);
  const micros = microsDe(data, proyecto.id);
  const microsSinMacro = micros.filter((mi) => !mi.macroId || !macros.some((m) => m.id === mi.macroId));
  const macrosSinFase = macros.filter((m) => !proyecto.etapas.some((e) => e.id === m.etapaId));
  // Lo recién creado (fase, macro o micro) llega con una marca y queda a la vista.
  const recientes = useRecienAgregados([...proyecto.etapas.map((e) => e.id), ...macros.map((m) => m.id), ...micros.map((mi) => mi.id)]);
  // Frente interno: el plan son iniciativas (macros) sin fases obligatorias.
  const frente = esFrente(proyecto);
  const nuevaIniciativa = () => setFormMacro({
    proyectoId: proyecto.id, etapaId: null, nombre: '', inicio: hoyISO(), fin: addDays(hoyISO(), 13),
    responsableIds: [], esfuerzoPorResponsable: reconciliarEsfuerzoPersona([]), predecesoraClave: null, editor: 'plan',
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

  const estaColapsada = (id) => colapsadas.has(id);
  const alternarColapso = (id) => setColapsadas((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const todoColapsado = proyecto.etapas.length > 0 && proyecto.etapas.every((e) => colapsadas.has(e.id));
  const alternarTodo = () => setColapsadas(() => (todoColapsado ? new Set() : new Set(proyecto.etapas.map((e) => e.id))));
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
    || (arrastre.tipo === tipo && (tipo !== 'etapa' || arrastre.parentId === parentId))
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
  const toast = useToast();
  // El último movimiento también se deshace con ⌘Z (Ctrl+Z), aunque el aviso
  // ya se haya cerrado; solo una vez, y nunca mientras se escribe en un campo.
  const ultimoMovimientoRef = useRef(null);
  useEffect(() => {
    const alTeclear = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.key.toLowerCase() !== 'z') return;
      const destino = event.target;
      if (destino?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      const ultimo = ultimoMovimientoRef.current;
      if (!ultimo) return;
      event.preventDefault();
      ultimoMovimientoRef.current = null;
      mutate(ultimo.deshacible.deshacer);
      setRecienMovida(ultimo.movidaId);
      toast({ body: 'Se deshizo el último movimiento', uniqueID: 'plan-movida' });
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [mutate, toast]);
  const moverConDeshacer = (cambio, inverso, movidaId, mensaje = null) => {
    const deshacible = cambioDeshacible(cambio, { siCambioDespues: inverso });
    mutate(deshacible.aplicar);
    setRecienMovida(movidaId);
    ultimoMovimientoRef.current = { deshacible, movidaId };
    const nombre = [...proyecto.etapas, ...macros, ...micros].find((item) => item.id === movidaId)?.nombre ?? '';
    let cerrar = null;
    cerrar = toast({
      body: mensaje ?? `Se movió "${nombre}"`,
      uniqueID: 'plan-movida',
      // Tiempo para notar el error y deshacerlo (se pausa con el mouse encima).
      autoHideDuration: DURACION_AVISO,
      endContent: (
        <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
          mutate(deshacible.deshacer);
          setRecienMovida(movidaId);
          if (ultimoMovimientoRef.current?.deshacible === deshacible) ultimoMovimientoRef.current = null;
          cerrar?.();
        }} />
      ),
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
    ultimoMovimientoRef.current = { deshacible, movidaId: id };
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
    title: `${{ macro: 'Arrástrala para cambiar su orden o llevarla a otra fase', micro: 'Arrástrala para cambiar su orden o llevarla a otra macro' }[tipo] ?? 'Arrástrala para cambiar el orden de las fases'}. Con el teclado, flechas arriba y abajo; ⌘Z deshace el último movimiento`,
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
  const editarMacro = (m) => setFormMacro({
    id: m.id, proyectoId: m.proyectoId, etapaId: m.etapaId, nombre: m.nombre, inicio: m.inicio, fin: m.fin,
    responsableIds: responsablesDeActividad(m),
    esfuerzoPorResponsable: esfuerzoPersonaInicial(m, responsablesDeActividad(m)),
    predecesoraClave: m.predecesoraClave ?? null, evento: Boolean(m.evento),
    horaInicio: m.horaInicio ?? '', horaFin: m.horaFin ?? '', editor: 'plan',
    ...(m.espera ? { espera: m.espera } : {}),
    ...(m.momento ? { momento: m.momento } : {}),
    ...(m.producto ? { producto: m.producto } : {}),
  });
  const editarMicro = (mi) => setFormMicro({
    id: mi.id, proyectoId: mi.proyectoId, macroId: mi.macroId, nombre: mi.nombre, fecha: mi.fecha,
    dias: mi.dias ?? 1, responsableIds: responsablesDeActividad(mi),
    esfuerzoPorResponsable: esfuerzoPersonaInicial(mi, responsablesDeActividad(mi)),
    predecesoraClave: mi.predecesoraClave ?? null, editor: 'plan',
    ...(mi.espera ? { espera: mi.espera } : {}),
    ...(mi.momento ? { momento: mi.momento } : {}),
  });
  const editarEtapa = (etapa) => setFormEtapa({
    id: etapa.id, proyectoId: proyecto.id, nombre: etapa.nombre, inicio: etapa.inicio, fin: etapa.fin, editor: 'plan',
  });
  // Realizada, reabierta o cambio de estado: aviso con Deshacer (U6).
  const realizacion = accionesRealizacion({ toast, mutate, data });
  // Edición en la fila (U9): F2, doble clic o el lápiz; guarda con Deshacer.
  const [editandoFila, setEditandoFila] = useState(null);
  // Plegar, ordenar o agregar: lo demás se desliza a su nuevo lugar.
  const clavePlan = [
    proyecto.etapas, macros, micros, proyecto.entregables,
  ].map((lista) => lista.map((x) => `${x.id}${x.etapaId ?? ''}${x.macroId ?? ''}${x.microId ?? ''}`).join()).concat([...colapsadas].join(), seleccionando, editandoFila?.id).join('|');
  // Fecha oficial cambiada en la fila: el motivo se pide aparte (U5).
  const [motivoFila, setMotivoFila] = useState(null);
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
    if (!pedirMotivo) { setEditandoFila(null); enfocarFila(actividad.id); }
    if (!Object.keys(patch).length) return;
    const actualizar = kind === 'macro' ? mut.updMacro : mut.updMicro;
    const deshacible = cambioDeshacible(actualizar(actividad.id, patch), {
      siCambioDespues: actualizar(actividad.id, inversoDeFila(actividad, patch)),
    });
    mutate(deshacible.aplicar);
    // Una fecha oficial no cambia sin motivo: se pide ya, y cancelar deshace.
    const mueveFechas = ['inicio', 'fin', 'fecha', 'dias'].some((campo) => Object.hasOwn(patch, campo));
    if (mueveFechas && pideMotivoCambio(proyecto, actividad, kind)) {
      const nombre = patch.nombre ?? actividad.nombre;
      if (pedirMotivo) pedirMotivo({ nombre, alCancelar: () => mutate(deshacible.deshacer), alGuardar: (motivo) => mutate(mut.anotarMotivoUltimoCambio({ kind, id: actividad.id, motivo })) });
      else setMotivoFila({ kind, id: actividad.id, nombre, deshacer: deshacible.deshacer });
      return;
    }
    let cerrar = null;
    cerrar = toast({
      body: `Se guardó "${patch.nombre ?? actividad.nombre}"`,
      uniqueID: 'plan-edicion-fila',
      autoHideDuration: DURACION_AVISO,
      endContent: (
        <Button label="Deshacer" variant="ghost" size="sm" onClick={() => { mutate(deshacible.deshacer); cerrar?.(); }} />
      ),
    });
  };
  const propsEdicion = (kind, actividad) => ({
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
      onMasOpciones={(borrador) => { setEditandoFila(null); (kind === 'macro' ? editarMacro : editarMicro)({ ...actividad, ...cambiosDeFila(kind, actividad, borrador) }); }}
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
  const clicFila = (ev, kind, actividad) => {
    if (seleccionando || ev.shiftKey) {
      if (!seleccionando) setSeleccionando(true);
      alternarLote(kind, actividad, ev.shiftKey && seleccionando);
      return;
    }
    disparadorInspeccionRef.current = ev.currentTarget;
    setInspeccion({ kind, id: actividad.id });
  };
  const aplicarEnLote = (cambio) => {
    const resumen = resumenLote(data, itemsLote, cambio);
    if (!resumen.aplica) {
      toast({ body: resumen.texto, uniqueID: 'plan-lote', autoHideDuration: DURACION_AVISO });
      return;
    }
    aplicarConDeshacer({
      toast,
      mutate,
      cambio: aplicarLote(itemsLote, cambio),
      colecciones: ['macros', 'micros'],
      mensaje: resumen.texto,
      uniqueID: 'plan-lote',
    });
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
    ? `Vencida hace ${diasVencida} ${diasVencida === 1 ? 'día' : 'días'} y sigue abierta`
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
  const pendientesInspeccion = entregablesInspeccion.filter((item) => !entregableCerrado(item));
  // Lo que pidió corregir la devolución de la que nació esta subsanación.
  const observacionesInspeccion = (() => {
    const vuelta = inspeccion?.kind === 'micro' ? itemInspeccion?.vuelta : null;
    if (vuelta?.tipo !== 'subsanacion') return null;
    const ronda = proyecto.entregables.find((e) => e.id === vuelta.entregableId)?.rondas?.[vuelta.ronda - 1];
    return ronda?.observaciones?.length ? ronda.observaciones : null;
  })();
  // Lo último que el equipo entregó (nota y archivos) de los productos de
  // esta micro o su macro: se ve también desde el Plan (dueño, 21 dic).
  const entregasInspeccion = (() => {
    if (inspeccion?.kind !== 'micro' && inspeccion?.kind !== 'macro') return [];
    const macroId = inspeccion.kind === 'macro' ? itemInspeccion?.id : itemInspeccion?.macroId;
    const vistos = new Map();
    for (const e of [...entregablesDeMicro(proyecto, inspeccion.kind === 'micro' ? itemInspeccion?.id : null), ...entregablesDeMacro(proyecto, macroId),
      ...(macroId ? micros.filter((mi) => mi.macroId === macroId).flatMap((mi) => entregablesDeMicro(proyecto, mi.id)) : [])]) {
      if (e?.id && !vistos.has(e.id)) vistos.set(e.id, e);
    }
    return [...vistos.values()].map((e) => ({ entregable: e, ronda: (e.rondas ?? []).at(-1) ?? null }))
      .filter(({ ronda }) => ronda && ((ronda.adjuntos ?? []).length || String(ronda.cambios ?? '').trim()));
  })();
  const macrosFaseInspeccion = inspeccion?.kind === 'etapa'
    ? macros.filter((item) => item.etapaId === itemInspeccion?.id)
    : [];
  const microsFaseInspeccion = inspeccion?.kind === 'etapa'
    ? micros.filter((micro) => macrosFaseInspeccion.some((macro) => macro.id === micro.macroId))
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
  const pintarResultado = (entregable) => {
    const siguiente = siguienteEstadoEntregable(entregable.estado);
    // En revisión no se aprueba de un clic: se abre para dar el visto bueno o
    // devolverlo con observaciones.
    const porRevisar = entregable.estado === 'en_revision';
    const estadoTexto = cicloDe(entregable).fase === 'comentarios' ? 'En corrección' : ESTADO_ENTREGABLE_LABEL[entregable.estado] ?? entregable.estado;
    return (
      <span key={entregable.id} className="acts-result" data-estado={entregable.estado}>
        <button type="button" className="acts-result-open"
          title="Abrir en Entregables"
          onClick={() => onAbrirEntregables?.(entregable.id)}>
          <i aria-hidden="true" />
          <span><strong>{entregable.nombre}</strong></span>
        </button>
        <MarcaEstado as="button" type="button" tono={TONO_ENTREGABLE[entregable.estado] ?? 'pendiente'} className="acts-result-estado"
          title={porRevisar ? 'Abrir para revisar' : `Avanzar a ${ESTADO_ENTREGABLE_LABEL[siguiente]}`}
          aria-label={`${entregable.nombre}: ${estadoTexto}, ${porRevisar ? 'abrir para revisar' : `avanzar a ${ESTADO_ENTREGABLE_LABEL[siguiente]}`}`}
          onClick={() => (porRevisar ? onAbrirEntregables?.(entregable.id) : aplicarConDeshacer({
            toast,
            mutate,
            cambio: mut.pasarEntregableA({ proyectoId: proyecto.id, entregableId: entregable.id, estado: siguiente }),
            colecciones: ['proyectos', 'micros'],
            mensaje: `"${entregable.nombre}" pasó a ${(ESTADO_ENTREGABLE_LABEL[siguiente] ?? siguiente).toLocaleLowerCase('es')}`,
            uniqueID: 'estado-entregable',
          }))}>
          {estadoTexto}
        </MarcaEstado>
      </span>
    );
  };

  return (
    <div className={`acts ${mostrarInspector ? 'tiene-inspector' : ''}`} style={{ '--p-color': colorPintado(proyecto.color) }}>
      {/* Cabecera del plan (revamp 2026-09-26): una sola barra como la del
          Cronograma: acciones agrupadas a la izquierda, cifras en línea a la
          derecha y la pista de primer uso como línea debajo, sin cajas anidadas. */}
      <header className="panel acts-overview">
        {/* Barra 1+1+1 (ola 2 de estética, dic 2026): una acción principal
            (Nueva fase), una secundaria (Actualizar desde Excel, porque el
            plan real nace de un Excel que se vuelve a importar) y el resto en
            «Más». El glosario pasa a «¿Qué es cada cosa?» bajo demanda. */}
        <div className="acts-barra" role="toolbar" aria-label="Acciones del plan">
          <span className="acts-barra-grupo">
            {frente && (
              <button className="btn-cta" onClick={nuevaIniciativa}>
                <IconAgregar aria-hidden="true" /> Nueva iniciativa
              </button>
            )}
            {!frente && <button className="btn-cta" onClick={() => setFormEtapa({
              id: null, proyectoId: proyecto.id, nombre: '', ...fechasParaNuevaFase(proyecto.etapas ?? [], hoyISO(), proyecto.deadline, feriadosSet(data)), editor: 'plan',
            })}>
              <IconAgregar aria-hidden="true" /> Nueva fase
            </button>}
            {onImportarExcel && !frente && (
              <button className="btn-ghost" onClick={onImportarExcel}
                title="Vuelve a leer el Excel del cronograma: actualiza lo que coincide, agrega lo nuevo y no duplica">
                <IconImportar aria-hidden="true" /> {macros.length ? 'Actualizar desde Excel' : 'Importar desde Excel'}
              </button>
            )}
            {seleccionando && (
              <button className="btn-ghost is-active" aria-pressed onClick={terminarSeleccion}>
                <IconSeleccionar aria-hidden="true" /> Terminar selección
              </button>
            )}
            <DropdownMenu
              hasChevron={false}
              menuWidth="var(--popover-menu-width)"
              button={{ label: 'Más acciones del plan', icon: <IconMas aria-hidden="true" />, variant: 'ghost', isIconOnly: true, className: 'acts-barra-mas' }}
              items={[
                ...(proyecto.etapas.length > 0 ? [{ label: todoColapsado ? 'Expandir todo' : 'Contraer todo', icon: <IconAbrir aria-hidden="true" />, onClick: alternarTodo }] : []),
                ...((macros.length + micros.length) > 1 && !seleccionando ? [{ label: 'Seleccionar varias', icon: <IconSeleccionar aria-hidden="true" />, onClick: () => setSeleccionando(true) }] : []),
                ...(fasesDesordenadas ? [{ label: 'Ordenar fases por fecha', icon: <IconOrdenar aria-hidden="true" />, onClick: ordenarFasesPorFecha }] : []),
                { label: 'Programar fechas y dependencias', icon: <IconCronograma aria-hidden="true" />, onClick: onAbrirCronograma },
              ]}
            />
            <button type="button" className={`btn-ghost acts-barra-ayuda ${verGlosario ? 'is-active' : ''}`.trim()}
              aria-expanded={verGlosario} aria-controls="plan-glosario" onClick={() => setVerGlosario((v) => !v)}>
              <IconAyuda aria-hidden="true" /> Conceptos del plan
            </button>
          </span>
          {/* Un plan vacío mostraba cuatro ceros junto a «Define la primera fase». */}
          {(proyecto.etapas.length + macros.length + micros.length + proyecto.entregables.length) > 0 && (
          <dl className="acts-cifras cifras-en-linea" aria-label="Contenido del plan">
            {(!frente || proyecto.etapas.length > 0) && <div><dd className="tnum">{proyecto.etapas.length}</dd><dt>{proyecto.etapas.length === 1 ? 'fase' : 'fases'}</dt></div>}
            <div><dd className="tnum">{macros.length}</dd><dt>{macros.length === 1 ? 'macro' : 'macros'}</dt></div>
            <div><dd className="tnum">{micros.length}</dd><dt>{micros.length === 1 ? 'micro' : 'micros'}</dt></div>
            <div><dd className="tnum">{proyecto.entregables.length}</dd><dt>{proyecto.entregables.length === 1 ? 'entregable' : 'entregables'}</dt></div>
          </dl>
          )}
        </div>
        {/* Qué es cada pieza del plan (docs/producto/plan-trabajo-y-revision.md, §1). */}
        {verGlosario && (
          <p id="plan-glosario" className="pista-glosario acts-glosario">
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
      </header>

      <div className="acts-cuerpo">
      <Reacomodo clave={clavePlan} raiz=".acts-region" piezas=".acts-etapa, .acts-macro, .acts-micro-grupo, .acts-results" />
      <ViewRegion
        className="acts-region"
        flush={proyecto.etapas.length > 0 || (frente && macrosSinFase.length > 0)}
        center={proyecto.etapas.length === 0 && !(frente && macrosSinFase.length > 0)}
        label="Estructura del plan de trabajo"
      >
      {seleccionando && (
        <BarraLote
          cantidad={itemsLote.length}
          responsables={responsablesActivos(data)}
          onAplicar={aplicarEnLote}
          onLimpiar={() => { setLote(new Set()); anclaLoteRef.current = null; }}
          onTerminar={terminarSeleccion}
        />
      )}
      {proyecto.etapas.map((e) => (
        <section key={e.id} className="acts-etapa" {...propsZona('etapa', e.id, proyecto.id)}>
          <div className="acts-etapa-head">
            {proyecto.etapas.length > 1 && <span {...propsArrastre('etapa', e.id, proyecto.id, `Mover la fase ${e.nombre}`)}><IconArrastrar aria-hidden="true" /></span>}
            <button {...propsColapso(e.id, `la fase ${e.nombre}`)}><IconAbrir aria-hidden="true" /></button>
            <button className="acts-etapa-title" onClick={(ev) => { disparadorInspeccionRef.current = ev.currentTarget; setInspeccion({ kind: 'etapa', id: e.id }); }} title="Ver detalle de la fase">
              <h2 className="section-title">{e.nombre}</h2>
            </button>
            {estaColapsada(e.id) && <span className="acts-colapso-count tnum">{macros.filter((m) => m.etapaId === e.id).length} {macros.filter((m) => m.etapaId === e.id).length === 1 ? 'macro' : 'macros'}</span>}
            {estaColapsada(e.id) && <VencidasOcultas cantidad={vencidasOcultas([
              ...macros.filter((m) => m.etapaId === e.id),
              ...micros.filter((mi) => macros.some((m) => m.id === mi.macroId && m.etapaId === e.id)),
            ])} />}
            <span className="acts-etapa-rango tnum">{fmtCorto(e.inicio)} a {fmtCorto(e.fin)}</span>
            <button className="btn-ghost" title="Agregar una macro: actividad con inicio y fin dentro de esta fase" onClick={() => setFormMacro({ proyectoId: proyecto.id, etapaId: e.id, nombre: '', ...(fechasParaNuevaMacro(e, macros.filter((m) => m.etapaId === e.id), feriadosSet(data)) ?? { inicio: e.inicio, fin: e.fin }), ...quienDeEntrada(data, proyecto.id), predecesoraClave: null, editor: 'plan' })}>
              <IconAgregar aria-hidden="true" /> Macro
            </button>
          </div>
          {!estaColapsada(e.id) && macros.filter((m) => m.etapaId === e.id).map((m) => {
            const entregables = entregablesDeMacro(proyecto, m.id);
            const asignadosMacro = asignadosDe(m);
            const esHoja = !micros.some((mi) => mi.macroId === m.id);
            const pendientes = entregables.filter((item) => !entregableCerrado(item));
            const razonBloqueo = pendientes.length
              ? `${pendientes.length} ${pendientes.length === 1 ? 'entregable abierto debe' : 'entregables abiertos deben'} llegar a Entregado antes de cerrar la macro.`
              : undefined;
            return <div key={m.id} className="acts-macro" {...propsZona('macro', m.id, e.id)}>
              <div className={`acts-fila fila-tinte${lote.has(claveLote('macro', m.id)) ? ' is-en-lote' : ''}`} data-elegida={esInspeccion('macro', m.id)} data-lote-clave={claveLote('macro', m.id)}>
                {casillaLote('macro', m)}
                {(macros.filter((x) => x.etapaId === e.id).length > 1 || proyecto.etapas.length > 1) && <span {...propsArrastre('macro', m.id, e.id, `Mover la macro ${m.nombre}`)}><IconArrastrar aria-hidden="true" /></span>}
                {!esHoja && <button {...propsColapso(m.id, `la macro ${m.nombre}`)}><IconAbrir aria-hidden="true" /></button>}
                <ActivityCompletionControl
                  actividad={m}
                  kind="macro"
                  mode="compacto"
                  responsables={data.responsables}
                  onConfirmar={realizacion.confirmar}
                  onReabrir={realizacion.reabrir}
                  onCambiarEstado={realizacion.cambiarEstado}
                  completionBlockedReason={razonBloqueo}
                />
                {infoOEdicion('macro', m, (
<button className="acts-fila-info es-clic" {...propsEdicion('macro', m)} onClick={(ev) => clicFila(ev, 'macro', m)}
                  title="Ver detalle de la macro. F2 o doble clic para editarla aquí">
                  <span className="acts-fila-copy">{/* Que es macro lo dicen el peso y la sangría; el rótulo, solo si es un evento (22 dic). */}<small className={esEvento(m) ? undefined : 'sr-only'}>{esEvento(m) ? ['Evento de un día', horarioEventoTexto(m)].filter(Boolean).join(' ') : 'Macro'}</small><strong>{m.nombre}</strong></span>
                  <span className="tnum">{fmtCorto(m.inicio)} a {fmtCorto(m.fin)}{m.momento ? `, ${textoMomento(m.momento)}` : ''}</span>
                  <MarcaVencida espera={m.espera} momento={m.momento} estado={m.estado} fin={m.fin} />
                  {!esInternaEn(data, proyecto, m, 'macro') && <MarcaFueraDeFase macro={m} fase={e} />}
                </button>
))}
                <button className="btn-ghost acts-mini" title="Agregar una micro: actividad de 1 a 4 días dentro de esta macro" onClick={() => setFormMicro({ proyectoId: proyecto.id, macroId: m.id, nombre: '', fecha: fechaParaNuevaMicro(m, micros.filter((mi) => mi.macroId === m.id), null, feriadosSet(data)) ?? m.inicio, dias: 1, responsableIds: responsablesDeActividad(m), esfuerzoPorResponsable: reconciliarEsfuerzoPersona(responsablesDeActividad(m), m.esfuerzoPorResponsable), predecesoraClave: null, editor: 'plan' })}>
                  <IconAgregar aria-hidden="true" /> Micro
                </button>
                {conEquipo && esHoja && <EsfuerzoNivel {...esfuerzoParaFila(m)} />}
                {asignadosMacro.length > 0 && <Quien people={asignadosMacro} />}
                {esHoja && (entregables.length === 0 ? <VincularEntregableMini nombre={m.nombre} onAbrir={onAbrirEntregables} /> : <HuecoVincular />)}
                {!esHoja && <HuecoVincular />}
                {!esHoja && estaColapsada(m.id) && <span className="acts-colapso-count tnum">{micros.filter((mi) => mi.macroId === m.id).length} {micros.filter((mi) => mi.macroId === m.id).length === 1 ? 'micro' : 'micros'}</span>}
                {!esHoja && estaColapsada(m.id) && <VencidasOcultas cantidad={vencidasOcultas(micros.filter((mi) => mi.macroId === m.id))} />}
              </div>
              {!estaColapsada(m.id) && (() => {
                // Lo que se repite va en una sola fila: la serie, con una fecha
                // por entrega; cada fecha abre su micro.
                const seriesMacro = seriesDeMicros(micros.filter((mi) => mi.macroId === m.id));
                const serieDe = new Map(seriesMacro.flatMap((serie) => serie.micros.map((mi) => [mi.id, serie])));
                return micros.filter((mi) => mi.macroId === m.id).map((mi) => {
                const serie = serieDe.get(mi.id);
                if (serie && serie.micros[0].id !== mi.id) return null;
                if (serie) {
                  const hechas = serie.micros.filter((x) => x.estado === 'hecha').length;
                  return (
                    <div key={`serie-${serie.clave}`} className="acts-micro-grupo acts-serie">
                      <div className="acts-fila is-micro is-serie" data-estado={estadoDeSerie(serie.micros)}>
                        <span className="acts-serie-icono" aria-hidden="true"><IconRepetir /></span>
                        <span className="acts-fila-info acts-serie-info">
                          <span className="acts-fila-copy"><span>{nombreDeSerie(serie)}</span></span>
                          <span className="tnum">{hechas} de {serie.micros.length} hechas</span>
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
                            const estado = entregable ? (ESTADO_ENTREGABLE_LABEL[entregable.estado] ?? entregable.estado) : (ESTADO_LABEL[x.estado] ?? x.estado);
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
                  <div className={`acts-fila fila-tinte is-micro${lote.has(claveLote('micro', mi.id)) ? ' is-en-lote' : ''}`} data-elegida={esInspeccion('micro', mi.id)} data-lote-clave={claveLote('micro', mi.id)}>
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
                      <span className="acts-fila-copy"><span>{mi.nombre}</span></span>
                      <span className="tnum">{fmtCorto(mi.fecha)}, {mi.dias} {mi.dias === 1 ? 'día' : 'días'}{mi.momento ? `, ${textoMomento(mi.momento)}` : ''}</span>
                      <MarcaVencida espera={mi.espera} momento={mi.momento} estado={mi.estado} fin={rangoMicro(mi).fin} />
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
          {!estaColapsada(e.id) && macros.filter((m) => m.etapaId === e.id).length === 0 && (
            <p className={`celda-vacia acts-fase-vacia ${arrastre?.tipo === 'macro' ? 'is-receptora' : ''}`}>
              {arrastre?.tipo === 'macro'
                ? 'Suelta aquí para llevar la macro a esta fase'
                : 'Sin macros en esta fase. Arrastra una aquí o usa "+ Macro".'}
            </p>
          )}
        </section>
      ))}
      {/* Igual que las micros sin macro: una macro sin fase (o con una fase
          que ya no existe) no se dibujaba, y con ella sus micros. */}
      {macrosSinFase.length > 0 && (
        <section className="acts-etapa acts-sin-macro" aria-label={frente ? 'Iniciativas' : 'Macros sin fase'}>
          <div className="acts-etapa-head">
            <span className="section-title">{frente ? 'Iniciativas' : 'Macros sin fase'}</span>
            <span className="acts-etapa-rango">{frente ? 'Cada una con sus sesiones o pasos como micros' : 'Arrástralas a una fase para ubicarlas en el plan'}</span>
          </div>
          {macrosSinFase.map((m) => (
            <div key={m.id} className="acts-macro" data-recien-movida={recienMovida === m.id ? '' : undefined} {...marcaRecien(recientes, m.id)}>
              <div className={`acts-fila fila-tinte${lote.has(claveLote('macro', m.id)) ? ' is-en-lote' : ''}`} data-elegida={esInspeccion('macro', m.id)} data-lote-clave={claveLote('macro', m.id)}>
                {casillaLote('macro', m)}
                {proyecto.etapas.length > 0 && <span {...propsArrastre('macro', m.id, null, `Mover la macro ${m.nombre}`)}><IconArrastrar aria-hidden="true" /></span>}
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
                  <span className="acts-fila-copy"><small className="sr-only">{frente ? 'Iniciativa' : 'Macro sin fase'}</small><strong>{m.nombre}</strong></span>
                  <span className="tnum">{fmtCorto(m.inicio)} a {fmtCorto(m.fin)}</span>
                  <MarcaVencida espera={m.espera} momento={m.momento} estado={m.estado} fin={m.fin} />
                </button>
))}
                {asignadosDe(m).length > 0 && <Quien people={asignadosDe(m)} />}
              </div>
              {micros.filter((mi) => mi.macroId === m.id).map((mi) => (
                <div key={mi.id} className="acts-micro-grupo" {...marcaRecien(recientes, mi.id)}>
                  <div className={`acts-fila fila-tinte is-micro${lote.has(claveLote('micro', mi.id)) ? ' is-en-lote' : ''}`} data-elegida={esInspeccion('micro', mi.id)} data-lote-clave={claveLote('micro', mi.id)}>
                    {casillaLote('micro', mi)}
                    {infoOEdicion('micro', mi, (
<button className="acts-fila-info es-clic" {...propsEdicion('micro', mi)} onClick={(ev) => clicFila(ev, 'micro', mi)}
                      title="Ver detalle de la micro. F2 o doble clic para editarla aquí">
                      <span className="acts-fila-copy"><span>{mi.nombre}</span></span>
                      <span className="tnum">{fmtCorto(mi.fecha)}, {mi.dias} {mi.dias === 1 ? 'día' : 'días'}</span>
                      <MarcaVencida espera={mi.espera} momento={mi.momento} estado={mi.estado} fin={rangoMicro(mi).fin} />
                    </button>
))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </section>
      )}
      {/* Una micro sin macro (creada o importada así) no cuelga de ninguna
          fila del plan y quedaba invisible, aunque se contaba arriba. Aquí se
          ve y se puede arrastrar a una macro. */}
      {microsSinMacro.length > 0 && (
        <section className="acts-etapa acts-sin-macro" aria-label="Micros sin macro">
          <div className="acts-etapa-head">
            <span className="section-title">Micros sin macro</span>
            <span className="acts-etapa-rango">Arrástralas a una macro para ubicarlas en el plan</span>
          </div>
          {/* Misma tarjeta que una macro (U25): las columnas de esfuerzo,
              responsables y entregables quedan alineadas con las demás micros. */}
          <div className="acts-macro acts-macro--sueltas">
          {microsSinMacro.map((mi) => {
            const entregablesMicro = entregablesDeMicro(proyecto, mi.id);
            return (
            <div key={mi.id} className="acts-micro-grupo" data-recien-movida={recienMovida === mi.id ? '' : undefined} {...marcaRecien(recientes, mi.id)}>
              <div className={`acts-fila fila-tinte is-micro${lote.has(claveLote('micro', mi.id)) ? ' is-en-lote' : ''}`} data-elegida={esInspeccion('micro', mi.id)} data-lote-clave={claveLote('micro', mi.id)}>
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
                  <span className="acts-fila-copy"><span>{mi.nombre}</span></span>
                  <span className="tnum">{fmtCorto(mi.fecha)}, {mi.dias} {mi.dias === 1 ? 'día' : 'días'}</span>
                  <MarcaVencida espera={mi.espera} momento={mi.momento} estado={mi.estado} fin={rangoMicro(mi).fin} />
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
      {frente && proyecto.etapas.length === 0 && macrosSinFase.length === 0 && (
        <EmptyState
          Icon={IconActividades}
          title="Crea la primera iniciativa"
          description="Una iniciativa es un trabajo del área con inicio y fin, como una serie de capacitaciones o una guía de uso. Sus micros son las sesiones o pasos. Al terminarla, anota su producto."
          actions={<button className="btn-cta" onClick={nuevaIniciativa}><IconAgregar aria-hidden="true" /> Nueva iniciativa</button>}
        />
      )}
      {!frente && proyecto.etapas.length === 0 && (
        <EmptyState
          Icon={IconActividades}
          title="Define la primera fase"
          description="Las macros se agrupan en fases. Crea la primera, o importa el cronograma de Excel y revisa sus fases, macros y fechas antes de aplicarlo."
          actions={<>
            <button className="btn-cta" onClick={() => setFormEtapa({
              id: null, proyectoId: proyecto.id, nombre: '', ...fechasParaNuevaFase(proyecto.etapas ?? [], hoyISO(), proyecto.deadline, feriadosSet(data)), editor: 'plan',
            })}><IconAgregar aria-hidden="true" /> Nueva fase</button>
            {onImportarExcel && <button className="btn-ghost" onClick={onImportarExcel}><IconImportar aria-hidden="true" /> Importar cronograma Excel</button>}
          </>}
        />
      )}
      </ViewRegion>

      {mostrarInspector && (
        <DetailPanel
          // Sin el código: ya está en el encabezado y partía el antetítulo en
          // «SAT-» / «2026» a 1180 (V15).
          eyebrow={inspeccion.kind === 'etapa' ? 'Fase' : inspeccion.kind === 'macro' ? 'Macro' : 'Micro'}
          title={itemInspeccion.nombre}
          onClose={() => setInspeccion(null)}
          returnFocusRef={disparadorInspeccionRef}
          closeLabel="Cerrar detalle"
          className="acts-detail"
          footer={(
            <>
              {/* Las acciones rápidas de la fila también aquí: al dedo (iPad,
                  teléfono) la fila no las muestra y este es su lugar. */}
              {inspeccion.kind !== 'etapa' && (inspeccion.kind === 'micro' || !micros.some((mi) => mi.macroId === itemInspeccion.id)) && (
                <button type="button" className="btn-ghost acts-detalle-rapida" title="Duplicar" onClick={(ev) => setPorDuplicar({ kind: inspeccion.kind, actividad: itemInspeccion, disparador: ev.currentTarget })}>
                  <IconDuplicar aria-hidden="true" /> Duplicar
                </button>
              )}
              {inspeccion.kind !== 'etapa' && onAbrirCronograma && (
                <button type="button" className="btn-ghost acts-detalle-rapida" title="Ver en el cronograma" onClick={() => onAbrirCronograma(`${inspeccion.kind}:${itemInspeccion.id}`)}>
                  <IconCronograma aria-hidden="true" /> Ver en el cronograma
                </button>
              )}
              {inspeccion.kind !== 'etapa' && onEliminar && (
                <button type="button" className="btn-ghost acts-detalle-rapida acts-eliminar" title="Eliminar" onClick={() => { const { kind } = inspeccion; setInspeccion(null); onEliminar(kind, itemInspeccion); }}>
                  <IconEliminar aria-hidden="true" /> Eliminar
                </button>
              )}
              <button className="btn-cta" onClick={abrirEdicion}>
                <IconEditar aria-hidden="true" /> Editar {inspeccion.kind === 'etapa' ? 'fase' : inspeccion.kind}
              </button>
            </>
          )}
        >
          <div className="acts-inspector">
            {inspeccion.kind !== 'etapa' && (
              <span className={`acts-inspector-state estado-${itemInspeccion.estado}`}>
                <i aria-hidden="true" />{ESTADO_LABEL[itemInspeccion.estado]}
              </span>
            )}
            <dl>
              <div>
                <dt>Fechas</dt>
                <dd className="tnum">{inspeccion.kind === 'micro'
                  ? `${fmtLargo(itemInspeccion.fecha)}, ${itemInspeccion.dias} ${itemInspeccion.dias === 1 ? 'día' : 'días'}`
                  : `Del ${fmtLargo(itemInspeccion.inicio)} al ${fmtLargo(itemInspeccion.fin)}`}
                  {itemInspeccion.momento ? `, ${textoMomento(itemInspeccion.momento)}` : ''}
                  {avisoVencida && <small className="acts-inspector-aviso">{avisoVencida}</small>}</dd>
              </div>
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
                        onClick={() => mutate(mut.moverCadenaAContinuacion({ proyectoId: proyecto.id, clave: riesgo.clave }))}>
                        Mover a continuación
                      </button>
                    )}
                  </dd></div>
                );
              })()}
              {inspeccion.kind !== 'etapa' && itemInspeccion.espera?.abierta && !itemInspeccion.espera.llegoEn && (
                <div><dt>Cierre</dt><dd>
                  {textoEspera(itemInspeccion.espera)}
                  {esperaActiva(itemInspeccion) && (
                    <button type="button" className="btn-ghost acts-inspector-accion"
                      onClick={() => mutate(mut.llegoLaRespuesta({ kind: inspeccion.kind, id: itemInspeccion.id }))}>
                      Ya tiene fecha
                    </button>
                  )}
                </dd></div>
              )}
              {inspeccion.kind !== 'etapa' && itemInspeccion.espera && !itemInspeccion.espera.abierta && (
                <div><dt>Espera</dt><dd>
                  {itemInspeccion.espera.de ? `De ${itemInspeccion.espera.de}` : 'De alguien de fuera'}
                  {itemInspeccion.espera.que ? `: ${itemInspeccion.espera.que}` : ''}
                  <small className="acts-inspector-nota tnum">
                    {itemInspeccion.espera.llegoEn
                      ? `Llegó el ${fmtLargo(itemInspeccion.espera.llegoEn)}`
                      : [
                        itemInspeccion.espera.desde ? `Desde el ${fmtLargo(itemInspeccion.espera.desde)}` : null,
                        itemInspeccion.espera.hasta ? `respuesta esperada hasta el ${fmtLargo(itemInspeccion.espera.hasta)}` : null,
                      ].filter(Boolean).join(', ')}
                  </small>
                  {esperaVencida(itemInspeccion.espera, hoyISO()) && <small className="acts-inspector-aviso">La respuesta no llegó a tiempo: insiste o mueve la fecha</small>}
                  {esperaActiva(itemInspeccion) && (
                    <button type="button" className="btn-ghost acts-inspector-accion"
                      onClick={() => mutate(mut.llegoLaRespuesta({ kind: inspeccion.kind, id: itemInspeccion.id }))}>
                      Llegó la respuesta
                    </button>
                  )}
                </dd></div>
              )}
              {faseInspeccion && inspeccion.kind !== 'etapa' && <div><dt>Fase</dt><dd>{faseInspeccion.nombre}
                {avisoFueraDeFase && <small className="acts-inspector-aviso">{avisoFueraDeFase}</small>}</dd></div>}
              {inspeccion.kind === 'micro' && !macroInspeccion && <div><dt>Macro asociada</dt><dd>Sin macro
                <small className="acts-inspector-aviso">Arrástrala a una macro en el plan para ubicarla en una fase y en el cronograma</small></dd></div>}
              {macroInspeccion && <div><dt>Macro asociada</dt><dd>{macroInspeccion.nombre}
                {avisoFueraDeMacro && <small className="acts-inspector-aviso">{avisoFueraDeMacro}</small>}</dd></div>}
              {observacionesInspeccion && (
                <div><dt>Observaciones</dt><dd>
                  <ul className="acts-inspector-micros acts-inspector-observaciones">
                    {observacionesInspeccion.map((o) => <li key={o.id}><span>{o.texto}</span>{o.estado === 'resuelta' && <small>Resuelta</small>}</li>)}
                  </ul>
                </dd></div>
              )}
              {entregasInspeccion.map(({ entregable, ronda }) => (
                <div key={`entrega-${entregable.id}`} className="acts-inspector-entrega"><dt>{(() => { const quien = data.responsables.find((r) => r.id === ronda.enviadoPor)?.nombre; return `${quien ? `Entrega de ${quien}` : 'Entrega'}, versión ${ronda.n ?? (entregable.rondas ?? []).length}`; })()}</dt><dd>
                  <EntregaRecibida producto={entregable.nombre} ronda={ronda} />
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
                    <ul className="acts-inspector-micros">
                      {propias.map((mi) => (
                        <li key={mi.id}><span>{mi.nombre}</span><small className="tnum">{fmtCorto(mi.fecha)}, {mi.dias} {mi.dias === 1 ? 'día' : 'días'}</small></li>
                      ))}
                    </ul>
                  );
                })()}
              </dd></div>}
              {inspeccion.kind === 'macro' && <div><dt>Entregables</dt><dd>
                {entregablesInspeccion.length
                  ? `${entregablesInspeccion.length} ${entregablesInspeccion.length === 1 ? 'entregable' : 'entregables'}, ${pendientesInspeccion.length ? `${pendientesInspeccion.length} por entregar` : 'todos entregados'}`
                  : 'Finaliza sin entregable asociado'}
              </dd></div>}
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
              {conEquipo && inspeccion.kind !== 'etapa' && <div><dt>Esfuerzo</dt><dd>
                {macroInspeccionConMicros > 0
                  ? `Se define en ${macroInspeccionConMicros === 1 ? 'su micro' : `sus ${macroInspeccionConMicros} micros`}`
                  : esfuerzoResumenActividad(itemInspeccion).mixto
                    ? `Distinto por persona: ${responsablesDeActividad(itemInspeccion).map((id) => `${data.responsables.find((r) => r.id === id)?.nombre ?? 'Responsable'} ${esfuerzoDeActividadPersona(itemInspeccion, id)}`).join(', ')} (de 10)`
                    : `${esfuerzoParaFila(itemInspeccion).esfuerzo} de 10. Cada día cuenta como ${textoFactorEsfuerzo(esfuerzoParaFila(itemInspeccion).esfuerzo)} de carga`}
              </dd></div>}
              {inspeccion.kind === 'etapa' && (
                <div><dt>Contenido</dt><dd>
                  {macrosFaseInspeccion.length} {macrosFaseInspeccion.length === 1 ? 'macro' : 'macros'},{' '}
                  {microsFaseInspeccion.length} {microsFaseInspeccion.length === 1 ? 'micro' : 'micros'}
                </dd></div>
              )}
            </dl>
            {inspeccion.kind === 'macro' && entregablesInspeccion.length > 0 && (
              <div className="acts-inspector-results">
                {entregablesInspeccion.map((entregable) => <button key={entregable.id} type="button" onClick={() => onAbrirEntregables?.(entregable.id)}>
                  <IconEntregable aria-hidden="true" /><span><strong>{entregable.nombre}</strong><small>{entregableCerrado(entregable)
                    ? 'Entregado'
                    : `${ESTADO_ENTREGABLE_LABEL[entregable.estado] ?? entregable.estado}. Debe entregarse antes de cerrar la macro`}</small></span>
                </button>)}
              </div>
            )}
            {inspeccion.kind !== 'etapa' && (
              <MencionesBitacora data={data} clase={inspeccion.kind} id={itemInspeccion.id} nombre={itemInspeccion.nombre} />
            )}
            {inspeccion.kind !== 'etapa' && (
              <HistorialActividad data={data} actividad={itemInspeccion} />
            )}
          </div>
        </DetailPanel>
      )}
      </div>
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
      {motivoFila && (
        <MotivoCambioDialog
          nombre={motivoFila.nombre}
          onClose={() => { mutate(motivoFila.deshacer); setMotivoFila(null); enfocarFila(motivoFila.id); }}
          onGuardar={(motivo) => {
            mutate(mut.anotarMotivoUltimoCambio({ kind: motivoFila.kind, id: motivoFila.id, motivo }));
            setMotivoFila(null);
            enfocarFila(motivoFila.id);
          }}
        />
      )}
    </div>
  );
}

/* ---------- Diálogo: nuevo proyecto (Astryx bajo la identidad ArtTracker, D6) ---------- */
function DialogoNuevoProyecto({ data, onCrear, onCerrar }) {
  const [form, setForm] = useState(() => ({ nombre: '', codigo: '', cliente: '', deadline: '', icono: 'FolderKanban', color: mut.colorSugeridoProyecto(data), naturaleza: null }));
  // Un campo recién abierto no está «mal»: su error se muestra después de
  // escribir en él. Lo que falta para crear ya lo dice el aviso del pie.
  const [tocados, setTocados] = useState({});
  // Frente interno (16 dic 2026): trabajo del área sin cliente ni fecha
  // final (capacitaciones, herramientas, procesos). No pide esos datos.
  const frente = form.naturaleza === NATURALEZA_FRENTE;
  const validacion = validarIdentidadProyecto(data, form, { exceptoId: null });
  const errorDe = (campo) => (tocados[campo] ? validacion.errores[campo] : null);
  const valido = validacion.valido && (frente || form.deadline);
  const faltantes = [
    !validacion.valor.nombre && 'nombre',
    !validacion.valor.codigo && 'código',
    !frente && !form.deadline && 'fecha final',
  ].filter(Boolean);
  const tipos = [
    { id: null, titulo: 'Proyecto con cliente', detalle: 'Fases, entregables y fecha final' },
    { id: NATURALEZA_FRENTE, titulo: 'Frente interno', detalle: 'Capacitaciones, herramientas, procesos' },
  ];
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title={frente ? 'Nuevo frente interno' : 'Nuevo proyecto'} onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo form-stack">
        <div className="nuevo-tipo" role="radiogroup" aria-label="Tipo de elemento">
          {tipos.map((tipo) => (
            <button key={tipo.titulo} type="button" role="radio" aria-checked={form.naturaleza === tipo.id}
              className={`nuevo-tipo-opcion ${form.naturaleza === tipo.id ? 'is-activo' : ''}`.trim()}
              onClick={() => setForm((actual) => ({ ...actual, naturaleza: tipo.id }))}>
              <strong>{tipo.titulo}</strong>
              <small>{tipo.detalle}</small>
            </button>
          ))}
        </div>
        <TextInput
          label="Nombre"
          value={form.nombre}
          placeholder={frente ? 'Por ejemplo: Herramientas del equipo' : 'Por ejemplo: Encuesta de satisfacción de usuarios'}
          status={errorDe('nombre') ? { type: 'error', message: errorDe('nombre') } : undefined}
          onChange={(v) => { setForm({ ...form, nombre: v }); setTocados((t) => ({ ...t, nombre: true })); }}
        />
        <div className="form-inline">
          <TextInput label="Código" value={form.codigo} placeholder={frente ? 'Ej.: HERR' : 'Ej.: ESU-2026'}
            status={errorDe('codigo') ? { type: 'error', message: errorDe('codigo') } : undefined}
            onChange={(v) => { setForm({ ...form, codigo: v }); setTocados((t) => ({ ...t, codigo: true })); }} />
          {!frente && (
            <>
              <div style={{ flex: 1, minWidth: 'var(--field-min-standard)' }}>
                <TextInput label="Cliente" value={form.cliente} placeholder="Nombre del cliente"
                  onChange={(v) => setForm({ ...form, cliente: v })} />
              </div>
              <div style={{ flex: 1, minWidth: 'var(--field-min-standard)' }}>
                <AppDateField label="Fecha final" value={form.deadline}
                  plazoDe={null}
                  onChange={(v) => setForm({ ...form, deadline: v ?? '' })} />
              </div>
            </>
          )}
        </div>
        {frente && (
          <p className="panel-hint nuevo-tipo-ayuda">
            Sin cliente ni fecha final, abierto todo el año
          </p>
        )}
        {/* Mientras no se elija uno, el icono sigue al nombre que se escribe. */}
        <SelectorIconoColor
          icono={iconoDeProyecto(form)}
          color={form.color}
          onCambiar={(cambio) => setForm((prev) => ({ ...prev, ...cambio }))}
        />
        <div className="dialog-actions">
          {/* Un botón apagado sin motivo confunde: se dice qué falta. */}
          <AvisoFaltante id="faltante-proyecto" accion={frente ? 'crear el frente' : 'crear el proyecto'} faltantes={faltantes} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={frente ? 'Crear frente' : 'Crear proyecto'} variant="primary" {...motivoFaltante('faltante-proyecto', faltantes)} isDisabled={!valido}
            onClick={() => onCrear({ ...form, icono: iconoDeProyecto(form), ...(frente ? { cliente: '', deadline: null } : {}), ...validacion.valor })} />
        </div>
      </div>
    </Dialog>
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
  // Lo que espera a alguien de fuera no está vencido: dice a quién espera y,
  // si la respuesta no llegó a tiempo, lo marca.
  if (esperaActiva({ estado, espera })) {
    const tarde = esperaVencida(espera, hoy);
    return (
      <MarcaEstado tono="espera" className="acts-vencida tnum" data-espera={tarde ? 'tarde' : 'activa'}
        title={[espera.de ? `Se espera a ${espera.de}` : null, espera.que, espera.hasta ? `Respuesta esperada hasta el ${fmtLargo(espera.hasta)}` : null].filter(Boolean).join('. ')}>
        {tarde ? `Sin respuesta${espera.de ? ` de ${String(espera.de).split(' (')[0]}` : ''}` : textoEspera(espera)}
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

function esfuerzoParaFila(actividad) {
  const { nivel, mixto } = esfuerzoResumenActividad(actividad);
  // Sin esfuerzo declarado la actividad pesa lo normal: el medidor va tenue
  // (18 dic), para que el «5» repetido en cada fila no compita con los que sí
  // se declararon.
  const supuesto = !mixto && nivelDeEsfuerzo(actividad?.esfuerzo) == null
    && !Object.values(actividad?.esfuerzoPorResponsable ?? {}).some((v) => nivelDeEsfuerzo(v) != null);
  return { esfuerzo: nivel ?? esfuerzoDeActividad(actividad), mixto, supuesto };
}
