import '../../components/estado.css';
import { useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { IconButton } from '../../components/ui.jsx';
import {
  IconAgregar,
  IconCerrar,
  IconEditar,
  IconEliminar,
  IconHecha,
  IconInsumos,
  IconPendiente,
  IconRepetir,
} from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import NombreListaEditable from './NombreListaEditable.jsx';
import useFormularioVisible from './useFormularioVisible.js';
import { AbrirRondaDialog, DetallesInsumoDialog, textoDelInsumo } from './RondaInsumo.jsx';
import { rondaBase } from '../../lib/rondas.js';
import { useStoreOpcional } from '../../lib/store.jsx';

export default function InsumosLane({
  creacion: {
    abrir: abrirCreacionInsumo,
    cerrar: cerrarCreacionInsumo,
    creando: creandoInsumo,
    hayBorrador: hayBorradorNuevoInsumo,
    nuevo: nuevoInsumo,
    nuevoRef: nuevoInsumoRef,
    primerRef: primerInsumoRef,
    setNuevo: setNuevoInsumo,
  },
  edicion: {
    abrir: abrirEdicionInsumo,
    activa: edicionInsumo,
    actualizar: actualizarEdicionActiva,
    borradores: borradoresEdicion,
    cerrar: cerrarEdicionInsumo,
    guardar: guardarEdicionInsumo,
    nombresRef: nombresInsumoRef,
    razonNoGuardable: razonEdicionNoGuardable,
    tieneCambios: borradorTieneCambios,
  },
  data,
  mutate,
  onSolicitarEliminacion,
  proyecto,
  setAnuncio,
}) {
  const toast = useToast();
  // Quien solo consulta (también la vista del equipo, tanda 7) lee la lista.
  const soloLectura = Boolean(useStoreOpcional()?.soloLectura);
  const [detalles, setDetalles] = useState(null);
  const [abriendo, setAbriendo] = useState(null);
  // Hay ronda que copiar si el proyecto ya tiene una macro con micros (C4).
  const hayRonda = Boolean(data && rondaBase(data, proyecto.id));
  const formularioCreacionRef = useFormularioVisible(creandoInsumo);
  const formularioEdicionRef = useFormularioVisible(Boolean(edicionInsumo));

  // Quien solo lee no necesita una sección vacía.
  if (soloLectura && !proyecto.insumos.length) return null;

  return (
    <section className="insumos-lane insumos-lane--inputs" aria-labelledby="insumos-title">
      <header className="insumos-lane-header">
        <div>
          <span className="micro-label">Necesarios para comenzar</span>
          <h2 id="insumos-title">Insumos {proyecto.insumos.length > 0 && <span className="tnum">{proyecto.insumos.length}</span>}</h2>
        </div>
        {proyecto.insumos.length > 0 && !soloLectura && (
          <Button
            ref={nuevoInsumoRef}
            label={creandoInsumo ? 'Descartar' : hayBorradorNuevoInsumo ? 'Continuar insumo' : 'Nuevo insumo'}
            type="button"
            size="sm"
            variant="ghost"
            className="con-cuerpo"
            icon={creandoInsumo ? <IconCerrar /> : <IconAgregar />}
            endContent={hayBorradorNuevoInsumo ? <Badge variant="neutral" label="Borrador" /> : undefined}
            aria-label={creandoInsumo
              ? 'Descartar registro de insumo'
              : hayBorradorNuevoInsumo
                ? 'Continuar creación de insumo, borrador sin guardar'
                : undefined}
            aria-expanded={creandoInsumo}
            aria-controls={creandoInsumo ? 'form-nuevo-insumo' : undefined}
            onClick={() => {
              if (creandoInsumo) cerrarCreacionInsumo();
              else abrirCreacionInsumo('header');
            }}
          />
        )}
      </header>

      {proyecto.insumos.length > 0 ? (
        <ul className="insumos-rows">
          {proyecto.insumos.map((insumo) => (
            <li key={insumo.id} data-estado={insumo.estado}>
              {soloLectura ? (
                <span className="estado" data-tono={insumo.estado === 'recibido' ? 'hecho' : 'espera'}>
                  {insumo.estado === 'recibido' ? <IconHecha aria-hidden="true" /> : <IconPendiente aria-hidden="true" />}
                  {insumo.estado === 'recibido' ? 'Recibido' : 'Pendiente'}
                </span>
              ) : (
              <Tooltip
                content={insumo.estado === 'recibido' ? 'Marcar como pendiente' : 'Marcar como recibido'}
                hasHoverIndication={false}
              >
                <button
                  type="button"
                  className="estado"
                  data-tono={insumo.estado === 'recibido' ? 'hecho' : 'espera'}
                  aria-label={`${insumo.nombre}: ${insumo.estado === 'recibido' ? 'recibido, marcar pendiente' : 'pendiente, marcar recibido'}`}
                  onClick={() => {
                    const estado = insumo.estado === 'recibido' ? 'pendiente' : 'recibido';
                    aplicarConDeshacer({
                      toast,
                      mutate,
                      cambio: mut.updSub(proyecto.id, 'insumos', insumo.id, { estado }),
                      colecciones: ['proyectos'],
                      mensaje: `"${insumo.nombre}" quedó ${estado}`,
                      uniqueID: 'estado-insumo',
                    });
                    setAnuncio(`${insumo.nombre}: ${estado === 'recibido' ? 'recibido' : 'pendiente'}.`);
                  }}
                >
                  {/* Círculo vacío o marcado: que se note que se marca aquí,
                      sin depender del tooltip. */}
                  {insumo.estado === 'recibido' ? <IconHecha aria-hidden="true" /> : <IconPendiente aria-hidden="true" />}
                  {insumo.estado === 'recibido' ? 'Recibido' : 'Pendiente'}
                </button>
              </Tooltip>
              )}
              {edicionInsumo?.id === insumo.id ? (
                <form
                  ref={formularioEdicionRef}
                  className="lista-edicion-inline lista-edicion-insumo"
                  aria-label={`Editar insumo ${insumo.nombre}`}
                  onSubmit={(event) => guardarEdicionInsumo(event, insumo.id)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Escape') return;
                    event.preventDefault();
                    event.stopPropagation();
                    cerrarEdicionInsumo(insumo.id);
                  }}
                >
                  <TextInput
                    label={`Nombre del insumo ${insumo.nombre}`}
                    isLabelHidden
                    hasAutoFocus
                    size="sm"
                    value={edicionInsumo.nombre}
                    onChange={(nombre) => actualizarEdicionActiva({ nombre })}
                  />
                  <span className="lista-edicion-actions">
                    <Button
                      label={`Cancelar edición de insumo ${insumo.nombre}`}
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => cerrarEdicionInsumo(insumo.id)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      label="Guardar cambios"
                      type="submit"
                      size="sm"
                      variant="secondary"
                      isDisabled={Boolean(razonEdicionNoGuardable('insumo', insumo, edicionInsumo))}
                      tooltip={razonEdicionNoGuardable('insumo', insumo, edicionInsumo)}
                    />
                  </span>
                </form>
              ) : (
                <span className="insumo-cuerpo">
                  {soloLectura ? <span className="insumo-name lista-nombre-editable"><span className="lista-nombre-texto">{insumo.nombre}</span></span> : (
                  <NombreListaEditable
                    nombre={insumo.nombre}
                    tipo="insumo"
                    tieneBorrador={borradorTieneCambios('insumo', insumo, borradoresEdicion[`insumo:${insumo.id}`])}
                    buttonRef={(node) => {
                      if (node) nombresInsumoRef.current.set(insumo.id, node);
                      else nombresInsumoRef.current.delete(insumo.id);
                    }}
                    onEdit={() => abrirEdicionInsumo(insumo)}
                  />
                  )}
                  <span className="insumo-meta">
                    {insumo.estado === 'pendiente' && !soloLectura ? (
                      <button type="button" className="insumo-meta-dato" onClick={() => setDetalles(insumo)}
                        title="Cambiar de quién llega y para cuándo se espera">
                        {textoDelInsumo(insumo, data)}
                      </button>
                    ) : <span className="insumo-meta-dato">{textoDelInsumo(insumo, data)}</span>}
                    {insumo.estado === 'recibido' && !soloLectura && (
                      <IconButton className="insumo-llegada-editar" label={`Editar la llegada de ${insumo.nombre}`} tooltip="Editar la fecha de llegada"
                        Icon={IconEditar} onClick={() => setDetalles(insumo)} />
                    )}
                    {hayRonda && !soloLectura && !insumo.rondaMacroId && (
                      <Button label={insumo.estado === 'pendiente' ? 'Llegó: abrir la ronda' : 'Abrir la ronda'} size="sm" variant="secondary"
                        icon={<IconRepetir aria-hidden="true" />} onClick={() => setAbriendo(insumo)} />
                    )}
                  </span>
                </span>
              )}
              {!soloLectura && (
              <IconButton
                danger
                className="lista-eliminar"
                label={`Eliminar insumo ${insumo.nombre}`}
                tooltip="Eliminar insumo"
                tooltipPlacement="start"
                Icon={IconEliminar}
                onClick={() => onSolicitarEliminacion({ kind: 'insumo', item: insumo })}
              />
              )}
            </li>
          ))}
        </ul>
      ) : !creandoInsumo ? (
        <EmptyState
          icon={<IconInsumos />}
          title="Aún no hay insumos registrados"
          description={soloLectura ? 'Coordinación los anota cuando hacen falta.' : hayBorradorNuevoInsumo
            ? 'El borrador sigue disponible.'
            : undefined}
          actions={soloLectura ? undefined : (
            <Button
              ref={primerInsumoRef}
              label={hayBorradorNuevoInsumo ? 'Continuar insumo' : 'Registrar primer insumo'}
              size="sm"
              variant="secondary"
              icon={<IconAgregar />}
              endContent={hayBorradorNuevoInsumo ? <Badge variant="neutral" label="Borrador" /> : undefined}
              aria-label={hayBorradorNuevoInsumo ? 'Continuar creación de insumo, borrador sin guardar' : undefined}
              onClick={() => abrirCreacionInsumo('empty')}
            />
          )}
          headingLevel={3}
          isCompact
        />
      ) : null}

      {detalles && (
        <DetallesInsumoDialog insumo={detalles} onCerrar={() => setDetalles(null)}
          onGuardar={(campos) => {
            mutate(mut.updSub(proyecto.id, 'insumos', detalles.id, campos));
            setAnuncio(`${detalles.nombre}: datos guardados.`);
            setDetalles(null);
          }} />
      )}
      {abriendo && (
        <AbrirRondaDialog data={data} proyecto={proyecto} insumo={abriendo} onCerrar={() => setAbriendo(null)}
          onAbrir={({ macroBaseId, nombre, llegada }) => {
            aplicarConDeshacer({
              toast, mutate, colecciones: ['macros', 'micros', 'proyectos'], uniqueID: 'abrir-ronda',
              cambio: mut.abrirRonda({ proyectoId: proyecto.id, macroBaseId, nombre, llegada, insumoId: abriendo.id }),
              mensaje: `"${nombre}" abierta con los pasos de la ronda anterior`,
            });
            setAbriendo(null);
          }} />
      )}

      {creandoInsumo && (
        <form
          ref={formularioCreacionRef}
          id="form-nuevo-insumo"
          className="insumos-create-form"
          aria-labelledby="form-nuevo-insumo-title"
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            cerrarCreacionInsumo();
          }}
          onSubmit={(event) => {
            event.preventDefault();
            const nombre = nuevoInsumo.trim();
            if (!nombre) {
              setAnuncio('Escribe el nombre del insumo.');
              return;
            }
            mutate(mut.addInsumo(proyecto.id, nombre));
            setAnuncio(`Insumo agregado: ${nombre}.`);
            cerrarCreacionInsumo();
          }}
        >
          <div className="insumos-create-copy">
            <span className="micro-label">Nuevo</span>
            <strong id="form-nuevo-insumo-title">Registrar insumo</strong>
          </div>
          <TextInput
            label="Nombre del insumo"
            placeholder="Padrón actualizado del cliente"
            value={nuevoInsumo}
            onChange={setNuevoInsumo}
            hasAutoFocus
            size="sm"
          />
          <div className="insumos-create-actions">
            <Button
              label="Cancelar registro de insumo"
              type="button"
              size="sm"
              variant="ghost"
              onClick={cerrarCreacionInsumo}
            >
              Cancelar
            </Button>
            <Button
              label="Agregar insumo"
              type="submit"
              size="sm"
              variant="secondary"
              icon={<IconAgregar />}
              isDisabled={!nuevoInsumo.trim()}
              tooltip={!nuevoInsumo.trim() ? 'Escribe el nombre del insumo.' : undefined}
            />
          </div>
        </form>
      )}
    </section>
  );
}
