// La nota se lee mientras se escribe, dentro del mismo editor de siempre: esta
// extensión dibuja las cápsulas (persona, actividad, fecha, tipo), ofrece lo
// que sigue con Tab y corrige al terminar la palabra. No cambia el texto que se
// guarda ni toca el plan: avisa a la pantalla lo que leyó y ella lo dibuja.
import { Extension } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Plugin, PluginKey, Selection, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { aPosicion, aTexto, fijasDe, leerDocumento } from '../../../lib/notas-plan/documento.js';
import { loQueSeVe, oracionCerrada } from '../../../lib/notas-plan/mientras-se-escribe.js';
import { anclasDeLinea } from '../../../lib/notas-plan/frase-de-linea.js';
import { corregirPalabra, leerNota, proyectoEn } from '../../../lib/notas-plan/nota.js';
import { conDia, corta } from '../../../lib/notas-plan/dias.js';
import { fechaAlLado } from '../../../lib/notas-plan/edicion.js';
import { colorPintado } from '../../../lib/colorProyecto.js';

export const CLAVE_LECTURA = new PluginKey('lecturaDeNota');
// Una pausa de verdad: entre dos palabras de quien escribe rápido no alcanza.
const PAUSA_AL_ESCRIBIR = 560;
const DURA_EL_NACER = 420;
// Al dictar, el teléfono reemplaza lo dicho varias veces: hasta que calla no se
// redibuja la nota, para no cortarle el dictado.
const PAUSA_AL_DICTAR = 700;
const PIXELES_POR_DIA = 15;

export const lecturaDe = (editor) => (editor && !editor.isDestroyed ? CLAVE_LECTURA.getState(editor.state) : null);

// Lo que se eligió a mano en una cápsula sigue a su frase aunque se escriba
// antes o después; si se reescribe esa parte, se olvida.
function moverAnclas(antes, ahora, anclas) {
  if (!anclas.length || antes === ahora) return anclas;
  const tope = Math.min(antes.length, ahora.length);
  let a = 0;
  while (a < tope && antes[a] === ahora[a]) a += 1;
  let b = 0;
  while (b < tope - a && antes[antes.length - 1 - b] === ahora[ahora.length - 1 - b]) b += 1;
  return anclas.flatMap((x) => {
    if (x.i < a) return [x];
    return x.i >= antes.length - b ? [{ ...x, i: x.i + ahora.length - antes.length }] : [];
  });
}

// La palabra que se está tecleando no mueve el plan hasta que se termina.
function palabraEnCurso(texto, c) {
  const antes = texto.slice(0, c).match(/[\p{L}\d/%]+$/u)?.[0];
  if (!antes) return null;
  const despues = texto.slice(c).match(/^[\p{L}\d]+/u)?.[0] ?? '';
  return [c - antes.length, antes.length + despues.length];
}

const TONO_DE_TIPO = {
  espera: 'aviso', enespera: 'aviso', sigue: 'aviso', quiza: 'aviso', abierta: 'aviso', riesgo: 'mal', hecho: 'bien', hechop: 'bien', cierra: 'bien', llego: 'bien', sinriesgo: 'bien',
};
const SIN_ICONO = new Set(['mover', 'fin', 'ini', 'resp']);

// La frase donde se está escribiendo se dibuja sin adornos que ensanchen el
// texto: el icono y el tono del tipo, y el día de una fecha, entran al pasar a otra.
const juntoA = (texto, c, cursor) => cursor != null && c.i <= cursor && /^\s*(?:d(?:e(?:\s+\p{L}*)?)?)?$/u.test(texto.slice(c.i + c.l, Math.max(cursor, c.i + c.l)));

// Lo puesto desde un menú (@, #, $) se ve igual que lo escrito a mano.
const CAPSULA_DE_PIEZA = { persona: 'per', fecha: 'fec', macro: 'act', micro: 'act', entregable: 'act' };

