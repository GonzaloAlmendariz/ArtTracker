// Crear algo a partir de una nota (una macro, una micro, una reunión): la app
// propone el nombre ya limpio —sin la fecha, la persona ni la hora, que van en
// sus campos— y el dueño lo ajusta antes de confirmar (dueño, 1 oct: «la opción
// de definir un título aunque la app ya detecte responsable y fecha»).
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import './panel-nombrar.css';

export default function PanelNombrar({
  etiqueta, nombreInicial = '', detalle = null, textoConfirmar, ariaLabel, onConfirmar, onCancelar, children = null,
}) {
  const [nombre, setNombre] = useState(nombreInicial);
  const limpio = nombre.trim();
  return (
    <form
      className="panel-nombrar"
      aria-label={ariaLabel}
      onSubmit={(event) => {
        event.preventDefault();
        if (limpio) onConfirmar(limpio);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onCancelar();
      }}
    >
      <TextInput label={etiqueta} value={nombre} onChange={setNombre} size="sm" hasAutoFocus />
      {/* Lo que se decide además del nombre (dónde va, con qué nace). */}
      {children}
      {detalle && <p>{detalle}</p>}
      <span className="panel-nombrar-acciones">
        <Button label="Cancelar" type="button" variant="ghost" size="sm" onClick={onCancelar} />
        <Button
          label={textoConfirmar}
          type="submit"
          variant="primary"
          size="sm"
          isDisabled={!limpio}
          tooltip={limpio ? undefined : 'Escribe un nombre para crearlo'}
        />
      </span>
    </form>
  );
}
