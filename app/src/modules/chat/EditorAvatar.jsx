// «Tu avatar»: cada persona arma su personaje de píxeles eligiendo peinado y
// los colores de pelo, piel, ojos y ropa; la vista grande cambia al instante.
// Sin dibujar (pedido del dueño, 16 dic: simple y elegante).
import { useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { claveDeAvatar, colorDe, construirAvatar, OPCIONES_AVATAR, rasgosAlAzar, rasgosValidos } from '../../lib/avatar-pixeles.js';
import Avatar, { AvatarPixeles } from './Avatar.jsx';
import { useChat } from './chat-contexto.jsx';

const FILAS = [
  { rasgo: 'peinado', titulo: 'Peinado' },
  { rasgo: 'pelo', titulo: 'Pelo' },
  { rasgo: 'piel', titulo: 'Piel' },
  { rasgo: 'ojos', titulo: 'Ojos' },
  { rasgo: 'ropa', titulo: 'Ropa' },
];

export default function EditorAvatar() {
  const ctx = useChat();
  const [abierto, setAbierto] = useState(false);
  const [rasgos, setRasgos] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const botonRef = useRef(null);
  const yo = ctx?.estado?.yo;
  if (!yo || !ctx.guardarAvatar) return null;
  const clave = claveDeAvatar({ personaId: yo.personaId });
  const actuales = rasgosValidos(ctx.estado.miAvatar);
  const tieneAvatar = Boolean(ctx.estado.avatares?.[clave]);

  const abrir = () => { setRasgos(actuales ?? rasgosAlAzar()); setAviso(null); setAbierto(true); };
  const cerrar = () => setAbierto(false);
  const guardar = async (valor) => {
    setGuardando(true);
    const r = await ctx.guardarAvatar(valor);
    setGuardando(false);
    if (!r.ok) { setAviso(r.error ?? 'No se pudo guardar.'); return; }
    cerrar();
  };
  const px = rasgos ? construirAvatar(rasgos) : null;

  return (
    <>
      <button ref={botonRef} type="button" className="chat-tu-avatar" onClick={abrir}>
        <Avatar nombre={yo.nombre} clave={clave} tamano="chica" />
        <span>Tu avatar</span>
      </button>
      {abierto && rasgos && (
        <Dialog isOpen onOpenChange={(v) => !v && cerrar()} purpose="form" width="min(30rem, calc(100vw - var(--space-4)))">
          <AppDialogHeader title="Tu avatar" subtitle="Lo ve todo el equipo en el chat." onClose={cerrar} restoreFocusRef={botonRef} />
          <div className="astryx-dialog-cuerpo editor-avatar">
            <div className="editor-avatar-vista">
              <AvatarPixeles px={px} tamano="enorme" />
              <Button label="Al azar" variant="ghost" size="sm" onClick={() => setRasgos(rasgosAlAzar())} />
            </div>
            {FILAS.map(({ rasgo, titulo }) => (
              <div key={rasgo} className="editor-avatar-fila" role="radiogroup" aria-label={titulo}>
                <span className="editor-avatar-titulo">{titulo}</span>
                <div className="editor-avatar-opciones">
                  {OPCIONES_AVATAR[rasgo].map((o) => {
                    const elegido = rasgos[rasgo] === o.valor;
                    return rasgo === 'peinado' ? (
                      <button key={o.valor} type="button" role="radio" aria-checked={elegido} aria-label={o.nombre} title={o.nombre}
                        className="editor-avatar-peinado" onClick={() => setRasgos({ ...rasgos, peinado: o.valor })}>
                        <AvatarPixeles px={construirAvatar({ ...rasgos, peinado: o.valor })} />
                      </button>
                    ) : (
                      <button key={o.valor} type="button" role="radio" aria-checked={elegido} aria-label={o.nombre} title={o.nombre}
                        className="editor-avatar-color" onClick={() => setRasgos({ ...rasgos, [rasgo]: o.valor })}>
                        <span style={{ background: colorDe(o.valor) }} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {aviso && <p className="editor-avatar-aviso" role="alert">{aviso}</p>}
            <div className="dialog-actions">
              {tieneAvatar && <Button label="Quitar avatar" variant="ghost" onClick={() => guardar(null)} disabled={guardando} />}
              <span className="dialog-actions-espacio" />
              <Button label="Cancelar" variant="secondary" onClick={cerrar} />
              <Button label={guardando ? 'Guardando…' : 'Guardar'} variant="primary" onClick={() => guardar(rasgos)} disabled={guardando} />
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