function decorar(doc, estado, puente) {
  const { documento, vista: { nota }, nacidas, jala, escribiendo, tecleando } = estado;
  const ahora = Date.now();
  const frase = escribiendo == null ? null : nota.lecturas.find((x) => escribiendo >= x.ini && escribiendo <= x.fin && !/[.;!?\n]\s*$/.test(nota.texto.slice(x.ini, escribiendo)));
  const fijas = fijasDe(documento);
  const proyectoDe = (id) => puente.taller.proyectos.find((p) => p.id === id)?.proyecto;
  const decos = [];
  for (const c of nota.capsulas) {
    const fija = fijas.find((p) => c.i < p.i + p.l && p.i < c.i + c.l);
    if (fija && CAPSULA_DE_PIEZA[doc.nodeAt(fija.pos)?.attrs.clase] !== c.k) continue;
    // Un nombre toma su forma al terminar la palabra, no en la última letra.
    if (tecleando && c.k !== 'cab' && c.i + c.l === tecleando[0] + tecleando[1] && !nacidas.has(claveDe(nota.texto, c))) continue;
    const desde = aPosicion(documento, c.i);
    const hasta = aPosicion(documento, c.i + c.l, true);
    if (hasta <= desde) continue;
    const color = colorPintado(proyectoDe(c.k === 'cab' ? c.v : c.pid)?.color ?? 'var(--primary)');
    const clases = ['np-cap', `np-cap--${c.k}`];
    let icono = null;
    const attrs = {};
    if (c.k === 'per') icono = puente.iconoDePersona(c.pid, c.v);
    else if (c.k === 'cab') icono = `proyecto-${c.v}`;
    else if (c.k === 'ver') {
      const enCurso = frase && c.i >= frase.ini && c.i < frase.fin;
      if (c.duda) clases.push('es-texto', 'es-duda');
      else if (SIN_ICONO.has(c.v) || enCurso) clases.push('es-texto');
      else {
        icono = `tipo-${c.v}`;
        if (c.l <= 24) clases.push('es-corta');
      }
      if (TONO_DE_TIPO[c.v] && !enCurso && !c.duda) clases.push(`es-${TONO_DE_TIPO[c.v]}`);
    } else if (c.k === 'fec') {
      const lado = !fija && !juntoA(nota.texto, c, escribiendo) && fechaAlLado(nota.texto, c, { corta, conDia });
      if (lado) { attrs['data-fecha'] = lado.texto; if (lado.ojo) clases.push('es-aviso'); }
    }
    if (icono?.startsWith('persona-')) clases.push('con-cara');
    if (jala != null && jala === c.i && (c.k === 'fec' || c.k === 'dur')) clases.push('es-jalada');
    if (ahora - (nacidas.get(claveDe(nota.texto, c)) ?? 0) < DURA_EL_NACER) clases.push('es-nueva');
    const dibujo = { ...attrs, class: clases.join(' '), spellcheck: 'false', style: `--p-color:${color}${icono ? `;--np-icono:var(--np-i-${icono})` : ''}` };
    decos.push(fija ? Decoration.node(fija.pos, fija.pos + 1, dibujo) : Decoration.inline(desde, hasta, dibujo));
  }
  // "Se atrasa una semana. Mejor dos": lo que ya no vale queda tachado.
  for (const { tacha } of nota.lecturas) {
    if (tacha) decos.push(Decoration.inline(aPosicion(documento, tacha.i), aPosicion(documento, tacha.i + tacha.l, true), { class: 'np-ya-no' }));
  }
  // El contexto se ve aparte, con los asteriscos apenas marcados.
  for (const { i, l, abierto, soloCierra } of nota.contextos) {
    const de = aPosicion(documento, i);
    const a = aPosicion(documento, i + l, true);
    decos.push(Decoration.inline(de, a, { class: 'bitacora-contexto' }));
    if (!soloCierra) decos.push(Decoration.inline(de, de + 1, { class: 'np-asterisco' }));
    if (!abierto) decos.push(Decoration.inline(a - 1, a, { class: 'np-asterisco' }));
  }
  // Lo que se acaba de poner con Tab pasa del gris al color de lo escrito.
  const { puesta } = puente;
  // Una cápsula ya entra con su propio movimiento, y partirla la dibuja dos veces.
  const enCapsula = puesta && nota.capsulas.some((c) => c.i < puesta.i + puesta.l && puesta.i < c.i + c.l && !(c.i >= puesta.i && c.i + c.l <= puesta.i + puesta.l));
  if (puesta && !enCapsula && ahora - puesta.en < DURA_EL_NACER && nota.texto.length >= puesta.i + puesta.l) {
    decos.push(Decoration.inline(aPosicion(documento, puesta.i), aPosicion(documento, puesta.i + puesta.l, true), { class: 'np-puesta' }));
  }
  return DecorationSet.create(doc, decos);
}
const claveDe = (texto, c) => `${c.k}|${texto.slice(c.i, c.i + c.l)}`;

