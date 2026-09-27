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
  IconEliminar,
  IconHecha,
  IconInsumos,
  IconPendiente,
} from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import NombreListaEditable from './NombreListaEditable.jsx';
import useFormularioVisible from './useFormularioVisible.js';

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
  mutate,
  onSolicitarEliminacion,
  proyecto,
  setAnuncio,
}) {
  const toast = useToast();
  const formularioCreacionRef = useFormularioVisible(creandoInsumo);
  const formularioEdicionRef = useFormularioVisible(Boolean(edicionInsumo));

  return (
    <section className="insumos-lane insumos-lane--inputs" aria-labelledby="insumos-title">
      <header className="insumos-lane-header">
        <div>
          <span className="micro-label">Por recibir</span>
          <h2 id="insumos-title">Insumos <span className="tnum">{proyecto.insumos.length}</span></h2>
          <p>Lo que el equipo necesita recibir antes de avanzar.</p>
        </div>
        {proyecto.insumos.length > 0 && (
          <Button
            ref={nuevoInsumoRef}
            label={creandoInsumo ? 'Descartar' : hayBorradorNuevoInsumo ? 'Continuar insumo' : 'Nuevo insumo'}
            type="button"
            size="sm"
            variant="ghost"
            icon={creandoInsumo ? <IconCerrar /> : <IconAgregar />}
            endContent={hayBorradorNuevoInsumo ? <Badge variant="neutral" label="Borrador" /> : undefined}
            aria-label={creandoInsumo
              ? 'Descartar registro de insumo'
              : hayBorradorNuevoInsumo
                ? 'Continuar creación de insumo; borrador sin guardar'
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
              <Tooltip
                content={insumo.estado === 'recibido' ? 'Marcar como pendiente' : 'Marcar como recibido'}
                hasHoverIndication={false}
              >
                <button
                  type="button"
                  className={`chip ${insumo.estado === 'recibido' ? 'chip--success' : 'chip--warn'}`}
                  aria-label={`${insumo.nombre}: ${insumo.estado === 'recibido' ? 'recibido; marcar pendiente' : 'pendiente; marcar recibido'}`}
                  onClick={() => {
                    const estado = insumo.estado === 'recibido' ? 'pendiente' : 'recibido';
                    aplicarConDeshacer({
                      toast,
                      mutate,
                      cambio: mut.updSub(proyecto.id, 'insumos', insumo.id, { estado }),
                      colecciones: ['proyectos'],
                      mensaje: `«${insumo.nombre}» quedó ${estado}`,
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
              <IconButton
                danger
                className="lista-eliminar"
                label={`Eliminar insumo ${insumo.nombre}`}
                tooltip="Eliminar insumo"
                tooltipPlacement="start"
                Icon={IconEliminar}
                onClick={() => onSolicitarEliminacion({ kind: 'insumo', item: insumo })}
              />
            </li>
          ))}
        </ul>
      ) : !creandoInsumo ? (
        <EmptyState
          icon={<IconInsumos />}
          title="Aún no hay insumos registrados"
          description={hayBorradorNuevoInsumo
            ? 'El borrador sigue disponible.'
            : 'Registra lo que necesitas recibir y márcalo cuando llegue.'}
          actions={(
            <Button
              ref={primerInsumoRef}
              label={hayBorradorNuevoInsumo ? 'Continuar insumo' : 'Registrar primer insumo'}
              size="sm"
              variant="secondary"
              icon={<IconAgregar />}
              endContent={hayBorradorNuevoInsumo ? <Badge variant="neutral" label="Borrador" /> : undefined}
              aria-label={hayBorradorNuevoInsumo ? 'Continuar creación de insumo; borrador sin guardar' : undefined}
              onClick={() => abrirCreacionInsumo('empty')}
            />
          )}
          headingLevel={3}
          isCompact
        />
      ) : null}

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
