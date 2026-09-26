// Hoja de atajos (U2): se abre con «?», desde «Más opciones» del riel o con
// ⌘K › «Ver atajos de teclado». Solo lista atajos que existen (lib/atajos.js).
import { Dialog } from '@astryxdesign/core/Dialog';
import AppDialogHeader from './AppDialogHeader.jsx';
import { GRUPOS_ATAJOS, esMac, textoTecla } from '../lib/atajos.js';
import './atajos-teclado.css';

export default function AtajosTeclado({ onCerrar }) {
  const mac = esMac();
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-catalog)">
      <AppDialogHeader title="Atajos de teclado" subtitle="Pulsa ? en cualquier pantalla para volver a verlos" onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo atajos-cuerpo">
        {GRUPOS_ATAJOS.map((grupo) => (
          <section key={grupo.titulo} aria-label={grupo.titulo}>
            <h3 className="micro-label">{grupo.titulo}</h3>
            <dl>
              {grupo.atajos.map((atajo) => (
                <div key={`${grupo.titulo}-${atajo.que}`}>
                  <dt>{atajo.teclas.map((tecla) => <kbd key={tecla}>{textoTecla(tecla, mac)}</kbd>)}</dt>
                  <dd>{atajo.que}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
