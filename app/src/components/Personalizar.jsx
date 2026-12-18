// Personalización del proyecto: icono (catálogo lucide completo, con búsqueda
// en español) y color (paleta asignable). Compacto y profesional. Reutiliza el
// mismo selector que ofrece el diálogo de creación.
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import AppDialogHeader from './AppDialogHeader.jsx';
import SelectorIconoColor from './SelectorIconoColor.jsx';
import { iconoDeProyecto } from '../lib/icono-sugerido.js';

export default function Personalizar({ proyecto, onCambiar, onCerrar }) {
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-compact)">
      <AppDialogHeader
        title="Personalizar proyecto"
        subtitle={`${proyecto.codigo} · icono y color propios`}
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo form-stack">
        <SelectorIconoColor icono={iconoDeProyecto(proyecto)} color={proyecto.color} onCambiar={onCambiar} />

        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
