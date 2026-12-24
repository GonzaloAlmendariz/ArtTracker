// Los archivos que incluye un entregable: se leen y, con el lápiz, coordinación
// los agrega, ordena y quita por filas. Mientras no los fije, salen del nombre.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import EditorPasos from './EditorPasos.jsx';
import { IconButton } from './ui.jsx';
import { IconArchivo, IconEditar } from '../lib/icons.js';
import { MAX_PIEZAS, MAX_TEXTO_PIEZA, normalizarPiezas, piezasDe } from '../lib/piezas-de-entrega.js';
import './contenido-entrega.css';

const conId = (piezas) => piezas.map((texto, i) => ({ id: `pieza-${i}-${texto}`, texto }));

export default function ContenidoEntrega({ entregable, editando = false, onEditar = null, onGuardar = null }) {
  const piezas = piezasDe(entregable);
  if (editando && onGuardar) return <Editor piezas={piezas} onCerrar={() => onEditar(false)} onGuardar={onGuardar} />;
  if (!piezas.length) return null;
  return (
    <section className="contenido-entrega" aria-label="Archivos que incluye">
      <header>
        <h4 className="micro-label">Archivos que incluye</h4>
        {onEditar && <IconButton label="Editar los archivos que incluye" tooltip="Editar" Icon={IconEditar} onClick={() => onEditar(true)} />}
      </header>
      <ul>{piezas.map((p) => <li key={p}><IconArchivo aria-hidden="true" />{p}</li>)}</ul>
    </section>
  );
}

function Editor({ piezas, onCerrar, onGuardar }) {
  const [filas, setFilas] = useState(() => conId(piezas));
  const [nuevo, setNuevo] = useState('');
  const guardar = () => { onGuardar(normalizarPiezas([...filas.map((f) => f.texto), nuevo])); onCerrar(); };
  return (
    <section className="contenido-entrega" aria-label="Editar los archivos que incluye">
      <h4 className="micro-label">Archivos que incluye</h4>
      <EditorPasos enVivo nombre="archivo" maximo={MAX_PIEZAS} largo={MAX_TEXTO_PIEZA} pasos={filas} nuevo={nuevo} onNuevo={setNuevo}
        onAgregar={(textos) => setFilas((f) => [...f, ...textos.map((texto, i) => ({ id: `nueva-${Date.now()}-${i}`, texto }))])}
        onEditar={(id, texto) => setFilas((f) => f.map((x) => (x.id === id ? { ...x, texto } : x)))}
        onQuitar={(id) => setFilas((f) => f.filter((x) => x.id !== id))}
        onOrdenar={(orden) => setFilas((f) => orden.map((id) => f.find((x) => x.id === id)))} />
      <div className="contenido-entrega-acciones">
        <Button label="Cancelar" variant="ghost" size="sm" onClick={onCerrar} />
        <Button label="Guardar" variant="secondary" size="sm" onClick={guardar} />
      </div>
    </section>
  );
}
