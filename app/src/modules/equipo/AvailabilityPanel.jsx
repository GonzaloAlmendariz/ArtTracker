// Disponibilidad (23 dic 2026): cada persona se lee en una fila y se edita con
// su lápiz. Nada cambia hasta «Guardar»; antes las horas eran un campo siempre
// abierto y un toque de más movía la carga de todo el equipo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, Cifras, EmptyState, ViewRegion } from '../../components/ui.jsx';
import { IconEditar, IconEquipo } from '../../lib/icons.js';
import { ROL_LABEL } from '../../lib/domain.js';
import {
  HORAS_POR_DIA, HORAS_SEMANA_POR_DEFECTO, horasADias, leerDisponibilidadSemanal, leerHoras,
  normalizarDisponibilidadesSemanales, normalizarSemana,
} from '../../lib/availability.js';
import './availability-panel.css';

const DIAS = HORAS_SEMANA_POR_DEFECTO / HORAS_POR_DIA;
const formato = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });
const enDias = (horas) => { const dias = horasADias(horas); return `${formato.format(dias)} ${dias === 1 ? 'día' : 'días'}`; };
const RAPIDAS = [
  { horas: HORAS_SEMANA_POR_DEFECTO, label: 'Completa' },
  { horas: HORAS_SEMANA_POR_DEFECTO / 2, label: 'Media' },
  { horas: 0, label: 'No disponible' },
];

// La semana en cinco partes: lo lleno es lo que la persona tiene.
function Medidor({ horas }) {
  return (
    <span className="disp-medidor" aria-hidden="true">
      {Array.from({ length: DIAS }, (_, i) => (
        <i key={i} style={{ '--lleno': Math.min(1, Math.max(0, horasADias(horas) - i)) }} />
      ))}
    </span>
  );
}

function Editor({ fila, onGuardar, onCancelar }) {
  const [horas, setHoras] = useState(formato.format(fila.disponibilidad.horasDisponibles));
  const [motivo, setMotivo] = useState(fila.disponibilidad.motivo);
  const [nota, setNota] = useState(fila.disponibilidad.nota);
  const campo = useRef(null);
  // En el teléfono no se abre el teclado solo: primero están los atajos.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) campo.current?.select();
  }, []);
  const valor = leerHoras(horas);
  return (
    <form
      className="disp-editor"
      aria-label={`Horas de ${fila.nombre}`}
      onSubmit={(e) => { e.preventDefault(); if (valor !== null) onGuardar({ horasDisponibles: valor, motivo: motivo.trim(), nota: nota.trim() }); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onCancelar(); } }}
    >
      <div className="disp-campo disp-campo-horas">
        <label htmlFor={`disp-horas-${fila.id}`}>Horas</label>
        <span className="disp-horas-caja">
          <input ref={campo} id={`disp-horas-${fila.id}`} className="input tnum" inputMode="decimal" autoComplete="off" value={horas}
            aria-invalid={valor === null || undefined} onChange={(e) => setHoras(e.target.value)} />
          <output className="tnum" data-mal={valor === null || undefined}>{valor === null ? `De 0 a ${HORAS_SEMANA_POR_DEFECTO}` : enDias(valor)}</output>
        </span>
      </div>
      <div className="seg-switch disp-rapidas" role="group" aria-label="Horas frecuentes">
        {RAPIDAS.map((r) => (
          <button key={r.horas} type="button" className={valor === r.horas ? 'is-active' : ''} aria-pressed={valor === r.horas}
            onClick={() => setHoras(String(r.horas))}>{r.label}</button>
        ))}
      </div>
      <label className="disp-campo">Motivo
        <input className="input" value={motivo} placeholder="Vacaciones, permiso" onChange={(e) => setMotivo(e.target.value)} />
      </label>
      <label className="disp-campo">Nota
        <input className="input" value={nota} placeholder="Opcional" onChange={(e) => setNota(e.target.value)} />
      </label>
      <div className="disp-acciones">
        <button type="button" className="btn-ghost" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="btn-cta" disabled={valor === null}>Guardar</button>
      </div>
    </form>
  );
}

