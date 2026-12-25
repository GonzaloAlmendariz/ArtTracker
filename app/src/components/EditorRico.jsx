// Superficie de redacción de ArtTracker. Lo que se ve mientras se escribe es lo que
// queda guardado: negrita en negrita, viñetas como viñetas, compromisos con su
// casilla. Nadie tiene que teclear `**` ni `- [ ]` para obtenerlos.
//
// Debajo sigue viviendo el mismo texto ligero de siempre — `bitacora-richtext.js`
// traduce en ambos sentidos —, así que la bitácora, las actas y el visor web
// leen exactamente lo que leían antes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Extension } from '@tiptap/core';
import { Slice } from '@tiptap/pm/model';
import { Plugin, PluginKey, Selection } from '@tiptap/pm/state';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { celdasALineas, esTablaPegada } from '../lib/pegar-tabla.js';
import {
  ACCIONES_POR_DEFECTO, CIERRES_DE_LA_APP, CIERRES_EN_LINEA, accionesDeNota, PLAZOS_SIN_DIA, RESPONSABLES_COLECTIVOS, SECCIONES_DE_NOTA, seccionDeEncabezado, TIPOS_DE_LINEA,
} from '../lib/bitacora-format.js';
import { useToast } from '@astryxdesign/core/Toast';
import { AVISO_SIN_IMAGENES, avisoDeCorte, soloTraeImagenes } from '../lib/avisos.js';
import { documentoATexto, textoADocumento } from '../lib/bitacora-richtext.js';
import { sugerenciasDeFecha } from '../lib/fechas-naturales.js';
import { normalizar as normalizarPieza, piezaDeFecha, piezaPorNombre, restoDeEtiqueta } from '../lib/piezas-de-corrido.js';
import { ESTADO_ENTREGABLE_LABEL, fmtCorto, hoyISO, ROL_LABEL } from '../lib/domain.js';
import { ESTADO_COMPROMISO_LABEL, estadoDeCompromiso } from '../lib/compromisos.js';
import { CasillaDeEjemplo, HuecosDePendiente, Referencia, TeclaDeMenu } from './editor-referencias.js';
import MenuReferencias from './MenuReferencias.jsx';
import VerbosDeAccion from './VerbosDeAccion.jsx';
import { useStoreOpcional } from '../lib/store.jsx';
import { actualizarAccionesNota } from '../lib/mutators.js';
import {
  IconCita, IconDeshacer, IconLimpiarFormato, IconLista, IconListaOrdenada, IconListaTareas,
  IconNegrita, IconRehacer, IconResaltar, IconSeparador, IconSubtitulo, IconTitulo,
  IconTeclaBarra, IconTeclaFecha, IconTeclaPersona, IconTeclaPlan,
} from '../lib/icons.js';

// Primer control enfocable que sigue al editor dentro de su diálogo (o del
// documento), saltando lo que vive dentro del propio editor.
const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
function siguienteEnfocable(dom) {
  const ambito = dom.closest('dialog, [role="dialog"], form') ?? document.body;
  const lista = [...ambito.querySelectorAll(ENFOCABLES)]
    .filter((el) => !dom.contains(el) && el.getClientRects().length > 0);
  return lista.find((el) => dom.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) ?? null;
}

// El límite es del texto guardado, no del documento en pantalla: los marcadores
// (`- `, `**`) también ocupan. Se mide sobre la transacción antes de aplicarla.
// Lo pegado entra hasta donde cabe y se avisa cuánto quedó fuera: rechazarlo
// entero parecía que pegar no funcionaba (25 dic 2026).
const claveLimite = new PluginKey('limiteDeTexto');
const largoDe = (doc) => documentoATexto(doc.toJSON()).length;
const esPegado = (transaccion) => ['paste', 'drop'].includes(transaccion.getMeta('uiEvent'));

// Dónde termina lo que puso la transacción, y dónde empieza.
function tramoPuesto(transacciones) {
  let desde = Infinity;
  let hasta = -1;
  for (const transaccion of transacciones) {
    transaccion.mapping.maps.forEach((mapa) => {
      if (hasta >= 0) { desde = mapa.map(desde, -1); hasta = mapa.map(hasta, 1); }
      mapa.forEach((_a, _b, inicio, fin) => { desde = Math.min(desde, inicio); hasta = Math.max(hasta, fin); });
    });
  }
  return hasta > desde ? { desde, hasta } : null;
}

const LimiteDeTexto = Extension.create({
  name: 'limiteDeTexto',
  addOptions() {
    return { limite: 3000, alCortar: null };
  },
  addProseMirrorPlugins() {
    const { limite, alCortar } = this.options;
    return [new Plugin({
      key: claveLimite,
      state: { init: () => 0, apply: (transaccion) => transaccion.getMeta(claveLimite) ?? 0 },
      filterTransaction(transaccion, estado) {
        if (!transaccion.docChanged || esPegado(transaccion)) return true;
        // Borrar siempre se permite: una nota heredada que ya exceda el límite
        // quedaría congelada y sin manera de recortarla.
        if (transaccion.doc.content.size <= estado.doc.content.size) return true;
        return largoDe(transaccion.doc) <= limite;
      },
      appendTransaction(transacciones, _antes, estado) {
        if (!transacciones.some(esPegado)) return null;
        const largo = largoDe(estado.doc);
        const tramo = largo > limite ? tramoPuesto(transacciones) : null;
        if (!tramo) return null;
        const sinDesde = (corte) => estado.tr.delete(corte, tramo.hasta);
        let cabe = tramo.desde;
        let noCabe = tramo.hasta;
        while (noCabe - cabe > 1) {
          const medio = Math.floor((cabe + noCabe) / 2);
          if (largoDe(sinDesde(medio).doc) <= limite) cabe = medio; else noCabe = medio;
        }
        const recorte = sinDesde(cabe);
        return recorte.setMeta(claveLimite, largo - largoDe(recorte.doc));
      },
      view: () => ({
        update(vista, previo) {
          const fuera = claveLimite.getState(vista.state);
          if (fuera && vista.state !== previo) alCortar?.(fuera);
        },
      }),
    })];
  },
});

