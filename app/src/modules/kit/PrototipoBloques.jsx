// Prototipo (solo desarrollo): acta con bloques tipo Scratch, pero escrita.
// Sirve para decidir si el modelo híbrido entra a Reuniones; no toca datos.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { TextSelection } from '@tiptap/pm/state';
import { Button } from '@astryxdesign/core/Button';
import MenuReferencias from '../../components/MenuReferencias.jsx';
import { ModuleHeading } from '../../components/ui.jsx';
import { fmtCorto, hoyISO } from '../../lib/domain.js';
import { sugerenciasDeFecha } from '../../lib/fechas-naturales.js';
import { IconKit } from '../../lib/icons.js';
import { Bloque, Hueco, Pieza, extensionesDeTeclas } from './prototipo-bloques-editor.js';
import {
  ESTADOS_CIERRE, PLAZOS_DIFUSOS, RESPONSABLES_ESPECIALES, TIPOS_BLOQUE,
  cosasSueltas, documentoATextoLigero, textoLigeroADocumento,
} from './prototipo-bloques-modelo.js';
import './prototipo-bloques.css';

const PERSONAS = [
  { id: 'p-renzo', nombre: 'Renzo', detalle: 'Analista' },
  { id: 'p-kamila', nombre: 'Kamila', detalle: 'Analista' },
  { id: 'p-ulises', nombre: 'Ulises', detalle: 'Campo' },
];

// Imita la forma de un bloque real de acta (instrumento en cierre, precampo,
// roles, coordinaciones) con nombres ficticios. El segundo proyecto está
// vacío a propósito: es donde se prueba escribir desde cero.
const EJEMPLO = `## Encuesta de convivencia — Sede Norte

**Estado:** instrumento en cierre; precampo por armar.

- [ ] Pedir los comentarios finales a la asesora @[Renzo](persona:p-renzo) @[Hoy](fecha:${hoyISO()})
- [ ] Testear la lógica de saltos @[Equipo](responsable:equipo) @[Esta semana](plazo:esta-semana)
- [ ] Verificar la fecha de inicio en los comunicados @[Verificado · ${fmtCorto(hoyISO())}](estado:verificado@${hoyISO()})
- [ ] Compartir los criterios de control de campo del año pasado

**Reunión acordada:** con el área de campo — conteo de aplicadores y roles

**Rol:** @[Ulises](persona:p-ulises) monitoreo y contacto diario con aplicadores

**Coordinación:** oficina de comunicaciones — comunicado con la fecha de campo

**Dependencia:** el comunicado externo del 19 condiciona la fecha de capacitación

**Hito:** capacitación de aplicadores @[Esta semana](plazo:esta-semana)

## Estudio de egresados — Sede Sur

`;

const NORMALIZAR = (texto) => String(texto).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const coincide = (etiqueta, consulta) => !consulta || NORMALIZAR(etiqueta).includes(NORMALIZAR(consulta.trim()));
const LARGO_MAXIMO = 24;

function buscarBloques(consulta) {
  if (consulta.length > LARGO_MAXIMO) return [];
  return [...TIPOS_BLOQUE, { tipo: 'parrafo', etiqueta: 'Texto normal', detalle: 'Quitar el tipo' }]
    .filter((tipo) => coincide(tipo.etiqueta, consulta))
    .map((tipo) => ({ clase: 'bloque', valor: tipo.tipo, tipo: tipo.tipo, etiqueta: tipo.etiqueta, detalle: tipo.detalle, grupo: 'Bloques' }));
}

function buscarCierres(consulta) {
  if (consulta.length > LARGO_MAXIMO) return [];
  const hoy = hoyISO();
  return ESTADOS_CIERRE
    .filter((estado) => coincide(estado.etiqueta, consulta))
    .map((estado) => ({
      clase: 'estado',
      valor: `${estado.valor}@${hoy}`,
      etiqueta: `${estado.etiqueta} · ${fmtCorto(hoy)}`,
      detalle: estado.cierra ? 'Cierra el pendiente' : 'Sigue abierto',
      grupo: 'Cierre',
    }));
}

