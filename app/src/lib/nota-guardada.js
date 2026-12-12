// «Escribir nota» guarda la nota primero y ofrece las sugerencias después
// (dic 2026). Las sugerencias apuntan a la nota con { $creado: índice }; como
// la nota ya se guardó en otro paso, aquí se cambia esa referencia por el id
// real de la entrada, para que la micro o la macro conserven su origen y el
// compromiso de la nota se dé por pasado al plan.
//
// guardadas: Map índice de la propuesta de nota → id de la entrada guardada.
export function conNotasGuardadas(propuestas, guardadas) {
  if (!guardadas?.size) return propuestas;
  const cambiar = (v) => {
    if (Array.isArray(v)) return v.map(cambiar);
    if (!v || typeof v !== 'object') return v;
    if (Number.isInteger(v.$creado) && v.coleccion === 'bitacora' && guardadas.has(v.$creado)) return guardadas.get(v.$creado);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cambiar(x)]));
  };
  return propuestas.map((p) => ({ ...p, args: cambiar(p.args) }));
}

// Qué entrada creó cada nota: `notas` son las propuestas de nota en el orden
// en que se aplicaron y `resultados` lo que devolvió aplicarLote.
export function idsDeNotasGuardadas(notas, resultados) {
  const guardadas = new Map();
  notas.forEach((n, i) => {
    const id = resultados?.[i]?.creados?.find((c) => c.coleccion === 'bitacora')?.id;
    if (id) guardadas.set(Number(String(n.id).slice(1)), id);
  });
  return guardadas;
}
