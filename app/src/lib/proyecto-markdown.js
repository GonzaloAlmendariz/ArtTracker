// Un proyecto como Markdown (M9): para pegarlo o importarlo en Notion o en
// Obsidian (donde viven las actas de PULSO) sin rehacer nada a mano. Solo
// lectura: ficha, plan de trabajo por fase con macros y micros como casillas,
// entregables y la bitácora reciente. Nada sale de la app por sí solo: el
// archivo lo guarda el dueño.
import { esOficial, tieneCronogramaOficial } from './cronograma-oficial.js';
import {
  ESTADO_ENTREGABLE_LABEL, ESTADO_LABEL, ETAPA_ESTUDIO_LABEL, TIPO_LABEL, fmtLargo, progresoProyecto, rangoMicro,
} from './domain.js';

const ENTRADAS_BITACORA = 10;

// Las piezas de la nota («@[Ana](persona:r-1)») se leen como su texto.
const sinPiezas = (texto = '') => String(texto).replace(/@\[([^\]]+)\]\([a-z_]+:[^)]*\)/gi, '$1');
const fecha = (iso) => (iso ? fmtLargo(iso) : 'sin fecha');
const rango = (inicio, fin) => (inicio && fin ? (inicio === fin ? fecha(inicio) : `del ${fecha(inicio)} al ${fecha(fin)}`) : 'sin fechas');
const nombres = (data, ids = []) => ids
  .map((id) => (data.responsables ?? []).find((r) => r.id === id)?.nombre)
  .filter(Boolean);
const casilla = (hecha) => (hecha ? '- [x]' : '- [ ]');

export function proyectoComoMarkdown(datos, proyectoId, hoy) {
  const data = { proyectos: [], macros: [], micros: [], bitacora: [], responsables: [], ...datos };
  const proyecto = (data.proyectos ?? []).find((p) => p.id === proyectoId);
  if (!proyecto) return '';
  const lineas = [`# ${proyecto.nombre}`, ''];

  const ficha = [
    ['Código', proyecto.codigo],
    ['Cliente', proyecto.cliente],
    ['Etapa del estudio', ETAPA_ESTUDIO_LABEL[proyecto.etapaEstudio]],
    ['Fecha final', proyecto.deadline ? fecha(proyecto.deadline) : null],
    ['Avance', `${progresoProyecto(data, proyecto.id)} %`],
  ].filter(([, valor]) => valor);
  ficha.forEach(([etiqueta, valor]) => lineas.push(`- **${etiqueta}:** ${valor}`));
  lineas.push('');

  const macros = (data.macros ?? []).filter((m) => m.proyectoId === proyecto.id);
  const micros = (data.micros ?? []).filter((m) => m.proyectoId === proyecto.id);
  // Lo interno va marcado si hay un cronograma oficial (dueño, 1 oct: «todo,
  // con lo interno marcado»).
  const marcar = tieneCronogramaOficial(data, proyecto.id);
  const interna = (item, kind) => (marcar && !esOficial(item, { proyecto, kind }) ? ' _(interna)_' : '');
  const fases = [...(proyecto.etapas ?? [])].sort((a, b) => String(a.inicio ?? '').localeCompare(String(b.inicio ?? '')));
  const porInicio = (a, b) => String(a.inicio ?? a.fecha ?? '').localeCompare(String(b.inicio ?? b.fecha ?? ''));
  const lineasDeMacro = (macro) => {
    const quien = nombres(data, macro.responsableIds ?? (macro.responsableId ? [macro.responsableId] : []));
    const salida = [`${casilla(macro.estado === 'hecha')} **${macro.nombre}**${interna(macro, 'macro')}: ${rango(macro.inicio, macro.fin)}${quien.length ? ` (${quien.join(', ')})` : ''}`];
    micros.filter((mi) => mi.macroId === macro.id).sort(porInicio).forEach((micro) => {
      const { inicio, fin } = rangoMicro(micro);
      salida.push(`  ${casilla(micro.estado === 'hecha')} ${micro.nombre}${interna(micro, 'micro')}: ${rango(inicio, fin)}`);
    });
    return salida;
  };
  if (macros.length || micros.length) {
    lineas.push('## Plan de trabajo', '');
    for (const fase of fases) {
      const propias = macros.filter((m) => m.etapaId === fase.id).sort(porInicio);
      if (!propias.length) continue;
      lineas.push(`### ${fase.nombre} (${rango(fase.inicio, fase.fin)})`, '');
      propias.forEach((macro) => lineas.push(...lineasDeMacro(macro)));
      lineas.push('');
    }
    const faseIds = new Set(fases.map((f) => f.id));
    const sueltas = macros.filter((m) => !faseIds.has(m.etapaId)).sort(porInicio);
    if (sueltas.length) {
      lineas.push('### Sin fase', '');
      sueltas.forEach((macro) => lineas.push(...lineasDeMacro(macro)));
      lineas.push('');
    }
    const microsSinMacro = micros.filter((mi) => !macros.some((m) => m.id === mi.macroId)).sort(porInicio);
    if (microsSinMacro.length) {
      lineas.push('### Micros sin macro', '');
      microsSinMacro.forEach((micro) => {
        const { inicio, fin } = rangoMicro(micro);
        lineas.push(`${casilla(micro.estado === 'hecha')} ${micro.nombre}: ${rango(inicio, fin)}`);
      });
      lineas.push('');
    }
  }

  const entregables = [...(proyecto.entregables ?? [])].sort((a, b) => String(a.fecha ?? '').localeCompare(String(b.fecha ?? '')));
  if (entregables.length) {
    lineas.push('## Entregables', '');
    entregables.forEach((e) => {
      const estado = e.noAplica ? 'Ya no aplica' : ESTADO_ENTREGABLE_LABEL[e.estado] ?? ESTADO_LABEL[e.estado] ?? '';
      lineas.push(`${casilla(e.estado === 'entregado' || e.estado === 'aprobado')} **${e.nombre}**${interna(e, 'entregable').replace('interna', 'interno')}: ${e.porDefinir ? 'fecha por definir' : fecha(e.fecha)}${estado ? ` (${estado.toLocaleLowerCase('es')})` : ''}`);
    });
    lineas.push('');
  }

  const entradas = (data.bitacora ?? [])
    .filter((e) => e.proyectoId === proyecto.id)
    .sort((a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')))
    .slice(0, ENTRADAS_BITACORA);
  if (entradas.length) {
    lineas.push('## Bitácora reciente', '');
    entradas.forEach((e) => {
      // Primera línea junto a la fecha; el resto (listas, casillas) anidado.
      const [primera = '', ...resto] = sinPiezas(e.texto).split('\n').map((l) => l.trim()).filter(Boolean);
      lineas.push(`- **${fecha(e.fecha)}, ${TIPO_LABEL[e.tipo] ?? 'Nota'}:** ${primera}`);
      resto.forEach((linea) => lineas.push(`  ${/^(- |\d+\. )/.test(linea) ? linea : `- ${linea}`}`));
    });
    lineas.push('');
  }

  lineas.push(`_Exportado desde ArtTracker el ${fecha(hoy)}._`, '');
  return lineas.join('\n');
}

export const nombreArchivoMarkdown = (proyecto) => `${String(proyecto?.codigo || proyecto?.nombre || 'proyecto')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'proyecto'}.md`;
