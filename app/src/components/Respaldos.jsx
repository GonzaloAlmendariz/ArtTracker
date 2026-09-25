import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { useStore } from '../lib/store.jsx';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import {
  IconBitacora,
  IconCalendario,
  IconControl,
  IconHistorial,
  IconParticipantes,
  IconProyecto,
} from '../lib/icons.js';
import './respaldos.css';

const DATE_TIME = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Lima',
});
const DATE_ONLY = new Intl.DateTimeFormat('es-PE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'America/Lima',
});

function formatDate(snapshot) {
  const value = new Date(snapshot.createdAt);
  if (Number.isNaN(value.getTime())) return 'Fecha no disponible';
  return snapshot.kind === 'daily' ? DATE_ONLY.format(value) : DATE_TIME.format(value);
}

function kindCopy(kind) {
  if (kind === 'automatic') return { eyebrow: 'Respaldo inmediato', title: 'Último guardado anterior' };
  if (kind === 'pre-restore') return { eyebrow: 'Copia antes de restaurar', title: 'Datos previos a una restauración' };
  return { eyebrow: 'Respaldo diario', title: 'Datos al cierre del día' };
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(bytes >= 1024 * 100 ? 0 : 1)} KB`;
}

function SnapshotRow({ snapshot, selected, onSelect }) {
  const copy = kindCopy(snapshot.kind);
  return (
    <button
      type="button"
      className={`rec-snapshot ${selected ? 'is-selected' : ''}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="rec-snapshot-icon" aria-hidden="true"><IconHistorial /></span>
      <span className="rec-snapshot-copy">
        <span className="micro-label">{copy.eyebrow}</span>
        <strong>{copy.title}</strong>
        <small className="tnum">{formatDate(snapshot)}</small>
      </span>
      <span className="rec-snapshot-count tnum">{snapshot.activeProjects}<small>activos</small></span>
    </button>
  );
}

function Metric({ Icon, value, label }) {
  return (
    <div className="rec-metric">
      <Icon aria-hidden="true" />
      <strong className="tnum">{value}</strong>
      <span>{label}</span>
    </div>
  );
}

