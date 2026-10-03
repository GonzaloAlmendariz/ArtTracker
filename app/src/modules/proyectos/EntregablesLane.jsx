import { Fragment, useEffect, useState } from 'react';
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
import { puntualidadDeRonda } from '../../lib/recorrido-entregable.js';
import { IconButton, PeopleGroup } from '../../components/ui.jsx';
import {
  ESTADO_ENTREGABLE as ESTADO_ENTREGABLE_ORDEN,
  entregableCerrado,
  fmtLargo,
  rangoMicro,
  responsablesDeEntregable,
} from '../../lib/domain.js';
import {
  IconAgregar,
  IconCerrar,
  IconCompuerta,
  IconCronograma,
  IconDesplegar,
  IconEliminar,
  IconEntregable,
  IconInsumos,
} from '../../lib/icons.js';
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
import useEditorEntregableVisible from './useEditorEntregableVisible.js';
import useFormularioVisible from './useFormularioVisible.js';

// Si las rondas llegaron a tiempo, en pocas palabras.
function resumenPuntualidad(entregable) {
  const rondas = Array.isArray(entregable.rondas) ? entregable.rondas : [];
  const medidas = rondas.map((_, i) => puntualidadDeRonda(entregable, i)).filter((p) => p.dias != null);
  if (!medidas.length) return 'Sin fecha con qué medirlas';
  const tarde = medidas.filter((p) => p.dias > 0).length;
  if (!tarde) return medidas.length === 1 ? 'Llegó a tiempo' : 'Todas llegaron a tiempo';
  return tarde === 1 ? '1 llegó tarde' : `${tarde} llegaron tarde`;
}

// Revisión: días hábiles antes de la entrega en que el dueño espera tenerlo.
const OPCIONES_ANTICIPACION = [0, 1, 2, 3, 5, 7, 10];
const textoAnticipacion = (n) => (n === 0 ? 'El mismo día de la entrega' : n === 1 ? '1 día hábil antes' : `${n} días hábiles antes`);

// En qué parte del ciclo está, dicho para el dueño.
function textoCiclo(ciclo) {
  if (!ciclo.ronda) return null;
  const ronda = `ronda ${ciclo.ronda}`;
  return {
    listo: `Listo para revisión, ${ronda}`,
    revision: `En tu revisión, ${ronda}`,
    comentarios: `En corrección, ${ronda}${ciclo.plazo ? `, hasta el ${fmtLargo(ciclo.plazo)}` : ''}`,
    visto_bueno: `Visto bueno en la ${ronda}`,
    entregado: `Entregado tras ${ciclo.ronda === 1 ? '1 ronda' : `${ciclo.ronda} rondas`}`,
    elaboracion: null,
  }[ciclo.fase];
}

