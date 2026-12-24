// Lo que el plan ya dice que se envía, listo para agregarse como entregable.
// `vacio`: es el comienzo de un proyecto sin entregables; si no, son las filas
// punteadas al final de la lista.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '../../components/ui.jsx';
import { IconAgregar, IconCerrar, IconEntregable } from '../../lib/icons.js';
import { fmtSegunAnio } from '../../lib/domain.js';

export default function EntregablesDelPlan({ propuestas, hoy, vacio = false, onAgregar, onDescartar, onLibre }) {
  const [nombre, setNombre] = useState('');
  return (
    <section className="del-plan" data-vacio={vacio || undefined} aria-label="Envíos que ya están en el plan">
      <h3 className="micro-label">Envíos que ya están en el plan</h3>
      <ul>
        {propuestas.map((p) => (
          <li key={p.clave}>
            <IconEntregable aria-hidden="true" />
            <span className="del-plan-nombre"><strong>{p.nombre}</strong>{p.origen && <small>{p.origen}</small>}</span>
            <time className="tnum" dateTime={p.fecha}>{fmtSegunAnio(p.fecha, hoy)}</time>
            <span className="del-plan-acciones">
              <Button label={`Agregar ${p.nombre}`} variant="secondary" size="sm" onClick={() => onAgregar([p])}>Agregar</Button>
              <IconButton label={`Quitar la propuesta ${p.nombre}`} tooltip="Quitar" Icon={IconCerrar} onClick={() => onDescartar(p.clave)} />
            </span>
          </li>
        ))}
        {vacio && (
          <li>
            <form className="del-plan-libre" onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) onLibre(nombre.trim()); }}>
              <IconAgregar aria-hidden="true" />
              <input className="input" value={nombre} maxLength={160} placeholder="Otro entregable" aria-label="Otro entregable" onChange={(e) => setNombre(e.target.value)} />
              {nombre.trim() && <Button label="Continuar" type="submit" variant="ghost" size="sm" />}
            </form>
          </li>
        )}
      </ul>
      {vacio && propuestas.length > 1 && (
        <Button label={`Agregar los ${propuestas.length}`} variant="primary" onClick={() => onAgregar(propuestas)} />
      )}
    </section>
  );
}
