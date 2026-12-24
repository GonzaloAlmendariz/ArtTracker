// Una semana de alguien, lista para dibujar: sus actividades juntas por
// proyecto, cada una sobre los días que ocupa de lunes a viernes. La usan Carga
// › Esta semana y el detalle de Próximas semanas. Lectura pura, sin React.
import { addDays, enEsperaDeOtro } from './domain.js';
import { esperaActiva } from './esperas.js';
import { columnaDe } from './equipo-semanas.js';

const entre = (n) => Math.max(0, Math.min(4, n));

// `actividades`: [{ kind, a, inicio, fin, proyecto }]. Lo que ya debía terminar
// no tiene días propios: ocupa la semana entera y va primero.
export function carrilesDeSemana(actividades, { lunes, hoy }) {
  const grupos = new Map();
  for (const x of actividades) {
    const pasada = x.a.estado !== 'hecha' && x.fin < hoy;
    // En espera de otro, o abierta hasta cumplir algo: no es atraso.
    const vencida = pasada && !esperaActiva(x.a);
    const desde = pasada ? 0 : entre(columnaDe(x.inicio, lunes));
    const hasta = pasada ? 4 : Math.max(desde, entre(columnaDe(x.fin, lunes, 'fin')));
    // En un solo día el nombre no cabe dentro: va al lado que tiene sitio.
    const lado = hasta > desde ? 'dentro' : desde <= 2 ? 'despues' : 'antes';
    if (!grupos.has(x.proyecto.id)) grupos.set(x.proyecto.id, { proyecto: x.proyecto, carriles: [] });
    grupos.get(x.proyecto.id).carriles.push({
      ...x, vencida, enEspera: enEsperaDeOtro(x.a), desde, hasta, lado,
      viene: !pasada && x.inicio < lunes,
      sigue: !pasada && x.fin > addDays(lunes, 6),
    });
  }
  const orden = (p, q) => Number(q.vencida) - Number(p.vencida) || p.desde - q.desde || q.hasta - p.hasta || p.fin.localeCompare(q.fin);
  for (const g of grupos.values()) g.carriles.sort(orden);
  return [...grupos.values()].sort((p, q) => orden(p.carriles[0], q.carriles[0]) || p.proyecto.nombre.localeCompare(q.proyecto.nombre, 'es'));
}

// Lo que se cruza con una semana cualquiera (sin arrastrar lo vencido).
export const cruzaSemana = ({ inicio, fin }, lunes) => inicio <= addDays(lunes, 6) && fin >= lunes;