export default function EntregablesLane({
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
  const idEdicionActiva = edicionEntregable?.id;
  // Historial de transiciones: un despliegue por fila, exclusivo, para leer el
  // ciclo sin abandonar la lista. Reabrirlo en otra fila cierra el anterior.
  const [historialAbiertoId, setHistorialAbiertoId] = useState(null);
  const alternarHistorial = (id) => {
    setHistorialAbiertoId((actual) => (actual === id ? null : id));
    requestAnimationFrame(medirScrollEntregables);
  };
  // Al llegar con un entregable señalado (desde el cronograma o una alerta),
  // su detalle queda abierto: se lee antes de decidir si se edita.
  useEffect(() => {
    if (entregableId) setHistorialAbiertoId(entregableId);
  }, [entregableId]);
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

  return (
    <section className="insumos-lane insumos-lane--deliverables" aria-labelledby="entregables-title">
      <header className="insumos-lane-header">
        <div>
          <span className="micro-label">Por entregar</span>
          <h2 id="entregables-title">Entregables <span className="tnum">{proyecto.entregables.length}</span></h2>
        </div>
        {proyecto.entregables.length > 0 && (
          <HStack
            gap={1}
            vAlign="center"
            hAlign="end"
            role="group"
            aria-label="Recorrido y acciones de entregables"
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
            <Button
              ref={nuevoEntregableRef}
              label={creandoEntregable ? 'Descartar' : hayBorradorNuevoEntregable ? 'Continuar entregable' : 'Nuevo entregable'}
              type="button"
              size="sm"
              variant="ghost"
              icon={creandoEntregable ? <IconCerrar /> : <IconAgregar />}
              endContent={hayBorradorNuevoEntregable ? <Badge variant="neutral" label="Borrador" /> : undefined}
              aria-label={creandoEntregable
                ? 'Descartar registro de entregable'
                : hayBorradorNuevoEntregable
                  ? 'Continuar creación de entregable; borrador sin guardar'
                  : undefined}
              aria-expanded={creandoEntregable}
              aria-controls={creandoEntregable ? 'form-nuevo-entregable' : undefined}
              onClick={() => {
                if (creandoEntregable) cerrarCreacionEntregable();
                else abrirCreacionEntregable('header');
              }}
            />
          </HStack>
        )}
      </header>

      {entregablesOrdenados.length > 0 ? (
        <div
          id="lista-entregables"
          ref={entregablesListaRef}
          className="entregables-plan"
          role="region"
          aria-label="Entregables por fase y actividad"
          onScroll={medirScrollEntregables}
        >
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
                  <span className="entregables-fase-cantidad tnum">{cantidad === 1 ? '1 entregable' : `${cantidad} entregables`}</span>
                </header>
                {seccion.grupos.map((grupo) => (
                  <div key={grupo.clave} className="entregables-actividad">
                    {grupo.tipo !== 'sin' && (
                      <p className="entregables-actividad-cabeza">
                        <span className="entregables-actividad-tipo" data-tipo={grupo.tipo}>{{ macro: 'Macro', micro: 'Micro', serie: 'Serie' }[grupo.tipo]}</span>
                        <strong>{grupo.actividad.nombre}</strong>
                        {grupo.tipo !== 'macro' && grupo.macro && <small>de la macro «{grupo.macro.nombre}»</small>}
                      </p>
                    )}
                    <ol
                      className="entregables-rows"
                      aria-label={grupo.tipo === 'sin' ? 'Entregables sin actividad vinculada' : `Entregables de ${grupo.actividad.nombre}, ordenados por fecha`}
                    >
                      {grupo.entregables.map((entregable) => {
                        const temporal = lecturaTemporal(entregable, fechaReferencia);
                        const estado = ESTADO_ENTREGABLE[entregable.estado] ?? ESTADO_ENTREGABLE.pendiente;
                        const esSiguiente = entregable.id === siguienteEntregable?.id;
                        // «Próximo» solo si todavía no venció: con atraso, el atraso lo dice.
                        const piezasTemporales = [esSiguiente && !temporal.vencido ? 'Próximo' : null, temporal.texto].filter(Boolean);
                        const indiceActual = ESTADO_ENTREGABLE_ORDEN.indexOf(entregable.estado);
                        const transiciones = Array.isArray(entregable.transiciones) ? entregable.transiciones : [];
                        const rondas = Array.isArray(entregable.rondas) ? entregable.rondas : [];
                        const rondasRevision = rondas.length || transiciones.filter((paso) => paso.a === 'en_revision').length;
                        const ciclo = cicloDe(entregable);
                        const cicloTexto = textoCiclo(ciclo);
                        // La revisión prevista solo informa antes de la primera ronda; luego lo dice el ciclo.
                        const revisionDesde = ciclo.fase === 'elaboracion' && !entregableCerrado(entregable) ? fechaRevision(entregable) : null;
                        // Mientras se edita, el detalle de lectura de ese entregable se oculta.
                        const historialVisible = historialAbiertoId === entregable.id && edicionEntregable?.id !== entregable.id;
                        return (
                          <li
                            key={entregable.id}
                            data-entregable-id={entregable.id}
                            data-estado={entregable.estado}
                            data-vencido={temporal.vencido || undefined}
                            data-prioritario={esSiguiente || undefined}
                            data-destacable={`entregable:${entregable.id}`}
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
                                tipo="entregable"
                                Icon={IconEntregable}
                                tieneBorrador={borradorTieneCambios('entregable', entregable, borradoresEdicion[`entregable:${entregable.id}`])}
                                buttonRef={(node) => {
                                  if (node) nombresEntregableRef.current.set(entregable.id, node);
                                  else nombresEntregableRef.current.delete(entregable.id);
                                }}
                                onEdit={() => abrirEdicionEntregable(entregable)}
                                onAbrir={() => alternarHistorial(entregable.id)}
                                abierto={historialVisible}
                                detalleId={`entregable-historial-${entregable.id}`}
                              />
                            )}

                            {edicionEntregable?.id !== entregable.id && (
                              <span className="entregable-deadline">
                                <StatusDot
                                  variant={temporal.vencido ? 'error' : estado.variant}
                                  label={`${estado.label}: ${esSiguiente ? 'próximo entregable, ' : ''}${temporal.texto ?? cicloTexto ?? ''}`}
                                />
                                <span>
                                  <time className="tnum" dateTime={entregable.fecha}>{fmtLargo(entregable.fecha)}</time>
                                  {/* De qué macro o micro sale ya lo dice el grupo. */}
                                  <small className="entregable-meta">{piezasTemporales.map((pieza, indice) => (
                                    <Fragment key={indice}>{indice > 0 && ' '}<span>{pieza}</span></Fragment>
                                  ))}</small>
                                  {(claseDe(entregable) === 'cliente' || revisionDesde || marcarInternos) && (
                                    <small className="entregable-revision">
                                      {claseDe(entregable) === 'cliente' && <span className="entregable-clase">{CLASE_ENTREGABLE_LABEL.cliente}</span>}
                                      {/* Con cronograma oficial, lo interno se dice. */}
                                      {marcarInternos && !esOficial(entregable) && <span className="entregable-clase" data-clase="interna">Interno</span>}
                                      {revisionDesde && <span>Revisión desde el {fmtLargo(revisionDesde)}</span>}
                                    </small>
                                  )}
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
                            <IconButton
                              danger
                              className="lista-eliminar"
                              label={`Eliminar entregable ${entregable.nombre}`}
                              tooltip="Eliminar entregable"
                              tooltipPlacement="start"
                              Icon={IconEliminar}
                              onClick={() => onSolicitarEliminacion({ kind: 'entregable', item: entregable })}
                            />

                            <div
                              className="entregable-ciclo"
                              role="group"
                              aria-label={`Estados del entregable ${entregable.nombre}; estado actual ${estado.label}`}
                            >
                              <ol className="entregable-stepper">
                                {ESTADO_ENTREGABLE_ORDEN.map((paso, indice) => {
                                  const esActual = paso === entregable.estado;
                                  return (
                                    <li key={paso}>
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
                                          : `Cambiar ${entregable.nombre} a ${ESTADO_ENTREGABLE[paso].label.toLowerCase()}; requiere confirmación`}
                                        onClick={() => onSolicitarCambioEstado(entregable, paso)}
                                      >
                                        {ESTADO_ENTREGABLE[paso].label}
                                      </button>
                                    </li>
                                  );
                                })}
                              </ol>
                              {rondasRevision > 0 && (
                                <span className="entregable-rondas">
                                  <span className="tnum">{rondasRevision}</span> {rondasRevision === 1 ? 'ronda de revisión' : 'rondas de revisión'}
                                </span>
                              )}
                            </div>

                            {revision && (FASES_CON_PANEL.has(ciclo.fase) || revision.devolviendoId === entregable.id) && (
                              <PanelRevision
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

                            {historialVisible && (
                              <div
                                className="entregable-historial"
                                id={`entregable-historial-${entregable.id}`}
                                role="region"
                                aria-label={`Detalle de ${entregable.nombre}`}
                              >
                                {/* Detalle de lectura: se lee aquí; editar es el lápiz. La
                                    fecha y de dónde sale ya se ven arriba, no se repiten. */}
                                <dl className="entregable-ficha">
                                  <div>
                                    <dt>Para quién</dt>
                                    <dd>
                                      <strong>{claseDe(entregable) === 'cliente' ? 'Al cliente' : 'Interno'}</strong>
                                      <span>{claseDe(entregable) === 'cliente' ? 'Pasa antes por tu revisión' : 'Para tu revisión'}</span>
                                    </dd>
                                  </div>
                                  <div>
                                    <dt>A cargo</dt>
                                    <dd className="entregable-ficha-personas">
                                      <PeopleGroup
                                        people={responsablesDeEntregable(entregable).map((id) => personaDe(id)).filter(Boolean)}
                                        limit={3}
                                        empty={null}
                                      />
                                      <span className="entregable-ficha-texto">
                                        <strong>{responsablesDeEntregable(entregable).map((id) => personaDe(id)?.nombre).filter(Boolean).join(', ') || 'Sin responsable'}</strong>
                                        {entregable.encargadoEntregaId && <span>Lo entrega {personaDe(entregable.encargadoEntregaId)?.nombre ?? 'alguien que ya no está en el equipo'}</span>}
                                      </span>
                                    </dd>
                                  </div>
                                  <div data-vencido={temporal.vencido || undefined}>
                                    <dt>Plazo que corre</dt>
                                    <dd>
                                      {entregableCerrado(entregable) ? (
                                        <strong>Cerrado</strong>
                                      ) : temporal.plazo ? (
                                        <>
                                          <strong className="tnum">{fmtLargo(temporal.plazo.fecha)}</strong>
                                          <span>{temporal.texto}</span>
                                        </>
                                      ) : (
                                        <>
                                          <strong>Ninguno del equipo</strong>
                                          <span>{ciclo.fase === 'visto_bueno' ? 'Ya tiene tu visto bueno' : 'Lo tienes tú para revisarlo'}</span>
                                        </>
                                      )}
                                    </dd>
                                  </div>
                                  <div>
                                    <dt>Revisión</dt>
                                    <dd>
                                      <strong>{rondasRevision === 0 ? 'Sin rondas aún' : rondasRevision === 1 ? '1 ronda' : `${rondasRevision} rondas`}</strong>
                                      {/* Lo que dice el panel no se repite: aquí, si cumplieron. */}
                                      <span>{rondasRevision > 0
                                        ? resumenPuntualidad(entregable)
                                        : claseDe(entregable) === 'cliente' ? `Desde el ${fmtLargo(fechaRevision(entregable))}` : 'Empieza cuando te lo entreguen'}</span>
                                    </dd>
                                  </div>
                                  {entregable.avanceDe && proyecto.entregables.some((item) => item.id === entregable.avanceDe) && (
                                    <div>
                                      <dt>Avance de</dt>
                                      <dd><strong>{proyecto.entregables.find((item) => item.id === entregable.avanceDe).nombre}</strong></dd>
                                    </div>
                                  )}
                                  {avancesDe(proyecto, entregable.id).length > 0 && (
                                    <div>
                                      <dt>Avances</dt>
                                      <dd>
                                        <strong>{resumenDeAvances(avancesDe(proyecto, entregable.id), fechaReferencia)}</strong>
                                        <span>{avancesDe(proyecto, entregable.id).map((item) => item.nombre).join(', ')}</span>
                                      </dd>
                                    </div>
                                  )}
                                </dl>
                                {(entregable.macroId || entregable.microId) && !entregableCerrado(entregable) && (
                                  <p className="entregable-bloqueo">
                                    <IconCompuerta aria-hidden="true" />
                                    Bloquea el cierre de su {entregable.microId ? 'micro' : 'macro'}
                                  </p>
                                )}
                                <RecorridoEntregable
                                  entregable={entregable}
                                  hoy={fechaReferencia}
                                  nombreDe={(id) => personaDe(id)?.nombre ?? null}
                                  ocultarObservacionesDe={revision && FASES_CON_PANEL.has(ciclo.fase) ? observacionesAVerificar(entregable)?.ronda ?? null : null}
                                />
                                <MencionesBitacora data={{ bitacora, responsables }} clase="entregable" id={entregable.id} nombre={entregable.nombre} />
                              </div>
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
          title="Aún no hay entregables"
          description={hayBorradorNuevoEntregable
            ? 'El borrador sigue disponible.'
            : 'Agrega un entregable y su fecha para seguir su avance.'}
          actions={(
            <Button
              ref={primerEntregableRef}
              label={hayBorradorNuevoEntregable ? 'Continuar entregable' : 'Registrar primer entregable'}
              size="sm"
              variant="secondary"
              icon={<IconAgregar />}
              endContent={hayBorradorNuevoEntregable ? <Badge variant="neutral" label="Borrador" /> : undefined}
              aria-label={hayBorradorNuevoEntregable ? 'Continuar creación de entregable; borrador sin guardar' : undefined}
              onClick={() => abrirCreacionEntregable('empty')}
            />
          )}
          headingLevel={3}
          isCompact
        />
      ) : null}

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
            options={opcionesPadre}
            value={valorPadre(nuevoEntregable)}
            onChange={(valor) => setNuevoEntregable({ ...nuevoEntregable, macroId: null, microId: null, ...patchPadre(valor) })}
          />
          <AppDateField
            className="entrega-date-field"
            label={nuevoEntregable.microId ? 'Fecha (fin de la micro)' : nuevoEntregable.macroId ? 'Fecha (fin de la macro)' : 'Fecha de entrega'}
            value={nuevoEntregable.fecha}
            onChange={(fecha) => setNuevoEntregable({ ...nuevoEntregable, fecha: fecha ?? '' })}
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

      {ultimoEntregable && !creandoEntregable && !edicionEntregable && insumosPendientes === 0 && (
        <footer className="entregables-horizon">
          <span className="entregables-horizon-copy">
            <IconCronograma aria-hidden="true" />
            <span>
              <small>Última entrega</small>
              <strong>{entregablesOrdenados.length === 1 ? 'Único entregable' : `Último de ${entregablesOrdenados.length} entregables`}</strong>
            </span>
          </span>
          <time className="tnum" dateTime={ultimoEntregable.fecha}>{fmtLargo(ultimoEntregable.fecha)}</time>
        </footer>
      )}

      {insumosPendientes > 0 && (
        <footer className="insumos-dependency-note">
          <IconInsumos aria-hidden="true" />
          <span><strong>{insumosPendientes} {insumosPendientes === 1 ? 'insumo pendiente' : 'insumos pendientes'}.</strong> {guiaDependencias}</span>
        </footer>
      )}
    </section>
  );
}
