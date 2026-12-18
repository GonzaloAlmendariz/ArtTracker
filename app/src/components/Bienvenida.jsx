import { useEffect, useMemo, useRef, useState } from 'react';
import { hoyISO } from '../lib/domain.js';
import { miDia } from '../lib/que-te-toca.js';
import {
  CLAVE_BIENVENIDA_APAGADA, CLAVE_BIENVENIDA_DIA, debeMostrarBienvenida, fechaLarga, fraseBienvenida, primerNombre, saludoPorHora,
} from '../lib/bienvenida.js';
import { claveDeAvatar } from '../lib/avatar-pixeles.js';
import { IconEditar } from '../lib/icons.js';
import Avatar from '../modules/chat/Avatar.jsx';
import { DialogoAvatar } from '../modules/chat/EditorAvatar.jsx';
import { useChat } from '../modules/chat/chat-contexto.jsx';
import IsotipoVivo from './IsotipoVivo.jsx';
import './bienvenida.css';

const leer = (clave) => { try { return globalThis.localStorage?.getItem(clave) ?? null; } catch { return null; } };
const escribir = (clave, valor) => { try { globalThis.localStorage?.setItem(clave, valor); } catch { /* sin almacenamiento: vuelve a salir */ } };

function decidir(hoy) {
  const forzada = /[?&]bienvenida\b/.test(globalThis.location?.search ?? '') || /[?&]bienvenida\b/.test(globalThis.location?.hash ?? '');
  return debeMostrarBienvenida({
    hoy,
    vistaEl: leer(CLAVE_BIENVENIDA_DIA),
    apagada: leer(CLAVE_BIENVENIDA_APAGADA) === 'si',
    automatico: Boolean(globalThis.navigator?.webdriver),
    forzada,
  });
}

// Pantalla de bienvenida (pedido del dueño, 18 dic): al entrar, el saludo
// con el avatar de la persona, la fecha y lo que le toca hoy. Desde aquí se
// cambia el avatar (el mismo editor del chat). «Entrar» (con el foco al abrir) o
// Esc la cierran; sale una vez al día en cada equipo y se puede apagar.
export default function Bienvenida({ data, personaId = null }) {
  const hoy = hoyISO();
  const [visible, setVisible] = useState(() => decidir(hoy));
  const [saliendo, setSaliendo] = useState(false);
  const [editando, setEditando] = useState(false);
  const dialogoRef = useRef(null);
  const entrarRef = useRef(null);
  const avatarRef = useRef(null);
  const ctx = useChat();
  const yoChat = ctx?.estado?.yo ?? null;
  const puedeEditar = Boolean(yoChat && ctx?.guardarAvatar);

  const persona = (data?.responsables ?? []).find((r) => r.id === (personaId ?? yoChat?.personaId)) ?? null;
  // Con enlace personal, el nombre de la sesión; coordinación saluda con la
  // persona que marcó «Soy yo» y, si no hay, sin nombre.
  const nombre = (yoChat?.personaId && yoChat.nombre) || persona?.nombre || '';
  const clave = yoChat ? claveDeAvatar({ personaId: yoChat.personaId }) : null;
  const tieneAvatar = Boolean(clave && ctx?.estado?.avatares?.[clave]);
  const dia = useMemo(() => miDia(data, persona?.id ?? null, hoy), [data, persona?.id, hoy]);
  const saludo = saludoPorHora(new Date().getHours());
  const nombreCorto = primerNombre(nombre);

  useEffect(() => {
    if (!visible) return;
    const d = dialogoRef.current;
    if (d && !d.open) d.showModal?.();
    entrarRef.current?.focus({ preventScroll: true });
  }, [visible]);

  if (!visible) return null;

  const cerrar = ({ apagar = false } = {}) => {
    escribir(CLAVE_BIENVENIDA_DIA, hoy);
    if (apagar) escribir(CLAVE_BIENVENIDA_APAGADA, 'si');
    const reducido = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducido) { setVisible(false); return; }
    setSaliendo(true);
    setTimeout(() => setVisible(false), 260);
  };

  return (
    <>
    <dialog
      ref={dialogoRef}
      className="bienvenida"
      data-saliendo={saliendo || undefined}
      aria-labelledby="bienvenida-titulo"
      aria-describedby="bienvenida-frase"
      onCancel={(e) => { e.preventDefault(); if (!editando) cerrar(); }}
    >
      <div className="bienvenida-tarjeta">
        <div className="bienvenida-marca"><IsotipoVivo /><span>ArtTracker</span></div>
        <div className="bienvenida-avatar">
          <Avatar nombre={nombre || yoChat?.nombre || '?'} clave={clave} tamano="bienvenida" />
          {puedeEditar && (
            <button ref={avatarRef} type="button" className="bienvenida-cambiar" onClick={() => setEditando(true)}>
              <IconEditar aria-hidden="true" />
              {tieneAvatar ? 'Cambiar avatar' : 'Crear tu avatar'}
            </button>
          )}
        </div>
        <div className="bienvenida-texto">
          <p className="bienvenida-fecha">{fechaLarga(hoy)}</p>
          <h1 id="bienvenida-titulo" className="bienvenida-titulo">{nombreCorto ? `${saludo}, ${nombreCorto}` : saludo}</h1>
          <p id="bienvenida-frase" className="bienvenida-frase">
            {persona ? fraseBienvenida(dia) : 'Te damos la bienvenida.'}
          </p>
        </div>
        <div className="bienvenida-acciones">
          <button ref={entrarRef} type="button" className="btn-cta bienvenida-entrar" onClick={() => cerrar()}>Entrar</button>
          <button type="button" className="btn-quiet bienvenida-apagar" onClick={() => cerrar({ apagar: true })}>
            No mostrar al entrar
          </button>
        </div>
      </div>
    </dialog>
    {editando && <DialogoAvatar onCerrar={() => setEditando(false)} restoreFocusRef={avatarRef} />}
    </>
  );
}
