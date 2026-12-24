// Búsqueda del buscador (⌘K): sin tildes ni mayúsculas, con las palabras en
// cualquier orden («informe sat» encuentra el informe de SAT-2026), y primero
// lo que empieza por lo escrito. `frases(consulta)`: opciones que salen de lo
// escrito y no de la lista; van arriba.
export const llano = (texto) => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const nombreDe = (item) => item.auxiliaryData?.tarjeta?.label ?? item.label;

export function fuenteDeBusqueda(items, { inicio = items, alBuscar, frases = null } = {}) {
  const indice = items.map((item) => {
    const nombre = llano(nombreDe(item));
    return { item, nombre, todo: [nombre, llano(item.label), ...(item.auxiliaryData?.aliases ?? []).map(llano)].join(' \n ') };
  });
  return {
    search(consulta) {
      const q = llano(consulta).trim().replace(/\s+/g, ' ');
      alBuscar?.(q);
      if (!q) return inicio;
      const palabras = q.split(' ');
      const nota = ({ nombre, todo }) => {
        if (nombre.startsWith(q)) return 0;
        if (` ${nombre}`.includes(` ${q}`)) return 1;
        return todo.includes(q) ? 2 : 3;
      };
      return [...(frases?.(consulta) ?? []), ...indice
        .filter(({ todo }) => palabras.every((p) => todo.includes(p)))
        .map((x, orden) => ({ item: x.item, nota: nota(x), orden }))
        .sort((a, b) => a.nota - b.nota || a.orden - b.orden)
        .map((x) => x.item)];
    },
    bootstrap() { alBuscar?.(''); return inicio; },
  };
}

// Parte un texto en tramos para marcar lo que coincide: [{ texto, marca }].
export function tramosDeCoincidencia(texto, consulta) {
  const t = String(texto ?? '');
  const palabras = llano(consulta).trim().split(/\s+/).filter(Boolean);
  // Letra a letra, para que una tilde no corra las posiciones.
  const plano = [...t].map((c) => llano(c) || ' ');
  if (!palabras.length || plano.some((c) => c.length !== 1)) return t ? [{ texto: t, marca: false }] : [];
  const letras = [...t];
  const base = plano.join('');
  const marcas = letras.map(() => false);
  palabras.forEach((p) => {
    // Al inicio de una palabra; si no hay, donde aparezca.
    let i = ` ${base}`.indexOf(` ${p}`);
    if (i < 0) i = base.indexOf(p);
    for (let k = i; i >= 0 && k < i + p.length; k += 1) marcas[k] = true;
  });
  const tramos = [];
  letras.forEach((c, i) => {
    const u = tramos.at(-1);
    if (u && u.marca === marcas[i]) u.texto += c;
    else tramos.push({ texto: c, marca: marcas[i] });
  });
  return tramos;
}
