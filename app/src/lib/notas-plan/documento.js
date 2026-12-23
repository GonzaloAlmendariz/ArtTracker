// Entre el documento del editor y el texto llano que lee el lector. Cada
// renglón del documento es una línea del texto, y cada letra sabe en qué
// posición del documento está, para dibujar las cápsulas en su sitio. También
// parte la nota por proyecto sin tocar lo escrito.
import { documentoATexto } from '../bitacora-richtext.js';

const LISTAS = new Set(['bulletList', 'orderedList', 'taskList']);
const RENGLONES = new Set(['paragraph', 'heading']);
const tamano = (nodo) => {
  if (nodo.type === 'text') return nodo.text?.length ?? 0;
  if (nodo.type === 'hardBreak' || nodo.type === 'referencia' || nodo.type === 'horizontalRule') return 1;
  return 2 + (nodo.content ?? []).reduce((suma, hijo) => suma + tamano(hijo), 0);
};
// Una fecha puesta desde el menú se lee como la fecha exacta; una persona o una
// actividad, por su nombre.
const comoSeLee = ({ clase, valor, etiqueta } = {}) => {
  const iso = clase === 'fecha' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor ?? '').trim());
  return iso ? `${Number(iso[3])}/${Number(iso[2])}/${iso[1]}` : String(etiqueta ?? '');
};

// { texto, lineas }: cada línea es un renglón, `i` donde empieza en el texto,
// `partes` sus pedazos ({ i, l, pos, tam, fija }) y `via` cómo llegar a ella.
// Lo que ya tiene su casilla marcada no se lee: pasó y no cambia el plan.
export function leerDocumento(doc) {
  const lineas = [];
  let texto = '';
  const renglon = (nodo, pos, via, { vineta = false, hecha = false } = {}) => {
    let linea = null;
    let segmento = 0;
    const abrir = (donde) => {
      if (lineas.length) texto += '\n';
      linea = { i: texto.length, l: 0, pos: donde, partes: [], via, segmento, vineta, hecha };
      if (vineta) texto += '- ';
      lineas.push(linea);
    };
    let donde = pos + 1;
    abrir(donde);
    for (const hijo of nodo.content ?? []) {
      const tam = tamano(hijo);
      if (hijo.type === 'hardBreak') {
        linea.l = texto.length - linea.i;
        segmento += 1;
        abrir(donde + tam);
      } else {
        const fija = hijo.type === 'referencia';
        const dicho = fija ? comoSeLee(hijo.attrs) : String(hijo.text ?? '').replace(/\u00a0/g, ' ');
        const visto = hecha ? ' '.repeat(dicho.length) : dicho;
        linea.partes.push({ i: texto.length, l: dicho.length, pos: donde, tam, fija });
        texto += visto;
      }
      donde += tam;
    }
    linea.l = texto.length - linea.i;
  };
  const recorrer = (nodos, desde, via, datos) => {
    let pos = desde;
    (nodos ?? []).forEach((nodo, n) => {
      if (RENGLONES.has(nodo.type)) renglon(nodo, pos, [...via, n], datos);
      else if (nodo.content) {
        recorrer(nodo.content, pos + 1, [...via, n], {
          vineta: LISTAS.has(nodo.type) || datos?.vineta,
          hecha: Boolean(nodo.type === 'taskItem' ? nodo.attrs?.checked : datos?.hecha),
        });
      }
      pos += tamano(nodo);
    });
  };
  recorrer(doc?.content, 0, [], {});
  return { texto, lineas };
}

// De una letra del texto a su posición en el documento. `fin`: el borde derecho.
export function aPosicion(lectura, i, fin = false) {
  let elegida = lectura.lineas[0];
  for (const linea of lectura.lineas) if (linea.i <= i) elegida = linea;
  if (!elegida) return 1;
  let pos = elegida.pos;
  for (const parte of elegida.partes) {
    if (fin ? i > parte.i : i >= parte.i) {
      const dentro = Math.min(parte.l, i - parte.i);
      // Una pieza es indivisible: o antes o después.
      pos = parte.fija ? parte.pos + (dentro >= (fin ? 1 : parte.l) ? 1 : 0) : parte.pos + dentro;
    }
  }
  return pos;
}

// De una posición del documento a la letra del texto.
export function aTexto(lectura, pos) {
  let elegida = lectura.lineas[0];
  for (const linea of lectura.lineas) if (linea.pos <= pos) elegida = linea;
  if (!elegida) return 0;
  let i = elegida.i + (elegida.vineta ? 2 : 0);
  for (const parte of elegida.partes) {
    if (pos >= parte.pos) i = parte.fija ? parte.i + (pos > parte.pos ? parte.l : 0) : parte.i + Math.min(parte.l, pos - parte.pos);
  }
  return i;
}

// El texto guardado con solo las líneas que `incluye(numero)` acepta: conserva
// viñetas, casillas y negritas de cada una.
export function textoDeLineas(doc, lectura, incluye) {
  const porRenglon = new Map();
  lectura.lineas.forEach((linea, n) => {
    const clave = linea.via.join('.');
    if (!porRenglon.has(clave)) porRenglon.set(clave, []);
    porRenglon.get(clave).push(incluye(n));
  });
  const podar = (nodos, via) => (nodos ?? []).flatMap((nodo, n) => {
    const aqui = [...via, n];
    if (RENGLONES.has(nodo.type)) {
      const segmentos = porRenglon.get(aqui.join('.')) ?? [];
      if (!segmentos.some(Boolean)) return [];
      if (segmentos.every(Boolean)) return [nodo];
      let k = 0;
      const quedan = [[]];
      for (const hijo of nodo.content ?? []) {
        if (hijo.type === 'hardBreak') { k += 1; quedan.push([]); } else if (segmentos[k]) quedan[k].push(hijo);
      }
      const vivos = quedan.filter((_, i) => segmentos[i]);
      return [{ ...nodo, content: vivos.flatMap((s, i) => (i ? [{ type: 'hardBreak' }, ...s] : s)) }];
    }
    if (!nodo.content) return [nodo];
    const content = podar(nodo.content, aqui);
    return content.length ? [{ ...nodo, content }] : [];
  });
  const content = podar(doc?.content, []);
  // Un separador que quedó en el borde ya no separa nada.
  while (content[0]?.type === 'horizontalRule') content.shift();
  while (content.at(-1)?.type === 'horizontalRule') content.pop();
  return documentoATexto({ type: 'doc', content });
}

// Lo que se eligió de una lista: una persona, un proyecto o una actividad.
export const fijasDe = (lectura) => lectura.lineas.flatMap((l) => l.partes.filter((p) => p.fija));