function buscarReferencias(consulta) {
  if (consulta.length > LARGO_MAXIMO) return [];
  const personas = PERSONAS.filter((persona) => coincide(persona.nombre, consulta)).map((persona) => ({
    clase: 'persona', valor: persona.id, etiqueta: persona.nombre, detalle: persona.detalle, grupo: 'Personas',
  }));
  const especiales = RESPONSABLES_ESPECIALES.filter((item) => coincide(item.etiqueta, consulta)).map((item) => ({
    clase: 'responsable', valor: item.valor, etiqueta: item.etiqueta, detalle: 'Responsable', grupo: 'Personas',
  }));
  const plazos = PLAZOS_DIFUSOS.filter((item) => coincide(item.etiqueta, consulta)).map((item) => ({
    clase: 'plazo', valor: item.valor, etiqueta: item.etiqueta, detalle: 'Plazo sin día', grupo: 'Plazos',
  }));
  const fechas = sugerenciasDeFecha(consulta).slice(0, 4).map((fecha) => ({
    clase: 'fecha', valor: fecha.valor, etiqueta: fecha.etiqueta, detalle: fecha.detalle, grupo: 'Fechas',
  }));
  return [...personas, ...especiales, ...plazos, ...fechas];
}

// Una línea libre al final para seguir escribiendo después del último bloque.
function documentoInicial(contenido) {
  const doc = textoLigeroADocumento(contenido);
  if (doc.content.at(-1)?.type !== 'paragraph') doc.content.push({ type: 'paragraph' });
  return doc;
}

