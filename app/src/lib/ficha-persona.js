// Lo que se lee en Equipo › Personas además de las semanas (24 dic 2026): las
// cifras que filtran las tarjetas, lo que cambió de fecha y lo hecho desde el
// lunes. Lecturas puras, sin React.
import { addDays, diffDays, lunesDe } from './domain.js';
import { actividadesAbiertasDe } from './equipo-semanas.js';
import { terminadoDesde } from './graficos-trabajo.js';
import { agruparMovimientosSeguidos } from './historial-actividad.js';
import { nombreComparable } from './reuniones.js';

// Cada cifra con su gente; la que sería cero no sale. `dias`: persona → miDia().
export const enRevisionDe = (dia) => (dia?.avisadas ?? []).filter((x) => x.tono === 'revision').length;
export function cifrasDePersonas(personas, { cargas, dias }) {
  const quienes = (cumple) => new Set(personas.filter((p) => cumple(cargas.get(p.id), dias.get(p.id))).map((p) => p.id));
  return [
    { id: 'atraso', etiqueta: 'con atraso', tono: 'alerta', ids: quienes((_, dia) => dia?.grupos.atrasado.length > 0) },
    { id: 'demas', etiqueta: 'con carga de más', tono: 'alerta', ids: quienes((c) => c && c.dias > c.capacidad) },
    { id: 'revision', etiqueta: 'en revisión', ids: quienes((_, dia) => enRevisionDe(dia) > 0) },
    { id: 'espera', etiqueta: 'en espera', ids: quienes((_, dia) => dia?.grupos.espera.length > 0) },
    { id: 'espacio', etiqueta: 'con espacio', ids: quienes((c) => c && !c.ausencia && !c.sinTerminar && c.dias < c.capacidad) },
  ].filter((x) => x.ids.size);
}

// Sus actividades abiertas que cambiaron de fecha final en los últimos días:
// de cuándo a cuándo y por qué. Lo que volvió a su fecha no cuenta.
export function cambiosDeFecha(data, personaId, hoy, { ultimos = 7 } = {}) {
  const desde = addDays(hoy, -ultimos);
  return actividadesAbiertasDe(data, personaId).flatMap((x) => {
    const pasos = agruparMovimientosSeguidos(x.a.historial)
      .filter((h) => String(h.cuando).slice(0, 10) >= desde)
      .flatMap((h) => h.cambios.filter((c) => c.campo === (x.kind === 'micro' ? 'fecha' : 'fin') && c.de && c.a).map((c) => ({ ...c, motivo: h.motivo ?? null })));
    if (!pasos.length) return [];
    const dias = diffDays(pasos[0].de, pasos.at(-1).a);
    if (!dias) return [];
    return [{
      kind: x.kind, id: x.a.id, nombre: x.a.nombre, proyecto: x.proyecto, antes: pasos[0].de, ahora: pasos.at(-1).a, dias,
      motivo: pasos.findLast((p) => p.motivo)?.motivo ?? null,
    }];
  }).sort((a, b) => Math.abs(b.dias) - Math.abs(a.dias) || a.nombre.localeCompare(b.nombre, 'es'));
}

export const hechoDesdeElLunes = (data, personaId, hoy) => terminadoDesde(data, personaId, lunesDe(hoy), hoy);

// Lo que ya se llama así en una lista, sin mirar tildes ni mayúsculas.
export function conNombreDe(lista, nombre, menos = null) {
  const buscado = nombreComparable(nombre ?? '');
  return buscado ? lista.find((x) => x.id !== menos && nombreComparable(x.nombre) === buscado) ?? null : null;
}

// Quien ya está con ese nombre, activo o retirado. null si nadie.
export function conEseNombre(data, nombre, menos = null) {
  const buscado = nombreComparable(nombre ?? '');
  if (!buscado) return null;
  const iguales = data.responsables.filter((p) => p.id !== menos && nombreComparable(p.nombre) === buscado);
  return iguales.find((p) => p.estado !== 'retirado') ?? iguales[0] ?? null;
}
