// Campos que esta versión no conoce (equipo-plan-v1, «Campos que se pierden»).
//
// Varias versiones de la app escriben al mismo servidor. Si una normalización
// rearma un objeto solo con los campos que conoce, una versión vieja borra al
// guardar lo que escribió una nueva (una observación atendida, la carpeta de
// un entregable). La regla: cada normalizador declara los campos que conoce y
// los limpia como siempre; todo lo demás pasa sin tocar.
//
// Los campos conocidos se quitan del original antes de mezclar: así un campo
// conocido que la normalización omite a propósito (inválido, vacío, excluido
// por una regla) sigue sin guardarse, igual que antes.

const esObjeto = (valor) => Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);

// Lo que trae `original` fuera de `conocidos` (Set o lista de claves).
export function camposDesconocidos(original, conocidos) {
  if (!esObjeto(original)) return {};
  const claves = conocidos instanceof Set ? conocidos : new Set(conocidos);
  const salida = {};
  for (const [clave, valor] of Object.entries(original)) {
    if (!claves.has(clave)) salida[clave] = valor;
  }
  return salida;
}

// `normalizado` con los campos desconocidos de `original` debajo. Si la
// normalización descartó el objeto (null), sigue descartado.
export function conservarDesconocidos(original, conocidos, normalizado) {
  if (!esObjeto(normalizado)) return normalizado;
  return { ...camposDesconocidos(original, conocidos), ...normalizado };
}
