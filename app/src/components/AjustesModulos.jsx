import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import AppDialogHeader from './AppDialogHeader.jsx';
import { MODULOS_OPCIONALES, cambiarModulo, moduloActivo } from '../lib/modulos.js';
import './ajustes-modulos.css';

// Ajustes › Módulos (núcleo simple). El núcleo (proyectos, plan, entregables,
// notas y calendario) siempre está; lo demás se enciende aquí. Apagar oculta
// el módulo del menú y sus alertas, y no borra ni cambia sus datos.
export default function AjustesModulos({ data, mutate, onCerrar }) {
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-compact)">
      <AppDialogHeader
        title="Ajustes"
        subtitle="Módulos que usas"
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo form-stack">
        <p className="ajustes-modulos-intro">
          Proyectos, plan, entregables, notas y calendario siempre están. Enciende solo lo que
          uses: lo apagado sale del menú y deja de avisar, y sus datos se conservan tal cual.
        </p>
        <ul className="ajustes-modulos-lista">
          {MODULOS_OPCIONALES.map((modulo) => (
            <li key={modulo.id} className="ajustes-modulos-fila">
              <Switch
                label={modulo.titulo}
                value={moduloActivo(data.ajustes, modulo.id)}
                onChange={(valor) => mutate(cambiarModulo(modulo.id, valor))}
              />
              <span className="ajustes-modulos-detalle">{modulo.descripcion}</span>
            </li>
          ))}
        </ul>
        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
