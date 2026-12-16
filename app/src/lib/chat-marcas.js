// Marcas de un mensaje del chat, al estilo de los recuadros de un documento
// (nota, consejo, importante, advertencia, urgente). Cada una con su tono:
// fondo, icono y palabra (sin franjas laterales). «Urgente» además cuenta
// aparte en los no leídos.
export const MARCAS = [
  { id: 'nota', nombre: 'Nota', detalle: 'Información para tener a la mano' },
  { id: 'consejo', nombre: 'Consejo', detalle: 'Una sugerencia o buena práctica' },
  { id: 'importante', nombre: 'Importante', detalle: 'Algo que no hay que pasar por alto' },
  { id: 'advertencia', nombre: 'Advertencia', detalle: 'Ojo: puede traer un problema' },
  { id: 'urgente', nombre: 'Urgente', detalle: 'Hay que atenderlo cuanto antes' },
];

const IDS = new Set(MARCAS.map((m) => m.id));

export const esMarca = (valor) => typeof valor === 'string' && IDS.has(valor);
export const marcaDe = (id) => MARCAS.find((m) => m.id === id) ?? null;

// La marca de un mensaje: la guardada o, en los mensajes de antes, «urgente».
export const marcaDeMensaje = (m) => (esMarca(m?.marca) ? m.marca : m?.urgente ? 'urgente' : null);
