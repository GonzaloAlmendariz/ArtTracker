// Qué clase de paso es una micro, leído de su nombre: borrador, revisión,
// corrección, versión final o envío. El cronograma lo dice con un ícono para
// que un borrador no se confunda con una revisión (pedido del 20 dic). No hay
// campo propio: el nombre ya lo dice («Borrador del reporte», «Revisión de…»).

export const TIPOS_MICRO = {
  borrador: { id: 'borrador', etiqueta: 'Borrador' },
  revision: { id: 'revision', etiqueta: 'Revisión' },
  correccion: { id: 'correccion', etiqueta: 'Corrección' },
  final: { id: 'final', etiqueta: 'Versión final' },
  envio: { id: 'envio', etiqueta: 'Envío' },
};

const REGLAS = [
  ['final', /^(entrega|version|informe|reporte|base) (final|terminada|definitiva)\b|^final\b|^cierre\b/],
  ['borrador', /^(primer[ao]? )?borrador\b|^(primera|nueva) version\b|^version preliminar\b|^propuesta\b|^avance\b/],
  ['revision', /^revis(ion|ar)\b|^comentarios\b|^observaciones\b|^visto bueno\b|^validacion\b|^aprobacion\b/],
  ['correccion', /^correcci(on|ones)\b|^corregir\b|^ajustes?\b|^incorporar\b|^levantar\b|^subsana/],
  ['envio', /^entrega\b|^envio\b|^enviar\b|^mandar\b|^presentacion\b/],
];

const normalizar = (texto) => String(texto ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[:.,;·-]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Devuelve { id, etiqueta } o null si el nombre no dice qué paso es. */
export function tipoDeMicro(nombre) {
  const texto = normalizar(nombre);
  if (!texto) return null;
  for (const [id, regla] of REGLAS) if (regla.test(texto)) return TIPOS_MICRO[id];
  return null;
}
