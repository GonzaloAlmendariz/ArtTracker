// Enfoque del dueño (F5, decisión «tú + un grupo»): recorta una lista a lo que
// le toca a él o a su equipo y, si lo pide, a los proyectos aprobados. Lectura
// pura: no muta datos. El perfil vive en `data.ajustes` (miResponsableId,
// miGrupoId) y se elige en Equipo › Personas.
import { diffDays, fechaDeEntrega, hoyISO, normalizarAjustes, responsablesDeEntregable } from './domain.js';
import { proyectoAprobado, proyectoOperativo } from './project-lifecycle.js';
import { CONTROL_PULSO_LABEL, coordinadoresDeProyecto } from './fechas-clave.js';
import { compromisosDelArea } from './compromisos.js';
import { registroDeDecisiones } from './decisiones.js';
import { aCargoDe } from './jerarquia.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

export const ALCANCES_ENFOQUE = Object.freeze(['todo', 'mi-equipo', 'yo']);
export const ALCANCE_ENFOQUE_LABEL = Object.freeze({ todo: 'Todo', 'mi-equipo': 'Mi equipo', yo: 'Yo' });
export const AVISO_SIN_PERFIL = 'Elige quién eres en Equipo › Personas';

// La app la usa una sola persona: quien marcó «Soy yo» en Equipo es quien
// registra reuniones y entradas, y no hace falta preguntarlo en cada diálogo.
// Sin perfil elegido, los diálogos siguen ofreciendo la lista con este aviso.
export const autorDeRegistro = (data) => miPerfil(data).yo?.id ?? null;
export const AVISO_QUIEN_REGISTRA = 'Marca "Soy yo" en Equipo › Personas y no se volverá a preguntar.';

export const normalizarAlcance = (valor) => (ALCANCES_ENFOQUE.includes(valor) ? valor : 'todo');

// Quién es el dueño y quiénes forman su equipo. Un id que ya no existe (o un
// integrante retirado) se lee como vacío. El equipo son los integrantes del
// grupo elegido, más él mismo y quienes tiene a cargo en la jerarquía (U33),
// directos e indirectos.
export function miPerfil(data) {
  const ajustes = normalizarAjustes(data?.ajustes);
  const responsables = lista(data?.responsables);
  const yo = responsables.find((persona) => persona.id === ajustes.miResponsableId && persona.estado !== 'retirado') ?? null;
  const grupo = lista(data?.gruposEquipo).find((item) => item.id === ajustes.miGrupoId) ?? null;
  const idsEquipo = new Set(grupo ? responsables.filter((persona) => persona.grupoId === grupo.id).map((persona) => persona.id) : []);
  if (yo) {
    idsEquipo.add(yo.id);
    for (const id of aCargoDe(data, yo.id)) idsEquipo.add(id);
  }
  return {
    yo,
    grupo,
    idsYo: new Set(yo ? [yo.id] : []),
    idsEquipo,
    disponible: { todo: true, 'mi-equipo': idsEquipo.size > 0, yo: Boolean(yo) },
  };
}

// El alcance que de verdad se aplica: sin perfil, «Mi equipo» y «Yo» leen todo.
export function alcanceEfectivo(data, alcance, perfil = miPerfil(data)) {
  const pedido = normalizarAlcance(alcance);
  return perfil.disponible[pedido] ? pedido : 'todo';
}

export const responsablesDelItem = (item) => [...new Set([
  ...lista(item?.responsableIds),
  item?.responsableId,
].filter(Boolean))];

// Filtro reutilizable. Persona = yo; equipo = integrantes del grupo + yo. Un
// ítem sin responsable queda fuera de «Mi equipo» y «Yo». «Solo aprobados»
// deja fuera lo que no pertenece a un proyecto aprobado (también lo que no
// tiene proyecto).
export function filtrarPorEnfoque(items, data, {
  alcance = 'todo',
  soloAprobados = false,
  responsablesDe = responsablesDelItem,
  proyectoIdDe = (item) => item?.proyectoId ?? null,
} = {}) {
  const perfil = miPerfil(data);
  const efectivo = alcanceEfectivo(data, alcance, perfil);
  const ids = efectivo === 'yo' ? perfil.idsYo : efectivo === 'mi-equipo' ? perfil.idsEquipo : null;
  const aprobados = soloAprobados
    ? new Set(lista(data?.proyectos).filter(proyectoAprobado).map((proyecto) => proyecto.id))
    : null;
  return lista(items).filter((item) =>
    (!aprobados || aprobados.has(proyectoIdDe(item)))
    && (!ids || responsablesDe(item).some((id) => ids.has(id))));
}

// «Qué se viene» (coordination.js › compromisosHorizonte) ya viene agrupado:
// se filtran sus ítems y se recalculan semanas y conteos sin tocar el orden.
export function filtrarHorizonte(horizonte, filtrar) {
  const conservar = new Set(filtrar([...lista(horizonte?.vencidos), ...lista(horizonte?.proximos)]));
  const proximos = lista(horizonte?.proximos).filter((item) => conservar.has(item));
  return {
    ...horizonte,
    vencidos: lista(horizonte?.vencidos).filter((item) => conservar.has(item)),
    proximos,
    semanas: lista(horizonte?.semanas)
      .map((semana) => ({ ...semana, items: semana.items.filter((item) => conservar.has(item)) }))
      .filter((semana) => semana.items.length > 0),
    en7: proximos.filter((item) => item.dias <= 7).length,
    en14: proximos.filter((item) => item.dias <= 14).length,
    en30: proximos.length,
  };
}

