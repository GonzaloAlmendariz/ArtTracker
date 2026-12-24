// La lista del Plan con su línea de tiempo: en la Mac, el espacio entre las
// fechas y la persona lleva la barra de cada actividad, sus entregas y el día
// de hoy. Es solo para leer; con el detalle abierto, ese espacio es del detalle.
import { useMemo } from 'react';
import { entregableCerrado, hoyISO, rangoMicro } from '../../lib/domain.js';
import { avanceDeMacro, partesDelNombre } from '../../lib/lista-del-plan.js';
import { estadoDeTramo, lineaDeProyecto, lugarEn, ventanaDeLineas } from '../../lib/linea-proyecto.js';
import { entregableVencido } from '../../lib/revision.js';
import LineaProyecto, { EjeLinea } from '../../components/LineaProyecto.jsx';
import './linea-en-lista.css';

export function useLineaDelPlan(data, proyecto) {
  const hoy = hoyISO();
  return useMemo(() => {
    const linea = lineaDeProyecto(data, proyecto, hoy);
    const micros = data.micros.filter((mi) => mi.proyectoId === proyecto.id).map(rangoMicro).filter((r) => r.inicio && r.fin);
    const extremos = [linea, ...micros];
    return ventanaDeLineas(extremos, hoy, { entera: Boolean(linea.fin && linea.fin < hoy) });
  }, [data, proyecto, hoy]);
}

export const EjeDelPlan = ({ ventana }) => (ventana
  ? <div className="plan-linea-eje" aria-hidden="true"><span className="plan-linea"><EjeLinea ventana={ventana} hoy={hoyISO()} /></span></div>
  : null);

// Los meses y el día de hoy cruzan toda la fase, sin cortarse entre filas.
export function FondoDelPlan({ ventana }) {
  if (!ventana) return null;
  const hoy = hoyISO();
  return (
    <span className="plan-linea plan-linea-fondo" aria-hidden="true">
      {ventana.meses.filter((m) => m.empieza).map((m) => <i key={m.dia} style={{ left: `${lugarEn(ventana, m.dia)}%` }} />)}
      {hoy <= ventana.hasta && <b style={{ left: `${lugarEn(ventana, hoy)}%` }} />}
    </span>
  );
}

// Una serie dibuja un tramo por cada entrega.
export function BarraDeFila({ ventana, actividad, kind, entregables = [], serie = null }) {
  if (!ventana) return null;
  const hoy = hoyISO();
  const tramo = (x, tipo) => {
    const { inicio, fin } = tipo === 'macro' ? x : rangoMicro(x);
    return inicio && fin && {
      id: x.id, nombre: x.nombre, inicio, fin,
      estado: estadoDeTramo(x, inicio, fin, hoy),
    };
  };
  const tramos = (serie ? serie.map((x) => tramo(x, 'micro')) : [tramo(actividad, kind)]).filter(Boolean);
  if (!tramos.length) return null;
  const entregas = entregables.filter((e) => e.fecha && !e.porDefinir)
    .map((e) => ({ id: e.id, nombre: e.nombre, fecha: e.fecha, estado: entregableCerrado(e) ? 'hecha' : entregableVencido(e, hoy) ? 'atrasada' : 'por-venir' }));
  return (
    <span className="plan-linea plan-linea-fila" data-macro={kind === 'macro' || undefined} aria-hidden="true">
      <LineaProyecto linea={{ tramos, entregas, inicio: null, fin: null, final: null }} ventana={{ ...ventana, meses: [] }} hoy="9999-12-31" color="var(--p-color)" />
    </span>
  );
}

// Un tramo por micro: hecha, en curso o por hacer. Con muchas, se angostan.
export function TramosDeMacro({ micros }) {
  const cuentan = micros.filter((mi) => !mi.noAplica);
  if (cuentan.length < 2) return null;
  const { hechas, total } = avanceDeMacro(cuentan);
  const orden = { hecha: 0, en_curso: 1 };
  return (
    <span className="macro-tramos" role="img" aria-label={`${hechas} de ${total} micros hechas`} title={`${hechas} de ${total} hechas`}>
      {[...cuentan].sort((a, b) => (orden[a.estado] ?? 2) - (orden[b.estado] ?? 2)).map((mi) => <i key={mi.id} data-estado={mi.estado} />)}
    </span>
  );
}

// Lo que el nombre repite de su macro va en gris; se lee entero.
export function NombreDeMicro({ nombre, macro }) {
  const [propio, repetido] = partesDelNombre(nombre, macro);
  return <span>{propio}{repetido && <span className="nombre-repetido">{repetido}</span>}</span>;
}
