// Historial y tiempos de un entregable, en su propia ventana (dueño, 24 dic
// 2026: en el panel lateral las observaciones salían en una columna angosta).
// El botón va en el detalle de Entregables y en el del cronograma. Quien lo usa
// le pone `key` con el entregable, para que al elegir otro empiece cerrada.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from './DialogoFormulario.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import ExportarObservaciones from './ExportarObservaciones.jsx';
import RecorridoEntregable from './RecorridoEntregable.jsx';
import { CaminoEntregable } from './graficos-trabajo.jsx';
import { caminoDeEntregable } from '../lib/graficos-trabajo.js';
import { recorridoDeEntregable } from '../lib/recorrido-entregable.js';
import { IconHistorial } from '../lib/icons.js';
import './historial-entregable.css';

export default function HistorialEntregable({ datos, proyecto, entregable, hoy, nombreDe, delEquipo = false, yo = null, className = '' }) {
  const [abierto, setAbierto] = useState(false);
  const camino = caminoDeEntregable(datos, entregable, hoy);
  if (!camino?.tramos.length && !recorridoDeEntregable(entregable, { hoy }).hechos.length) return null;
  const cerrar = () => setAbierto(false);
  return (
    <div className={`historial-entregable ${className}`.trim()}>
      <Button label="Historial y tiempos" icon={<IconHistorial aria-hidden="true" />} variant="secondary" size="sm" onClick={() => setAbierto(true)} />
      {abierto && (
        <Dialog isOpen onOpenChange={(si) => !si && cerrar()} purpose="info" width="var(--dialog-width-form)">
          <AppDialogHeader title="Historial y tiempos" subtitle={entregable.nombre} onClose={cerrar} />
          <div className="astryx-dialog-cuerpo historial-entregable-cuerpo">
            <CaminoEntregable camino={camino} nombre={entregable.nombre} />
            <RecorridoEntregable
              entregable={entregable} hoy={hoy} nombreDe={nombreDe} delEquipo={delEquipo} yo={yo}
              acciones={<ExportarObservaciones proyecto={proyecto} entregable={entregable} />}
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}
