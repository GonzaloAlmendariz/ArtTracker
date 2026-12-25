// Búsqueda del buscador (⌘K): sin tildes ni mayúsculas, con las palabras en
// cualquier orden («informe sat» encuentra el informe de SAT-2026), y primero
// lo que empieza por lo escrito. `frases(consulta)`: opciones que salen de lo
// escrito y no de la lista; van arriba. Con una palabra mal escrita y sin
// resultados, sale lo que más se le parece.
export const llano = (texto) => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const nombreDe = (item) => item.auxiliaryData?.tarjeta?.label ?? item.label;

// Palabras que no dicen qué se busca: "lo de Bruno" es "Bruno".
const DE_PASO = new Set('de del la el los las lo un una y en con para por a al que mi mis'.split(' '));
export function palabrasBuscadas(consulta) {
  const todas = llano(consulta).split(/\s+/).filter(Boolean);
  const dicen = todas.filter((p) => !DE_PASO.has(p));
  return dicen.length ? dicen : todas;
}

// Cuántas letras hay que cambiar para ir de una palabra a otra; dos letras
// cruzadas cuentan como una. Pasado el `tope` deja de contar.
function distancia(a, b, tope) {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let previa = [];
  let ultima = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const fila = [i];
    for (let j = 1; j <= b.length; j += 1) {
      fila[j] = Math.min(ultima[j] + 1, fila[j - 1] + 1, ultima[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) fila[j] = Math.min(fila[j], previa[j - 2] + 1);
    }
    if (Math.min(...fila) > tope) return tope + 1;
    previa = ultima;
    ultima = fila;
  }
  return ultima[b.length];
}
// Una palabra mal escrita. Las cortas y los códigos se escriben tal cual:
// "SAT-2025" no es "SAT-2026".
const CON_ERROR = /^[a-zñ]{4,}$/;
function seParecen(escrita, palabra) {
  if (escrita[0] !== palabra[0]) return false;
  const tope = escrita.length > 7 ? 2 : 1;
  if (distancia(escrita, palabra, tope) <= tope) return true;
  // Todavía a medio escribir: "infrom" para "informe".
  return palabra.length > escrita.length && distancia(escrita, palabra.slice(0, escrita.length), 1) <= 1;
}

export function fuenteDeBusqueda(items, { inicio = items, alBuscar, frases = null } = {}) {
  const indice = items.map((item) => {
    const nombre = llano(nombreDe(item));
    return { item, nombre, todo: [nombre, llano(item.label), ...(item.auxiliaryData?.aliases ?? []).map(llano)].join(' \n ') };
  });
  const letras = (t) => [...new Set(t.match(/[a-zñ0-9]+/g) ?? [])];
  // Las palabras de cada opción se separan la primera vez que hacen falta.
  let sueltas = null;
  const parecidas = (palabras) => {
    if (!palabras.some((p) => CON_ERROR.test(p))) return [];
    sueltas ??= indice.map((x) => ({ x, delNombre: letras(x.nombre), todas: letras(x.todo) }));
    return sueltas.flatMap(({ x, delNombre, todas }, orden) => {
      let lejos = 0;
      for (const p of palabras) {
        if (x.todo.includes(p)) continue;
        if (!CON_ERROR.test(p)) return [];
        if (delNombre.some((w) => seParecen(p, w))) lejos += 1;
        else if (todas.some((w) => seParecen(p, w))) lejos += 2;
        else return [];
      }
      return [{ item: x.item, lejos, orden }];
    }).sort((a, b) => a.lejos - b.lejos || a.orden - b.orden).map((x) => x.item);
  };
  return {
    search(consulta) {
      const q = llano(consulta).trim().replace(/\s+/g, ' ');
      alBuscar?.(q);
      if (!q) return inicio;
      const palabras = palabrasBuscadas(q);
      const dicho = palabras.join(' ');
      const nota = ({ nombre, todo }) => {
        if (nombre.startsWith(q) || nombre.startsWith(dicho)) return 0;
        if (` ${nombre}`.includes(` ${q}`) || ` ${nombre}`.includes(` ${dicho}`)) return 1;
        return todo.includes(q) || palabras.every((p) => nombre.includes(p)) ? 2 : 3;
      };
      const primero = frases?.(consulta) ?? [];
      const ya = new Set(primero.map((x) => x.id));
      const exactas = indice
        .filter(({ todo }) => palabras.every((p) => todo.includes(p)))
        .map((x, orden) => ({ item: x.item, nota: nota(x), orden }))
        .sort((a, b) => a.nota - b.nota || a.orden - b.orden)
        .map((x) => x.item);
      // Lo parecido, solo cuando no hay nada con lo escrito.
      const resto = exactas.length || primero.length ? exactas : parecidas(palabras);
      return [...primero, ...resto.filter((x) => !ya.has(x.id))];
    },
    bootstrap() { alBuscar?.(''); return inicio; },
  };
}

// Parte un texto en tramos para marcar lo que coincide: [{ texto, marca }].
export function tramosDeCoincidencia(texto, consulta) {
  const t = String(texto ?? '');
  const palabras = palabrasBuscadas(consulta);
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
