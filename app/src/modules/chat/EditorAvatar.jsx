// «Tu avatar»: cada persona elige un personaje de píxeles de una galería; un
// toque para elegir y «Ver otros» para cambiar las opciones. Sin dibujar
// (decisión del dueño, 16 dic: que sea simple).
import { useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { avatarValido, claveDeAvatar, galeriaDeAvatares } from '../../lib/avatar-pixeles.js';
import Avatar, { AvatarPixeles } from './Avatar.jsx';
import { useChat } from './chat-contexto.jsx';

export default function EditorAvatar() {
  const ctx = useChat();
  const [abierto, setAbierto] = useState(false);
  const [opciones, setOpciones] = useState([]);
  const [elegido, setElegido] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const botonRef = useRef(null);
  const yo = ctx?.estado?.yo;
  if (!yo || !ctx.guardarAvatar) return null;
  const clave = claveDeAvatar({ personaId: yo.personaId });
  const actual = ctx.estado.avatares?.[clave];

  const abrir = () => {
    const galeria = galeriaDeAvatares(12);
    setOpciones(avatarValido(actual) ? [actual, ...galeria.filter((px) => px !== actual).slice(0, 11)] : galeria);
    setElegido(avatarValido(actual) ? actual : null);
    setAviso(null);
    setAbierto(true);
  };
  const cerrar = () => setAbierto(false);
  const guardar = async (valor) => {
    setGuardando(true);
    const r = await ctx.guardarAvatar(valor);
    setGuardando(false);
    if (!r.ok) { setAviso(r.error ?? 'No se pudo guardar.'); return; }
    cerrar();
  };

  return (
    <>
      <button ref={botonRef} type="button" className="chat-tu-avatar" onClick={abrir}>
        <Avatar nombre={yo.nombre} clave={clave} tamano="chica" />
        <span>Tu avatar</span>
      </button>
      {abierto && (
        <Dialog isOpen onOpenChange={(v) => !v && cerrar()} purpose="form" width="min(28rem, calc(100vw - var(--space-4)))">
          <AppDialogHeader title="Tu avatar" subtitle="Elige uno. Lo ve todo el equipo en el chat." onClose={cerrar} restoreFocusRef={botonRef} />
          <div className="astryx-dialog-cuerpo editor-avatar">
            <div className="editor-avatar-galeria" role="radiogroup" aria-label="Avatares para elegir">
              {opciones.map((px, i) => (
                <button
                  key={px}
                  type="button"
                  role="radio"
                  aria-checked={elegido === px}
                  aria-label={`Avatar ${i + 1}`}
                  onClick={() => setElegido(px)}
                >
                  <AvatarPixeles px={px} tamano="grande" />
                </button>
              ))}
            </div>
            <div className="editor-avatar-herramientas">
              <Button label="Ver otros" variant="secondary" size="sm" onClick={() => setOpciones(galeriaDeAvatares(12))} />
            </div>
            {aviso && <p className="editor-avatar-aviso" role="alert">{aviso}</p>}
            <div className="dialog-actions">
              {avatarValido(actual) && <Button label="Quitar avatar" variant="ghost" onClick={() => guardar('')} disabled={guardando} />}
              <span className="dialog-actions-espacio" />
              <Button label="Cancelar" variant="secondary" onClick={cerrar} />
              <Button label={guardando ? 'Guardando…' : 'Guardar'} variant="primary" onClick={() => guardar(elegido)} disabled={guardando || !elegido || elegido === actual} />
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
