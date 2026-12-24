// De qué proyectos se habla en una reunión: uno por fila, con su botón para
// quitarlo, y un selector para agregar otro.
import { Selector } from '@astryxdesign/core/Selector';
import { IconCerrar } from '../lib/icons.js';
import IconoProyecto from './IconoProyecto.jsx';
import { opcionProyecto, renderOpcionTarjeta } from './OpcionTarjeta.jsx';
import { IconButton } from './ui.jsx';
import './proyectos-de-reunion.css';

export default function ProyectosDeReunion({ proyectos, elegidos, alCambiar }) {
  const suyos = elegidos.map((id) => proyectos.find((p) => p.id === id)).filter(Boolean);
  const otros = proyectos.filter((p) => !elegidos.includes(p.id)).map(opcionProyecto);
  return (
    <div className="pdr">
      {suyos.length > 0 && <span className="pdr-rotulo">Proyectos</span>}
      {suyos.length > 0 && (
        <ul>
          {suyos.map((p) => (
            <li key={p.id}>
              <IconoProyecto proyecto={p} size="compacto" /><span>{p.nombre}</span>
              <IconButton label={`Quitar ${p.nombre}`} tooltip="Quitar" Icon={IconCerrar} onClick={() => alCambiar(elegidos.filter((id) => id !== p.id))} />
            </li>
          ))}
        </ul>
      )}
      {otros.length > 0 && (
        <Selector
          key={elegidos.length}
          label={suyos.length ? 'Agregar otro proyecto' : 'Proyecto'}
          isLabelHidden={suyos.length > 0}
          placeholder={suyos.length ? 'Agregar otro proyecto' : 'Selecciona el proyecto del que se habla'}
          options={otros}
          renderOption={renderOpcionTarjeta}
          hasSearch={otros.length > 8}
          searchPlaceholder="Buscar proyecto"
          value={undefined}
          onChange={(id) => { if (id) alCambiar([...elegidos, id]); }}
        />
      )}
    </div>
  );
}