export default function AvailabilityPanel({
  responsables = [], disponibilidades = [], semana, onDisponibilidadChange, onDisponibilidadReset, isDisabled = false,
}) {
  const lunes = normalizarSemana(semana);
  const [editando, setEditando] = useState(null);
  const lapices = useRef(new Map());
  const filas = useMemo(() => {
    if (!lunes) return [];
    const registros = normalizarDisponibilidadesSemanales(disponibilidades);
    return responsables.map((persona) => ({ ...persona, disponibilidad: leerDisponibilidadSemanal(registros, persona.id, lunes) }));
  }, [lunes, disponibilidades, responsables]);
  const puedeEditar = !isDisabled && Boolean(onDisponibilidadChange);
  const total = filas.reduce((suma, fila) => suma + fila.disponibilidad.horasDisponibles, 0);
  const clave = (fila) => `${lunes}:${fila.id}`;

  const cerrar = (fila) => {
    setEditando(null);
    // El foco vuelve al lápiz, que recién se dibuja al cerrar.
    requestAnimationFrame(() => lapices.current.get(fila.id)?.focus({ preventScroll: true }));
  };
  const guardar = (fila, campos) => {
    // Semana completa y sin nada escrito: es la jornada de siempre, no un cambio.
    const esLaDeSiempre = campos.horasDisponibles === HORAS_SEMANA_POR_DEFECTO && !campos.motivo && !campos.nota;
    if (esLaDeSiempre) onDisponibilidadReset?.({ responsableId: fila.id, semana: lunes });
    else onDisponibilidadChange({ ...fila.disponibilidad, ...campos });
    cerrar(fila);
  };

  return (
    <ViewRegion
      title="Horas de la semana"
      meta={filas.length ? <Cifras items={[{ valor: formato.format(horasADias(total)), etiqueta: 'días disponibles' }]} /> : null}
      className="disp-region"
      flush={filas.length > 0}
      center={filas.length === 0}
      label="Horas de la semana por persona"
    >
      {!lunes ? <EmptyState variant="compact" title="Semana no válida" description="Elige otra fecha." />
        : !filas.length ? <EmptyState variant="compact" Icon={IconEquipo} title="Sin integrantes activos" />
          : (
            <ul className="disp-lista">
              {filas.map((fila) => {
                const { horasDisponibles: horas, motivo, nota } = fila.disponibilidad;
                const abierta = editando === clave(fila);
                return (
                  <li key={fila.id} className="disp-fila" data-abierta={abierta || undefined} data-cambio={horas < HORAS_SEMANA_POR_DEFECTO || undefined}>
                    <span className="disp-persona">
                      <Avatar resp={fila} />
                      <span><strong>{fila.nombre}</strong><small>{fila.rolLabel ?? ROL_LABEL[fila.rol] ?? 'Cargo por confirmar'}</small></span>
                    </span>
                    {abierta ? (
                      <Editor fila={fila} onGuardar={(campos) => guardar(fila, campos)} onCancelar={() => cerrar(fila)} />
                    ) : (
                      <>
                        <Medidor horas={horas} />
                        <span className="disp-horas tnum"><strong>{formato.format(horas)} h</strong> <small>{enDias(horas)}</small></span>
                        <span className="disp-motivo">
                          {motivo && <strong>{motivo}</strong>}
                          {nota && <small>{nota}</small>}
                        </span>
                        {puedeEditar && (
                          <button type="button" className="icon-btn disp-lapiz" title="Editar horas" aria-label={`Editar horas de ${fila.nombre}`}
                            ref={(el) => { if (el) lapices.current.set(fila.id, el); else lapices.current.delete(fila.id); }}
                            onClick={() => setEditando(clave(fila))}><IconEditar aria-hidden="true" /></button>
                        )}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
    </ViewRegion>
  );
}
