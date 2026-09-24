// Referencias dentro del texto: escribir «@» y elegir a alguien del equipo o
// una fecha. Lo insertado no es una palabra, es una pieza —un nodo atómico— que
// se guarda con su ancla estable (`persona:r-3`, `fecha:2026-08-20`) y por eso
// puede alimentar después al calendario, a la carga y al seguimiento.
import { Extension, Node, mergeAttributes } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import Suggestion from '@tiptap/suggestion';

// Un atributo que viaja en el DOM como `data-*`: así copiar y pegar dentro del
// editor conserva el ancla en vez de degradar la pieza a texto suelto.
const atributo = (nombre, porDefecto = '') => ({
  default: porDefecto,
  parseHTML: (elemento) => elemento.getAttribute(`data-${nombre}`) ?? porDefecto,
  renderHTML: (atributos) => ({ [`data-${nombre}`]: atributos[nombre] }),
});

export const CLAVE_SUGERENCIA = new PluginKey('sugerenciaReferencia');

export const Referencia = Node.create({
  name: 'referencia',
  group: 'inline',
  inline: true,
  // Por encima de todo lo demás: con el menú abierto, Enter elige la sugerencia
  // y Escape lo cierra, en vez de crear un párrafo o soltar el foco del campo.
  priority: 1100,
  // Atómico: se selecciona y se borra entero. Editar por dentro dejaría una
  // etiqueta que ya no corresponde a su ancla.
  atom: true,
  selectable: true,

  addOptions() {
    return {
      // `(consulta) => [{ clase, valor, etiqueta, detalle, grupo }]`
      buscar: () => [],
      // Ciclo de vida del menú; lo provee la capa de React.
      render: () => ({}),
    };
  },

  addAttributes() {
    return { clase: atributo('clase', 'persona'), valor: atributo('valor'), etiqueta: atributo('etiqueta') };
  },

  parseHTML() {
    return [{ tag: 'span[data-referencia]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { clase, etiqueta } = node.attrs;
    return ['span', mergeAttributes(HTMLAttributes, {
      'data-referencia': clase,
      class: `bitacora-ref bitacora-ref--${clase}`,
    }), `${clase === 'persona' ? '@' : ''}${etiqueta}`];
  },

  // Lo que se copia al portapapeles como texto: la etiqueta, nunca el token.
  renderText({ node }) {
    return node.attrs.etiqueta;
  },

  addProseMirrorPlugins() {
    return [Suggestion({
      editor: this.editor,
      char: '@',
      pluginKey: CLAVE_SUGERENCIA,
      // «fin de mes» y «en 3 días» llevan espacios: sin esto el menú se cerraría
      // en el primer espacio y esas fechas serían inalcanzables.
      allowSpaces: true,
      items: ({ query }) => this.options.buscar(query),
      command: ({ editor, range, props }) => {
        editor.chain().focus().insertContentAt(range, [
          {
            type: 'referencia',
            attrs: { clase: props.clase, valor: props.valor, etiqueta: props.etiqueta },
          },
          // Un espacio detrás: sin él el cursor queda pegado a la pieza y lo
          // siguiente que se escriba parece parte de ella.
          { type: 'text', text: ' ' },
        ]).run();
      },
      render: this.options.render,
    })];
  },
});

// Otras teclas que abren el mismo menú: «/» al inicio de una línea para darle
// tipo (Estado, Enviado, Pendiente…) y «$» para anotar un cierre («Listo ·
// 24 set»). No crean nodos nuevos: escriben lo mismo que se escribiría a mano,
// así que lo guardado no cambia y el resto de la app lo lee igual.
export const TeclaDeMenu = Extension.create({
  name: 'teclaDeMenu',
  priority: 1100,
  addOptions() {
    return {
      char: '/',
      nombre: 'tecla',
      soloInicioDeLinea: false,
      buscar: () => [],
      elegir: () => {},
      render: () => ({}),
    };
  },
  addProseMirrorPlugins() {
    const { char, nombre, soloInicioDeLinea, buscar, elegir, render } = this.options;
    return [Suggestion({
      editor: this.editor,
      char,
      pluginKey: new PluginKey(`tecla-${nombre}`),
      startOfLine: soloInicioDeLinea,
      allowSpaces: false,
      items: ({ query }) => buscar(query),
      command: elegir,
      render,
    })];
  },
});
