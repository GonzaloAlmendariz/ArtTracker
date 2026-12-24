// Editar un mensaje propio del chat (23 dic 2026): hasta 15 minutos después de
// enviarlo. No se editan un pendiente, un recordatorio, un estado, un aviso ni lo
// guardado como observación, porque ya crearon algo. Servidor y app. Sin React.
import { partesDeMensaje, piezaComoTexto } from './chat-piezas.js';
import { esTarea } from './chat-tareas.js';
import { esEstado, traePiezaReservada } from './chat-estado.js';

export const MINUTOS_PARA_EDITAR = 15;

// {} si se puede, o { error }: 'tarde' o 'no_editable'.
export function sePuedeEditar(m, ahora = Date.now()) {
  if (!m || m.borradoEn || m.provisional || m.aviso || m.recordatorio || m.observacion) return { error: 'no_editable' };
  if (esTarea(m.texto) || esEstado(m.texto) || traePiezaReservada(m.texto)) return { error: 'no_editable' };
  return ahora - Date.parse(m.en) > MINUTOS_PARA_EDITAR * 60_000 ? { error: 'tarde' } : {};
}

// Lo guardado, de vuelta en el cuadro: el texto a la vista y sus piezas, como
// las deja ponerPieza. Al enviarlo, textoConPiezas da otra vez lo mismo.
export function paraEditar(texto) {
  const piezas = [];
  let visible = '';
  for (const p of partesDeMensaje(texto)) {
    if (p.tipo === 'pieza') {
      piezas.push({ visible: p.texto, clase: p.clase, en: visible.length, token: piezaComoTexto(p.clase, p.valor, p.texto) });
      visible += p.texto;
    } else visible += p.tipo === 'texto' ? p.texto : p.url;
  }
  return { texto: visible, piezas };
}
