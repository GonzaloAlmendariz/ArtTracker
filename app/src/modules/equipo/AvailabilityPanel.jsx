import { useMemo } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Avatar, EmptyState, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import { IconCalendario, IconEquipo, IconHistorial } from '../../lib/icons.js';
import { fmtLargo, ROL_LABEL } from '../../lib/domain.js';
import {
  HORAS_SEMANA_POR_DEFECTO,
  horasADias,
  leerDisponibilidadSemanal,
  normalizarDisponibilidadSemanal,
  normalizarDisponibilidadesSemanales,
  normalizarSemana,
} from '../../lib/availability.js';
import './availability-panel.css';

const formatoDias = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });
// Astryx rotula el contenedor desplazable de la tabla como «Table»; se
// reemplaza por un nombre en español.
const TABLA_ETIQUETADA = {
  etiqueta: {
    transformScrollWrapper: (props) => ({
      ...props,
      htmlProps: { ...props.htmlProps, 'aria-label': 'Tabla de disponibilidad semanal' },
    }),
  },
};

// Mismo formato de fecha que el resto de la app («21 set 2026»), sin el
// punto que agrega Intl («21 set. 2026») (V20).
function etiquetaSemana(semana) {
  return semana ? fmtLargo(semana) : 'fecha no válida';
}