const ruta = (proyectoId, seccion, consulta = '') =>
  `/proyectos/${encodeURIComponent(proyectoId)}/${seccion}${consulta}`;

// Estados de seguimiento que ya no piden nada.
const SEGUIMIENTO_CERRADO = new Set(['resuelto', 'registrado']);
const SEGUIMIENTO_ABIERTO = new Set(['requiere_accion', 'en_seguimiento', 'diferida', 'escalada']);
function decisionEnSeguimiento(item) {
  const seguimiento = item?.seguimiento;
  if (!seguimiento || SEGUIMIENTO_CERRADO.has(seguimiento.estado)) return false;
  return Boolean(seguimiento.fecha || seguimiento.responsableId || SEGUIMIENTO_ABIERTO.has(seguimiento.estado));
}

const ORDEN_POR_REVISAR = { entregable: 0, control: 1, decision: 2, compromiso: 3 };

// «Por revisar»: lo que espera una mirada del dueño o de su equipo en los
// proyectos aprobados en curso: entregables y controles Pulso en revisión,
// compromisos abiertos y decisiones con seguimiento. Cada ítem trae la ruta de
// su sección. Con alcance «todo» no recorta por persona.
export function porRevisar(data, { alcance = 'todo', proyectoId = null, hoy = hoyISO() } = {}) {
  const proyectos = new Map(lista(data?.proyectos)
    .filter((proyecto) => proyectoOperativo(proyecto) && proyectoAprobado(proyecto))
    .filter((proyecto) => !proyectoId || proyecto.id === proyectoId)
    .map((proyecto) => [proyecto.id, proyecto]));
  const items = [];
  const plazo = (fecha) => (typeof fecha === 'string' && fecha ? diffDays(hoy, fecha) : null);

  for (const proyecto of proyectos.values()) {
    for (const entregable of lista(proyecto.entregables)) {
      if (entregable?.estado !== 'en_revision') continue;
      items.push({
        id: `entregable:${proyecto.id}:${entregable.id}`, tipo: 'entregable',
        titulo: entregable.nombre, proyectoId: proyecto.id,
        responsableIds: responsablesDeEntregable(entregable),
        fecha: fechaDeEntrega(entregable), dias: plazo(fechaDeEntrega(entregable)),
        destino: ruta(proyecto.id, 'insumos-entregables', `?entregable=${encodeURIComponent(entregable.id)}`),
      });
    }
    for (const control of lista(proyecto.controles)) {
      if (control?.estado !== 'en_revision') continue;
      items.push({
        id: `control:${proyecto.id}:${control.id}`, tipo: 'control',
        titulo: `Control: ${CONTROL_PULSO_LABEL[control.id] ?? control.id}`, proyectoId: proyecto.id,
        responsableIds: control.responsableId ? [control.responsableId] : coordinadoresDeProyecto(proyecto),
        fecha: control.fechaObjetivo || null, dias: plazo(control.fechaObjetivo),
        destino: ruta(proyecto.id, 'control-riesgos', `?control=${encodeURIComponent(control.id)}`),
      });
    }
  }

  for (const compromiso of compromisosDelArea(data, hoy).abiertos) {
    if (!proyectos.has(compromiso.proyectoId)) continue;
    items.push({
      id: compromiso.id, tipo: 'compromiso',
      titulo: compromiso.etiqueta, proyectoId: compromiso.proyectoId,
      responsableIds: compromiso.responsableIds,
      fecha: compromiso.fecha, dias: plazo(compromiso.fecha),
      destino: `/gestion-area/bitacora?entrada=${encodeURIComponent(compromiso.entradaId)}`,
    });
  }

  for (const decision of registroDeDecisiones(data)) {
    if (!proyectos.has(decision.proyectoId) || !decisionEnSeguimiento(decision)) continue;
    const { seguimiento } = decision;
    items.push({
      id: `decision:${decision.id}`, tipo: 'decision',
      titulo: decision.texto, proyectoId: decision.proyectoId,
      responsableIds: [...new Set([seguimiento.responsableId, ...decision.responsableIds].filter(Boolean))],
      fecha: seguimiento.fecha, dias: plazo(seguimiento.fecha),
      destino: decision.origen === 'acta' || !decision.entradaId
        ? '/gestion-area/decisiones'
        : `/gestion-area/bitacora?modo=pendientes&entrada=${encodeURIComponent(decision.entradaId)}`,
    });
  }

  return filtrarPorEnfoque(items, data, { alcance })
    .sort((a, b) => (a.fecha ?? '9999-12-31').localeCompare(b.fecha ?? '9999-12-31')
      || ORDEN_POR_REVISAR[a.tipo] - ORDEN_POR_REVISAR[b.tipo]
      || String(a.titulo).localeCompare(String(b.titulo), 'es'));
}