// Negrita y resaltado se excluyen: el formato guardado no admite una marca
// dentro de otra, y perder el resaltado al guardar en silencio sería peor que
// verlo cambiar aquí mismo.
const negrita = (editor) => editor.chain().focus().unsetHighlight().toggleBold().run();
const resaltar = (editor) => editor.chain().focus().unsetBold().toggleHighlight().run();

// Una línea que empieza con su tipo en negrita («Estado:», «Acuerdos:»…) es
// una sección de la nota. Borrar en el borde no la pega a la línea vecina:
// «Acuerdos:» terminaba dentro del texto de «Estado» y ya no se leía.
function empiezaConTipo(nodo) {
  const primero = nodo?.firstChild;
  return Boolean(primero?.isText
    && primero.marks.some((m) => m.type.name === 'bold')
    && /:\s*$/.test(primero.text));
}

function noPegarSecciones(editor, haciaAtras) {
  const { selection, doc } = editor.state;
  if (!selection.empty) return false;
  const { $from } = selection;
  if (!$from.parent.isTextblock) return false;
  const enBorde = haciaAtras ? $from.parentOffset === 0 : $from.parentOffset === $from.parent.content.size;
  if (!enBorde) return false;
  const vecina = Selection.findFrom(doc.resolve(haciaAtras ? $from.before() : $from.after()), haciaAtras ? -1 : 1, true);
  if (!vecina) return false;
  const seccion = haciaAtras ? $from.parent : vecina.$from.parent;
  const otra = haciaAtras ? vecina.$from.parent : $from.parent;
  // Una línea vacía sí se puede absorber: es la forma normal de quitarla.
  if (!empiezaConTipo(seccion) || otra.content.size === 0) return false;
  editor.view.dispatch(editor.state.tr.setSelection(vecina).scrollIntoView());
  return true;
}

// ¿La lista donde está el cursor es la de una sección («### Pendientes»)? Ahí
// Enter sí agrega otro ítem: para eso se abrió la sección.
function enSeccion(editor) {
  const { $from } = editor.state.selection;
  for (let nivel = $from.depth; nivel > 0; nivel -= 1) {
    const nodo = $from.node(nivel);
    if (nodo.type.name !== 'taskList' && nodo.type.name !== 'bulletList') continue;
    const indice = $from.index(nivel - 1);
    const previo = indice > 0 ? $from.node(nivel - 1).child(indice - 1) : null;
    return previo?.type.name === 'heading' && Boolean(seccionDeEncabezado(`### ${previo.textContent}`));
  }
  return false;
}

function lineaLimpia(editor, captura) {
  if (!captura || !editor.isActive('taskItem') || enSeccion(editor)) return false;
  const { selection } = editor.state;
  // Una casilla vacía ya sale de la lista con el Enter de siempre.
  if (!selection.empty || selection.$from.parent.content.size === 0) return false;
  // En pasos separados: encadenado tras splitListItem, liftListItem no hace
  // nada (igual que en `darTipoALinea`) y quedaba una casilla vacía.
  if (!editor.commands.splitListItem('taskItem')) return false;
  editor.chain().liftListItem('taskItem').scrollIntoView().run();
  return true;
}

// El Enter que sigue a una pieza puesta desde el menú. No se simula la tecla
// (`commands.enter`): volvería a pasar por el menú que se acaba de cerrar.
function bajarDeLinea(editor, captura) {
  if (lineaLimpia(editor, captura)) return;
  editor.chain().first(({ commands }) => [
    () => commands.splitListItem('taskItem'),
    () => commands.splitListItem('listItem'),
    () => commands.splitBlock(),
  ]).scrollIntoView().run();
}

const AtajosDeArtTracker = Extension.create({
  name: 'atajosDeArtTracker',
  // Por encima de Bold y Highlight: sus atajos nativos aplicarían la marca sin
  // retirar la contraria y romperían la exclusión.
  priority: 1000,
  addOptions() {
    return { captura: false };
  },
  addKeyboardShortcuts() {
    // El formato guardado no tiene listas anidadas. Dejar que Tab las cree
    // sería prometer una jerarquía que se pierde al guardar.
    // Solo cuando el foco está en el texto: con el foco en la casilla de un
    // compromiso, Tab debe seguir al próximo control y no quedar atrapado.
    const enLista = () => this.editor.view.hasFocus()
      && (this.editor.isActive('listItem') || this.editor.isActive('taskItem'));
    return {
      Tab: () => enLista(),
      'Shift-Tab': () => enLista(),
      // Con Tab neutralizado dentro de las listas, Escape es la salida de
      // teclado hacia el resto del formulario.
      Escape: () => {
        // El foco pasa al siguiente control, como haría Tab. Con solo blur()
        // quedaba en el body y quien usa teclado perdía su lugar en el diálogo.
        const dom = this.editor.view.dom;
        const siguiente = siguienteEnfocable(dom);
        this.editor.commands.blur();
        siguiente?.focus();
        return true;
      },
      Backspace: () => noPegarSecciones(this.editor, true),
      Delete: () => noPegarSecciones(this.editor, false),
      'Mod-b': () => negrita(this.editor),
      'Mod-Shift-h': () => resaltar(this.editor),
      // En la toma de notas en vivo cada línea es un tema: tras un Pendiente,
      // Enter abre una línea limpia y no otra casilla. Otra casilla se pide
      // con «/pendiente». Con el menú abierto, Enter elige (va antes).
      Enter: () => lineaLimpia(this.editor, this.options.captura),
    };
  },
  // Lo que se escribe tras «Estado:» es el contenido, no la etiqueta: sin
  // esto salía en negrita y pegado a los dos puntos. Si la persona activó la
  // negrita a propósito (⌘B), se respeta.
  addProseMirrorPlugins() {
    return [new Plugin({
      key: new PluginKey('textoTrasTipo'),
      props: {
        handleTextInput(view, desde, hasta, texto) {
          const { state } = view;
          if (desde !== hasta || state.storedMarks) return false;
          const $desde = state.doc.resolve(desde);
          const etiqueta = $desde.parent.firstChild;
          if (!empiezaConTipo($desde.parent) || $desde.parentOffset !== etiqueta.nodeSize) return false;
          const escrito = /\s$/.test(etiqueta.text) || /^\s/.test(texto) ? texto : ` ${texto}`;
          const tr = state.tr.insertText(escrito, desde)
            .removeMark(desde, desde + escrito.length, state.schema.marks.bold);
          view.dispatch(tr.scrollIntoView());
          return true;
        },
      },
    })];
  },
});