export default function AvailabilityPanel({
  responsables = [],
  disponibilidades = [],
  semana,
  onDisponibilidadChange,
  onDisponibilidadReset,
  isDisabled = false,
}) {
  const lunes = normalizarSemana(semana);
  const registros = useMemo(
    () => normalizarDisponibilidadesSemanales(disponibilidades),
    [disponibilidades],
  );
  const clavesRegistradas = useMemo(
    () => new Set(registros.map((registro) => `${registro.responsableId}\u0000${registro.semana}`)),
    [registros],
  );
  const filas = useMemo(() => (lunes ? responsables.map((responsable) => {
    const disponibilidad = leerDisponibilidadSemanal(registros, responsable.id, lunes);
    return {
      ...responsable,
      disponibilidad,
      diasDisponibles: horasADias(disponibilidad.horasDisponibles),
      tieneExcepcion: clavesRegistradas.has(`${responsable.id}\u0000${lunes}`),
    };
  }) : []), [clavesRegistradas, lunes, registros, responsables]);

  const totalDias = filas.reduce((total, fila) => total + fila.diasDisponibles, 0);
  const actualizar = (fila, campos) => {
    const registro = normalizarDisponibilidadSemanal({ ...fila.disponibilidad, ...campos });
    if (registro) onDisponibilidadChange?.(registro);
  };
  // Mínimos por contenido: con el de Astryx (120 px en cada columna), la de
  // capacidad (peso 0,6) exigía una tabla de 1154 px y la columna Acciones
  // quedaba fuera de la tarjeta. Acciones tiene el ancho fijo del botón
  // «Jornada regular»: como proporcional, se cortaba a 1180 (U39). Los pesos
  // hacen que cada mínimo quepa en 768 px (1180 con el riel de secciones) y
  // que «Jornada regular» y «Detalle opcional» se lean enteros en sus campos:
  // Capacidad solo muestra «5 días», pero su mínimo deja entero el título
  // (con 88 px se leía «CAPACID…» a 1180); Horas cede esos 8 px.
  const hayExcepciones = filas.some((fila) => fila.tieneExcepcion);
  const columns = useMemo(() => [
    {
      key: 'persona',
      header: 'Integrante',
      width: proportional(1.2, { minWidth: 150 }),
      renderCell: (fila) => (
        <span className="availability-person">
          <Avatar resp={fila} />
          <span><strong>{fila.nombre}</strong><small>{fila.rolLabel ?? ROL_LABEL[fila.rol] ?? 'Cargo por confirmar'}</small></span>
        </span>
      ),
    },
    {
      key: 'horas',
      header: 'Horas',
      width: proportional(0.85, { minWidth: 96 }),
      align: 'right',
      renderCell: (fila) => (
        <label className="availability-hours">
          <span className="sr-only">Horas disponibles de {fila.nombre}</span>
          <input
            className="tnum"
            type="number"
            min="0"
            max={HORAS_SEMANA_POR_DEFECTO}
            step="0.5"
            value={fila.disponibilidad.horasDisponibles}
            disabled={isDisabled || !onDisponibilidadChange}
            onChange={(event) => actualizar(fila, { horasDisponibles: event.target.value })}
          />
          <span>h</span>
        </label>
      ),
    },
    {
      key: 'capacidad',
      header: 'Capacidad',
      width: proportional(0.7, { minWidth: 100 }),
      align: 'right',
      renderCell: (fila) => (
        <output className="availability-days tnum" aria-label={`${formatoDias.format(fila.diasDisponibles)} días disponibles`}>
          <strong>{formatoDias.format(fila.diasDisponibles)}</strong><span>días</span>
        </output>
      ),
    },
    {
      key: 'motivo',
      header: 'Motivo',
      width: proportional(1.05, { minWidth: 120 }),
      renderCell: (fila) => (
        <span className="availability-text-field">
          <TextInput
            label={`Motivo de disponibilidad de ${fila.nombre}`}
            value={fila.disponibilidad.motivo}
            placeholder="Jornada regular"
            size="sm"
            isLabelHidden
            isDisabled={isDisabled || !onDisponibilidadChange}
            onChange={(value) => actualizar(fila, { motivo: value })}
          />
        </span>
      ),
    },
    {
      key: 'nota',
      header: 'Nota',
      width: proportional(1.05, { minWidth: 120 }),
      renderCell: (fila) => (
        <span className="availability-text-field">
          <TextInput
            label={`Nota de disponibilidad de ${fila.nombre}`}
            value={fila.disponibilidad.nota}
            placeholder="Detalle opcional"
            size="sm"
            isLabelHidden
            isDisabled={isDisabled || !onDisponibilidadChange}
            onChange={(value) => actualizar(fila, { nota: value })}
          />
        </span>
      ),
    },
    // La columna aparece solo si alguien tiene un cambio esta semana: vacía,
    // su encabezado empujaba la tabla y se cortaba a 1180.
    ...(onDisponibilidadReset && hayExcepciones ? [{
      key: 'acciones',
      header: 'Acciones',
      width: pixel(140),
      align: 'right',
      // Solo quien tiene un cambio esta semana lleva el botón: antes cada fila
      // repetía «Jornada regular» desactivado, igual que el campo de al lado.
      renderCell: (fila) => (fila.tieneExcepcion ? (
        <Button
          label="Restablecer"
          variant="ghost"
          size="sm"
          isDisabled={isDisabled}
          tooltip={`Volver a la jornada regular la semana de ${fila.nombre}`}
          onClick={() => onDisponibilidadReset({ responsableId: fila.id, semana: lunes })}
        />
      ) : null),
    }] : []),
  ], [isDisabled, lunes, onDisponibilidadChange, onDisponibilidadReset, hayExcepciones]);

  if (!lunes) {
    return (
      <ViewGrid className="equipo-grid-disponibilidad">
        <ViewRegion
          eyebrow="Capacidad"
          title="Disponibilidad semanal"
          className="availability-region is-invalid"
          center
          label="Disponibilidad semanal"
        >
          <EmptyState
            variant="compact"
            title="Semana no válida"
            description="Elige una fecha válida para ubicar la semana."
          />
        </ViewRegion>
      </ViewGrid>
    );
  }

  const excepciones = filas.filter((fila) => fila.tieneExcepcion);

  return (
    <ViewGrid template="cols-main-context" className="equipo-grid-disponibilidad">
      <ViewRegion
        eyebrow="Capacidad"
        title="Disponibilidad semanal"
        meta={`Semana del ${etiquetaSemana(lunes)} · 8 h = 1 día`}
        className="availability-region"
        flush={filas.length > 0}
        center={filas.length === 0}
        label="Disponibilidad semanal editable"
      >
        {filas.length ? (
          <Table
            data={filas}
            columns={columns}
            idKey="id"
            density="compact"
            dividers="rows"
            verticalAlign="middle"
            textOverflow="truncate"
            plugins={TABLA_ETIQUETADA}
          />
        ) : (
          <EmptyState
            variant="compact"
            Icon={IconEquipo}
            title="Sin integrantes activos"
            description="No hay integrantes para configurar en esta semana."
          />
        )}
      </ViewRegion>
      <ViewRegion
        eyebrow="Semana seleccionada"
        title="Resumen y cambios"
        className="availability-summary-region"
        label="Resumen de capacidad y cambios de horario"
      >
        <output className="availability-total tnum" aria-label={`${formatoDias.format(totalDias)} días disponibles en total`}>
          <strong>{formatoDias.format(totalDias)}</strong>
          <span>días disponibles</span>
        </output>
        <div className="availability-meta" role="list" aria-label="Contexto de la semana seleccionada">
          <div className="meta-row" role="listitem">
            <IconCalendario aria-hidden="true" />
            <span className="meta-row-label">Semana</span>
            <span className="meta-row-value is-end">{etiquetaSemana(lunes)}</span>
          </div>
          <div className="meta-row" role="listitem">
            <IconEquipo aria-hidden="true" />
            <span className="meta-row-label">Integrantes</span>
            <span className="meta-row-value is-end tnum">{filas.length}</span>
          </div>
          <div className="meta-row" role="listitem">
            <IconHistorial aria-hidden="true" />
            <span className="meta-row-label">Cambios de horario</span>
            <span className="meta-row-value is-end tnum">{excepciones.length}</span>
          </div>
        </div>
        <div className="availability-exceptions">
          <span className="micro-label">Cambios registrados</span>
          {excepciones.length ? (
            <ul className="availability-exception-list">
              {excepciones.map((fila) => (
                <li key={fila.id}>
                  <Avatar resp={fila} />
                  <span className="availability-exception-copy">
                    <strong>{fila.nombre}</strong>
                    <small>{fila.disponibilidad.motivo || 'Sin motivo'}</small>
                  </span>
                  <span className="availability-exception-dias tnum">{formatoDias.format(fila.diasDisponibles)} {fila.diasDisponibles === 1 ? 'día' : 'días'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="availability-exception-empty">Esta semana todos tienen su jornada regular</p>
          )}
        </div>
        <p className="availability-default-note">Si no registras un cambio, se usan {HORAS_SEMANA_POR_DEFECTO}&nbsp;horas ({horasADias(HORAS_SEMANA_POR_DEFECTO)}&nbsp;días)</p>
      </ViewRegion>
    </ViewGrid>
  );
}