function leer(doc, previo, { puente, tecleando, anclas, jala, escribiendo = null, asentada = true, documento = null, sinDibujar = null }) {
  const leido = documento ?? leerDocumento(doc.toJSON());
  const nota = leerNota(puente.taller, leido.texto, { base: puente.base, tecleando, anclas, temas: puente.temas, fijas: fijasDe(leido), aparte: puente.aparte, aclarar: puente.aclarar });
  const vista = loQueSeVe(nota, previo?.vista, { cursor: escribiendo, asentada });
  const ahora = Date.now();
  const nacidas = new Map();
  for (const c of nota.capsulas) {
    const clave = claveDe(nota.texto, c);
    // La palabra que se está terminando todavía no se dibuja.
    if (tecleando && previo && !previo.nacidas.has(clave) && c.i + c.l === tecleando[0] + tecleando[1]) continue;
    nacidas.set(clave, previo ? previo.nacidas.get(clave) ?? ahora : 0);
  }
  const estado = { documento: leido, nota, vista, tecleando, anclas, jala, nacidas, escribiendo, asentada };
  return { ...estado, deco: sinDibujar ? previo.deco.map(sinDibujar, doc) : decorar(doc, estado, puente), porDibujar: Boolean(sinDibujar) };
}

// ── Cambiar el texto desde fuera ────────────────────────────────────────────
// `cambio`: { i, l, t } en letras del texto leído. `cursor`: 'final' lo deja al
// terminar lo escrito; si no, se queda donde estaba.
export function reemplazar(view, { i, l, t }, { jala = null, cursor = null, anclas = null } = {}) {
  const { documento } = CLAVE_LECTURA.getState(view.state);
  const desde = l ? aPosicion(documento, i) : aPosicion(documento, i, true);
  const hasta = l ? aPosicion(documento, i + l, true) : desde;
  const tr = view.state.tr.insertText(t, desde, hasta).setMeta(CLAVE_LECTURA, { quieto: true, jala, ...(anclas ? { anclas } : {}) });
  if (cursor === 'final') tr.setSelection(TextSelection.near(tr.doc.resolve(tr.mapping.map(hasta)), -1));
  view.dispatch(tr);
}

// Una frase nueva en su propio renglón, al final. `encabezado`: el proyecto, si
// lo último que se escribió es de otro.
export function agregarAlFinal(view, frase, { encabezado = null, jala = null } = {}) {
  const { state } = view;
  const { paragraph } = state.schema.nodes;
  const parrafo = (t) => paragraph.create(null, t ? state.schema.text(t) : null);
  const ultimo = state.doc.lastChild;
  const vacio = ultimo?.type === paragraph && ultimo.content.size === 0;
  const fin = state.doc.content.size;
  const tr = state.tr.replaceWith(vacio ? fin - ultimo.nodeSize : fin, fin, [...(encabezado ? [parrafo(encabezado)] : []), parrafo(frase)]);
  tr.setSelection(Selection.atEnd(tr.doc)).setMeta(CLAVE_LECTURA, { quieto: true, jala });
  view.dispatch(tr);
}

