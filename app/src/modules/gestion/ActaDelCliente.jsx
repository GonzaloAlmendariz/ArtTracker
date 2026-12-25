// El acta para el cliente antes de copiarla: cada renglón se quita con un toque
// (lib/acta-del-cliente.js). No se envía desde aquí.
import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { IconButton } from '../../components/ui.jsx';
import { actaDelCliente, actaEnTexto, proyectosDelActa } from '../../lib/acta-del-cliente.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { IconCerrar, IconCopiar } from '../../lib/icons.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import './acta-del-cliente.css';

export default function ActaDelCliente({ data, sesion, hoy, restoreFocusRef, alCerrar }) {
  const toast = useToast();
  const proyectos = useMemo(() => proyectosDelActa(data, sesion).filter((p) => actaDelCliente(data, sesion, p.id, { hoy }).length), [data, sesion, hoy]);
  const [elegido, setElegido] = useState(null);
  const [quitados, setQuitados] = useState(() => new Set());
  const proyecto = proyectos.find((p) => p.id === elegido) ?? proyectos[0];
  const partes = useMemo(() => (proyecto ? actaDelCliente(data, sesion, proyecto.id, { hoy }) : []), [data, sesion, hoy, proyecto]);
  const quedan = partes.map((p) => ({ ...p, items: p.items.filter((x) => !quitados.has(`${proyecto.id}:${x.id}`)) })).filter((p) => p.items.length);
  const falta = partes.some((p) => p.items.some((x) => quitados.has(`${proyecto.id}:${x.id}`)));
  // Lo que se quita se lleva su botón: el foco pasa al renglón que sigue, no se pierde.
  const quitar = (e, clave) => {
    const cuerpo = e.currentTarget.closest('.acta');
    const botones = [...cuerpo.querySelectorAll('.acta-quitar button')];
    const aqui = botones.indexOf(e.currentTarget);
    setQuitados((q) => new Set(q).add(clave));
    requestAnimationFrame(() => (botones[aqui + 1] ?? botones[aqui - 1] ?? cuerpo.querySelector('.acta-volver-a-poner'))?.focus());
  };
  const restaurar = (e) => {
    const cuerpo = e.currentTarget.closest('.acta');
    setQuitados((q) => new Set([...q].filter((c) => !c.startsWith(`${proyecto.id}:`))));
    requestAnimationFrame(() => cuerpo.querySelector('.acta-quitar button')?.focus());
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(actaEnTexto(quedan, { proyecto, sesion }));
      toast({ body: 'Acta copiada', uniqueID: 'acta-copiada' });
      alCerrar();
    } catch {
      toast({ body: 'No se pudo copiar', uniqueID: 'acta-copiada' });
    }
  };
  if (!proyecto) return null;
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && alCerrar()} purpose="info" width="var(--dialog-width-form)">
      <AppDialogHeader title="Acta para el cliente" onClose={alCerrar} restoreFocusRef={restoreFocusRef} />
      <div className="astryx-dialog-cuerpo acta">
        {proyectos.length > 1 ? (
          <div className="acta-proyectos" role="group" aria-label="Proyecto">
            {proyectos.map((p) => (
              <button key={p.id} type="button" className="btn-quiet" aria-pressed={p.id === proyecto.id} style={{ '--p-color': colorPintado(p.color ?? 'var(--primary)') }} onClick={() => setElegido(p.id)}>
                <IconoProyecto proyecto={p} size="compacto" /><span>{p.nombre}</span>
              </button>
            ))}
          </div>
        ) : <p className="acta-proyecto">{proyecto.nombre}</p>}
        {quedan.map((parte) => (
          <section key={parte.clave} aria-labelledby={`acta-${parte.clave}`}>
            <h3 id={`acta-${parte.clave}`}>{parte.titulo}</h3>
            <ul>
              {parte.items.map((x) => (
                <li key={x.id}>
                  <span className="acta-que">{x.texto}</span>
                  {x.fecha && <span className="acta-dia tnum">{conDia(deIso(x.fecha))}</span>}
                  <span className="acta-quitar"><IconButton label={`Quitar ${x.texto}`} tooltip="Quitar" Icon={IconCerrar} onClick={(e) => quitar(e, `${proyecto.id}:${x.id}`)} /></span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="dialog-actions">
          {falta && <button type="button" className="btn-quiet acta-volver-a-poner" onClick={restaurar}>Restaurar</button>}
          <button type="button" className="btn-ghost" onClick={alCerrar}>Volver</button>
          <button type="button" className="btn-cta" disabled={!quedan.length} onClick={copiar}><IconCopiar aria-hidden="true" />Copiar</button>
        </div>
      </div>
    </Dialog>
  );
}
