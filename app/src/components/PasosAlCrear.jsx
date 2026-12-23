// Pasos opcionales al crear una micro (dueño, 23 dic): apagado, la micro no
// lleva pasos y a quien la hace no se le pide ninguno; encendido, se escriben
// uno por línea o se traen de una lista guardada. Después de creada se editan
// en su detalle (components/PasosYAprobacion.jsx).
//   valor: null (sin pasos) | texto con un paso por línea
import { Switch } from '@astryxdesign/core/Switch';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { MAX_PASOS, pasosDesdeTextos, pasosTipoDe } from '../lib/pasos.js';

export default function PasosAlCrear({ data, valor, onCambio }) {
  const lleva = typeof valor === 'string';
  const cuantos = lleva ? pasosDesdeTextos(valor).length : 0;
  const tipos = pasosTipoDe(data);
  const traer = (id) => {
    const tipo = tipos.find((item) => item.id === id);
    if (tipo) onCambio([valor?.trim(), ...tipo.pasos].filter(Boolean).join('\n'));
  };
  return (
    <>
      <Switch label="Con pasos para marcar" value={lleva} onChange={(encendido) => onCambio(encendido ? '' : null)} />
      {lleva && (
        <>
          <TextArea label="Pasos, uno por línea" value={valor} rows={4} maxLength={4000}
            placeholder={'Descargar la base del día\nRevisar duplicados'} onChange={onCambio} />
          {cuantos > MAX_PASOS && <p className="panel-hint" role="alert">Caben hasta {MAX_PASOS} pasos y hay {cuantos}.</p>}
          {tipos.length > 0 && (
            <Selector label="Traer una lista guardada" placeholder="Elegir lista"
              options={tipos.map((tipo) => ({ value: tipo.id, label: `${tipo.nombre} (${tipo.pasos.length})` }))}
              value={undefined} onChange={traer} />
          )}
        </>
      )}
    </>
  );
}