// Tras una pieza puesta al teclear espacio («@Diana» → «Diana Rivas»), quien
// siga escribiendo el nombre completo no lo duplica: lo que coincide con el
// resto de la etiqueta se absorbe. Si deja de coincidir, se devuelve lo
// absorbido y el texto queda tal como se tecleó.
const EscrituraDeCorrido = Extension.create({
  name: 'escrituraDeCorrido',
  // Una función y no el objeto: `configure` copia las opciones en profundidad
  // y el plugin quedaría leyendo una copia que nadie actualiza.
  addOptions() {
    return { resto: () => ({ current: null }) };
  },
  addProseMirrorPlugins() {
    const resto = this.options.resto();
    return [new Plugin({
      key: new PluginKey('escrituraDeCorrido'),
      props: {
        handleTextInput(view, desde, hasta, texto) {
          const actual = resto.current;
          if (!actual) return false;
          if (desde !== hasta || desde !== actual.posicion) {
            resto.current = null;
            return false;
          }
          if (actual.indice < actual.resto.length) {
            const tecleado = normalizarPieza(texto) || texto;
            if (actual.resto.startsWith(tecleado, actual.indice)) {
              actual.indice += tecleado.length;
              actual.absorbido += texto;
              return true;
            }
            resto.current = null;
            if (!actual.absorbido) return false;
            view.dispatch(view.state.tr.insertText(actual.absorbido + texto, desde).scrollIntoView());
            return true;
          }
          // Nombre completo: el espacio que sigue ya lo puso la pieza.
          resto.current = null;
          return texto === ' ';
        },
      },
    })];
  },
});