// ── El reporte del día: una hoja con un título por proyecto ─────────────────
const enSuFin = (tr, pos, sinMover = false) => {
  tr.setSelection(TextSelection.near(tr.doc.resolve(pos), -1)).setMeta(CLAVE_LECTURA, { quieto: true });
  return sinMover ? tr : tr.scrollIntoView();
};
// El bloque del documento donde cae una letra del texto: [dónde empieza, bloque].
function bloqueDe(view, i) {
  const { documento } = CLAVE_LECTURA.getState(view.state);
  const linea = documento.lineas.findLast((l) => l.i <= i) ?? documento.lineas[0];
  let pos = 0;
  for (let n = 0; n < linea.via[0]; n += 1) pos += view.state.doc.child(n).nodeSize;
  return [pos, view.state.doc.child(linea.via[0])];
}

// Deja una frase (o el cursor, sin ella) al final de lo escrito de un proyecto;
// si todavía no tiene su parte, la abre con su título. `sinMover`: la página se
// queda donde está, para seguir tocando líneas.
export function escribirEnSuParte(view, { pid, titulo, frase = '', sinMover = false }) {
  const { state } = view;
  const { nota } = CLAVE_LECTURA.getState(state);
  const { paragraph } = state.schema.nodes;
  const parrafo = (t) => paragraph.create(null, t ? state.schema.text(t) : null);
  const suya = nota.partes.findLast((p) => p.pid === pid && !p.en && (p.cab || p.t.trim()));
  if (suya) {
    const [desde, bloque] = bloqueDe(view, suya.i + suya.t.trimEnd().length);
    const fin = desde + bloque.nodeSize;
    const sigue = fin < state.doc.content.size ? state.doc.resolve(fin).nodeAfter : null;
    // El renglón vacío que ya espera debajo se aprovecha.
    const libre = sigue?.type === paragraph && !sigue.content.size;
    if (!frase && !suya.cab) { view.dispatch(enSuFin(state.tr, fin - 1)); return; }
    const tr = state.tr.replaceWith(fin, libre ? fin + sigue.nodeSize : fin, parrafo(frase));
    view.dispatch(enSuFin(tr, fin + 1 + frase.length, sinMover));
    return;
  }
  // Un título al que no se le escribió nada deja su lugar al nuevo.
  const escrito = nota.texto.trimEnd();
  const ultima = nota.partes.findLast((p) => p.cab || p.t.trim());
  const desde = !escrito ? 0 : ultima?.cab ? bloqueDe(view, ultima.i)[0] : (([a, b]) => a + b.nodeSize)(bloqueDe(view, escrito.length));
  const tr = state.tr.replaceWith(desde, state.doc.content.size, [parrafo(titulo), parrafo(frase)]);
  view.dispatch(enSuFin(tr, tr.doc.content.size - 1, sinMover));
}

// Lo que contó el equipo entra a la hoja de un toque: su frase, bajo su proyecto y
// con la actividad ya dicha. Es un solo paso para ⌘Z.
export function ponerLinea(view, puente, { pid, titulo, frase, cambio, espera }) {
  view.dispatch(closeHistory(view.state.tr));
  escribirEnSuParte(view, { pid, titulo, frase, sinMover: true });
  const hasta = aTexto(CLAVE_LECTURA.getState(view.state).documento, view.state.selection.from);
  const desde = hasta - frase.length;
  puente.puesta = { i: desde, l: frase.length, en: Date.now() };
  for (let n = 0; n < 3; n += 1) {
    const { nota, anclas } = CLAVE_LECTURA.getState(view.state);
    const nuevas = anclasDeLinea(nota, { desde, hasta, cambio, espera });
    if (!nuevas.length) break;
    conAnclas(view, [...anclas, ...nuevas]);
  }
  return { i: desde, l: frase.length };
}
// El cursor al final de una frase que ya está en la hoja.
export function irAFrase(view, frase) {
  const { documento } = CLAVE_LECTURA.getState(view.state);
  const i = documento.texto.lastIndexOf(frase);
  if (i < 0) return;
  view.dispatch(enSuFin(view.state.tr, aPosicion(documento, i + frase.length, true)));
  view.focus();
}

