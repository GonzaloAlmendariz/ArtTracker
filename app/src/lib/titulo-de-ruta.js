// Nombre de la vista para la pestaña del navegador y el anuncio al cambiar de
// vista (components/TituloDeRuta.jsx): la vista y, si hay, el proyecto.
export function tituloDeVista(vista, proyecto) {
  const partes = [vista, proyecto && proyecto !== vista ? proyecto : null].filter(Boolean);
  return partes.join(', ');
}
