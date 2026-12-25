// Cuánto dura un aviso con acción (Deshacer, Ver): lo justo para leerlo y
// actuar. Al final se va desvaneciendo (astryx-bridge.css) y al pasar
// el mouse se detiene, como en las apps profesionales.
export const DURACION_AVISO = 6000;

// Pegar o soltar una imagen en un texto no hacía nada, sin decirlo.
export const AVISO_SIN_IMAGENES = { body: 'Aquí solo se puede escribir texto, no agregar imágenes', uniqueID: 'sin-imagenes', autoHideDuration: DURACION_AVISO };
export const soloTraeImagenes = (datos) => {
  const tipos = [...(datos?.types ?? [])];
  return [...(datos?.files ?? [])].some((archivo) => archivo.type.startsWith('image/')) && !tipos.includes('text/plain');
};

// Lo pegado que no cupo.
export const avisoDeCorte = (fuera, limite) => ({
  body: `El texto no entró completo. ${fuera === 1 ? 'Quedó fuera 1 letra' : `Quedaron fuera ${fuera.toLocaleString('es-PE')} letras`} y el máximo es ${limite.toLocaleString('es-PE')}.`,
  uniqueID: 'texto-cortado',
  autoHideDuration: DURACION_AVISO,
});
