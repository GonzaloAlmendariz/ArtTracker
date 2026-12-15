// Diálogos temporales del cronograma (contrato de edición de Cronograma):
// fechas, duración y precedencia. El nombre estructural, el padre y el
// responsable se editan únicamente en el Plan (Proyectos.jsx conserva
// hoy su propia instancia de estos formularios; este componente es la versión
// autónoma que usa el cronograma maestro para editar sin salir de Panorama).
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { opcionActividad, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import { macrosDe, microsDe, OPCIONES_DIAS_MICRO } from '../../lib/domain.js';
import CampoMotivo, { motivoValido, pideMotivoCambio } from '../../components/CampoMotivoCambio.jsx';
import { claveActividadCronograma } from '../../lib/schedule-critical.js';
import * as mut from '../../lib/mutators.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';

// Candidatas de precedencia sin ciclos (misma regla que el editor del módulo
// Proyectos; candidata a helper compartido en lib/ si aparece un tercer uso).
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

// form = { kind: 'macro'|'micro'|'etapa', id, proyectoId, nombre, ...campos temporales }
export default function GanttScheduleDialogs({ data, form, onChange, onClose, mutate }) {
  if (!form) return null;
  const proyecto = data.proyectos.find((p) => p.id === form.proyectoId) ?? null;
  const subtitulo = proyecto ? `${proyecto.nombre} (${proyecto.codigo})` : undefined;
  const set = (campos) => onChange({ ...form, ...campos });
  // Cambiar la fecha de algo oficial pide el motivo (U5, dueño 1 oct).
  const pideMotivo = (actual, kind) => pideMotivoCambio(proyecto, actual, kind);
  const nota = form.motivo?.trim() ? { motivo: form.motivo } : {};

  if (form.kind === 'macro') {
    const invalida = !form.inicio || !form.fin || form.inicio > form.fin;
    const actual = data.macros.find((item) => item.id === form.id);
    const movida = actual && (actual.inicio !== form.inicio || actual.fin !== form.fin);
    const faltaMotivo = movida && pideMotivo(actual, 'macro') && !motivoValido(form.motivo);
    return (
      <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-form)">
        <AppDialogHeader title={`Editar fechas de «${form.nombre}»`} subtitle={subtitulo} onClose={onClose} />
        <div className="astryx-dialog-cuerpo form-stack">
          <div className="form-inline">
            <AppDateField label="Inicio" value={form.inicio} onChange={(v) => set({ inicio: v ?? '' })} />
            <AppDateField label="Fin" value={form.fin} plazoDe={actual?.responsableIds ?? (actual?.responsableId ? [actual.responsableId] : [])} onChange={(v) => set({ fin: v ?? '' })} />
          </div>
          {movida && pideMotivo(actual, 'macro') && <CampoMotivo valor={form.motivo} onCambio={(motivo) => set({ motivo })} />}
          <div className="form-dependency">
            <Selector label="Depende de" placeholder="Sin dependencia" hasClear renderOption={renderOpcionTarjeta}
              options={opcionesPredecesoras(data, form.proyectoId, claveActividadCronograma('macro', form.id))}
              value={form.predecesoraClave ?? undefined}
              onChange={(v) => set({ predecesoraClave: v ?? null })} />
            <p className="panel-hint">La dependencia permite identificar macros y micros sin margen antes de la fecha final; no mueve las fechas automáticamente.</p>
          </div>
          <div className="dialog-actions">
            <span style={{ flex: 1 }} />
            <Button label="Cancelar" variant="ghost" onClick={onClose} />
            <Button label="Guardar cambios" variant="primary" isDisabled={invalida || faltaMotivo}
              tooltip={faltaMotivo ? 'Elige el motivo del cambio' : undefined}
              onClick={() => {
                mutate(mut.updMacro(form.id, {
                  inicio: form.inicio, fin: form.fin, predecesoraClave: form.predecesoraClave ?? null,
                }, nota));
                onClose();
              }} />
          </div>
        </div>
      </Dialog>
    );
  }

  if (form.kind === 'micro') {
    const actual = data.micros.find((item) => item.id === form.id);
    const movida = actual && (actual.fecha !== form.fecha || (actual.dias ?? 1) !== (form.dias ?? 1));
    const faltaMotivo = movida && pideMotivo(actual, 'micro') && !motivoValido(form.motivo);
    return (
      <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-form)">
        <AppDialogHeader title={`Editar programación de «${form.nombre}»`} subtitle={subtitulo} onClose={onClose} />
        <div className="astryx-dialog-cuerpo form-stack">
          <div className="form-inline">
            <AppDateField label="Fecha" value={form.fecha} plazoDe={actual?.responsableIds ?? (actual?.responsableId ? [actual.responsableId] : [])} onChange={(v) => set({ fecha: v ?? '' })} />
            <Selector label="Duración"
              options={OPCIONES_DIAS_MICRO}
              value={String(form.dias ?? 1)}
              onChange={(v) => set({ dias: Number(v) })} />
          </div>
          {movida && pideMotivo(actual, 'micro') && <CampoMotivo valor={form.motivo} onCambio={(motivo) => set({ motivo })} />}
          <div className="form-dependency">
            <Selector label="Depende de" placeholder="Sin dependencia" hasClear renderOption={renderOpcionTarjeta}
              options={opcionesPredecesoras(data, form.proyectoId, claveActividadCronograma('micro', form.id))}
              value={form.predecesoraClave ?? undefined}
              onChange={(v) => set({ predecesoraClave: v ?? null })} />
            <p className="panel-hint">La dependencia permite identificar macros y micros sin margen antes de la fecha final; no mueve las fechas automáticamente.</p>
          </div>
          <div className="dialog-actions">
            <span style={{ flex: 1 }} />
            <Button label="Cancelar" variant="ghost" onClick={onClose} />
            <Button label="Guardar cambios" variant="primary" isDisabled={!form.fecha || faltaMotivo}
              tooltip={faltaMotivo ? 'Elige el motivo del cambio' : undefined}
              onClick={() => {
                mutate(mut.updMicro(form.id, {
                  fecha: form.fecha, dias: form.dias ?? 1, predecesoraClave: form.predecesoraClave ?? null,
                }, nota));
                onClose();
              }} />
          </div>
        </div>
      </Dialog>
    );
  }

  // Fase del proyecto: solo la ventana temporal.
  const invalida = !form.inicio || !form.fin || form.inicio > form.fin;
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-medium)">
      <AppDialogHeader
        title={`Editar la fase «${form.nombre}»`}
        subtitle="Los cambios actualizan las fechas de la fase sin modificar automáticamente sus macros y micros"
        onClose={onClose}
      />
      <div className="astryx-dialog-cuerpo form-stack">
        <div className="form-inline">
          <AppDateField label="Inicio" value={form.inicio} onChange={(v) => set({ inicio: v ?? '' })} />
          <AppDateField label="Fin" value={form.fin} onChange={(v) => set({ fin: v ?? '' })} />
        </div>
        <div className="dialog-actions">
          <span style={{ flex: 1 }} />
          <Button label="Cancelar" variant="ghost" onClick={onClose} />
          <Button label="Guardar cambios" variant="primary" isDisabled={invalida}
            onClick={() => {
              mutate(mut.updSub(form.proyectoId, 'etapas', form.id, { inicio: form.inicio, fin: form.fin }));
              onClose();
            }} />
        </div>
      </div>
    </Dialog>
  );
}