// Pone el título del proyecto encima de lo que no decía de cuál era. Un
// "Adicionales:" deja su lugar al título.
export function decirDeCual(view, { i, rotulo, titulo }) {
  const { state } = view;
  const [desde, bloque] = bloqueDe(view, i);
  const nuevo = state.schema.nodes.paragraph.create(null, state.schema.text(titulo));
  view.dispatch(state.tr.replaceWith(desde, rotulo ? desde + bloque.nodeSize : desde, nuevo).setMeta(CLAVE_LECTURA, { quieto: true }));
}

export const conAnclas = (view, anclas) => view.dispatch(view.state.tr.setMeta(CLAVE_LECTURA, { quieto: true, anclas }));
// Contestar una pregunta no escribe nada, y por eso el historial del editor no lo
// guarda: se recuerda aparte para que ⌘Z traiga la pregunta de vuelta.
const contestadas = new WeakMap();
export function contestarCon(view, anclas) {
  contestadas.set(view, [...(contestadas.get(view) ?? []), { doc: view.state.doc, anclas: CLAVE_LECTURA.getState(view.state).anclas }]);
  conAnclas(view, anclas);
}
function deshacerRespuesta(view) {
  const previas = contestadas.get(view) ?? [];
  const ultima = previas.at(-1);
  if (!ultima?.doc.eq(view.state.doc)) return false;
  contestadas.set(view, previas.slice(0, -1));
  conAnclas(view, ultima.anclas);
  return true;
}
// Sin esperar la pausa: se ve todo lo que la nota dice hasta aquí.
export const asentar = (view) => view.dispatch(view.state.tr.setMeta(CLAVE_LECTURA, { quieto: true, alSalir: true }).setMeta('addToHistory', false));
export const releer = (view) => view.dispatch(view.state.tr.setMeta(CLAVE_LECTURA, { releer: true }).setMeta('addToHistory', false));
export const soltar = (view) => view.dispatch(view.state.tr.setMeta(CLAVE_LECTURA, { quieto: true, jala: null }).setMeta('addToHistory', false));

// Tab, el toque o la flecha: lo que estaba en gris pasa a la nota. `palabra`:
// solo la primera.
export function aceptarLoQueSigue(view, puente, { palabra = false } = {}) {
  if (!puente?.sugerida || !view.state.selection.empty) return false;
  let t = palabra ? puente.sugerida.match(/^\s*\S+/)[0] : puente.sugerida;
  const { documento } = CLAVE_LECTURA.getState(view.state);
  const desde = aTexto(documento, view.state.selection.from);
  const hasta = documento.texto.slice(0, desde) + t;
  // Si después viene algo más que ofrecer, el espacio ya queda puesto.
  puente.espacioPuesto = !/\s$/.test(t) && Boolean(puente.sigue(`${hasta} `, true));
  if (puente.espacioPuesto) t += ' ';
  puente.trasTab = documento.texto.slice(0, desde) + t;
  puente.puesta = { i: desde, l: t.length, en: Date.now() };
  view.dispatch(closeHistory(view.state.tr.insertText(t)).setMeta(CLAVE_LECTURA, { quieto: true, sigue: true }).scrollIntoView());
  return true;
}

