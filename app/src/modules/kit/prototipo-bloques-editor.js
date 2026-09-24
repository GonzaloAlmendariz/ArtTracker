// Nodos y teclas del prototipo de bloques. Tres puertas de entrada, cada una
// con su tecla para que nunca compitan entre sí:
//   «/»  convierte la línea en un bloque con tipo (Estado, Pendiente…)
//   «@»  pone una persona, una fecha o un plazo; dentro de un Pendiente llena
//        el hueco que corresponde en vez de sumar una pieza suelta
//   «$»  anota el cierre en línea («Listo · 24 sep»), como ya hace a mano
import { Extension, Node, mergeAttributes } from '@tiptap/core';
import { PluginKey, TextSelection } from '@tiptap/pm/state';
import Suggestion from '@tiptap/suggestion';
import {
  ESTADOS_CIERRE, ROL_DE_CLASE, TIPO_POR_ID, TIPOS_BLOQUE, estaCerrado, huecoVacio,
} from './prototipo-bloques-modelo.js';

const atributo = (nombre, porDefecto = '') => ({
  default: porDefecto,
  parseHTML: (elemento) => elemento.getAttribute(`data-${nombre}`) ?? porDefecto,
  renderHTML: (atributos) => ({ [`data-${nombre}`]: atributos[nombre] }),
});

// Bloque con tipo: un párrafo que sabe qué es. La etiqueta se pinta por CSS
// desde `data-etiqueta`, así no ocupa texto ni se puede borrar a medias.
export const Bloque = Node.create({
  name: 'bloque',
  group: 'block',
  content: 'inline*',
  defining: true,
  addAttributes() {
    return { tipo: atributo('tipo', 'estado') };
  },
  parseHTML() {
    return [{ tag: 'div[data-tipo]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, {
      class: `pb-bloque pb-bloque--${node.attrs.tipo} ${estaCerrado(node.toJSON().content) ? 'is-cerrado' : ''}`.trim(),
      'data-etiqueta': TIPO_POR_ID[node.attrs.tipo]?.etiqueta ?? 'Nota',
    }), 0];
  },
  addKeyboardShortcuts() {
    const enBloque = () => this.editor.state.selection.$from.parent.type.name === 'bloque';
    return {
      // Enter dentro de un Pendiente abre el siguiente Pendiente (como una
      // lista de casillas); en uno vacío, sale a texto normal.
      Enter: () => {
        const { state } = this.editor;
        const { $from } = state.selection;
        const bloque = $from.parent;
        if (bloque.type.name !== 'bloque') return false;
        const texto = bloque.textContent.trim();
        const posFin = $from.after();
        if (!texto) {
          return this.editor.chain().command(({ tr }) => {
            const inicio = $from.before();
            tr.replaceWith(inicio, posFin, state.schema.nodes.paragraph.create());
            tr.setSelection(TextSelection.create(tr.doc, inicio + 1));
            return true;
          }).run();
        }
        const tipo = bloque.attrs.tipo === 'pendiente' ? 'pendiente' : null;
        return this.editor.chain().command(({ tr }) => {
          const nuevo = tipo
            ? state.schema.nodeFromJSON({ type: 'bloque', attrs: { tipo }, content: [huecoVacio('responsable'), huecoVacio('plazo')] })
            : state.schema.nodes.paragraph.create();
          tr.insert(posFin, nuevo);
          tr.setSelection(TextSelection.create(tr.doc, posFin + 1));
          return true;
        }).run();
      },
      // Backspace al inicio de un bloque le quita el tipo, no borra el texto.
      Backspace: () => {
        const { selection } = this.editor.state;
        if (!enBloque() || !selection.empty || selection.$from.parentOffset !== 0) return false;
        return this.editor.chain().setNode('paragraph').command(({ tr }) => {
          const { $from } = tr.selection;
          $from.parent.forEach((hijo, desplazamiento) => {
            if (hijo.type.name === 'hueco' && !hijo.attrs.valor) {
              const pos = $from.start() + desplazamiento;
              tr.delete(tr.mapping.map(pos), tr.mapping.map(pos + hijo.nodeSize));
            }
          });
          return true;
        }).run();
      },
    };
  },
});

