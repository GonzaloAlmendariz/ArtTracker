import { useEffect, useRef, useState } from 'react';
import Reacomodo from '../../components/Reacomodo.jsx';
import { useRelevo } from '../../lib/use-relevo.js';
import { marcaRecien, useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { mapaConfigurado } from '../../lib/drive-mapa.js';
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
import RecorridoEntregable from '../../components/RecorridoEntregable.jsx';
import ConversacionEntregable from '../../components/ConversacionEntregable.jsx';
import HistorialVersiones from '../../components/HistorialVersiones.jsx';
import { CaminoEntregable } from '../../components/graficos-trabajo.jsx';
import { caminoDeEntregable } from '../../lib/graficos-trabajo.js';
import { useStoreOpcional } from '../../lib/store.jsx';
import { esVistaDelEquipo } from '../../lib/como-equipo.js';
import AccionesDelEquipo, { rondaPorCorregir, usePersonaDelEquipo } from '../../components/AccionesDelEquipo.jsx';
import { productoEsDe } from '../../lib/que-te-toca.js';
import ExportarObservaciones from '../../components/ExportarObservaciones.jsx';
import { IconButton, PeopleGroup } from '../../components/ui.jsx';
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
  IconCerrar,
  IconCronograma,
  IconDesplegar,
  IconEditar,
  IconEliminar,
  IconEntregable,
  IconInsumos,
  IconSiguiente,
} from '../../lib/icons.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { entregablesPorPlan } from '../../lib/entregables-plan.js';
import { rangoLegible } from '../../lib/selector-fecha.js';
import * as mut from '../../lib/mutators.js';
import {
  ANTICIPACION_POR_CLASE, CLASE_ENTREGABLE_LABEL, CLASES_ENTREGABLE, anticipacionDe, avancesDe, cicloDe, claseDe, fechaRevision, observacionesAVerificar, resumenDeAvances,
} from '../../lib/revision.js';
import NombreListaEditable from './NombreListaEditable.jsx';
import SelectorAvanceDe from '../../components/SelectorAvanceDe.jsx';
import CampoMotivoCambio from '../../components/CampoMotivoCambio.jsx';
import { esOficial, tieneCronogramaOficial } from '../../lib/cronograma-oficial.js';
import PanelRevision, { FASES_CON_PANEL } from './PanelRevision.jsx';
import VersionEnDrive from '../../components/VersionEnDrive.jsx';
import { AccionesRapidas, FechaRapida, useCierreRapido } from '../../components/CierreRapido.jsx';
import useEditorEntregableVisible from './useEditorEntregableVisible.js';
import useFormularioVisible from './useFormularioVisible.js';

// Revisión: días hábiles antes de la entrega en que el dueño espera tenerlo.
const OPCIONES_ANTICIPACION = [0, 1, 2, 3, 5, 7, 10];
const textoAnticipacion = (n) => (n === 0 ? 'El mismo día de la entrega' : n === 1 ? '1 día hábil antes' : `${n} días hábiles antes`);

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

// Espera a coordinación: ya se entregó y falta revisarlo.
const porRevisar = (entregable) => ['listo', 'revision'].includes(cicloDe(entregable).fase);