export const LecturaDeNota = Extension.create({
  name: 'lecturaDeNota',
  // Antes que los atajos del editor (Tab en listas) y después de los menús.
  priority: 1050,
  // Una función y no el objeto: `configure` copia las opciones en profundidad.
  addOptions() { return { puente: () => null }; },
  addStorage() { return { tabEn: null }; },

  addKeyboardShortcuts() {
    const puente = () => this.options.puente();
    const aceptar = (palabra) => aceptarLoQueSigue(this.editor.view, puente(), { palabra });
    const correrFecha = (paso) => {
      const { view } = this.editor;
      const { documento, nota } = CLAVE_LECTURA.getState(view.state);
      const c = aTexto(documento, view.state.selection.from);
      const capsula = nota.capsulas.filter((x) => (x.k === 'fec' || x.k === 'dur') && x.i <= c).at(-1);
      const cambio = capsula && puente()?.correrCapsula(capsula, nota.texto.slice(capsula.i, capsula.i + capsula.l), paso);
      if (!cambio) return false;
      reemplazar(view, cambio);
      return true;
    };
    const conPalabraCorregida = () => { corregirAntes(this.editor.view, puente()); return false; };
    return {
      // Tab hace una sola cosa a la vez: pone lo que está en gris; si no hay nada en
      // gris, confirma la pregunta que lo tiene marcado. Tecleando todavía no hay
      // ninguna de las dos: enseña lo que viene y nunca pone algo que no se vio.
      Tab: () => {
        if (aceptar(false) || puente()?.confirmar?.() || puente()?.mostrarYa?.()) return true;
        const { state, view } = this.editor;
        const { asentada, documento } = CLAVE_LECTURA.getState(state);
        if (!asentada) { asentar(view); return true; }
        // Lo que contó el equipo: la línea que lleva "Tab".
        if (puente()?.ponerLinea?.()) return true;
        // Sin nada que poner, el primer Tab se queda en la nota: si saliera, lo que se
        // sigue tecleando caería en Guardar. El segundo seguido sí sale.
        if (!documento.texto.trim() || this.editor.isActive('listItem') || this.editor.isActive('taskItem')) return false;
        const repetido = this.storage.tabEn?.doc === state.doc && this.storage.tabEn.selection.eq(state.selection);
        this.storage.tabEn = repetido ? null : state;
        return !repetido;
      },
      ArrowDown: () => Boolean(puente()?.elegirOtra?.(1)),
      ArrowUp: () => Boolean(puente()?.elegirOtra?.(-1)),
      ArrowRight: () => aceptar(true),
      'Mod-z': () => deshacerRespuesta(this.editor.view),
      'Mod-Enter': () => { puente()?.guardar(); return true; },
      'Alt-ArrowUp': () => correrFecha(1),
      'Alt-ArrowDown': () => correrFecha(-1),
      Enter: conPalabraCorregida,
      Escape: () => {
        const p = puente();
        if (!p?.sugerida) return Boolean(p?.descartar?.());
        p.callar();
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    const puente = () => this.options.puente();
    return [new Plugin({
      key: CLAVE_LECTURA,
      state: {
        init: (_, state) => leer(state.doc, null, { puente: puente(), tecleando: null, anclas: puente().anclasIniciales ?? [], jala: null }),
        apply(tr, previo, _antes, state) {
          const meta = tr.getMeta(CLAVE_LECTURA);
          if (!tr.docChanged && !meta) return previo;
          const documento = tr.docChanged ? leerDocumento(state.doc.toJSON()) : previo.documento;
          const vacio = !documento.texto.trim();
          const anclas = vacio ? [] : meta?.anclas ?? moverAnclas(previo.documento.texto, documento.texto, previo.anclas);
          const deHistoria = tr.getMeta('history$') || tr.getMeta('paste') || tr.getMeta('preventUpdate') || !tr.selection.empty;
          const tecleando = tr.docChanged && !meta && !deHistoria
            ? palabraEnCurso(documento.texto, aTexto(documento, tr.selection.from))
            : meta?.quieto || tr.docChanged ? null : previo.tecleando;
          const p = puente();
          const escribiendo = meta?.alSalir || vacio ? null
            : tr.docChanged && (!meta || meta.sigue) && !deHistoria ? aTexto(documento, tr.selection.from) : tr.docChanged ? null : previo.escribiendo;
          // Al cerrar la oración no hace falta esperar la pausa.
          const asentada = tr.docChanged ? escribiendo == null || oracionCerrada(documento.texto.slice(0, escribiendo)) : meta?.releer ? previo.asentada : true;
          const dictando = tr.docChanged && !meta && Date.now() - (p.dictando ?? 0) < PAUSA_AL_DICTAR;
          return leer(state.doc, previo, { puente: p, tecleando, anclas, jala: meta && 'jala' in meta ? meta.jala : previo.jala, escribiendo, asentada, documento, sinDibujar: dictando ? tr.mapping : null });
        },
      },
      props: {
        decorations(state) { return CLAVE_LECTURA.getState(state).deco; },
        // "* " al empezar un renglón abre contexto, no una viñeta (esa va con "-").
        handleTextInput(view, desde, hasta, escrito) {
          const { $from } = view.state.selection;
          return escrito === ' ' && desde === hasta && $from.parent.type.name === 'paragraph' && $from.parentOffset === 1 && $from.parent.textBetween(0, 1) === '*';
        },
        handleDOMEvents: {
          focus: (view) => { requestAnimationFrame(() => !view.isDestroyed && puente()?.alLeer(view)); return false; },
          blur: (view) => {
            requestAnimationFrame(() => {
              if (view.isDestroyed) return;
              if (CLAVE_LECTURA.getState(view.state).escribiendo != null) asentar(view);
              puente()?.alLeer(view);
            });
            return false;
          },
          // Más de una letra de golpe sin ser un pegado: dictado o el teclado del teléfono.
          beforeinput: (_view, evento) => {
            const p = puente();
            if (p && (evento.inputType === 'insertDictationResult' || (evento.inputType === 'insertText' && (evento.data?.length ?? 0) > 1))) p.dictando = Date.now();
            return false;
          },
          pointerdown: (view, evento) => tomarCapsula(view, evento, puente()),
          mousedown: (view, evento) => {
            const c = capsulaEn(view, evento.target);
            // Correr una fecha o abrir el menú con el dedo no mueve el cursor
            // ni abre el teclado.
            if (!c || c.k === 'cab' || !(c.k === 'fec' || c.k === 'dur' || puente()?.conDedo)) return false;
            evento.preventDefault();
            return true;
          },
        },
      },
      view: (view) => {
        let espera = 0;
        return {
          update(v, antes) {
            const estado = CLAVE_LECTURA.getState(v.state);
            if (estado === CLAVE_LECTURA.getState(antes) && antes.selection.eq(v.state.selection)) return;
            window.clearTimeout(espera);
            if (estado.tecleando || !estado.asentada || estado.porDibujar) {
              espera = window.setTimeout(() => {
                if (!v.isDestroyed && !v.composing) v.dispatch(v.state.tr.setMeta(CLAVE_LECTURA, { quieto: true }).setMeta('addToHistory', false));
              }, estado.porDibujar ? PAUSA_AL_DICTAR : PAUSA_AL_ESCRIBIR);
            }
            puente()?.alLeer(v);
          },
          destroy() { window.clearTimeout(espera); },
        };
      },
    })];
  },
});

// ── Corregir al terminar la palabra ─────────────────────────────────────────
// Va en su propio paso del historial: ⌘Z devuelve lo que se tecleó.
function corregirAntes(view, puente) {
  if (!puente || view.composing || !view.state.selection.empty) return false;
  const { documento, nota } = CLAVE_LECTURA.getState(view.state);
  const c = aTexto(documento, view.state.selection.from);
  const linea = documento.texto.slice(0, c);
  const palabra = linea.match(/\p{L}{3,}$/u)?.[0];
  if (!palabra || /[@#$/]$/.test(linea.slice(0, -palabra.length))) return false;
  const obra = puente.taller.de(proyectoEn(nota, c, puente.base));
  const bien = obra && corregirPalabra(obra, palabra, linea.slice(0, -palabra.length));
  if (!bien) return false;
  const hasta = view.state.selection.from;
  view.dispatch(closeHistory(view.state.tr.insertText(bien, hasta - palabra.length, hasta)));
  return true;
}

export const CorregirAlTerminar = Extension.create({
  name: 'corregirAlTerminar',
  // Al final: antes van las viñetas, los tipos y las piezas de los menús.
  priority: 10,
  addOptions() { return { puente: () => null }; },
  addProseMirrorPlugins() {
    const puente = () => this.options.puente();
    return [new Plugin({
      key: new PluginKey('corregirAlTerminar'),
      props: {
        handleTextInput(view, desde, hasta, texto) {
          const p = puente();
          if (!p || view.composing || desde !== hasta || texto.length !== 1) return false;
          // Tras aceptar una sugerencia, o a una persona con @, el espacio ya está:
          // el que se teclea no lo repite y la coma va antes.
          const conEspacio = /^[ \u00a0]$/.test(view.state.doc.textBetween(Math.max(0, desde - 1), desde));
          const trasPieza = conEspacio && view.state.doc.resolve(desde - 1).nodeBefore?.type.name === 'referencia';
          if (trasPieza && texto === ' ') return true;
          if (p.espacioPuesto && conEspacio && texto === ' ') { p.espacioPuesto = false; return true; }
          if ((p.espacioPuesto || trasPieza) && conEspacio && /[,.;:]/.test(texto)) {
            p.espacioPuesto = false;
            view.dispatch(view.state.tr.insertText(texto, desde - 1, desde));
            return true;
          }
          p.espacioPuesto = false;
          if (!/[\s.,;:]/.test(texto) || !corregirAntes(view, p)) return false;
          view.dispatch(view.state.tr.insertText(texto).scrollIntoView());
          return true;
        },
      },
    })];
  },
});

// ── Tocar una cápsula ───────────────────────────────────────────────────────
function capsulaEn(view, nodo) {
  const el = nodo instanceof Element ? nodo.closest('.np-cap') : null;
  if (!el || !view.dom.contains(el)) return null;
  const pos = view.posAtDOM(el.firstChild ?? el, 0);
  const { documento, nota } = CLAVE_LECTURA.getState(view.state);
  const i = aTexto(documento, pos);
  const c = nota.capsulas.find((x) => i >= x.i && i < x.i + x.l);
  return c ? { ...c, el } : null;
}

// Dónde se ve una cápsula, para colgar su menú o el hilo hacia el plan.
export function cajaDe(view, capsula) {
  const { documento } = CLAVE_LECTURA.getState(view.state);
  const a = view.coordsAtPos(aPosicion(documento, capsula.i), 1);
  const b = view.coordsAtPos(aPosicion(documento, capsula.i + capsula.l, true), -1);
  const mismaLinea = Math.abs(a.top - b.top) < 4;
  return { left: mismaLinea ? a.left : b.left - 8, right: b.right, top: b.top, bottom: b.bottom };
}

// Un toque abre el menú; en una fecha o unos días, arrastrar los corre.
function tomarCapsula(view, evento, puente) {
  if (!puente || evento.button > 0) return false;
  const capsula = capsulaEn(view, evento.target);
  if (!capsula || capsula.k === 'cab') return false;
  puente.conDedo = evento.pointerType !== 'mouse';
  const seCorre = capsula.k === 'fec' || capsula.k === 'dur';
  const dicho = CLAVE_LECTURA.getState(view.state).nota.texto.slice(capsula.i, capsula.i + capsula.l);
  const x0 = evento.clientX;
  const y0 = evento.clientY;
  let paso = 0;
  let movida = false;
  const mover = (e) => {
    const dx = e.clientX - x0;
    if (!movida && Math.hypot(dx, e.clientY - y0) < 5) return;
    movida = true;
    if (!seCorre) return;
    if (!paso) puente.alCorrer(true);
    const k = Math.round(dx / PIXELES_POR_DIA);
    if (k === paso) return;
    paso = k;
    const actual = CLAVE_LECTURA.getState(view.state).nota.capsulas.find((c) => c.k === capsula.k && c.i === capsula.i);
    const cambio = actual && puente.correrCapsula({ ...capsula, l: actual.l }, dicho, k);
    if (cambio) reemplazar(view, cambio, { jala: capsula.i });
  };
  const terminar = (e) => {
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', terminar);
    window.removeEventListener('pointercancel', terminar);
    if (movida) { if (seCorre) { puente.alCorrer(false); soltar(view); } return; }
    // Después del toque: un globo abierto durante el toque se cierra con él.
    if (e.type === 'pointerup') window.setTimeout(() => { if (!view.isDestroyed) puente.abrirMenu(capsula, view); });
  };
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', terminar);
  window.addEventListener('pointercancel', terminar);
  return false;
}
