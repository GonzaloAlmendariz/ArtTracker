// Puente entre el texto ligero que ArtTracker persiste y el documento que manipula
// el editor visual. El formato guardado no cambia: aquí solo se traduce en
// ambos sentidos, y lo que se exige del viaje es estabilidad — volver a editar
// una nota y guardarla sin tocarla no puede alterar ni un carácter.
//
// El vocabulario es exactamente el que entiende `bloquesBitacora`: títulos de
// tres niveles, negrita, resaltado, viñetas, listas numeradas, compromisos,
// cita y separador. Nada más viaja, así que nada más se ofrece al escribir.
import { bloquesBitacora, fragmentosInline, referenciaComoTexto } from './bitacora-format.js';

const MARCA_POR_FRAGMENTO = { negrita: 'bold', resaltado: 'highlight' };
const DELIMITADOR = { bold: '**', highlight: '==' };
// Negrita y resaltado no se combinan: `**==dato==**` no es anidamiento para el
// parser, sería un `==` literal dentro de la negrita. Al serializar gana la
// negrita, y el editor impide llegar a ese estado en primer lugar.
const PRECEDENCIA = ['bold', 'highlight'];

const parrafo = (contenido) => (
  contenido.length ? { type: 'paragraph', content: contenido } : { type: 'paragraph' }
);

export function documentoVacio() {
  return { type: 'doc', content: [{ type: 'paragraph' }] };
}

// Un fragmento con saltos de línea se parte en varios nodos con `hardBreak` en
// medio: el formato ligero admite varias líneas en un párrafo, pero la marca
// tiene que cerrarse y reabrirse en cada salto porque `**a\nb**` no es negrita.
function inlineANodos(texto = '') {
  const nodos = [];
  for (const fragmento of fragmentosInline(String(texto))) {
    // Una referencia es una pieza indivisible: no admite marcas ni se parte en
    // saltos de línea, así que entra como nodo y no como texto con formato.
    if (fragmento.tipo === 'referencia') {
      nodos.push({
        type: 'referencia',
        attrs: { clase: fragmento.clase, valor: fragmento.valor, etiqueta: fragmento.texto },
      });
      continue;
    }
    const marca = MARCA_POR_FRAGMENTO[fragmento.tipo];
    const lineas = String(fragmento.texto).split('\n');
    lineas.forEach((linea, indice) => {
      if (indice > 0) nodos.push({ type: 'hardBreak' });
      if (!linea) return;
      nodos.push(marca
        ? { type: 'text', text: linea, marks: [{ type: marca }] }
        : { type: 'text', text: linea });
    });
  }
  return nodos;
}

const itemDeLista = (texto) => ({ type: 'listItem', content: [parrafo(inlineANodos(texto))] });

function bloqueANodo(bloque) {
  switch (bloque.tipo) {
    case 'titulo':
      return { type: 'heading', attrs: { level: bloque.nivel }, content: inlineANodos(bloque.texto) };
    case 'separador':
      return { type: 'horizontalRule' };
    case 'cita':
      return { type: 'blockquote', content: [parrafo(inlineANodos(bloque.texto))] };
    case 'lista':
      return { type: 'bulletList', content: bloque.items.map(itemDeLista) };
    case 'lista-ordenada':
      return { type: 'orderedList', attrs: { start: bloque.desde ?? 1 }, content: bloque.items.map(itemDeLista) };
    case 'tareas':
      return {
        type: 'taskList',
        content: bloque.items.map((item) => ({
          type: 'taskItem',
          attrs: { checked: item.completada },
          content: [parrafo(inlineANodos(item.texto))],
        })),
      };
    default:
      return parrafo(inlineANodos(bloque.texto));
  }
}

export function textoADocumento(texto = '') {
  const bloques = bloquesBitacora(texto);
  if (!bloques.length) return documentoVacio();
  return { type: 'doc', content: bloques.map(bloqueANodo) };
}

function nodosAInline(contenido = []) {
  return contenido.map((nodo) => {
    if (nodo?.type === 'hardBreak') return '\n';
    if (nodo?.type === 'referencia') {
      const { clase, valor, etiqueta } = nodo.attrs ?? {};
      // Una referencia sin valor perdió su ancla y ya no vale como pieza: se
      // conserva la etiqueta como texto en vez de guardar un token roto.
      return clase && valor ? referenciaComoTexto(clase, valor, etiqueta) : String(etiqueta ?? '');
    }
    if (nodo?.type !== 'text' || !nodo.text) return '';
    const marcas = new Set((nodo.marks ?? []).map((marca) => marca?.type));
    const elegida = PRECEDENCIA.find((nombre) => marcas.has(nombre));
    // Una marca alrededor de puro espacio dejaría `** **`, que el parser lee
    // como negrita de un espacio: no aporta nada y ensucia el texto guardado.
    if (!elegida || !nodo.text.trim()) return nodo.text;
    const delimitador = DELIMITADOR[elegida];
    return `${delimitador}${nodo.text}${delimitador}`;
  }).join('');
}

// Títulos y elementos de lista ocupan exactamente una línea en el formato: un
// salto ahí rompería el bloque en dos al releerlo, así que se aplana.
const enUnaLinea = (texto) => texto.replace(/\s*\n\s*/g, ' ').trimEnd();

const contenidoDeItem = (nodo) => enUnaLinea(
  (nodo?.content ?? []).map((hijo) => nodosAInline(hijo?.content ?? [])).join(' '),
);

function nodoABloque(nodo) {
  switch (nodo?.type) {
    case 'heading': {
      const nivel = Math.min(3, Math.max(1, Number(nodo.attrs?.level) || 2));
      return `${'#'.repeat(nivel)} ${enUnaLinea(nodosAInline(nodo.content))}`;
    }
    case 'horizontalRule':
      return '---';
    case 'blockquote':
      // Los párrafos internos se pegan sin línea en blanco: una línea vacía
      // cortaría la cita en dos al releerla.
      return (nodo.content ?? [])
        .map((hijo) => nodosAInline(hijo?.content ?? []))
        .join('\n')
        .split('\n')
        .map((linea) => `> ${linea}`.trimEnd())
        .join('\n');
    // Una viñeta vacía (el Enter que quedó al final de la lista) no es
    // contenido: guardada como «-» se releía como un guion suelto.
    case 'bulletList':
      return (nodo.content ?? []).map(contenidoDeItem).filter(Boolean)
        .map((texto) => `- ${texto}`).join('\n');
    case 'orderedList':
      return (nodo.content ?? []).map(contenidoDeItem).filter(Boolean)
        .map((texto, posicion) => `${(nodo.attrs?.start ?? 1) + posicion}. ${texto}`)
        .join('\n');
    case 'taskList':
      return (nodo.content ?? [])
        .map((item) => `- [${item?.attrs?.checked ? 'x' : ' '}] ${contenidoDeItem(item)}`.trimEnd())
        .join('\n');
    case 'paragraph':
      return nodosAInline(nodo.content);
    default:
      // Un nodo que no pertenece al vocabulario no debería existir, pero si
      // llega pegado desde fuera se conserva su texto antes que perderlo.
      return typeof nodo?.text === 'string' ? nodo.text : nodosAInline(nodo?.content ?? []);
  }
}

export function documentoATexto(documento) {
  const bloques = (documento?.content ?? [])
    .map((nodo) => nodoABloque(nodo))
    .map((texto) => texto.replace(/[ \t]+$/gm, ''))
    // Un párrafo vacío es separación visual mientras se escribe, no contenido:
    // el formato ya separa los bloques con una línea en blanco.
    .filter((texto) => texto.trim());
  return bloques.join('\n\n');
}
