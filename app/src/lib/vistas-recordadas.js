// Vistas recordadas (U7): cada sección recuerda su modo y sus filtros entre
// sesiones. Solo se guardan parámetros de vista; los de un solo uso (abrir un
// diálogo, enfocar una fila) nunca se repiten al volver.
export const PARAMETROS_DE_VISTA = Object.freeze(['alcance', 'aprobados', 'modo', 'enfoque', 'panel']);

// Sección sin el proyecto: /proyectos/<id>/plan-trabajo → proyectos/plan-trabajo.
export function claveDeVista(pathname) {
  const partes = String(pathname ?? '').split('/').filter(Boolean);
  if (partes[0] === 'proyectos') return partes[2] ? `proyectos/${partes[2]}` : null;
  return partes.length >= 2 ? `${partes[0]}/${partes[1]}` : null;
}

export function parametrosDeVista(search) {
  const origen = new URLSearchParams(search ?? '');
  const salida = new URLSearchParams();
  for (const clave of PARAMETROS_DE_VISTA) {
    const valor = origen.get(clave);
    if (valor != null && valor !== '') salida.set(clave, valor);
  }
  return salida.toString();
}

// Al entrar a una sección sin ningún parámetro, se repone la vista
// recordada. Si la URL trae algo (una vista o un enlace a un objeto concreto),
// manda la URL: un filtro recordado podría esconder lo que el enlace abre.
export function busquedaConVistaRecordada(search, recordada) {
  if (!recordada) return null;
  if (new URLSearchParams(search ?? '').toString()) return null;
  return `?${recordada}`;
}
