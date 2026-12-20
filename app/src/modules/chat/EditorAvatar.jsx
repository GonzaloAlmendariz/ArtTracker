// «Tu avatar»: cada persona arma su personaje de píxeles. A la izquierda (o
// arriba en el celular) la vista grande con «Al azar»; a la derecha, tres
// pestañas: Rostro (piel, ojos, expresión, mirada y marcas), Pelo (peinado,
// color y orejas) y Estilo (ropa, y con flechas accesorio, tocado y espalda).
// Sin dibujar y sin dividir por género (pedidos del dueño, 16 dic).
import { useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import {
  claveDeAvatar, colorDe, construirAvatar, nombreDeOpcion, OPCIONES_AVATAR, otraOpcion, rasgosAlAzar, rasgosValidos,
} from '../../lib/avatar-pixeles.js';
import { IconAlAzar, IconAnterior, IconSiguiente } from '../../lib/icons.js';
import Avatar, { AvatarPixeles } from './Avatar.jsx';
import { useChat } from './chat-contexto.jsx';

const PESTANAS = [
  { id: 'rostro', titulo: 'Rostro', partes: [{ rasgo: 'piel', titulo: 'Piel' }, { rasgo: 'ojos', titulo: 'Ojos' }, { rasgo: 'expresion', titulo: 'Expresión', flechas: true },
    { rasgo: 'mirada', titulo: 'Mirada', flechas: true }, { rasgo: 'marcas', titulo: 'Marcas', flechas: true }] },
  { id: 'pelo', titulo: 'Pelo', partes: [{ rasgo: 'peinado', titulo: 'Peinado', flechas: true }, { rasgo: 'pelo', titulo: 'Color' },
    { rasgo: 'orejas', titulo: 'Orejas', flechas: true }] },
  // Estilo creció el 20 dic con tocado y espalda: todo se combina con todo,
  // sin personajes armados ni pestaña aparte.
  { id: 'estilo', titulo: 'Estilo', partes: [{ rasgo: 'ropa', titulo: 'Ropa' }, { rasgo: 'accesorio', titulo: 'Accesorio', flechas: true },
    { rasgo: 'tocado', titulo: 'Tocado', flechas: true }, { rasgo: 'espalda', titulo: 'Espalda', flechas: true }] },
];

function Flechas({ rasgo, titulo, valor, onCambiar }) {
  const lista = OPCIONES_AVATAR[rasgo];
  const posicion = lista.findIndex((o) => o.valor === valor) + 1;
  return (
    <div className="editor-avatar-flechas" role="group" aria-label={titulo}>
      <button type="button" className="chat-accion" aria-label={`${titulo}: anterior`} onClick={() => onCambiar(otraOpcion(rasgo, valor, -1))}>
        <IconAnterior aria-hidden="true" />
      </button>
      <span className="editor-avatar-flechas-valor" aria-live="polite">
        <strong>{nombreDeOpcion(rasgo, valor)}</strong>
        <small className="tnum">{posicion} de {lista.length}</small>
      </span>
      <button type="button" className="chat-accion" aria-label={`${titulo}: siguiente`} onClick={() => onCambiar(otraOpcion(rasgo, valor, 1))}>
        <IconSiguiente aria-hidden="true" />
      </button>
    </div>
  );
}

function Colores({ rasgo, titulo, valor, onCambiar }) {
  return (
    <div className="editor-avatar-opciones" role="radiogroup" aria-label={titulo}>
      {OPCIONES_AVATAR[rasgo].map((o) => (
        <button key={o.valor} type="button" role="radio" aria-checked={valor === o.valor} aria-label={o.nombre} title={o.nombre}
          className="editor-avatar-color" onClick={() => onCambiar(o.valor)}>
          <span style={{ background: colorDe(o.valor) }} />
        </button>
      ))}
    </div>
  );
}

// El diálogo solo, para abrirlo desde otro lugar (el botón del chat y la
// pantalla de bienvenida). Necesita el chat: ahí se guarda el avatar.
export function DialogoAvatar({ onCerrar, restoreFocusRef = null }) {
  const ctx = useChat();
  const actuales = rasgosValidos(ctx?.estado?.miAvatar);
  const [rasgos, setRasgos] = useState(() => actuales ?? rasgosAlAzar());
  const [pestana, setPestana] = useState('rostro');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const yo = ctx?.estado?.yo;
  if (!yo || !ctx.guardarAvatar) return null;
  const clave = claveDeAvatar({ personaId: yo.personaId });
  const tieneAvatar = Boolean(ctx.estado.avatares?.[clave]);

  const guardar = async (valor) => {
    setGuardando(true);
    const r = await ctx.guardarAvatar(valor);
    setGuardando(false);
    if (!r.ok) { setAviso(r.error ?? 'No se pudo guardar.'); return; }
    onCerrar();
  };
  const cambiar = (rasgo) => (valor) => setRasgos((previos) => ({ ...previos, [rasgo]: valor }));
  const activa = PESTANAS.find((p) => p.id === pestana) ?? PESTANAS[0];

  return (
    <Dialog isOpen onOpenChange={(v) => !v && onCerrar()} purpose="form" width="min(40rem, calc(100vw - var(--space-4)))">
      <AppDialogHeader title="Tu avatar" subtitle="Lo ve todo el equipo en el chat." onClose={onCerrar} restoreFocusRef={restoreFocusRef} />
      <div className="astryx-dialog-cuerpo editor-avatar">
        <div className="editor-avatar-estudio">
          <div className="editor-avatar-escenario">
            <div className="editor-avatar-lienzo"><AvatarPixeles px={construirAvatar(rasgos)} tamano="enorme" /></div>
            <button type="button" className="editor-avatar-azar" onClick={() => setRasgos(rasgosAlAzar())}>
              <IconAlAzar aria-hidden="true" />
              Al azar
            </button>
          </div>
          <div className="editor-avatar-panel">
            <div className="editor-avatar-pestanas" role="tablist" aria-label="Partes del avatar">
              {PESTANAS.map((p) => (
                <button key={p.id} type="button" role="tab" id={`avatar-pestana-${p.id}`} aria-selected={pestana === p.id}
                  aria-controls="avatar-panel" onClick={() => setPestana(p.id)}>{p.titulo}</button>
              ))}
            </div>
            <div className="editor-avatar-partes" role="tabpanel" id="avatar-panel" aria-labelledby={`avatar-pestana-${activa.id}`}>
              {activa.partes.map(({ rasgo, titulo, flechas }) => (
                <section key={rasgo} className="editor-avatar-parte">
                  <header>
                    <span>{titulo}</span>
                    {!flechas && <small>{nombreDeOpcion(rasgo, rasgos[rasgo])}</small>}
                  </header>
                  {flechas
                    ? <Flechas rasgo={rasgo} titulo={titulo} valor={rasgos[rasgo]} onCambiar={cambiar(rasgo)} />
                    : <Colores rasgo={rasgo} titulo={titulo} valor={rasgos[rasgo]} onCambiar={cambiar(rasgo)} />}
                </section>
              ))}
            </div>
          </div>
        </div>
        {aviso && <p className="editor-avatar-aviso" role="alert">{aviso}</p>}
        <div className="dialog-actions">
          {tieneAvatar && <Button label="Quitar avatar" variant="ghost" onClick={() => guardar(null)} disabled={guardando} />}
          <span className="dialog-actions-espacio" />
          <Button label="Cancelar" variant="secondary" onClick={onCerrar} />
          <Button label={guardando ? 'Guardando…' : 'Guardar'} variant="primary" onClick={() => guardar(rasgos)} disabled={guardando} />
        </div>
      </div>
    </Dialog>
  );
}

export default function EditorAvatar() {
  const ctx = useChat();
  const [abierto, setAbierto] = useState(false);
  const botonRef = useRef(null);
  const yo = ctx?.estado?.yo;
  if (!yo || !ctx.guardarAvatar) return null;
  const clave = claveDeAvatar({ personaId: yo.personaId });

  return (
    <>
      <button ref={botonRef} type="button" className="chat-tu-avatar" onClick={() => setAbierto(true)}>
        <Avatar nombre={yo.nombre} clave={clave} tamano="chica" />
        <span>Tu avatar</span>
      </button>
      {abierto && <DialogoAvatar onCerrar={() => setAbierto(false)} restoreFocusRef={botonRef} />}
    </>
  );
}
