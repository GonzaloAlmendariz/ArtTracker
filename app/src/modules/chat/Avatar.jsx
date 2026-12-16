// Cómo se ve una persona en el chat: su avatar de píxeles si dibujó uno; si
// no, sus iniciales en un círculo.
import { avatarValido, TAM_AVATAR, tramosDeAvatar } from '../../lib/avatar-pixeles.js';
import { iniciales } from '../../lib/chat.js';
import { useChat } from './chat-contexto.jsx';

export function Iniciales({ nombre, tamano = 'normal' }) {
  return <span className="chat-iniciales" data-tamano={tamano} aria-hidden="true">{iniciales(nombre)}</span>;
}

export function DibujoPixeles({ px, className = '' }) {
  return (
    <svg className={className} viewBox={`0 0 ${TAM_AVATAR} ${TAM_AVATAR}`} shapeRendering="crispEdges" aria-hidden="true">
      {tramosDeAvatar(px).map(({ x, y, ancho, color }) => <rect key={`${x}-${y}`} x={x} y={y} width={ancho} height="1" fill={color} />)}
    </svg>
  );
}

export function AvatarPixeles({ px, tamano = 'normal' }) {
  return <span className="chat-iniciales chat-avatar-px" data-tamano={tamano} aria-hidden="true"><DibujoPixeles px={px} /></span>;
}

// `clave`: id de la persona (o «coordinacion»); sin clave, solo iniciales.
export default function Avatar({ nombre, clave = null, tamano = 'normal' }) {
  const px = useChat()?.estado?.avatares?.[clave];
  return clave && avatarValido(px) ? <AvatarPixeles px={px} tamano={tamano} /> : <Iniciales nombre={nombre} tamano={tamano} />;
}

// De quién es la cara de un canal: en un directo de dos, la otra persona.
export function claveDeCanal(canal, estado) {
  if (!canal || canal.tipo !== 'directo') return null;
  const yo = estado?.yo?.personaId;
  const otros = (canal.miembros ?? []).filter((id) => id !== yo);
  if (otros.length === 1) return otros[0];
  return (estado?.personas ?? []).find((p) => p.canal === canal.id)?.id ?? null;
}
