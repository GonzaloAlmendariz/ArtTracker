// Lo que va entre asteriscos es contexto: "Bruno asume el análisis. *Rosa tiene
// exámenes.*" Se guarda y se lee con la nota, y no cambia nada del plan (dueño,
// 23 dic: "que no detecte o asuma cosas cuando es solo contexto").
const LETRA = /[\p{L}\p{N}*]/u;

// Dónde está: [{ i, l }], con sus asteriscos. Uno sin cerrar llega hasta el final
// del renglón, que es como se ve mientras se escribe.
export function contextosEn(texto) {
  const salida = [];
  let base = 0;
  const lineas = String(texto).split('\n');
  for (const [n, linea] of lineas.entries()) {
    const todos = [...linea.matchAll(/(?<!\*)\*(?!\*)/g)].map((m) => m.index).filter((i) => !(/\d\s?$/.test(linea.slice(0, i)) && /^\s?\d/.test(linea.slice(i + 1))));
    // "* Revisar la base" al inicio es una viñeta; si otro la cierra, contexto.
    const marca = linea.match(/^\s*[-*•]\s+/)?.[0] ?? '';
    const vineta = marca.includes('*') && todos.length % 2 === 0 ? 0 : marca.length;
    const sueltos = todos.filter((i) => i >= vineta);
    for (let k = 0; k < sueltos.length; k += 1) {
      const desde = sueltos[k];
      const hasta = sueltos[k + 1];
      const abre = !LETRA.test(linea[desde - 1] ?? ' ') && linea.slice(desde + 1, hasta).trim();
      if (!abre) {
        if (vineta && sueltos.length === 1 && desde === linea.trimEnd().length - 1) salida.push({ i: base + vineta, l: desde + 1 - vineta, soloCierra: true });
        continue;
      }
      const fin = hasta == null ? linea.trimEnd().length : hasta + 1;
      // "*Trabajo de campo*" solo en su renglón y con viñetas debajo es un título.
      if (hasta != null && fin - desde === linea.trim().length && /^\s*[-*•]\s/.test(lineas[n + 1] ?? '')) { k += 1; continue; }
      salida.push({ i: base + desde, l: fin - desde, ...(hasta == null ? { abierto: true } : {}) });
      k += 1;
    }
    base += linea.length + 1;
  }
  return salida;
}

// El texto del mismo largo, con el contexto en blanco: así cada letra sigue en
// su lugar.
export const sinContexto = (texto, contextos = contextosEn(texto)) => contextos.reduce((t, { i, l }) => t.slice(0, i) + ' '.repeat(l) + t.slice(i + l), texto);

// Sus pedazos, sin los asteriscos: [{ texto, contexto }].
export function partesConContexto(texto) {
  const salida = [];
  let u = 0;
  for (const { i, l, abierto, soloCierra } of contextosEn(texto)) {
    if (abierto) continue;
    if (i > u) salida.push({ texto: texto.slice(u, i), contexto: false });
    salida.push({ texto: texto.slice(soloCierra ? i : i + 1, i + l - 1).trim(), contexto: true });
    u = i + l;
  }
  if (u < texto.length || !salida.length) salida.push({ texto: texto.slice(u), contexto: false });
  return salida;
}
export const sinAsteriscos = (texto) => (String(texto).includes('*') ? partesConContexto(String(texto)).map((p) => p.texto).join('') : texto);