function construirAcciones(editor, compacto) {
  const grupos = [
    [
      { id: 'negrita', label: 'Negrita', atajo: '⌘B', Icon: IconNegrita, activo: 'bold', ejecutar: () => negrita(editor) },
      { id: 'resaltado', label: 'Resaltar', atajo: '⇧⌘H', Icon: IconResaltar, activo: 'highlight', ejecutar: () => resaltar(editor) },
    ],
    compacto ? [] : [
      { id: 'titulo', label: 'Título', Icon: IconTitulo, activo: ['heading', { level: 2 }], ejecutar: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
      { id: 'subtitulo', label: 'Subtítulo', Icon: IconSubtitulo, activo: ['heading', { level: 3 }], ejecutar: () => editor.chain().focus().toggleHeading({ level: 3 }).run() },
    ],
    [
      { id: 'lista', label: 'Lista con viñetas', Icon: IconLista, activo: 'bulletList', ejecutar: () => editor.chain().focus().toggleBulletList().run() },
      { id: 'numerada', label: 'Lista numerada', Icon: IconListaOrdenada, activo: 'orderedList', ejecutar: () => editor.chain().focus().toggleOrderedList().run() },
      { id: 'tareas', label: 'Compromisos con casilla', Icon: IconListaTareas, activo: 'taskList', ejecutar: () => editor.chain().focus().toggleTaskList().run() },
    ],
    compacto ? [] : [
      { id: 'cita', label: 'Cita', Icon: IconCita, activo: 'blockquote', ejecutar: () => editor.chain().focus().toggleBlockquote().run() },
      { id: 'separador', label: 'Separador', Icon: IconSeparador, ejecutar: () => editor.chain().focus().setHorizontalRule().run() },
    ],
    [
      { id: 'limpiar', label: 'Quitar el formato', Icon: IconLimpiarFormato, ejecutar: () => editor.chain().focus().unsetAllMarks().clearNodes().run() },
    ],
    // Deshacer y rehacer siempre a la vista, también en el editor compacto de
    // las reuniones: ahí es donde más se edita en vivo y había que saber ⌘Z.
    [
      { id: 'deshacer', label: 'Deshacer', atajo: '⌘Z', Icon: IconDeshacer, ejecutar: () => editor.chain().focus().undo().run(), inactivo: !editor.can().undo() },
      { id: 'rehacer', label: 'Rehacer', atajo: '⇧⌘Z', Icon: IconRehacer, ejecutar: () => editor.chain().focus().redo().run(), inactivo: !editor.can().redo() },
    ],
  ];
  return grupos.filter((grupo) => grupo.length);
}

// Cada tecla abre su propio menú, para escribir rápido sin elegir entre
// cosas que no tienen que ver: «@» personas, «$» fechas, «#» algo del plan y
// «/» acciones, tipos de línea y cierres. Nada de esto toca el plan: son
// piezas de la nota, que al cerrar la reunión se revisan con calma.
const NORMALIZAR = (texto) => String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const LARGO_MAXIMO_CONSULTA = 28;

// Con el menú abierto y espacios permitidos, una frase larga ya no es una
// búsqueda: es alguien escribiendo. Se cierra solo.
const consultaUtil = (consulta) => {
  const texto = String(consulta ?? '').trim();
  return texto.length > LARGO_MAXIMO_CONSULTA ? null : texto;
};

// «@»: personas del equipo y los dueños colectivos («Equipo», «Sin asignar»).
function buscarPersonas(consulta, personas) {
  const texto = consultaUtil(consulta);
  if (texto === null) return [];
  const aguja = NORMALIZAR(texto);
  const gente = personas
    .filter((persona) => !aguja || NORMALIZAR(persona.nombre).includes(aguja))
    .slice(0, 6)
    .map((persona) => ({
      clase: 'persona', valor: persona.id, etiqueta: persona.nombre, detalle: ROL_LABEL[persona.rol] ?? '', grupo: 'Personas',
    }));
  const colectivos = RESPONSABLES_COLECTIVOS
    .filter((item) => !aguja || NORMALIZAR(item.etiqueta).includes(aguja))
    .map((item) => ({ clase: 'responsable', valor: item.valor, etiqueta: item.etiqueta, detalle: item.detalle, grupo: 'Personas' }));
  return [...gente, ...colectivos];
}

// «$»: una fecha («30 set», «viernes», «en 3 días») o un plazo sin día
// («Esta semana», «Tras la reunión», «Sin fecha»).
function buscarFechas(consulta) {
  const texto = consultaUtil(consulta);
  if (texto === null) return [];
  const aguja = NORMALIZAR(texto);
  const fechas = sugerenciasDeFecha(texto).slice(0, 5).map((fecha) => ({
    clase: 'fecha', valor: fecha.valor, etiqueta: fecha.etiqueta, detalle: fecha.detalle, grupo: 'Fechas',
  }));
  const plazos = PLAZOS_SIN_DIA
    .filter((item) => !aguja || NORMALIZAR(item.etiqueta).includes(aguja))
    .map((item) => ({ clase: 'plazo', valor: item.valor, etiqueta: item.etiqueta, detalle: item.detalle, grupo: 'Plazos' }));
  return [...fechas, ...plazos];
}

// «#»: algo del plan del proyecto, un entregable o una macro o micro. Sube el
// grupo que tenga algo que empiece exactamente como lo escrito: «trab» ofrece
// primero la macro «Trabajo de campo» y no el entregable «Informe de trabajo…».
function buscarEnElPlan(consulta, entregables = [], actividades = []) {
  const texto = consultaUtil(consulta);
  if (texto === null) return [];
  const aguja = NORMALIZAR(texto);
  const piezasEntregables = entregables
    .filter((entregable) => !aguja || NORMALIZAR(entregable.nombre).includes(aguja))
    .slice(0, 5)
    .map((entregable) => ({
      clase: 'entregable', valor: entregable.id, etiqueta: entregable.nombre,
      detalle: ESTADO_ENTREGABLE_LABEL[entregable.estado] ?? '', grupo: 'Entregables',
    }));
  const piezasCronograma = actividades
    .filter((actividad) => !aguja || NORMALIZAR(actividad.nombre).includes(aguja))
    .slice(0, 5)
    .map((actividad) => ({
      clase: actividad.clase, valor: actividad.id, etiqueta: actividad.nombre,
      detalle: actividad.clase === 'macro' ? 'Macro del cronograma' : 'Micro del cronograma', grupo: 'Macros y micros',
    }));
  const grupos = [piezasCronograma, piezasEntregables].filter((grupo) => grupo.length);
  const empieza = (grupo) => grupo.some((item) => aguja && NORMALIZAR(item.etiqueta).startsWith(aguja));
  return [...grupos.filter(empieza), ...grupos.filter((grupo) => !empieza(grupo))].flat();
}

// «/»: en cualquier parte de la línea. Primero las acciones (lo que alguien
// se compromete a hacer), luego el tipo de la línea y los cierres.
// En la toma de notas en vivo, el tipo va por secciones y no por línea: una
// sección junta varias decisiones o pendientes sin repetir la etiqueta.
function buscarBarra(consulta, captura = false, verbos = ACCIONES_POR_DEFECTO, abrirVerbos = null) {
  const aguja = NORMALIZAR(String(consulta ?? '').trim());
  const coincide = (etiqueta) => !aguja || NORMALIZAR(etiqueta).includes(aguja);
  const acciones = verbos.filter((accion) => coincide(accion.etiqueta)).map((accion) => ({
    clase: 'accion', valor: accion.valor, etiqueta: accion.etiqueta, detalle: accion.detalle, grupo: 'Acciones', grupoAccion: accion.grupo,
  }));
  // Al final de las acciones, la puerta para ajustar la lista (U0).
  if (abrirVerbos && (!aguja || NORMALIZAR('editar verbos').includes(aguja))) {
    acciones.push({ clase: 'editar-verbos', valor: 'editar-verbos', etiqueta: 'Editar verbos', detalle: 'Agregar, renombrar o quitar acciones', grupo: 'Acciones', abrir: abrirVerbos });
  }
  const tipos = captura
    ? SECCIONES_DE_NOTA.filter((seccion) => coincide(seccion.titulo)).map((seccion) => ({
      clase: 'seccion', valor: seccion.tipo, etiqueta: seccion.titulo, grupo: 'Sección',
    }))
    : buscarTiposDeLinea(consulta);
  // En la captura las secciones son lo que más se usa: van primero.
  return captura ? [...tipos, ...acciones, ...buscarCierres(consulta)] : [...acciones, ...tipos, ...buscarCierres(consulta)];
}

// Inserta la pieza elegida en el lugar de lo tecleado («$vier» → «viernes»).
function insertarPieza({ editor, range, props }) {
  editor.chain().focus().insertContentAt(range, [
    { type: 'referencia', attrs: { clase: props.clase, valor: props.valor, etiqueta: props.etiqueta } },
    { type: 'text', text: ' ' },
  ]).run();
}

// «/decisiones»: un encabezado y una lista vacía debajo, con el cursor en el
// primer ítem. Si la línea tenía texto, la sección se abre debajo de ella.
function abrirSeccion({ editor, range, props }) {
  editor.chain().focus().deleteRange(range).run();
  if (editor.isActive('taskItem') && !editor.state.selection.$from.parent.content.size) {
    editor.commands.liftListItem('taskItem');
  } else if (editor.isActive('listItem') && !editor.state.selection.$from.parent.content.size) {
    editor.commands.liftListItem('listItem');
  }
  const { $from } = editor.state.selection;
  const bloque = $from.node(1);
  const vacio = $from.depth === 1 && bloque.type.name === 'paragraph' && bloque.content.size === 0;
  const desde = vacio ? $from.before(1) : $from.after(1);
  const hasta = vacio ? $from.after(1) : desde;
  const item = props.valor === 'pendiente'
    ? { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph' }] }] }
    : { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] };
  editor.chain()
    .insertContentAt({ from: desde, to: hasta }, [
      { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: props.etiqueta }] },
      item,
    ])
    // Encabezado (texto + 2) y la apertura de lista, ítem y párrafo (3).
    .setTextSelection(desde + props.etiqueta.length + 2 + 3)
    .scrollIntoView()
    .run();
}

