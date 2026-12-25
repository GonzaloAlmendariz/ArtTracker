// Catálogos editables: categorías (crear/renombrar/color/eliminar) y estados
// de proyecto (nombre y color; los ids son fijos porque cargan semántica de
// flujo). Los colores salen de la paleta profesional asignable de la identidad.
import { useRef, useState } from 'react';
import { Dialog } from './DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { PALETA_ASIGNABLE } from '../lib/domain.js';
import { conNombreDe } from '../lib/ficha-persona.js';
import * as mut from '../lib/mutators.js';
import { IconAgregar, IconEliminar } from '../lib/icons.js';
import { cambioDeshacible } from '../lib/deshacer.js';
import { estiloAsignable, IconButton } from './ui.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import './catalogos.css';

export function SelectorColor({ valor, onChange, etiqueta }) {
  return (
    <div className="cat-paleta" role="radiogroup" aria-label={`Color de ${etiqueta}`}>
      {PALETA_ASIGNABLE.map((c) => (
        <button
          key={c.id}
          role="radio"
          aria-checked={valor === c.hex}
          aria-label={c.nombre}
          title={c.nombre}
          className={`cat-swatch ${valor === c.hex ? 'is-activo' : ''}`}
          style={{ background: c.hex }}
          onClick={() => onChange(c.hex)}
        />
      ))}
    </div>
  );
}

// Cada fila muestra su color en una sola muestra; la paleta se abre al
// pulsarla y se cierra al elegir (dueño, 13 dic): con las once muestras
// siempre a la vista, un toque de más cambiaba el color de una categoría, y
// en pantallas angostas la paleta se apilaba en columna.
// Un nombre que ya tiene otra fila no se guarda: queda el que había.
function FilaCatalogo({ item, etiqueta, lista, onNombre, onColor, onEliminar }) {
  const [paleta, setPaleta] = useState(false);
  const antes = useRef('');
  const [repetido, setRepetido] = useState(null); // lo escrito, mientras repite otro nombre
  const [aviso, setAviso] = useState('');
  const cambiar = (nombre) => {
    const otra = conNombreDe(lista, nombre, item.id);
    setRepetido(otra ? nombre : null);
    setAviso(otra ? `Ya existe "${otra.nombre}". Se conserva "${antes.current}".` : '');
    onNombre(otra ? antes.current : nombre);
  };
  const nombreColor = PALETA_ASIGNABLE.find((c) => c.hex === item.color)?.nombre ?? 'Color';
  return (
    <div className="cat-fila">
      <span className="chip cat-vista" style={estiloAsignable(item.color)}>{item.nombre || '—'}</span>
      <input
        className="input cat-nombre"
        value={repetido ?? item.nombre}
        aria-invalid={repetido !== null || undefined}
        aria-label={`Nombre de ${etiqueta}`}
        onChange={(e) => cambiar(e.target.value)}
        onFocus={() => { antes.current = item.nombre; setAviso(''); }}
        // Un nombre vacío dejaría el estado o la categoría sin rótulo en toda la app.
        onBlur={() => { setRepetido(null); if (!item.nombre.trim() && antes.current.trim()) onNombre(antes.current); }}
      />
      <button
        type="button"
        className="cat-color"
        aria-expanded={paleta}
        aria-label={`Cambiar el color de ${item.nombre || etiqueta} (ahora ${nombreColor})`}
        title={paleta ? 'Cerrar la paleta' : 'Cambiar el color'}
        onClick={() => setPaleta((v) => !v)}
      >
        <span className="cat-color-muestra" style={{ background: item.color }} aria-hidden="true" />
      </button>
      {onEliminar
        ? <IconButton danger label={`Eliminar ${item.nombre}`} Icon={IconEliminar} onClick={onEliminar} />
        : <span aria-hidden="true" />}
      {aviso && <p className="cat-repetido" role="status">{aviso}</p>}
      {paleta && (
        <div className="cat-fila-paleta">
          <SelectorColor valor={item.color} etiqueta={item.nombre || etiqueta} onChange={(hex) => { onColor(hex); setPaleta(false); }} />
        </div>
      )}
    </div>
  );
}

