// Bajo un insumo pendiente: la actividad que lo necesita para empezar y cuánto
// margen queda. Si se acaba, se pregunta una vez si la actividad se mueve, con lo
// que pasaría con las entregas (dueño, 25 dic 2026).
import { useToast } from '@astryxdesign/core/Toast';
import { Button } from '@astryxdesign/core/Button';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { AntesAhora, Hueco } from '../../components/Piezas.jsx';
import { fmtCorto } from '../../lib/domain.js';
import { IconAgregar, IconEstadoVencido } from '../../lib/icons.js';
import { actividadPropuesta, efectoEnEntregas, margenDelInsumo, moverPorInsumo } from '../../lib/insumo-que-mueve.js';
import { aplicar } from '../../lib/operaciones/index.js';
import { useDescartadas } from '../../lib/use-descartadas.js';
import '../../components/puntos-sin-marcar.css';
import './margen-de-insumo.css';

// `parte`: "linea", bajo el nombre; "aviso", la pregunta a lo ancho de la fila.
export default function MargenDeInsumo({ parte, data, proyecto, insumo, hoy, mutate }) {
  const toast = useToast();
  const [descartadas, descartar] = useDescartadas(proyecto.id);
  const operar = (d, op, args) => { const r = aplicar(d, { op, args }, { canal: 'interfaz' }); return r.ok ? r.datos : d; };
  const vincular = (cambio) => (d) => operar(d, 'insumo.vincular_actividad', { proyectoId: proyecto.id, insumoId: insumo.id, ...cambio });

  const propuesta = actividadPropuesta(data, proyecto.id, insumo);
  if (propuesta) {
    if (parte === 'aviso' || descartadas.includes(`insumo:${insumo.id}:${propuesta.clave}`)) return null;
    return (
      <Hueco Icon={IconAgregar} className="insumo-hace-falta" onClick={() => aplicarConDeshacer({
        toast, mutate, colecciones: ['proyectos'], uniqueID: 'insumo-actividad', cambio: vincular({ tipo: propuesta.kind, id: propuesta.id }),
        mensaje: `"${insumo.nombre}" hace falta para "${propuesta.nombre}"`,
      })}>{`Hace falta para "${propuesta.nombre}"`}</Hueco>
    );
  }
  const margen = margenDelInsumo(data, proyecto.id, insumo, hoy);
  if (!margen) return null;
  const { actividad } = margen;
  const luego = `insumo-luego:${insumo.id}:${hoy}`;
  if (!margen.agotado || insumo.seMantiene === actividad.inicio || descartadas.includes(luego)) {
    return parte === 'aviso' ? null : (
      <span className="insumo-margen">
        Hace falta para <b>{actividad.nombre}</b>, {margen.agotado ? `prevista para el ${fmtCorto(actividad.inicio)}` : margen.dias === 1 ? '1 día hábil de margen' : `${margen.dias} días hábiles de margen`}
      </span>
    );
  }
  if (parte === 'linea') return null;
  const args = moverPorInsumo(data, proyecto.id, insumo, hoy);
  const mover = (d) => operar(d, 'actividad.mover', args);
  const despues = mover(data);
  const efecto = despues === data ? [] : efectoEnEntregas(data, despues, proyecto.id, hoy);
  const inicio = args.inicio ?? args.fecha;
  return (
    <section className="aviso-revision insumo-aviso" aria-label={`Sin margen: ${insumo.nombre}`}>
      <IconEstadoVencido aria-hidden="true" />
      <div>
        <strong>Sin margen para "{actividad.nombre}"</strong>
        {despues === data ? <p>El plan no deja moverla al {fmtCorto(inicio)}. Se cambia en el Cronograma.</p> : (
          <ul>
            <li><AntesAhora antes={fmtCorto(actividad.inicio)} ahora={fmtCorto(inicio)}>Empieza</AntesAhora></li>
            {efecto.map((e) => (
              <li key={e.id}><AntesAhora antes={fmtCorto(e.antes)} ahora={fmtCorto(e.ahora)}>{e.noLlega ? `${e.nombre}, no llegaría a su fecha` : e.nombre}</AntesAhora></li>
            ))}
            {efecto.length === 0 && <li>Ninguna entrega cambia de fecha</li>}
          </ul>
        )}
      </div>
      <span className="insumo-aviso-botones">
        {despues !== data && (
          <Button label="Mover" variant="secondary" size="sm" onClick={() => aplicarConDeshacer({
            toast, mutate, colecciones: ['proyectos', 'macros', 'micros'], uniqueID: 'insumo-actividad', cambio: mover,
            mensaje: `"${actividad.nombre}" empieza el ${fmtCorto(inicio)}`,
          })} />
        )}
        <Button label="Se mantiene" variant="ghost" size="sm" onClick={() => mutate(vincular({ tipo: actividad.kind, id: actividad.id, seMantiene: actividad.inicio }))} />
        <Button label="Decidir después" variant="ghost" size="sm" onClick={() => descartar([luego])} />
      </span>
    </section>
  );
}
