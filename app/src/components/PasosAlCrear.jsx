// Pasos opcionales al crear una micro (dueño, 23 dic): apagado, la micro no
// lleva pasos y a quien la hace no se le pide ninguno; encendido, se arma la
// lista (EditorPasos) o se trae una guardada. Después de creada se editan en
// su detalle (components/PasosYAprobacion.jsx).
//   valor: null (sin pasos) | { pasos: [{ id, texto }], nuevo: texto a medio escribir }
import { Switch } from '@astryxdesign/core/Switch';
import { Selector } from '@astryxdesign/core/Selector';
import EditorPasos from './EditorPasos.jsx';
import { MAX_PASOS, pasosDesdeTextos, pasosTipoDe } from '../lib/pasos.js';

// Lo que se guarda: los textos en orden, con el que quedó escrito sin agregar.
export const textosDePasos = (valor) => (valor
  ? [...valor.pasos.map((paso) => paso.texto.trim()), valor.nuevo.trim()].filter(Boolean).slice(0, MAX_PASOS) : null);

export default function PasosAlCrear({ data, valor, onCambio }) {
  const tipos = pasosTipoDe(data);
  const cambiar = (hacer) => onCambio((actual) => (actual ? { ...actual, ...hacer(actual) } : actual));
  const agregar = (textos) => cambiar(({ pasos }) => ({ pasos: [...pasos, ...pasosDesdeTextos(textos)].slice(0, MAX_PASOS) }));
  return (
    <>
      <Switch label="Con pasos para marcar" value={Boolean(valor)} onChange={(encendido) => onCambio(() => (encendido ? { pasos: [], nuevo: '' } : null))} />
      {valor && (
        <>
          <EditorPasos enVivo pasos={valor.pasos} nuevo={valor.nuevo}
            onNuevo={(nuevo) => cambiar(() => ({ nuevo }))}
            onAgregar={agregar}
            onEditar={(id, texto) => cambiar(({ pasos }) => ({ pasos: pasos.map((paso) => (paso.id === id ? { ...paso, texto } : paso)) }))}
            onQuitar={(id) => cambiar(({ pasos }) => ({ pasos: pasos.filter((paso) => paso.id !== id) }))}
            onOrdenar={(orden) => cambiar(({ pasos }) => ({ pasos: orden.map((id) => pasos.find((paso) => paso.id === id)).filter(Boolean) }))} />
          {tipos.length > 0 && (
            <Selector label="Traer una lista guardada" placeholder="Elegir lista"
              options={tipos.map((tipo) => ({ value: tipo.id, label: `${tipo.nombre} (${tipo.pasos.length})` }))}
              value={undefined} onChange={(id) => agregar(tipos.find((tipo) => tipo.id === id)?.pasos ?? [])} />
          )}
        </>
      )}
    </>
  );
}