export default function Catalogos({ data, mutate, onCerrar }) {
  const [nueva, setNueva] = useState('');
  const cat = data.catalogos;
  const nuevaRepetida = Boolean(conNombreDe(cat.categorias, nueva));
  // Borrar una categoría la quita de los proyectos que la usaban. El aviso
  // con Deshacer vive dentro del diálogo (U22): un aviso flotante quedaría
  // detrás del modal y no se podría pulsar.
  const [eliminada, setEliminada] = useState(null);
  const eliminarCategoria = (categoria) => {
    const afectados = new Set(data.proyectos.filter((p) => p.categoriaId === categoria.id).map((p) => p.id));
    const deshacible = cambioDeshacible(mut.delCategoria(categoria.id), {
      siCambioDespues: (d) => ({
        ...d,
        catalogos: { ...d.catalogos, categorias: [...d.catalogos.categorias.filter((c) => c.id !== categoria.id), categoria] },
        proyectos: d.proyectos.map((p) => (afectados.has(p.id) && !p.categoriaId ? { ...p, categoriaId: categoria.id } : p)),
      }),
    });
    mutate(deshacible.aplicar);
    setEliminada({
      deshacible,
      mensaje: `Se eliminó "${categoria.nombre}"${afectados.size ? `. ${afectados.size} ${afectados.size === 1 ? 'proyecto quedó' : 'proyectos quedaron'} sin categoría` : ''}.`,
    });
  };

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-catalog)">
      <AppDialogHeader
        title="Catálogos"
        subtitle="Categorías de estudio y estados de proyecto, con su nombre y color"
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo form-stack">
        <section aria-label="Categorías">
          <h3 className="micro-label cat-titulo">Categorías de estudio</h3>
          {cat.categorias.map((c) => (
            <FilaCatalogo
              key={c.id}
              item={c}
              etiqueta="la categoría"
              lista={cat.categorias}
              onNombre={(v) => mutate(mut.updCategoria(c.id, { nombre: v }))}
              onColor={(v) => mutate(mut.updCategoria(c.id, { color: v }))}
              onEliminar={() => eliminarCategoria(c)}
            />
          ))}
          {eliminada && (
            <p className="cat-deshacer" role="status">
              {eliminada.mensaje}
              <button type="button" className="btn-ghost" onClick={() => { mutate(eliminada.deshacible.deshacer); setEliminada(null); }}>Deshacer</button>
            </p>
          )}
          <div className="cat-nueva">
            <TextInput label="Nueva categoría" isLabelHidden placeholder="Nueva categoría (p. ej. Evaluación de impacto)"
              status={nuevaRepetida ? { type: 'error', message: 'Ya existe una categoría con este nombre.' } : undefined}
              value={nueva} onChange={setNueva} />
            <Button label="Agregar" variant="secondary" icon={<IconAgregar aria-hidden="true" />}
              isDisabled={!nueva.trim() || nuevaRepetida}
              onClick={() => {
                const usados = new Set(cat.categorias.map((c) => c.color));
                const libre = PALETA_ASIGNABLE.find((p) => !usados.has(p.hex)) ?? PALETA_ASIGNABLE[0];
                mutate(mut.addCategoria({ nombre: nueva.trim(), color: libre.hex }));
                setNueva('');
              }} />
          </div>
        </section>
        <section aria-label="Estados de proyecto">
          <h3 className="micro-label cat-titulo">Estados de proyecto</h3>
          <p className="cat-hint">Puedes cambiar el nombre y el color. El orden, la carga y la atenuación dependen del estado.</p>
          {cat.estadosProyecto.map((e) => (
            <FilaCatalogo
              key={e.id}
              item={e}
              etiqueta="el estado"
              lista={cat.estadosProyecto}
              onNombre={(v) => mutate(mut.updEstadoCatalogo(e.id, { nombre: v }))}
              onColor={(v) => mutate(mut.updEstadoCatalogo(e.id, { color: v }))}
            />
          ))}
        </section>
        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