// Hueco: lo que el Pendiente espera (responsable, plazo). Vacío se ve
// punteado; al hacer clic abre el «@» justo ahí.
export const Hueco = Node.create({
  name: 'hueco',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return { rol: atributo('rol', 'responsable'), clase: atributo('clase'), valor: atributo('valor'), etiqueta: atributo('etiqueta') };
  },
  parseHTML() {
    return [{ tag: 'span[data-rol]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const lleno = Boolean(node.attrs.valor);
    return ['span', mergeAttributes(HTMLAttributes, {
      class: `pb-hueco pb-hueco--${node.attrs.rol} ${lleno ? 'is-lleno' : 'is-vacio'} pb-ref--${node.attrs.clase || 'nada'}`,
    }), lleno ? `${node.attrs.clase === 'persona' ? '@' : ''}${node.attrs.etiqueta}` : node.attrs.rol];
  },
  renderText({ node }) {
    return node.attrs.etiqueta;
  },
});

// Pieza suelta dentro del texto: persona, fecha, plazo, responsable o cierre.
export const Pieza = Node.create({
  name: 'referencia',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return { clase: atributo('clase', 'persona'), valor: atributo('valor'), etiqueta: atributo('etiqueta') };
  },
  parseHTML() {
    return [{ tag: 'span[data-clase]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const { clase, valor, etiqueta } = node.attrs;
    const cierre = clase === 'estado' ? ESTADOS_CIERRE.find((estado) => valor.startsWith(estado.valor)) : null;
    return ['span', mergeAttributes(HTMLAttributes, {
      class: `bitacora-ref pb-ref--${clase} ${cierre ? `pb-cierre--${cierre.valor}` : ''}`.trim(),
    }), `${clase === 'persona' ? '@' : ''}${etiqueta}`];
  },
  renderText({ node }) {
    return node.attrs.etiqueta;
  },
});

// El «@» dentro de un Pendiente llena el primer hueco vacío que corresponde.
function insertarReferencia({ editor, range, props }) {
  const { state } = editor;
  const $pos = state.doc.resolve(range.from);
  const bloque = $pos.parent;
  const rol = ROL_DE_CLASE[props.clase];
  let huecoPos = null;
  if (bloque.type.name === 'bloque' && bloque.attrs.tipo === 'pendiente' && rol) {
    bloque.forEach((hijo, desplazamiento) => {
      if (huecoPos === null && hijo.type.name === 'hueco' && hijo.attrs.rol === rol && !hijo.attrs.valor) {
        huecoPos = $pos.start() + desplazamiento;
      }
    });
  }
  const attrs = { clase: props.clase, valor: props.valor, etiqueta: props.etiqueta };
  editor.chain().focus().command(({ tr }) => {
    if (huecoPos !== null) {
      tr.delete(range.from, range.to);
      tr.setNodeMarkup(tr.mapping.map(huecoPos), undefined, { rol, ...attrs });
      return true;
    }
    tr.replaceWith(range.from, range.to, [
      state.schema.nodes.referencia.create(attrs),
      state.schema.text(' '),
    ]);
    return true;
  }).run();
}

function convertirEnBloque({ editor, range, props }) {
  editor.chain().focus().deleteRange(range).command(({ tr, state }) => {
    const { $from } = tr.selection;
    const inicio = $from.before();
    const fin = $from.after();
    const actual = $from.parent;
    const contenido = [];
    actual.forEach((hijo) => { if (hijo.type.name !== 'hueco') contenido.push(hijo); });
    if (props.tipo === 'parrafo') {
      tr.replaceWith(inicio, fin, state.schema.nodes.paragraph.create(null, contenido));
      tr.setSelection(TextSelection.create(tr.doc, Math.min(tr.doc.content.size, inicio + 1 + $from.parentOffset)));
      return true;
    }
    const huecos = props.tipo === 'pendiente'
      ? [state.schema.nodeFromJSON(huecoVacio('responsable')), state.schema.nodeFromJSON(huecoVacio('plazo'))]
      : [];
    const textoAntes = contenido.reduce((suma, hijo) => suma + hijo.nodeSize, 0);
    const conEspacio = huecos.length && textoAntes ? [...contenido, state.schema.text(' '), ...huecos] : [...contenido, ...huecos];
    tr.replaceWith(inicio, fin, state.schema.nodes.bloque.create({ tipo: props.tipo }, conEspacio));
    tr.setSelection(TextSelection.create(tr.doc, inicio + 1 + textoAntes));
    return true;
  }).run();
}

function insertarCierre({ editor, range, props }) {
  editor.chain().focus().command(({ tr, state }) => {
    tr.replaceWith(range.from, range.to, [
      state.schema.nodes.referencia.create({ clase: 'estado', valor: props.valor, etiqueta: props.etiqueta }),
      state.schema.text(' '),
    ]);
    return true;
  }).run();
}

// Un solo menú para las tres teclas: cada sugerencia le pasa sus opciones y su
// comando. `puente` es el ciclo de vida que la capa React traduce a estado.
export function extensionesDeTeclas({ buscarReferencias, buscarBloques, buscarCierres, puente }) {
  const sugerencia = (nombre, char, items, command, extra = {}) => Extension.create({
    name: `tecla-${nombre}`,
    priority: 1100,
    addProseMirrorPlugins() {
      return [Suggestion({
        editor: this.editor,
        char,
        pluginKey: new PluginKey(`tecla-${nombre}`),
        allowSpaces: true,
        items: ({ query }) => items(query),
        command,
        render: puente,
        ...extra,
      })];
    },
  });
  return [
    sugerencia('bloque', '/', buscarBloques, convertirEnBloque),
    sugerencia('referencia', '@', buscarReferencias, insertarReferencia, { allowedPrefixes: null }),
    sugerencia('cierre', '$', buscarCierres, insertarCierre),
  ];
}

export { TIPOS_BLOQUE };
