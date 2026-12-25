// Editor de una lista de pasos (dueño, 23 dic: «no hacerlo con enters, sino
// tener una UI específica para eso»): una fila por paso, con su número, que se
// escribe ahí mismo, se arrastra para ordenar y se quita; abajo, la fila para
// agregar otro. Lo usan la creación de una micro y el detalle de la actividad.
//   pasos: [{ id, texto, hecho? }]
//   nuevo/onNuevo: el texto de la fila de agregar, que guarda quien lo usa,
//     para no perderlo si se da por terminado sin tocar «Agregar».
//   enVivo: cada tecla llega a quien lo usa (un formulario sin guardar aún);
//     sin él, el cambio se guarda al salir del campo.
//   enfocarNuevo: al abrir, el cursor queda en la fila de agregar.
import { useRef, useState } from 'react';
import { IconAgregar, IconArrastrar, IconCerrar, IconHecha } from '../lib/icons.js';
import { MAX_PASOS, MAX_TEXTO_PASO, pasosDesdeTextos } from '../lib/pasos.js';
import { useArrastreDeLista } from '../lib/use-arrastre-de-lista.js';
import { useGuardarAlSalir } from './useGuardarAlSalir.js';
import './editor-pasos.css';

// Un campo que crece con su texto, para leer entero un paso largo. El renglón
// lo da el espejo (data-texto en ::after); no admite saltos de línea.
function CampoPaso({ campoRef, largo = MAX_TEXTO_PASO, value, onCambio, ...props }) {
  return (
    <span className="editor-pasos-campo" data-texto={value}>
      <textarea ref={campoRef} className="editor-pasos-texto" rows={1} value={value} maxLength={largo}
        onChange={(evento) => onCambio(evento.target.value.replace(/\s*\n\s*/g, ' '))} {...props} />
    </span>
  );
}

function FilaPaso({ nombre, largo, paso, numero, total, arrastrando, enVivo, onEditar, onQuitar, onMover, onAgarrar, alSeguir }) {
  // Se guarda al salir del campo; vacía, vuelve a lo que decía.
  const [texto, setTexto] = useState(null);
  const limpio = texto?.trim();
  const guardarPendiente = useGuardarAlSalir(limpio && limpio !== paso.texto ? () => onEditar(paso.id, limpio) : null);
  const guardar = () => { guardarPendiente(); setTexto(null); };
  return (
    <li data-paso={paso.id} data-arrastrando={arrastrando || undefined} data-hecho={paso.hecho || undefined}>
      <button type="button" className="editor-pasos-agarre" disabled={total < 2}
        aria-label={`Mover el ${nombre} ${numero}: ${paso.texto}. Flechas arriba y abajo`}
        onPointerDown={(evento) => onAgarrar(evento, paso.id)}
        onKeyDown={(evento) => {
          if (evento.key !== 'ArrowUp' && evento.key !== 'ArrowDown') return;
          evento.preventDefault();
          onMover(paso.id, evento.key === 'ArrowUp' ? -1 : 1);
        }}>
        <IconArrastrar aria-hidden="true" />
      </button>
      <span className="editor-pasos-numero tnum" aria-hidden="true">{paso.hecho ? <IconHecha /> : numero}</span>
      <CampoPaso largo={largo} value={texto ?? paso.texto} aria-label={`${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${numero}`}
        onCambio={(escrito) => (enVivo ? onEditar(paso.id, escrito) : setTexto(escrito))}
        onBlur={guardar}
        onKeyDown={(evento) => {
          if (evento.key === 'Enter' && !evento.metaKey && !evento.ctrlKey) { evento.preventDefault(); guardar(); alSeguir(); }
          else if (evento.key === 'Enter') guardar();
          else if (evento.key === 'Escape' && texto !== null) { evento.preventDefault(); evento.stopPropagation(); setTexto(null); }
        }} />
      <button type="button" className="editor-pasos-quitar" aria-label={`Quitar el ${nombre} ${numero}: ${paso.texto}`} onClick={() => onQuitar(paso.id)}>
        <IconCerrar aria-hidden="true" />
      </button>
    </li>
  );
}

// `nombre`, `maximo` y `largo`: para otra lista con las mismas filas.
export default function EditorPasos({ nombre = 'paso', maximo = MAX_PASOS, largo = MAX_TEXTO_PASO, enVivo = false, enfocarNuevo = false, pasos, nuevo, onNuevo, onAgregar, onEditar, onQuitar, onOrdenar }) {
  const listaRef = useRef(null);
  const nuevoRef = useRef(null);
  const ids = pasos.map((paso) => paso.id);
  const { arrastre, agarrar, mover } = useArrastreDeLista({ listaRef, ids, dato: 'paso', onOrdenar });
  const visibles = arrastre ? arrastre.orden.map((id) => pasos.find((paso) => paso.id === id)).filter(Boolean) : pasos;
  const libres = maximo - pasos.length;

  const agregar = (texto) => {
    const textos = pasosDesdeTextos(texto).map((paso) => paso.texto).slice(0, libres);
    if (textos.length) onAgregar(textos);
    onNuevo('');
    requestAnimationFrame(() => {
      nuevoRef.current?.focus({ preventScroll: true });
      nuevoRef.current?.scrollIntoView({ block: 'nearest' });
    });
  };

  return (
    <div className="editor-pasos">
      {pasos.length > 0 && (
        <ol ref={listaRef} aria-label={`${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}s, en orden`}>
          {visibles.map((paso, i) => (
            <FilaPaso key={paso.id} nombre={nombre} largo={largo} paso={paso} numero={i + 1} total={pasos.length} arrastrando={arrastre?.id === paso.id} enVivo={enVivo}
              onEditar={onEditar} onQuitar={onQuitar} onMover={mover} onAgarrar={agarrar}
              alSeguir={() => nuevoRef.current?.focus()} />
          ))}
        </ol>
      )}
      {libres > 0 ? (
        <div className="editor-pasos-nuevo">
          <span className="editor-pasos-numero tnum" aria-hidden="true">{pasos.length + 1}</span>
          <CampoPaso campoRef={nuevoRef} largo={largo} value={nuevo} aria-label={`Nuevo ${nombre}`} placeholder={`Nuevo ${nombre}`} autoFocus={enfocarNuevo} onCambio={onNuevo}
            onPaste={(evento) => {
              // Una lista pegada desde otro lado entra repartida en pasos.
              const pegado = evento.clipboardData.getData('text');
              if (!/\n/.test(pegado.trim())) return;
              evento.preventDefault();
              agregar(`${nuevo}${pegado}`);
            }}
            onKeyDown={(evento) => {
              if (evento.key !== 'Enter' || evento.metaKey || evento.ctrlKey) return;
              evento.preventDefault();
              if (nuevo.trim()) agregar(nuevo);
            }} />
          <button type="button" className="btn-ghost editor-pasos-agregar" disabled={!nuevo.trim()} onClick={() => agregar(nuevo)}>
            <IconAgregar aria-hidden="true" />Agregar
          </button>
        </div>
      ) : <p className="panel-hint">Hasta {maximo} {nombre}s.</p>}
    </div>
  );
}