// Carpetas del mapa de Drive para elegir dónde va el entregable (tanda 6).
// Sin mapa configurado, las nueve primeras con su número.
function opcionesCarpeta(data, actual) {
  const mapa = mapaConfigurado(data?.ajustes);
  const lista = mapa.length ? mapa : Array.from({ length: 9 }, (_, i) => ({ numero: i + 1, nombre: null }));
  const conActual = actual != null && !lista.some((m) => m.numero === actual) ? [...lista, { numero: actual, nombre: null }] : lista;
  return conActual.map((m) => ({ value: String(m.numero), label: m.nombre ? `${m.numero}. ${m.nombre}` : `Carpeta ${m.numero}` }));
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

export default function EntregablesLane({
  cabeceraExtra = null,
  creacion: {
    abrir: abrirCreacionEntregable,
    cerrar: cerrarCreacionEntregable,
    creando: creandoEntregable,
    hayBorrador: hayBorradorNuevoEntregable,
    nuevo: nuevoEntregable,
    nuevoRef: nuevoEntregableRef,
    primerRef: primerEntregableRef,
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
    abrir: abrirEdicionEntregable,
    activa: edicionEntregable,
    actualizar: actualizarEdicionActiva,
    borradores: borradoresEdicion,
    cerrar: cerrarEdicionEntregable,
    guardar: guardarEdicionEntregable,
    nombresRef: nombresEntregableRef,
    pideMotivo: pideMotivoFecha = () => false,
    razonNoGuardable: razonEdicionNoGuardable,
    tieneCambios: borradorTieneCambios,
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
  const idEdicionActiva = edicionEntregable?.id;
  // Selección del inspector: por omisión, lo que espera tu revisión y, si no
  // hay nada, el próximo entregable. Llegar con uno señalado lo selecciona.
  const [elegidoId, setElegidoId] = useState(null);
  // El entregable recién creado llega con una marca y queda a la vista.
  const recientes = useRecienAgregados((proyecto.entregables ?? []).map((item) => item.id));
  const seleccionar = (id) => {
    setElegidoId(id);
    // En una sola columna el inspector queda bajo la lista: se lleva a la vista.
    if (window.matchMedia?.('(max-width: 900px)').matches) {
      requestAnimationFrame(() => document.getElementById('entregables-inspector')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    }
  };
  useEffect(() => {
    if (entregableId) setElegidoId(entregableId);
  }, [entregableId]);
  const porOmision = entregablesOrdenados.find((item) => FASES_CON_PANEL.has(cicloDe(item).fase))
    ?? siguienteEntregable ?? entregablesOrdenados[0] ?? null;
  // El que se abrió solo se queda: tras el visto bueno se ve lo que sigue en
  // él, sin saltar al próximo por revisar.
  const abiertoSolo = useRef(null);
  if (!proyecto.entregables.some((item) => item.id === abiertoSolo.current)) abiertoSolo.current = porOmision?.id ?? null;
  const seleccionadoId = proyecto.entregables.some((item) => item.id === elegidoId) ? elegidoId : abiertoSolo.current;
  const inspectorRef = useRef(null);
  useRelevo(inspectorRef, seleccionadoId);
  const formularioCreacionRef = useFormularioVisible(creandoEntregable);
  useEditorEntregableVisible({
    entregableId: idEdicionActiva,
    listaRef: entregablesListaRef,
    medir: medirScrollEntregables,
  });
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
  const secciones = entregablesPorPlan({
    etapas: proyecto.etapas, macros, micros: listaMicros, entregables: entregablesOrdenados,
  });
  const personaDe = (id) => responsables.find((persona) => persona.id === id) ?? null;
  // Con un cronograma oficial en el proyecto, lo interno se marca (1 oct).
  const marcarInternos = tieneCronogramaOficial({ proyectos: [proyecto], macros, micros: listaMicros }, proyecto.id);

  // Lo que una fila y el inspector leen de cada entregable.
  const vistaDe = (entregable) => {
    const temporal = lecturaTemporal(entregable, fechaReferencia);
    const estado = ESTADO_ENTREGABLE[entregable.estado] ?? ESTADO_ENTREGABLE.pendiente;
    const esSiguiente = entregable.id === siguienteEntregable?.id;
    const indiceActual = ESTADO_ENTREGABLE_ORDEN.indexOf(entregable.estado);
    const ciclo = cicloDe(entregable);
    const cicloTexto = textoCiclo(ciclo, delEquipo);
    // La revisión prevista solo informa antes de la primera ronda; luego lo dice el ciclo.
    const revisionDesde = ciclo.fase === 'elaboracion' && !entregableCerrado(entregable) ? fechaRevision(entregable, feriadosSet(revision?.data)) : null;
    return { temporal, estado, esSiguiente, indiceActual, ciclo, cicloTexto, revisionDesde };
  };
  // Inspector (dic 2026): seleccionar muestra el detalle a la derecha, sin
  // desplegar la fila. Cambiar de estado y revisar se hace desde aquí.
  // En la línea de cinco pasos solo cabe la forma corta.
  const rotuloPaso = (paso) => (paso === 'aprobado' ? 'Visto bueno' : ESTADO_ENTREGABLE[paso].label);
  const seleccionado = proyecto.entregables.find((item) => item.id === seleccionadoId) ?? null;
  const hoyCierre = revision?.hoy ?? hoyISO();
  const cierreRapido = useCierreRapido({ data: revision?.data ?? { proyectos: [proyecto] }, hoy: hoyCierre });
  const renderInspector = (entregable) => {
    const { temporal, estado, indiceActual, ciclo, revisionDesde } = vistaDe(entregable);
    const aCargo = responsablesDeEntregable(entregable).map((id) => personaDe(id)).filter(Boolean);
    const nuevaFecha = !entregableCerrado(entregable) && temporal.plazo && temporal.plazo.fecha !== fechaDeEntrega(entregable) ? temporal.plazo.fecha : null;
    const avances = avancesDe(proyecto, entregable.id);
    const avanceDe = entregable.avanceDe ? proyecto.entregables.find((item) => item.id === entregable.avanceDe) : null;
    const conPanel = revision && !soloLectura && !delEquipo && FASES_CON_PANEL.has(ciclo.fase);
    // Con una sola versión, sus archivos ya están arriba (en la revisión o en
    // la versión aprobada). Si apunta a un archivo de Drive, se ve en Versiones.
    const unica = entregable.rondas?.length === 1 ? entregable.rondas[0] : null;
    const yaArriba = Boolean(unica) && !unica.archivo && !soloLectura && !delEquipo && Boolean(revision)
      && ((conPanel && ciclo.fase !== 'comentarios') || (['visto_bueno', 'entregado'].includes(ciclo.fase) && unica.adjuntos?.length > 0));
    // Con varias, la que se revisa ya está arriba: abajo van solo las anteriores.
    const siguePorRevisar = revision && !soloLectura && !delEquipo && !porRevisar(entregable)
      ? entregablesOrdenados.find((item) => item.id !== entregable.id && porRevisar(item)) ?? null : null;
    const enRevisionArriba = conPanel && ciclo.fase !== 'comentarios' && entregable.rondas?.length > 1 && !entregable.rondas.at(-1).archivo;
    return (
      <aside ref={inspectorRef} id="entregables-inspector" className="entregables-inspector" aria-label={`Detalle de ${entregable.nombre}`}>
        <header className="entregables-inspector-cabeza">
          <h3>{entregable.nombre}</h3>
          {/* Al dedo la fila queda limpia: editar y eliminar van en el detalle. */}
          {!soloLectura && (
            <span className="entregables-inspector-acciones">
              <IconButton label={`Editar ${palabra} ${entregable.nombre}`} tooltip={`Editar ${palabra}`} Icon={IconEditar} onClick={() => abrirEdicionEntregable(entregable)} />
              <IconButton danger label={`Eliminar ${palabra} ${entregable.nombre}`} tooltip={`Eliminar ${palabra}`} Icon={IconEliminar}
                onClick={() => onSolicitarEliminacion({ kind: 'entregable', item: entregable })} />
            </span>
          )}
          <p className="entregables-inspector-datos tnum" data-vencido={temporal.vencido || undefined}>
            {fechaDeEntrega(entregable)
              ? <time dateTime={entregable.fecha}>{fmtSegunAnio(entregable.fecha, fechaReferencia)}</time>
              : <span>Fecha por definir</span>}
            {/* Con una nueva fecha de corrección, cuánto falta va con esa fecha. */}
            {temporal.texto && !nuevaFecha && <span>{temporal.texto.charAt(0).toLowerCase() + temporal.texto.slice(1)}</span>}
            <span>{claseDe(entregable) === 'cliente' ? 'al cliente' : 'interno'}</span>
            {revisionDesde && <span>revisión desde el {fmtSegunAnio(revisionDesde, fechaReferencia)}</span>}
          </p>
          {nuevaFecha && (
            <p className="entregables-inspector-datos tnum" data-vencido={temporal.vencido || undefined}>
              <span>Nueva fecha: {fmtSegunAnio(nuevaFecha, fechaReferencia)}</span>
              {temporal.texto && <span>{temporal.texto.charAt(0).toLowerCase() + temporal.texto.slice(1)}</span>}
            </p>
          )}
          <p className="entregables-inspector-quien">
            <PeopleGroup people={aCargo} limit={3} empty={null} />
            <span>
              {aCargo.map((persona) => persona.nombre).join(', ') || 'Sin responsable'}
              {entregable.encargadoEntregaId && <small>Lo entrega {personaDe(entregable.encargadoEntregaId)?.nombre ?? 'alguien que ya no está en el equipo'}</small>}
            </span>
          </p>
        </header>
      {/* Lo que ya no se hará no tiene paso siguiente: se reabre desde su actividad. */}
      {entregableNoAplica(entregable) ? entregable.noAplica.motivo && (
        <p className="entregable-no-aplica">Motivo: {entregable.noAplica.motivo}</p>
      ) : <div
        className="entregable-ciclo"
        role="group"
        aria-label={`Estados del ${palabra} ${entregable.nombre}, estado actual ${estado.label}`}
      >
        {/* Una línea con los cinco estados, igual para todos; el equipo la lee
            y coordinación además cambia el estado desde ella. */}
        <ol className="entregable-stepper">
          {ESTADO_ENTREGABLE_ORDEN.map((paso, indice) => {
            const esActual = paso === entregable.estado;
            return (
              <li key={paso}>
                {soloLectura || delEquipo ? (
                  <span className="entregable-paso" data-tono={paso} data-actual={esActual || undefined}
                    data-recorrido={indice < indiceActual || undefined} aria-current={esActual ? 'step' : undefined}>
                    {rotuloPaso(paso)}
                  </span>
                ) : (
                <button
                  type="button"
                  className="entregable-paso"
                  data-tono={paso}
                  data-actual={esActual || undefined}
                  data-recorrido={indice < indiceActual || undefined}
                  aria-current={esActual ? 'step' : undefined}
                  aria-disabled={esActual || undefined}
                  aria-label={esActual
                    ? `${ESTADO_ENTREGABLE[paso].label}: estado actual de ${entregable.nombre}`
                    : `Cambiar ${entregable.nombre} a ${ESTADO_ENTREGABLE[paso].label.toLowerCase()}, requiere confirmación`}
                  onClick={() => onSolicitarCambioEstado(entregable, paso)}
                >
                  {rotuloPaso(paso)}
                </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>}

        {/* Un toque (dic 2026): «Entregado» sin pasar por el diálogo; «⋯»
            para «Lo entregué otro día» o mover la fecha. No mientras se revisa
            o se corrige (21 dic): ahí toca el visto bueno, no la entrega. */}
        {!soloLectura && !entregableCerrado(entregable) && !FASES_CON_PANEL.has(ciclo.fase) && fechaDeEntrega(entregable) && entregable.fecha <= hoyCierre && (() => {
          const item = {
            clave: `entregable:${entregable.id}`, titulo: entregable.nombre, grupo: temporal.vencido ? 'atrasado' : 'hoy',
            lote: { tipo: 'entregable', proyectoId: proyecto.id, entregableId: entregable.id },
          };
          return (
            <div className="entregables-inspector-rapido hoy-li-rapido">
              <span className="entregables-inspector-rapido-texto">¿Ya lo entregaste?</span>
              <AccionesRapidas item={item} ctl={cierreRapido} hoy={hoyCierre} />
              <FechaRapida item={item} ctl={cierreRapido} hoy={hoyCierre} />
            </div>
          );
        })()}

      {/* Lo que el equipo hace con su producto va primero: es para lo que entra. */}
      {revision?.data && edicionEntregable?.id !== entregable.id && (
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

      {edicionEntregable?.id !== entregable.id && (
        <div
          className="entregable-historial"
                    role="region"
          aria-label={`Detalle de ${entregable.nombre}`}
        >
          {/* La fecha, para quién es y quién lo hace ya van bajo el título. */}
          {(avanceDe || avances.length > 0) && (
            <dl className="entregable-ficha">
              {avanceDe && (
                <div>
                  <dt>Avance de</dt>
                  <dd><strong>{avanceDe.nombre}</strong></dd>
                </div>
              )}
              {avances.length > 0 && (
                <div>
                  <dt>Avances</dt>
                  <dd>
                    <strong>{resumenDeAvances(avances, fechaReferencia)}</strong>
                    <span>{avances.map((item) => item.nombre).join(', ')}</span>
                  </dd>
                </div>
              )}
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
            key={`${proyecto.id}:${entregable.id}`}
            proyectoId={proyecto.id}
            entregable={entregable}
            hoy={fechaReferencia}
            mutate={mutate}
            perfilId={revision?.data?.ajustes?.miResponsableId || null}
            nombreDe={(id) => personaDe(id)?.nombre ?? null}
          />
          {/* Lo que ya pasó se abre cuando hace falta (dueño, 21 dic: «no se
              vuelva algo demasiado complejo»). */}
          <details className="entregable-mas">
            <summary>Historial y tiempos</summary>
            <div>
              <CaminoEntregable camino={caminoDeEntregable(datosCamino, entregable, fechaReferencia)} nombre={entregable.nombre} className="entregable-camino" />
              <RecorridoEntregable
                entregable={entregable}
                hoy={fechaReferencia}
                nombreDe={(id) => personaDe(id)?.nombre ?? null}
                delEquipo={delEquipo}
                yo={yo}
                // Las observaciones que se ven arriba (panel de revisión o, para
                // quien tiene el producto, la lista por corregir) no se repiten.
                ocultarObservacionesDe={revision && !soloLectura && FASES_CON_PANEL.has(ciclo.fase) ? observacionesAVerificar(entregable)?.ronda ?? null
                  : delEquipo && yo && productoEsDe(revision?.data ?? store?.data, entregable, yo) ? rondaPorCorregir(entregable)?.n ?? null : null}
              />
              <ExportarObservaciones proyecto={proyecto} entregable={entregable} className="entregable-exportar" />
            </div>
          </details>
          <MencionesBitacora data={{ bitacora, responsables }} clase="entregable" id={entregable.id} nombre={entregable.nombre} />
        </div>
      )}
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
                else abrirCreacionEntregable('header');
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
            const entregable = { ...nuevoEntregable, nombre: nuevoEntregable.nombre.trim() };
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
            onChange={(nombre) => setNuevoEntregable({ ...nuevoEntregable, nombre })}
            hasAutoFocus
            size="sm"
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

      {entregablesOrdenados.length > 0 ? (
        <div
          id="lista-entregables"
          ref={entregablesListaRef}
          className="entregables-plan"
          role="region"
          aria-label={`${vistaDelEquipo ? 'Productos' : 'Entregables'} por fase y actividad`}
          onScroll={medirScrollEntregables}
        >
          <Reacomodo
            clave={`${secciones.map((s) => `${s.clave}:${s.grupos.map((g) => g.entregables.map((e) => e.id).join()).join('/')}`).join('|')}|${idEdicionActiva ?? ''}`}
            raiz="#lista-entregables" piezas=".entregables-fase, .entregables-actividad, .entregables-rows > li"
          />
          {secciones.map((seccion) => {
            const cantidad = seccion.grupos.reduce((total, grupo) => total + grupo.entregables.length, 0);
            const tituloSeccion = seccion.sinActividad ? 'Sin actividad vinculada' : seccion.etapa?.nombre ?? 'Sin fase';
            return (
              <section key={seccion.clave} className="entregables-fase" aria-label={`${seccion.etapa ? 'Fase ' : ''}${tituloSeccion}`}>
                <header className="entregables-fase-cabeza">
                  <span className="entregables-fase-copia">
                    <span className="micro-label">{seccion.etapa ? 'Fase' : seccion.sinActividad ? 'Aparte' : 'Fuera de las fases'}</span>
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
                      aria-label={grupo.tipo === 'sin' ? `${vistaDelEquipo ? 'Productos' : 'Entregables'} sin actividad vinculada` : `${vistaDelEquipo ? 'Productos' : 'Entregables'} de ${grupo.actividad.nombre}, ordenados por fecha`}
                    >
                      {grupo.entregables.map((entregable) => {
                        const { temporal, estado, esSiguiente, ciclo, cicloTexto } = vistaDe(entregable);
                        const seleccionado = seleccionadoId === entregable.id;
                        return (
                          <li
                            key={entregable.id}
                            className="fila-tinte"
                            data-elegida={seleccionado || undefined}
                            data-entregable-id={entregable.id}
                            data-estado={entregable.estado}
                            data-vencido={temporal.vencido || undefined}
                            data-prioritario={esSiguiente || undefined}
                            data-destacable={`entregable:${entregable.id}`}
                            {...marcaRecien(recientes, entregable.id)}
                          >
                            {edicionEntregable?.id === entregable.id ? (
                              <form
                                className="lista-edicion-inline lista-edicion-entregable"
                                aria-label={`Editar entregable ${entregable.nombre}`}
                                onSubmit={(event) => guardarEdicionEntregable(event, entregable.id)}
                                onKeyDown={(event) => {
                                  if (event.key !== 'Escape') return;
                                  event.preventDefault();
                                  event.stopPropagation();
                                  cerrarEdicionEntregable(entregable.id);
                                }}
                              >
                                <TextInput
                                  label={`Nombre del entregable ${entregable.nombre}`}
                                  isLabelHidden
                                  hasAutoFocus
                                  size="sm"
                                  value={edicionEntregable.nombre}
                                  onChange={(nombre) => actualizarEdicionActiva({ nombre })}
                                />
                                <Selector
                                  label="Actividad vinculada"
                                  placeholder="Sin actividad"
                                  hasClear
                                  options={opcionesPadre}
                                  value={valorPadre(edicionEntregable)}
                                  onChange={(valor) => actualizarEdicionActiva(patchPadre(valor))}
                                />
                                <AppDateField
                                  className="lista-edicion-fecha"
                                  label={edicionEntregable.microId ? 'Fecha (fin de la micro)' : edicionEntregable.macroId ? 'Fecha (fin de la macro)' : 'Fecha de entrega'}
                                  value={edicionEntregable.fecha}
                                  onChange={(fecha) => actualizarEdicionActiva({ fecha: fecha ?? '' })}
                                  // Vinculado: se puede cambiar y al guardar mueve el fin de
                                  // su actividad (el entregable sigue a su macro o micro).
                                  ayuda={edicionEntregable.microId || edicionEntregable.macroId ? 'Al guardar, mueve también el fin de la actividad vinculada' : undefined}
                                />
                                {pideMotivoFecha(entregable, edicionEntregable) && (
                                  <CampoMotivoCambio valor={edicionEntregable.motivo ?? ''} onCambio={(motivo) => actualizarEdicionActiva({ motivo })} />
                                )}
                                <Selector
                                  label="Para quién"
                                  options={CLASES_ENTREGABLE.map((clase) => ({ value: clase, label: clase === 'interno' ? 'Interno, para tu revisión' : 'Al cliente' }))}
                                  value={edicionEntregable.clase ?? 'interno'}
                                  onChange={(clase) => clase && actualizarEdicionActiva({ clase, anticipacionDias: ANTICIPACION_POR_CLASE[clase] })}
                                />
                                <Selector
                                  label="Revisión"
                                  options={[...new Set([...OPCIONES_ANTICIPACION, edicionEntregable.anticipacionDias ?? 1])].sort((a, b) => a - b)
                                    .map((n) => ({ value: String(n), label: textoAnticipacion(n) }))}
                                  value={String(edicionEntregable.anticipacionDias ?? anticipacionDe(edicionEntregable))}
                                  onChange={(valor) => valor != null && actualizarEdicionActiva({ anticipacionDias: Number(valor) })}
                                />
                                <Selector
                                  label="Carpeta en Drive"
                                  placeholder="La de su actividad"
                                  hasClear
                                  options={opcionesCarpeta(revision?.data, edicionEntregable.carpeta)}
                                  value={edicionEntregable.carpeta != null ? String(edicionEntregable.carpeta) : null}
                                  onChange={(valor) => actualizarEdicionActiva({ carpeta: valor == null ? null : Number(valor) })}
                                />
                                <Selector
                                  label="Encargado de la entrega"
                                  placeholder="Sin encargado"
                                  hasClear
                                  options={responsables.filter((persona) => persona.estado !== 'retirado').map((persona) => ({ value: persona.id, label: persona.nombre }))}
                                  value={edicionEntregable.encargadoEntregaId ?? null}
                                  onChange={(valor) => actualizarEdicionActiva({ encargadoEntregaId: valor ?? null })}
                                />
                                <SelectorAvanceDe
                                  proyecto={proyecto}
                                  propioId={entregable.id}
                                  valor={edicionEntregable.avanceDe ?? null}
                                  onCambio={(avanceDe) => actualizarEdicionActiva({ avanceDe })}
                                />
                                <span className="lista-edicion-actions">
                                  <Button
                                    label={`Cancelar edición de entregable ${entregable.nombre}`}
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => cerrarEdicionEntregable(entregable.id)}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button
                                    label="Guardar cambios"
                                    type="submit"
                                    size="sm"
                                    variant="secondary"
                                    isDisabled={Boolean(razonEdicionNoGuardable('entregable', entregable, edicionEntregable))}
                                    tooltip={razonEdicionNoGuardable('entregable', entregable, edicionEntregable)}
                                  />
                                </span>
                              </form>
                            ) : (
                              <NombreListaEditable
                                nombre={entregable.nombre}
                                detalle={origenDe(grupo)}
                                tipo={palabra}
                                Icon={IconEntregable}
                                tieneBorrador={borradorTieneCambios('entregable', entregable, borradoresEdicion[`entregable:${entregable.id}`])}
                                buttonRef={(node) => {
                                  if (node) nombresEntregableRef.current.set(entregable.id, node);
                                  else nombresEntregableRef.current.delete(entregable.id);
                                }}
                                onEdit={soloLectura ? null : () => abrirEdicionEntregable(entregable)}
                                onAbrir={() => seleccionar(entregable.id)}
                                abierto={seleccionado}
                                detalleId="entregables-inspector"
                                modo="seleccionar"
                              />
                            )}

                            {edicionEntregable?.id !== entregable.id && (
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
                                  {temporal.texto && (temporal.vencido || !cicloTexto) && <small className="entregable-meta"><span>{temporal.texto}</span></small>}
                                  {cicloTexto && <small className="entregable-ciclo-texto" data-fase={ciclo.fase}>{cicloTexto}</small>}
                                </span>
                                {/* Quién lo entrega, junto a su fecha (U19). */}
                                <PeopleGroup
                                  people={responsablesDeEntregable(entregable).map((id) => responsables.find((persona) => persona.id === id)).filter(Boolean)}
                                  limit={2}
                                  className="entregable-responsables"
                                  empty={<span className="entregable-sin-responsable">Sin responsable</span>}
                                />
                              </span>
                            )}
                            {!soloLectura && (
                            <IconButton
                              danger
                              className="lista-eliminar"
                              label={`Eliminar entregable ${entregable.nombre}`}
                              tooltip="Eliminar entregable"
                              tooltipPlacement="start"
                              Icon={IconEliminar}
                              onClick={() => onSolicitarEliminacion({ kind: 'entregable', item: entregable })}
                            />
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
      ) : !creandoEntregable ? (
        <EmptyState
          icon={<IconEntregable />}
          title={vistaDelEquipo ? 'Aún no hay productos' : 'Aún no hay entregables'}
          description={soloLectura ? 'Coordinación los define al armar el proyecto.' : hayBorradorNuevoEntregable
            ? 'El borrador sigue disponible.'
            : 'Agrega un entregable y su fecha para seguir su avance.'}
          actions={soloLectura ? undefined : (
            <Button
              ref={primerEntregableRef}
              label={hayBorradorNuevoEntregable ? 'Continuar entregable' : 'Registrar primer entregable'}
              size="sm"
              variant="secondary"
              icon={<IconAgregar />}
              endContent={hayBorradorNuevoEntregable ? <Badge variant="neutral" label="Borrador" /> : undefined}
              aria-label={hayBorradorNuevoEntregable ? 'Continuar creación de entregable, borrador sin guardar' : undefined}
              onClick={() => abrirCreacionEntregable('empty')}
            />
          )}
          headingLevel={3}
          isCompact
        />
      ) : null}


      {/* Con toda la lista a la vista, la última entrega es la última fila
          (18 dic): el pie solo aparece cuando la lista se desplaza. */}
      {ultimoEntregable && scrollEntregables.hayDesborde && !creandoEntregable && !edicionEntregable && insumosPendientes === 0 && (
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
    {seleccionado ? renderInspector(seleccionado) : proyecto.entregables.length > 0 && (
      <aside id="entregables-inspector" className="entregables-inspector entregables-inspector--vacio" aria-label="Detalle del entregable">
        <p>Elige un entregable para ver su detalle, su revisión y cambiar su estado.</p>
      </aside>
    )}
    </>
  );
}