function elegirDeBarra({ editor, range, props }) {
  if (props.clase === 'editar-verbos') {
    editor.chain().focus().deleteRange(range).run();
    props.abrir?.();
    return;
  }
  if (props.clase === 'seccion') return abrirSeccion({ editor, range, props });
  if (props.clase === 'bloque') return darTipoALinea({ editor, range, props });
  if (props.clase === 'estado') return anotarCierre({ editor, range, props });
  return insertarPieza({ editor, range, props });
}

// «/» al inicio de una línea: le da tipo. No inventa formato: escribe la
// etiqueta en negrita que ya leen la ficha y la reunión, o vuelve la línea una
// casilla. Lo guardado es lo mismo que se escribiría a mano.
function buscarTiposDeLinea(consulta) {
  const aguja = NORMALIZAR(String(consulta ?? '').trim());
  return TIPOS_DE_LINEA
    .filter((tipo) => !aguja || NORMALIZAR(tipo.etiqueta).includes(aguja))
    .map((tipo) => ({
      clase: 'bloque', valor: tipo.tipo, etiqueta: tipo.etiqueta, detalle: tipo.detalle, grupo: 'Tipo de línea',
    }));
}

function darTipoALinea({ editor, range, props }) {
  const cadena = editor.chain().focus().deleteRange(range);
  if (props.valor === 'pendiente') {
    if (!editor.isActive('taskList')) cadena.toggleTaskList();
    cadena.run();
    return;
  }
  // Una casilla es un compromiso: si se le da otro tipo (Decisión, Estado…),
  // la línea sale de la lista. Si no, quedaba «- [ ] **Decisión:** …», una
  // casilla con cara de decisión que nadie leía como tal. Va en pasos
  // separados: encadenado tras deleteRange, liftListItem no hace nada.
  cadena.run();
  if (editor.isActive('taskItem')) editor.commands.liftListItem('taskItem');
  // «/» ya no exige estar al inicio de la línea: el tipo siempre se escribe
  // al comienzo, que es donde lo leen la ficha y la reunión.
  const inicio = editor.state.selection.$from.start();
  editor.chain().insertContentAt(inicio, [
    { type: 'text', text: `${props.etiqueta}:`, marks: [{ type: 'bold' }] },
    { type: 'text', text: ' ' },
  ]).run();
}

// «$»: el cierre anotado en la línea, con la fecha de hoy, como se escribe a
// mano «(Listo hoy 25 agosto)». «Arrastrado» y «Ya no va» los pone la reunión, no se teclean.
function buscarCierres(consulta) {
  const aguja = NORMALIZAR(String(consulta ?? '').trim());
  const hoy = hoyISO();
  return CIERRES_EN_LINEA
    .filter((cierre) => !CIERRES_DE_LA_APP.has(cierre.valor) && (!aguja || NORMALIZAR(cierre.etiqueta).includes(aguja)))
    .map((cierre) => ({
      clase: 'estado',
      valor: `${cierre.valor}@${hoy}`,
      etiqueta: `${cierre.etiqueta} ${fmtCorto(hoy)}`,
      // En qué estado queda, en el idioma de las micros.
      detalle: `Queda ${ESTADO_COMPROMISO_LABEL[estadoDeCompromiso({ cierre })].toLocaleLowerCase('es')}`,
      grupo: 'Cierre',
    }));
}

function anotarCierre({ editor, range, props }) {
  editor.chain().focus().insertContentAt(range, [
    { type: 'referencia', attrs: { clase: 'estado', valor: props.valor, etiqueta: props.etiqueta } },
    { type: 'text', text: ' ' },
  ]).run();
}

// Lo que el editor sabe hacer al escribir, a la vista (revisión del 12 dic: el
// dueño no veía que «/», «@», «$» y «#» existían salvo en el placeholder, que
// desaparece a la primera tecla). Cada pastilla escribe su tecla donde está el
// cursor y abre el mismo menú que abriría tecleándola.
const HERRAMIENTAS_DE_ESCRITURA = Object.freeze([
  { char: '/', Icon: IconTeclaBarra, nombre: 'Sección', ayuda: 'Estado, acuerdos, pendientes y decisiones' },
  { char: '@', Icon: IconTeclaPersona, nombre: 'Persona', ayuda: 'Responsable o persona a quien se espera', requiere: 'personas' },
  { char: '$', Icon: IconTeclaFecha, nombre: 'Fecha', ayuda: 'Para cuándo: "$ viernes", "$ 18 dic"' },
  { char: '#', Icon: IconTeclaPlan, nombre: 'Plan', ayuda: 'Un entregable o una actividad del proyecto', requiere: 'plan' },
]);

