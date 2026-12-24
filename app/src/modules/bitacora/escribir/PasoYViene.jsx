// Encima del plan, en la reunión: qué pasó en la semana y qué viene. Es lo que se
// cuenta antes de anotar los acuerdos (dueño, 23 dic). En el teléfono se ve uno a
// la vez, para que los acuerdos queden a la vista sin bajar. Cada lista se desliza
// dentro de su tarjeta: ver más no mueve el plan de su sitio. `accionDe`: en el
// reporte del día, tocar una línea la escribe en la hoja.
import { useState } from 'react';
import ComoVa from '../../../components/ComoVa.jsx';
import { GrupoDeLineas, LineaConFecha, LineaDeCambio, seDice } from '../../../components/LineasDeProyecto.jsx';
import { ViewSwitch } from '../../../components/ui.jsx';
import { juntarRepetidos } from '../../../lib/insumo-reunion.js';
import { useEnTelefono } from '../../../lib/use-en-telefono.js';

export default function PasoYViene({ semana, porId, accionDe = null }) {
  const enTelefono = useEnTelefono();
  const [cual, setCual] = useState('paso');
  const partes = [
    { id: 'paso', titulo: semana.titulo, vacio: 'Sin cambios', items: (accionDe ? semana.paso : juntarRepetidos(semana.paso)).filter(seDice), dibujar: (c, i) => <LineaDeCambio key={i} c={c} porId={porId} accion={accionDe?.(c)} /> },
    { id: 'viene', titulo: 'Lo que viene', vacio: 'Nada con fecha', items: semana.viene, dibujar: (e) => <LineaConFecha key={e.id} e={e} porId={porId} conHoy={semana.esHoy !== false} /> },
  ];
  const comoVa = (semana.salud || semana.equipo) && <ComoVa salud={semana.salud} equipo={semana.equipo} porId={porId} />;
  const lista = (p, titulo) => <GrupoDeLineas key={p.id} titulo={titulo} Titulo="h2" vacio={p.vacio} desliza={p.titulo} items={p.items} dibujar={p.dibujar} />;
  if (enTelefono) {
    return (
      <div className="np-resumen es-una">
        <section aria-label={partes.find((p) => p.id === cual).titulo}>
          <ViewSwitch label="Contenido" value={cual} onChange={setCual} options={partes.map((p) => ({ id: p.id, label: p.titulo }))} />
          {cual === 'paso' && comoVa}
          {partes.filter((p) => p.id === cual).map((p) => lista(p, null))}
        </section>
      </div>
    );
  }
  return (
    <div className="np-resumen">
      {partes.map((p) => <section key={p.id} aria-label={p.titulo}>{p.id === 'paso' && comoVa ? <><h2>{p.titulo}</h2>{comoVa}{lista(p, null)}</> : lista(p, p.titulo)}</section>)}
    </div>
  );
}
