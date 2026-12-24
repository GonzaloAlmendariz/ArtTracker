// Quién va antes y quién sigue (dueño, 23 dic: «no está del 100 claro el
// responsable ni quién espera»). Tres renglones: el paso anterior, el propio y
// el siguiente, cada uno con su papel, el nombre completo y en qué va.
import { Avatar } from './ui.jsx';
import { MarcaEstado } from './Estado.jsx';
import { diaEnFrase } from '../lib/revision.js';

const conMayuscula = (texto) => String(texto ?? '').replace(/^./, (c) => c.toUpperCase());

function Renglon({ data, papel, nombre, personas, propio = false, children }) {
  const quienes = personas.map((id) => (data.responsables ?? []).find((r) => r.id === id)).filter(Boolean);
  return (
    <li data-propio={propio || undefined}>
      <span className="cadena-tarea-avatares">{quienes.slice(0, 2).map((r) => <Avatar key={r.id} resp={r} />)}</span>
      <span className="cadena-tarea-texto">
        <small>{papel}</small>
        <strong>{quienes.length ? quienes.map((r) => r.nombre).join(', ') : 'Sin responsable'}</strong>
        {!propio && <span>{nombre}</span>}
      </span>
      <span className="cadena-tarea-estado">{children}</span>
    </li>
  );
}

export default function CadenaDeTarea({ data, cadena, actividad, personas, estado, hoy }) {
  const { antes, sigue } = cadena;
  return (
    <ol className="cadena-tarea" aria-label="Orden de las actividades">
      {antes && (
        <Renglon data={data} papel="Actividad anterior" nombre={antes.nombre} personas={antes.personas}>
          {antes.hecha ? <MarcaEstado tono="hecho">Terminada</MarcaEstado> : <MarcaEstado tono="espera">Sin terminar</MarcaEstado>}
        </Renglon>
      )}
      <Renglon data={data} papel="Tu actividad" nombre={actividad.nombre} personas={personas} propio>
        <MarcaEstado tono={estado.tono}>{conMayuscula(estado.texto)}</MarcaEstado>
      </Renglon>
      {sigue && (
        <Renglon data={data} papel="Actividad siguiente" nombre={sigue.nombre} personas={sigue.personas}>
          {sigue.inicio && <span className="tnum">{sigue.inicio < hoy ? 'Debía empezar' : 'Empieza'} {diaEnFrase(sigue.inicio, hoy)}</span>}
        </Renglon>
      )}
    </ol>
  );
}
