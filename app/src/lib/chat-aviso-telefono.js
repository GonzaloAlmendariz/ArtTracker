// Qué dice el aviso de un mensaje con la app cerrada (24 dic 2026). Un directo
// no muestra lo que dice: se lee en la pantalla bloqueada. Sin React.
import { sinMiNombre, textoDeFaltan, totalParaMi } from './chat-para-mi.js';

const LARGO = 120;
const corto = (t) => (t.length > LARGO ? `${t.slice(0, LARGO).trimEnd()}…` : t);

// `canales`: los de GET /api/chat. null si no hay nada para esa persona.
export function avisoParaTelefono(canales, { personaId = null, nombreDe = () => null } = {}) {
  const suyos = (canales ?? []).filter((c) => c.paraMi > 0 && c.mio).sort((a, b) => b.mio.en.localeCompare(a.mio.en));
  const [canal] = suyos;
  if (!canal) return null;
  const { mio } = canal;
  const autor = nombreDe(mio.autorId) ?? mio.autorNombre ?? null;
  const directo = canal.tipo === 'directo';
  const texto = canal.paraMi > 1 ? `${canal.paraMi} mensajes`
    : mio.faltan ? textoDeFaltan(mio.faltan.map((id) => nombreDe(id) ?? 'Alguien del equipo'))
    : directo ? 'Mensaje nuevo'
      : `${autor ? `${autor}: ` : ''}${corto(sinMiNombre(mio.texto, personaId).replace(/\s+/g, ' ').trim())}`;
  const otros = suyos.length - 1;
  return {
    titulo: canal.nombre,
    cuerpo: `${mio.urgente ? 'Urgente. ' : ''}${texto}${otros ? `\n${otros === 1 ? 'Y otra conversación' : `Y otras ${otros} conversaciones`}` : ''}`,
    ruta: `/equipo/chat?canal=${encodeURIComponent(canal.id)}`,
    etiqueta: canal.id,
    cuenta: totalParaMi(canales),
  };
}
