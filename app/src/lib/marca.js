// Rutas de los SVG de marca. La versión en la consulta obliga a Electron y al
// navegador a pedir el isotipo nuevo cuando cambia (D24): sin ella, la caché
// podía seguir mostrando la figura anterior. Subir `VERSION_MARCA` al cambiar
// la geometría en branding/identity.json.
export const VERSION_MARCA = 'd24b';
export const ISOTIPO = `./brand/isotipo.svg?v=${VERSION_MARCA}`;
export const ISOTIPO_MONO = `./brand/isotipo-mono.svg?v=${VERSION_MARCA}`;
