// Referencias dentro del texto: escribir «@» y elegir a alguien del equipo
// (las fechas van con «$» y el plan con «#», ver EditorRico). Lo insertado no es una palabra, es una pieza —un nodo atómico— que
// se guarda con su ancla estable (`persona:r-3`, `fecha:2026-08-20`) y por eso
// puede alimentar después al calendario, a la carga y al seguimiento.
import { Extension, Node, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import Suggestion from '@tiptap/suggestion';
import { leerCierre, PLACEHOLDER_COMPROMISO } from '../lib/bitacora-format.js';
import { fechaEscritaEnTexto } from '../lib/compromisos.js';
import { hoyISO } from '../lib/domain.js';

// El texto de la casilla de ejemplo de la plantilla («Próximo paso, …»).
const TEXTO_DE_EJEMPLO = PLACEHOLDER_COMPROMISO.replace(/^- \[ \] /, '');
const esCasillaDeEjemplo = (nodo) => nodo.type.name === 'taskItem'
  && nodo.childCount === 1 && nodo.textContent === TEXTO_DE_EJEMPLO;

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

// Otras teclas que abren el mismo menú: «/» (acciones, tipo de línea y
// cierres), «$» (fechas) y «#» (algo del plan). Escriben lo mismo que se
// escribiría a mano, así que lo guardado no cambia y el resto de la app lo lee
// igual.
export const TeclaDeMenu = Extension.create({
  name: 'teclaDeMenu',
  priority: 1100,
  addOptions() {
    return {
      char: '/',
      nombre: 'tecla',
      soloInicioDeLinea: false,
      // «$» y «#» buscan cosas con espacios («fin de mes», «Trabajo de campo»).
      permitirEspacios: false,
      buscar: () => [],
      elegir: () => {},
      render: () => ({}),
    };
  },
  addProseMirrorPlugins() {
    const { char, nombre, soloInicioDeLinea, permitirEspacios, buscar, elegir, render } = this.options;
    return [Suggestion({
      editor: this.editor,
      char,
      pluginKey: new PluginKey(`tecla-${nombre}`),
      startOfLine: soloInicioDeLinea,
      allowSpaces: permitirEspacios,
      items: ({ query }) => buscar(query),
      command: elegir,
      render,
    })];
  },
});

// Huecos de un Pendiente: si a una casilla abierta le falta quién o cuándo, se
// ve un hueco punteado al final de la línea («responsable», «plazo»). Es solo
// una decoración: no se guarda ni cambia el texto. Un clic en el hueco abre el
// «@» ahí mismo; con teclado basta escribir «@». Desaparece en cuanto la línea
// tiene su pieza, o si la casilla se marcó o se anotó un cierre que la cumple.
const CLAVE_HUECOS = new PluginKey('huecosDePendiente');

function huecosDelDocumento(doc) {
  const decoraciones = [];
  doc.descendants((nodo, posicion) => {
    if (nodo.type.name !== 'taskItem') return true;
    if (nodo.attrs.checked) return false;
    // La casilla de ejemplo ya dice qué falta; los huecos la repetirían.
    if (esCasillaDeEjemplo(nodo)) return false;
    let conDueno = false;
    let conCuando = false;
    let cumplido = false;
    let escrito = '';
    nodo.descendants((hijo) => {
      if (hijo.isText) escrito += hijo.text;
      if (hijo.type.name !== 'referencia') return true;
      const { clase, valor } = hijo.attrs;
      if (clase === 'persona' || clase === 'responsable') conDueno = true;
      if (clase === 'fecha' || clase === 'plazo') conCuando = true;
      if (clase === 'estado' && leerCierre(valor)?.cierra) cumplido = true;
      return false;
    });
    // Una fecha escrita a mano («30 set», «el viernes») también dice cuándo:
    // la app la lee como la fecha del compromiso.
    if (!conCuando && fechaEscritaEnTexto(escrito, hoyISO())) conCuando = true;
    if (cumplido || (conDueno && conCuando)) return false;
    // Final del contenido del primer párrafo de la casilla.
    const parrafo = nodo.firstChild;
    if (!parrafo) return false;
    const fin = posicion + 1 + parrafo.nodeSize - 1;
    const faltan = [!conDueno && 'responsable', !conCuando && 'plazo'].filter(Boolean);
    decoraciones.push(Decoration.widget(fin, (vista) => {
      const grupo = document.createElement('span');
      grupo.className = 'editor-huecos';
      grupo.contentEditable = 'false';
      grupo.setAttribute('aria-hidden', 'true');
      for (const rol of faltan) {
        const hueco = document.createElement('span');
        hueco.className = `editor-hueco editor-hueco--${rol}`;
        hueco.textContent = rol;
        const tecla = rol === 'responsable' ? '@' : '$';
        hueco.title = rol === 'responsable' ? 'Falta quién: escribe @ y elige una persona, Equipo o Sin asignar' : 'Falta cuándo: escribe $ y elige una fecha o un plazo';
        hueco.addEventListener('mousedown', (evento) => {
          evento.preventDefault();
          const { state } = vista;
          const posicionActual = Math.min(fin, state.doc.content.size);
          const antes = state.doc.textBetween(Math.max(posicionActual - 1, 0), posicionActual, '\n', ' ');
          const texto = antes && antes !== ' ' ? ` ${tecla}` : tecla;
          vista.dispatch(state.tr.insertText(texto, posicionActual));
          vista.focus();
        });
        grupo.append(hueco);
      }
      return grupo;
    }, { side: 1, key: `huecos-${posicion}-${faltan.join('-')}`, ignoreSelection: true }));
    return false;
  });
  return DecorationSet.create(doc, decoraciones);
}

export const HuecosDePendiente = Extension.create({
  name: 'huecosDePendiente',
  addProseMirrorPlugins() {
    return [new Plugin({
      key: CLAVE_HUECOS,
      state: {
        init: (_, estado) => huecosDelDocumento(estado.doc),
        apply: (transaccion, previo) => (transaccion.docChanged ? huecosDelDocumento(transaccion.doc) : previo),
      },
      props: {
        decorations(estado) {
          return CLAVE_HUECOS.getState(estado);
        },
      },
    })];
  },
});

// La casilla de ejemplo es un campo de plantilla, no texto: al entrar en ella
// queda seleccionada entera y lo que se escribe la reemplaza. Antes, un clic y
// unas palabras dejaban «Decisión: …Próximo paso, responsable y fecha», y eso
// se guardaba. Al guardar, la que nadie tocó se retira (sinCompromisoDeRelleno).
export const CasillaDeEjemplo = Extension.create({
  name: 'casillaDeEjemplo',
  addProseMirrorPlugins() {
    return [new Plugin({
      appendTransaction(_, __, estado) {
        const { selection } = estado;
        if (!selection.empty) return null;
        const { $from } = selection;
        for (let nivel = $from.depth; nivel > 0; nivel -= 1) {
          const nodo = $from.node(nivel);
          if (nodo.type.name !== 'taskItem') continue;
          if (!esCasillaDeEjemplo(nodo)) return null;
          const inicio = $from.start(nivel + 1);
          const fin = inicio + TEXTO_DE_EJEMPLO.length;
          return estado.tr.setSelection(TextSelection.create(estado.doc, inicio, fin));
        }
        return null;
      },
    })];
  },
});
