// El nombre en la cabecera del detalle: se lee y, con el lápiz, se cambia ahí.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';

export default function NombreDelDetalle({ nombre, palabra, editando, onCerrar, onGuardar }) {
  if (!editando) return <h3>{nombre}</h3>;
  return <Editor nombre={nombre} palabra={palabra} onCerrar={onCerrar} onGuardar={onGuardar} />;
}

function Editor({ nombre, palabra, onCerrar, onGuardar }) {
  const [texto, setTexto] = useState(nombre);
  const limpio = texto.trim();
  return (
    <form className="nombre-del-detalle"
      onKeyDown={(e) => { if (e.key !== 'Escape') return; e.preventDefault(); e.stopPropagation(); onCerrar(); }}
      onSubmit={(e) => { e.preventDefault(); if (limpio && limpio !== nombre) onGuardar({ nombre: limpio }); onCerrar(); }}>
      <TextInput label={`Nombre del ${palabra}`} value={texto} onChange={setTexto} hasAutoFocus />
      <span>
        <Button label="Cancelar" variant="ghost" size="sm" onClick={onCerrar} />
        <Button label="Guardar" type="submit" variant="secondary" size="sm" isDisabled={!limpio || limpio === nombre} />
      </span>
    </form>
  );
}