export default function PrototipoBloques() {
  const [menu, setMenu] = useState(null);
  const [documento, setDocumento] = useState(null);
  const [idaVuelta, setIdaVuelta] = useState(null);
  const raizRef = useRef(null);
  const menuRef = useRef(null);
  const comandoRef = useRef(null);
  useEffect(() => { menuRef.current = menu; }, [menu]);

  const elegir = useCallback((posicion) => {
    const opcion = menuRef.current?.items?.[posicion];
    if (opcion && comandoRef.current) comandoRef.current(opcion);
  }, []);

  const puente = useCallback(() => ({
    onStart: (props) => {
      comandoRef.current = props.command;
      setMenu({ items: props.items, indice: 0, rect: props.clientRect?.() ?? null });
    },
    onUpdate: (props) => {
      comandoRef.current = props.command;
      setMenu((actual) => ({
        items: props.items,
        indice: actual && actual.items.length === props.items.length ? actual.indice : 0,
        rect: props.clientRect?.() ?? null,
      }));
    },
    onKeyDown: ({ event }) => {
      const actual = menuRef.current;
      if (!actual?.items?.length) return false;
      const total = actual.items.length;
      if (event.key === 'ArrowDown') { setMenu((p) => ({ ...p, indice: (p.indice + 1) % total })); return true; }
      if (event.key === 'ArrowUp') { setMenu((p) => ({ ...p, indice: (p.indice - 1 + total) % total })); return true; }
      if (event.key === 'Enter' || event.key === 'Tab') { elegir(actual.indice); return true; }
      if (event.key === 'Escape') { setMenu(null); return true; }
      return false;
    },
    onExit: () => setMenu(null),
  }), [elegir]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2] }, italic: false, strike: false, code: false, codeBlock: false,
        link: false, underline: false, bulletList: false, orderedList: false, listItem: false, blockquote: false,
      }),
      Placeholder.configure({ placeholder: 'Escribe, o pulsa / para elegir un bloque…' }),
      Bloque, Hueco, Pieza,
      ...extensionesDeTeclas({ buscarReferencias, buscarBloques, buscarCierres, puente }),
    ],
    content: documentoInicial(EJEMPLO),
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { class: 'editor-rico-superficie bitacora-contenido pb-superficie', 'aria-label': 'Acta con bloques' },
      // Clic en un hueco vacío: abre el «@» ahí mismo.
      handleClickOn(vista, _pos, nodo, nodoPos) {
        if (nodo.type.name !== 'hueco' || nodo.attrs.valor) return false;
        const tr = vista.state.tr.insertText('@', nodoPos);
        tr.setSelection(TextSelection.create(tr.doc, nodoPos + 1));
        vista.dispatch(tr);
        vista.focus();
        return true;
      },
    },
    onUpdate: ({ editor: instancia }) => { setDocumento(instancia.getJSON()); setIdaVuelta(null); },
  }, []);

  // Primera lectura del documento, cuando el editor ya existe (en `onCreate`
  // llegaría antes de que el componente termine de montarse).
  useEffect(() => {
    if (editor) setDocumento(editor.getJSON());
  }, [editor]);

  const texto = useMemo(() => (documento ? documentoATextoLigero(documento) : ''), [documento]);
  const { sueltas, resumen } = useMemo(() => cosasSueltas(documento), [documento]);

  const irA = (indice) => {
    if (!editor) return;
    let destino = null;
    editor.state.doc.forEach((_nodo, desplazamiento, posicion) => {
      if (posicion === indice) destino = desplazamiento + 1;
    });
    if (destino !== null) editor.chain().focus().setTextSelection(destino).scrollIntoView().run();
  };

  const cargar = (contenido) => {
    editor?.commands.setContent(documentoInicial(contenido));
    setDocumento(editor?.getJSON() ?? null);
    setIdaVuelta(null);
  };

  // La prueba de que sigue siendo texto: se relee lo guardado y se compara.
  const releer = () => {
    if (!editor) return;
    const antes = documentoATextoLigero(editor.getJSON());
    editor.commands.setContent(textoLigeroADocumento(antes));
    const despues = documentoATextoLigero(editor.getJSON());
    setDocumento(editor.getJSON());
    setIdaVuelta(antes === despues ? 'identico' : 'difiere');
  };

  return (
    <section className="pb-pagina" ref={raizRef}>
      <ModuleHeading
        eyebrow="Prototipo · solo desarrollo"
        title="Acta con bloques"
        description="Escribes como siempre; / da tipo a la línea, @ pone persona, fecha o plazo, $ anota el cierre."
        Icon={IconKit}
      />
      <div className="pb-herramientas">
        <Button label="Cargar ejemplo" variant="secondary" onClick={() => cargar(EJEMPLO)} />
        <Button label="Empezar en blanco" variant="secondary" onClick={() => cargar('## Proyecto\n\n')} />
        <Button label="Releer desde el texto" variant="ghost" onClick={releer} />
        {idaVuelta && (
          <span className={`pb-idavuelta is-${idaVuelta}`} role="status">
            {idaVuelta === 'identico' ? 'Ida y vuelta: idéntico' : 'Ida y vuelta: cambió algo'}
          </span>
        )}
      </div>
      <div className="pb-cuerpo">
        <div className="editor-rico pb-editor">
          <EditorContent editor={editor} className="editor-rico-lienzo" />
        </div>
        <aside className="pb-lateral" aria-label="Lectura del acta">
          <section className="pb-panel">
            <h2>Cosas sueltas</h2>
            <p className="pb-cifras">
              {resumen.pendientes} pendientes · {resumen.cerrados} cerrados · <strong>{resumen.sueltas} sueltas</strong>
            </p>
            {sueltas.length ? (
              <ul className="pb-sueltas">
                {sueltas.map((suelta) => (
                  <li key={suelta.indice}>
                    <button type="button" onClick={() => irA(suelta.indice)}>
                      <span className="pb-suelta-texto">{suelta.texto}</span>
                      <small>{[suelta.proyecto, ...suelta.faltas].filter(Boolean).join(' · ')}</small>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="pb-vacio">Nada suelto: todo pendiente tiene dueño y plazo.</p>}
          </section>
          <section className="pb-panel">
            <h2>Teclas</h2>
            <dl className="pb-teclas">
              <dt><kbd>/</kbd></dt><dd>Tipo de bloque: Estado, Enviado, Pendiente, Acuerdo, Reunión, Coordinación, Dependencia, Rol, Hito</dd>
              <dt><kbd>@</kbd></dt><dd>Persona, Equipo, Sin asignar, fecha o plazo. En un Pendiente llena su hueco</dd>
              <dt><kbd>$</kbd></dt><dd>Cierre en línea: Listo, Verificado, En curso, Esperando, Bloqueado</dd>
              <dt><kbd>↵</kbd></dt><dd>En un Pendiente abre el siguiente; en uno vacío vuelve a texto</dd>
            </dl>
          </section>
        </aside>
      </div>
      <section className="pb-panel pb-guardado">
        <h2>Lo que se guarda</h2>
        <pre>{texto}</pre>
      </section>
      <MenuReferencias items={menu?.items} indice={menu?.indice ?? 0} rect={menu?.rect} ancla={raizRef} onElegir={elegir} />
    </section>
  );
}