function invocarHerramienta(editor, char) {
  const { from } = editor.state.selection;
  const antes = from > 1 ? editor.state.doc.textBetween(from - 1, from, '\n', '\n') : '';
  const prefijo = antes && !/\s/.test(antes) ? ' ' : '';
  editor.chain().focus().insertContent(`${prefijo}${char}`).run();
}

export default function EditorRico({
  value = '',
  onChange,
  limite = 3000,
  placeholder = 'Escribe aquí',
  etiqueta = 'Editor de texto con formato',
  compacto = false,
  // Toma de notas en vivo (reuniones): sin barra de formato, cada línea es un
  // tema y el formato sale de «/», «@», «$» y «#», no de botones.
  captura = false,
  acciones = null,
  // Prepara un texto de varias líneas antes de pegarlo; entra sin el formato con
  // que venía.
  alPegar = null,
  personas = [],
  entregables = [],
  actividades = [],
  // El cursor entra solo al abrir (el reporte del día en su página, U22).
  autoFocus = false,
  // Recibe la instancia del editor (o null al desmontar), para que quien lo
  // usa inserte piezas propias en el cursor (p. ej. un encabezado de proyecto).
  alListo = null,
  // Muestra los botones de «/ @ $ #» también fuera de la captura.
  herramientas = false,
  // Sin la barra de formato: el lienzo solo (Notas › Escribir). El formato sigue
  // al teclear «- », ⌘B y «/».
  sinBarra = false,
  // Extensiones propias de quien lo usa; se leen una vez, al crear el editor.
  extensiones = [],
}) {
  const toast = useToast();
  // El menú del «@» vive en React pero lo maneja un plugin de ProseMirror, que
  // se crea una sola vez: todo lo que el plugin necesita leer va por refs.
  const [menu, setMenu] = useState(null);
  // Punto de anclaje para saber en qué diálogo vive este editor y colgar ahí el
  // menú; ver el comentario de `MenuReferencias`.
  const raizRef = useRef(null);
  const personasRef = useRef(personas);
  const entregablesRef = useRef(entregables);
  const actividadesRef = useRef(actividades);
  // Verbos de acción de los ajustes (U0): se leen del store si lo hay; en el
  // kit visual, sin store, se usa la lista de partida y no se ofrece editarla.
  const store = useStoreOpcional();
  const [editandoVerbos, setEditandoVerbos] = useState(false);
  const verbosRef = useRef(accionesDeNota(store?.data));
  const abrirVerbosRef = useRef(null);
  const comandoRef = useRef(null);
  const menuRef = useRef(null);
  // Consulta y opciones del menú al instante: el estado de React puede ir un
  // tecleo atrasado cuando se escribe rápido.
  const consultaRef = useRef('');
  const opcionesRef = useRef(null);
  const editorRef = useRef(null);
  const restoRef = useRef(null);
  useEffect(() => {
    personasRef.current = personas;
    entregablesRef.current = entregables;
    actividadesRef.current = actividades;
    verbosRef.current = accionesDeNota(store?.data);
    abrirVerbosRef.current = store?.mutate ? () => setEditandoVerbos(true) : null;
  });
  useEffect(() => { menuRef.current = menu; }, [menu]);

  const elegir = useCallback((posicion) => {
    const actual = menuRef.current;
    const opcion = actual?.items?.[posicion];
    if (opcion && comandoRef.current) comandoRef.current(opcion);
  }, []);
  // `onChange` cambia en cada render del padre; el editor se crea una sola vez,
  // así que la referencia evita que se quede con la versión del primer render.
  const alCambiar = useRef(onChange);
  const alPegarRef = useRef(alPegar);
  useEffect(() => { alCambiar.current = onChange; alPegarRef.current = alPegar; });

  // Último texto que emitimos nosotros. Sirve para distinguir un cambio propio
  // (no hay que reinyectar nada) de uno que llega de fuera —plantilla aplicada,
  // compromisos arrastrados—, que sí debe reemplazar el contenido.
  const textoEmitido = useRef(value);

  // El plugin de sugerencias es imperativo y el menú es React: este puente
  // traduce su ciclo de vida a estado. Lo comparten «@», «/» y «$»: solo uno
  // puede estar abierto a la vez. `command` se guarda en una referencia porque
  // cambia en cada actualización de la sugerencia.
  // `completar(consulta, opciones)` devuelve la opción que lo escrito ya nombra
  // entera: al teclear espacio se pone sola (ver piezas-de-corrido.js).
  const puente = (completar) => ({
    onStart: (props) => {
      editorRef.current = props.editor;
      comandoRef.current = props.command;
      consultaRef.current = props.query ?? '';
      opcionesRef.current = props.items;
      setMenu({ items: props.items, indice: 0, rect: props.clientRect?.() ?? null });
    },
    onUpdate: (props) => {
      comandoRef.current = props.command;
      consultaRef.current = props.query ?? '';
      opcionesRef.current = props.items;
      setMenu((actual) => ({
        items: props.items,
        // Si la lista cambió, volver al principio; si no, respetar por
        // dónde iba navegando el usuario.
        indice: actual && actual.items.length === props.items.length ? actual.indice : 0,
        rect: props.clientRect?.() ?? null,
      }));
    },
    onKeyDown: ({ event, view }) => {
      const actual = menuRef.current;
      // Con el menú cerrado a propósito (Escape) no se pone nada solo.
      if (event.key === ' ' && completar && !event.isComposing && comandoRef.current && opcionesRef.current) {
        const consulta = consultaRef.current;
        const pieza = completar(consulta, opcionesRef.current);
        if (pieza) {
          comandoRef.current(pieza);
          const resto = restoDeEtiqueta(consulta, pieza.etiqueta);
          restoRef.current = resto
            ? { posicion: view.state.selection.from, resto, indice: 0, absorbido: '' }
            : null;
          return true;
        }
      }
      if (!actual?.items?.length) return false;
      const total = actual.items.length;
      if (event.key === 'ArrowDown') {
        setMenu((previo) => ({ ...previo, indice: (previo.indice + 1) % total }));
        return true;
      }
      if (event.key === 'ArrowUp') {
        setMenu((previo) => ({ ...previo, indice: (previo.indice - 1 + total) % total }));
        return true;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        // «@Kamila» y Enter: el nombre ya está entero, así que además de
        // ponerlo se baja de línea, como al tipear de corrido. «@Kam» y
        // Enter, o una opción elegida con las flechas, solo eligen.
        const entera = event.key === 'Enter' && actual.indice === 0 && completar && opcionesRef.current
          ? completar(consultaRef.current, opcionesRef.current)
          : null;
        if (entera && editorRef.current) {
          comandoRef.current?.(entera);
          bajarDeLinea(editorRef.current, captura);
          return true;
        }
        elegir(actual.indice);
        return true;
      }
      if (event.key === 'Escape') {
        opcionesRef.current = null;
        setMenu(null);
        return true;
      }
      return false;
    },
    onExit: () => {
      opcionesRef.current = null;
      setMenu(null);
    },
  });

  const editor = useEditor({
    // En la captura no hay títulos ni citas que aparezcan al teclear «# » o
    // «> »: «#» es el plan. Viñetas y casillas sí, que es lo que se escribe.
    enableInputRules: captura ? ['bulletList', 'orderedList', 'taskItem'] : true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        // Fuera del vocabulario del formato guardado: ofrecerlas sería prometer
        // un formato que se pierde al guardar.
        italic: false,
        strike: false,
        code: false,
        codeBlock: false,
        link: false,
        underline: false,
      }),
      Highlight,
      TaskList,
      TaskItem.configure({
        nested: false,
        // El nombre accesible de la casilla, en el idioma de la app.
        a11y: {
          checkboxLabel: (nodo, marcado) => `${marcado ? 'Hecho' : 'Marcar como hecho'}: ${nodo.textContent.trim() || 'compromiso sin texto'}`,
        },
      }),
      Placeholder.configure({ placeholder }),
      LimiteDeTexto.configure({ limite, alCortar: (fuera) => toast(avisoDeCorte(fuera, limite)) }),
      AtajosDeArtTracker.configure({ captura }),
      EscrituraDeCorrido.configure({ resto: () => restoRef }),
      // Cada tecla es su propia extensión: TipTap exige nombres únicos.
      TeclaDeMenu.extend({ name: 'teclaBarra' }).configure({
        char: '/', nombre: 'barra',
        buscar: (consulta) => buscarBarra(consulta, captura, verbosRef.current, abrirVerbosRef.current), elegir: elegirDeBarra, render: () => puente(null),
      }),
      TeclaDeMenu.extend({ name: 'teclaFecha' }).configure({
        char: '$', nombre: 'fecha', permitirEspacios: true,
        buscar: buscarFechas, elegir: insertarPieza, render: () => puente((consulta, opciones) => piezaDeFecha(consulta, opciones)),
      }),
      TeclaDeMenu.extend({ name: 'teclaPlan' }).configure({
        char: '#', nombre: 'plan', permitirEspacios: true,
        buscar: (consulta) => buscarEnElPlan(consulta, entregablesRef.current, actividadesRef.current),
        elegir: insertarPieza, render: () => puente(piezaPorNombre),
      }),
      HuecosDePendiente,
      CasillaDeEjemplo,
      Referencia.configure({
        buscar: (consulta) => buscarPersonas(consulta, personasRef.current),
        render: () => puente(piezaPorNombre),
      }),
      ...extensiones,
    ],
    content: textoADocumento(value),
    autofocus: autoFocus ? 'end' : false,
    // La barra refleja lo que hay bajo el cursor; sin esto no se repinta al
    // mover la selección.
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: 'editor-rico-superficie bitacora-contenido',
        'aria-label': etiqueta,
        role: 'textbox',
        'aria-multiline': 'true',
      },
      // Sin esto, el navegador abre la imagen y se va de la app.
      handleDrop(view, event) {
        if (!soloTraeImagenes(event.dataTransfer)) return false;
        event.preventDefault();
        toast(AVISO_SIN_IMAGENES);
        return true;
      },
      // Lo pegado como texto plano («- Revisar…», «Proyecto:») toma su forma
      // al instante, como al salir del campo: viñetas como viñetas, no
      // párrafos con guion (U8 del loop del reporte del día).
      handlePaste(view, event) {
        const datos = event.clipboardData;
        if (soloTraeImagenes(datos)) { toast(AVISO_SIN_IMAGENES); return true; }
        let plano = datos?.getData('text/plain');
        const html = datos?.types.includes('text/html') ? datos.getData('text/html') : '';
        // Word arma sus viñetas con un «·» o «•» suelto, no con una lista: se
        // toma su texto y cada marca pasa a ser viñeta (U20 del loop del
        // reporte del día). Otro HTML (Notas, Docs) trae listas y va como siempre.
        // Una tabla de Excel u otra hoja va como texto, una línea por fila.
        const tabla = esTablaPegada(html, plano);
        if (tabla) plano = celdasALineas(plano);
        const deWord = /mso-list|class="?Mso/i.test(html);
        const seArma = deWord || tabla || (alPegarRef.current && /\n/.test(plano ?? ''));
        if (seArma && plano) plano = plano.replace(/^[ \t]*[·•▪◦●○§o][ \t\u00a0]+/gmu, '- ');
        if (!datos || (html && !seArma) || !plano) return false;
        // En texto plano, «•» y «·» al inicio de la línea también son viñetas.
        plano = plano.replace(/^[ \t]*[·•][ \t\u00a0]+/gmu, '- ');
        // Una frase suelta se pega dentro de la línea, como siempre.
        if (!/\n/.test(plano.trim())) {
          if (!tabla) return false;
          view.dispatch(view.state.tr.insertText(plano).setMeta('uiEvent', 'paste').scrollIntoView());
          return true;
        }
        // Se lee como el texto ligero de siempre: las viñetas seguidas quedan
        // en una sola lista, igual que escritas a mano (U17).
        const nodo = view.state.schema.nodeFromJSON(textoADocumento((alPegarRef.current ?? ((t) => t))(plano.replace(/\r\n?/g, '\n'))));
        view.dispatch(view.state.tr.replaceSelection(new Slice(nodo.content, 0, 0)).setMeta('uiEvent', 'paste').scrollIntoView());
        return true;
      },
    },
    onUpdate({ editor: instancia }) {
      const texto = documentoATexto(instancia.getJSON());
      textoEmitido.current = texto;
      alCambiar.current?.(texto);
    },
    // Red de seguridad contra el texto crudo. Casi siempre sobra —al escribir,
    // `- ` ya se convierte en viñeta sola—, pero si una regla no alcanza a
    // dispararse o si se pega una nota en formato ligero desde fuera, el
    // documento quedaría mostrando `- algo` como texto plano mientras que al
    // guardarse sería una viñeta de verdad: dos cosas distintas. Al salir del
    // campo se reinterpreta lo escrito y el lienzo pasa a mostrar exactamente
    // lo que se va a guardar. El texto no cambia, solo su estructura.
    onBlur({ editor: instancia }) {
      const documento = instancia.getJSON();
      const normalizado = textoADocumento(documentoATexto(documento));
      if (JSON.stringify(documento) === JSON.stringify(normalizado)) return;
      instancia.commands.setContent(normalizado, { emitUpdate: false });
    },
  }, []);

  // Escape dentro del editor es la salida hacia el resto del formulario (o
  // cierra el menú abierto), nunca el cierre del diálogo que lo contiene: un
  // solo Escape cerraba la reunión y se perdía el acta escrita. Se corta en la
  // raíz del editor, antes de que llegue al <dialog>; el siguiente Escape, ya
  // fuera del editor, cierra el diálogo como siempre.
  useEffect(() => {
    const raiz = raizRef.current;
    if (!raiz) return undefined;
    const retenerEscape = (event) => {
      if (event.key === 'Escape' && event.target instanceof Element && event.target.closest('.ProseMirror')) {
        event.stopPropagation();
      }
    };
    raiz.addEventListener('keydown', retenerEscape);
    return () => raiz.removeEventListener('keydown', retenerEscape);
  }, [editor]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (value === textoEmitido.current) return;
    textoEmitido.current = value;
    // Sin `emitUpdate` esto volvería a llamar a `onChange` y el padre entraría
    // en un ciclo de actualizaciones.
    editor.commands.setContent(textoADocumento(value), { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    if (!alListo || !editor) return undefined;
    alListo(editor);
    return () => alListo(null);
  }, [editor, alListo]);

  if (!editor) return null;

  return (
    <div className={`editor-rico ${compacto ? 'is-compacto' : ''} ${captura ? 'is-captura' : ''} ${sinBarra ? 'is-sin-barra' : ''}`.replace(/\s+/g, ' ').trim()} ref={raizRef}>
      {/* La barra también en la toma de notas (dueño, 29 sep: «esta barra está
          linda y el editor de la reunión la perdió»). */}
      {!sinBarra && (
        <div className="editor-rico-barra" role="toolbar" aria-label="Formato del texto">
          {construirAcciones(editor, compacto).map((grupo, indice) => (
            <div className="editor-rico-grupo" key={grupo[0].id}>
              {indice > 0 && <span className="editor-rico-division" aria-hidden="true" />}
              {grupo.map(({ id, label, atajo, Icon, activo, ejecutar, inactivo }) => {
                const encendido = Array.isArray(activo)
                  ? editor.isActive(...activo)
                  : Boolean(activo) && editor.isActive(activo);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`editor-rico-btn ${encendido ? 'is-activo' : ''}`.trim()}
                    aria-pressed={activo ? encendido : undefined}
                    aria-label={atajo ? `${label} (${atajo})` : label}
                    title={atajo ? `${label} (${atajo})` : label}
                    disabled={inactivo}
                    // El clic no debe robarle el foco al editor: sin esto se
                    // pierde la selección justo antes de aplicar el formato.
                    onMouseDown={(evento) => evento.preventDefault()}
                    onClick={ejecutar}
                  >
                    <Icon aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          ))}
          {(captura || herramientas) && (
            <div className="editor-rico-herramientas" role="group" aria-label="Escritura inteligente">
              {HERRAMIENTAS_DE_ESCRITURA
                .filter((h) => !h.requiere
                  || (h.requiere === 'personas' ? personas.length > 0 : (entregables.length + (actividades?.length ?? 0)) > 0))
                .map((h) => (
                  <button key={h.char} type="button" className="editor-rico-herramienta"
                    title={`${h.nombre}: ${h.ayuda}`} aria-label={`Insertar ${h.nombre.toLowerCase()} (${h.char})`}
                    onMouseDown={(evento) => evento.preventDefault()}
                    onClick={() => invocarHerramienta(editor, h.char)}>
                    <kbd aria-hidden="true"><h.Icon /></kbd>{h.nombre}
                  </button>
                ))}
            </div>
          )}
          {acciones && <div className="editor-rico-extra">{acciones}</div>}
        </div>
      )}
      <EditorContent editor={editor} className="editor-rico-lienzo" />
      <MenuReferencias
        items={menu?.items}
        indice={menu?.indice ?? 0}
        rect={menu?.rect}
        ancla={raizRef}
        onElegir={elegir}
      />
      {editandoVerbos && store?.mutate && (
        <VerbosDeAccion
          acciones={accionesDeNota(store.data)}
          onGuardar={(lista) => store.mutate(actualizarAccionesNota(lista))}
          onCerrar={() => { setEditandoVerbos(false); editor?.commands.focus(); }}
        />
      )}
    </div>
  );
}
