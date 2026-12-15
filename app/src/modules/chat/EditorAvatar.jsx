// «Tu avatar»: cada persona dibuja su avatar de píxeles en una cuadrícula de
// 12×12 con una paleta fija, o parte de un personaje al azar y lo retoca. Se
// pinta arrastrando, con el mouse o el dedo.
import { useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import {
  avatarAlAzar, avatarValido, avatarVacio, claveDeAvatar, NOMBRE_COLOR, PALETA, pintarCelda, TAM_AVATAR,
} from '../../lib/avatar-pixeles.js';
import Avatar, { AvatarPixeles } from './Avatar.jsx';
import { useChat } from './chat-contexto.jsx';

export default function EditorAvatar() {
  const ctx = useChat();
  const [abierto, setAbierto] = useState(false);
  const [px, setPx] = useState(avatarVacio);
  const [color, setColor] = useState(1);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const pintando = useRef(false);
  const cuadriculaRef = useRef(null);
  const botonRef = useRef(null);
  const yo = ctx?.estado?.yo;
  if (!yo || !ctx.guardarAvatar) return null;
  const clave = claveDeAvatar({ personaId: yo.personaId });
  const actual = ctx.estado.avatares?.[clave];

  const abrir = () => { setPx(avatarValido(actual) ? actual : avatarAlAzar()); setAviso(null); setAbierto(true); };
  const cerrar = () => setAbierto(false);
  const pintarEn = (evento) => {
    const caja = cuadriculaRef.current?.getBoundingClientRect();
    if (!caja) return;
    const x = Math.floor(((evento.clientX - caja.left) / caja.width) * TAM_AVATAR);
    const y = Math.floor(((evento.clientY - caja.top) / caja.height) * TAM_AVATAR);
    setPx((previo) => pintarCelda(previo, x, y, color));
  };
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
        <Dialog isOpen onOpenChange={(v) => !v && cerrar()} purpose="form" width="min(30rem, calc(100vw - var(--space-4)))">
          <AppDialogHeader title="Tu avatar" subtitle="Elige un color y pinta las celdas. Lo ve todo el equipo en el chat." onClose={cerrar} restoreFocusRef={botonRef} />
          <div className="astryx-dialog-cuerpo editor-avatar">
            <div className="editor-avatar-lienzo">
              <div
                ref={cuadriculaRef}
                className="editor-avatar-cuadricula"
                role="img"
                aria-label="Cuadrícula para dibujar tu avatar"
                onPointerDown={(e) => { pintando.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); pintarEn(e); }}
                onPointerMove={(e) => { if (pintando.current) pintarEn(e); }}
                onPointerUp={() => { pintando.current = false; }}
                onPointerCancel={() => { pintando.current = false; }}
              >
                {[...px].map((c, i) => {
                  const valor = parseInt(c, 16);
                  // eslint-disable-next-line react/no-array-index-key
                  return <span key={i} style={valor ? { background: PALETA[valor] } : undefined} data-vacia={valor ? undefined : ''} />;
                })}
              </div>
              <div className="editor-avatar-vistas" aria-label="Así se verá">
                <AvatarPixeles px={avatarValido(px) ? px : avatarVacio()} tamano="grande" />
                <AvatarPixeles px={avatarValido(px) ? px : avatarVacio()} />
                <AvatarPixeles px={avatarValido(px) ? px : avatarVacio()} tamano="chica" />
              </div>
            </div>
            <div className="editor-avatar-paleta" role="group" aria-label="Colores">
              {PALETA.map((hex, i) => (
                <button
                  key={NOMBRE_COLOR[i]}
                  type="button"
                  aria-label={NOMBRE_COLOR[i]}
                  title={NOMBRE_COLOR[i]}
                  aria-pressed={color === i}
                  data-borrador={hex ? undefined : ''}
                  style={hex ? { background: hex } : undefined}
                  onClick={() => setColor(i)}
                />
              ))}
            </div>
            <div className="editor-avatar-herramientas">
              <Button label="Personaje al azar" variant="secondary" size="sm" onClick={() => setPx(avatarAlAzar())} />
              <Button label="Limpiar" variant="ghost" size="sm" onClick={() => setPx(avatarVacio())} />
            </div>
            {aviso && <p className="editor-avatar-aviso" role="alert">{aviso}</p>}
            <div className="dialog-actions">
              {avatarValido(actual) && <Button label="Quitar avatar" variant="ghost" onClick={() => guardar('')} disabled={guardando} />}
              <span className="dialog-actions-espacio" />
              <Button label="Cancelar" variant="secondary" onClick={cerrar} />
              <Button label={guardando ? 'Guardando…' : 'Guardar'} variant="primary" onClick={() => guardar(px)} disabled={guardando || !avatarValido(px)} />
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
