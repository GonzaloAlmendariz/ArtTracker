// Qué quedó cuando dos personas guardaron lo mismo casi a la vez (choques de
// aplicarCambios, lib/cambios.js), dicho en una línea para quien guardó después.
const paso = (ruta, clave) => ruta[ruta.indexOf(clave) + 1];

export function textoDeChoques(data, choques = []) {
  const dichos = choques.map(({ que, ruta }) => {
    const proyecto = data?.proyectos?.find((p) => p.id === paso(ruta, 'proyectos')?.id);
    const entregable = proyecto?.entregables?.find((e) => e.id === paso(ruta, 'entregables')?.id);
    const version = paso(ruta, 'rondas')?.n;
    if (!entregable || !version) return null;
    return que === 'version'
      ? `Otra persona ya había registrado la versión ${version} de "${entregable.nombre}". Quedó una sola, con lo de las dos personas.`
      : `Otra persona ya había respondido la versión ${version} de "${entregable.nombre}". Queda la última respuesta.`;
  });
  return [...new Set(dichos.filter(Boolean))].join(' ');
}