export default function Respaldos({ onCerrar, onRestaurado }) {
  const { listarRespaldos, restaurarRespaldo, recuperacionDisponible } = useStore();
  const [snapshots, setSnapshots] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(false);
  const [confirmingRestore, setConfirmingRestore] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    listarRespaldos()
      .then((items) => {
        if (!active) return;
        setSnapshots(items);
        setSelectedId((current) => items.some((item) => item.id === current) ? current : items[0]?.id ?? null);
      })
      .catch((error) => active && setLoadError(error?.message ?? String(error)))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [listarRespaldos]);

  const selected = useMemo(
    () => snapshots.find((snapshot) => snapshot.id === selectedId) ?? null,
    [snapshots, selectedId]
  );

  const restore = () => selected && !restoring && setConfirmingRestore(true);
  const confirmRestore = async () => {
    if (!selected || restoring) return;
    setRestoring(true);
    const ok = await restaurarRespaldo(selected.id);
    setRestoring(false);
    setConfirmingRestore(false);
    if (ok) onRestaurado();
  };

  return (
    <>
    <Dialog isOpen onOpenChange={(open) => !open && !restoring && onCerrar()} purpose="info" width="var(--dialog-width-wide)">
      <AppDialogHeader
        title="Historial de recuperación"
        subtitle="Respaldos automáticos del archivo local de ArtTracker"
        onClose={onCerrar}
        closeDisabled={restoring}
      />
      <div className="astryx-dialog-cuerpo rec-dialog">
        <div className="rec-assurance" role="note">
          <IconControl aria-hidden="true" />
          <span><strong>Recuperación protegida.</strong> ArtTracker revisa cada respaldo antes de mostrarlo y guarda los datos actuales antes de restaurar.</span>
          <span className="rec-retention tnum">14 respaldos diarios · 5 copias previas</span>
        </div>

        {!recuperacionDisponible && (
          <div className="rec-empty" role="status">
            <IconHistorial aria-hidden="true" />
            <strong>Disponible en la aplicación de escritorio</strong>
            <p>El navegador de desarrollo no accede al archivo local ni a sus respaldos.</p>
          </div>
        )}

        {recuperacionDisponible && loading && (
          <div className="rec-empty" role="status"><span className="rec-spinner" aria-hidden="true" />Preparando el historial…</div>
        )}

        {recuperacionDisponible && !loading && loadError && (
          <div className="rec-empty is-error" role="alert">
            <strong>No se pudo abrir el historial</strong><p>{loadError}</p>
          </div>
        )}

        {recuperacionDisponible && !loading && !loadError && snapshots.length === 0 && (
          <div className="rec-empty" role="status">
            <IconHistorial aria-hidden="true" />
            <strong>El primer respaldo se está preparando</strong>
            <p>El historial aparecerá después del siguiente guardado con cambios.</p>
          </div>
        )}

        {snapshots.length > 0 && (
          <div className="rec-layout">
            <section className="rec-list" aria-label="Respaldos disponibles">
              <div className="rec-list-heading">
                <span className="micro-label">Respaldos disponibles</span>
                <span className="tnum">{snapshots.length}</span>
              </div>
              <div className="rec-list-scroll">
                {snapshots.map((snapshot) => (
                  <SnapshotRow
                    key={snapshot.id}
                    snapshot={snapshot}
                    selected={snapshot.id === selectedId}
                    onSelect={() => setSelectedId(snapshot.id)}
                  />
                ))}
              </div>
            </section>

            {selected && (
              <section className="rec-detail" aria-live="polite" aria-label="Detalle del respaldo seleccionado">
                <span className="micro-label">Contenido verificado</span>
                <h3>{kindCopy(selected.kind).title}</h3>
                <p className="rec-date tnum">{formatDate(selected)}</p>
                <div className="rec-metrics">
                  <Metric Icon={IconProyecto} value={selected.projects} label="proyectos" />
                  <Metric Icon={IconControl} value={selected.activeProjects} label="activos" />
                  <Metric Icon={IconParticipantes} value={selected.people} label="personas" />
                  <Metric Icon={IconCalendario} value={selected.events} label="eventos" />
                  <Metric Icon={IconBitacora} value={selected.logEntries} label="entradas" />
                </div>
                <dl className="rec-metadata">
                  <div><dt>Versión de datos</dt><dd className="tnum">v{selected.version}</dd></div>
                  <div><dt>Tamaño</dt><dd className="tnum">{formatBytes(selected.bytes)}</dd></div>
                </dl>
                <div className="rec-restore-note">
                  <IconControl aria-hidden="true" />
                  <span>Antes de restaurar, ArtTracker guarda una copia de los datos actuales.</span>
                </div>
                <Button
                  label={restoring ? 'Restaurando…' : 'Restaurar este respaldo'}
                  variant="primary"
                  isDisabled={restoring}
                  onClick={restore}
                />
              </section>
            )}
          </div>
        )}

        <div className="dialog-actions">
          <Button label="Cerrar" variant="ghost" isDisabled={restoring} onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
    {confirmingRestore && selected && (
      <ConfirmActionDialog
        title="Restaurar respaldo"
        subtitle="Los datos actuales se reemplazarán por los de este respaldo"
        confirmLabel="Restaurar este respaldo"
        busy={restoring}
        onClose={() => setConfirmingRestore(false)}
        onConfirm={confirmRestore}
        details={[
          { label: 'Respaldo', value: kindCopy(selected.kind).title },
          { label: 'Fecha', value: formatDate(selected) },
          { label: 'Proyectos', value: selected.projects },
          { label: 'Eventos', value: selected.events },
        ]}
        note="Antes de restaurar, ArtTracker guarda una copia de los datos actuales para que puedas volver a ellos."
      >
        Todos los datos de ArtTracker pasarán a ser los de este respaldo.
      </ConfirmActionDialog>
    )}
    </>
  );
}
