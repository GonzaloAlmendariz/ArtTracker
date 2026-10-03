// Redacción de una entrada de Bitácora. Ya no hay modo «editar» y modo «vista
// previa»: el lienzo aplica el formato mientras se escribe, así que lo que se
// ve es el resultado final. La traducción al texto ligero que se persiste vive
// en `bitacora-richtext.js`; aquí solo se compone el campo.
import { PLANTILLA_REUNION } from '../../lib/bitacora-format.js';
import EditorRico from '../../components/EditorRico.jsx';

const LIMITE_TEXTO = 3000;

export default function BitacoraEditor({ value, onChange, tipo, personas = [], entregables = [], actividades = [] }) {
  return (
    <section className="bitacora-editor" aria-label="Editor de la entrada">
      <header className="bitacora-editor-cabecera">
        <div>
          <span className="micro-label">Contenido</span>
          {/* Las teclas, dibujadas, en vez de una oración que las enumere. */}
          <p className="bitacora-editor-teclas" aria-label="Teclas del editor: @ persona, $ fecha, # plan, / tipo de línea">
            <span><kbd>@</kbd> persona</span>
            <span><kbd>$</kbd> fecha</span>
            <span><kbd>#</kbd> plan</span>
            <span><kbd>/</kbd> tipo de línea</span>
          </p>
        </div>
        <span className="tnum bitacora-editor-limite">{value.length} / {LIMITE_TEXTO}</span>
      </header>
      <EditorRico
        value={value}
        onChange={onChange}
        limite={LIMITE_TEXTO}
        personas={personas}
        entregables={entregables}
        actividades={actividades}
        etiqueta="Detalle de la entrada"
        placeholder="Escribe lo sucedido, los acuerdos o la información que conviene conservar…"
        acciones={tipo === 'reunion' ? (
          <button
            type="button"
            className="bitacora-template-btn"
            onClick={() => onChange(PLANTILLA_REUNION)}
            disabled={value === PLANTILLA_REUNION}
          >
            Plantilla de reunión
          </button>
        ) : null}
      />
    </section>
  );
}
