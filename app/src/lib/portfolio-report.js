import {
  entregableCerrado,
  asignacionesDe,
  derivarEventosCalendario,
  diffDays,
  fmtLargo,
  hoyISO,
  ETAPA_ESTUDIO_LABEL,
  progresoProyecto,
} from './domain.js';
import { calcularAtenciones } from './attention.js';
import { decisionRequerida } from './committee-planning.js';
import { calcularIndicadores } from './indicators.js';
import { analizarTendenciaSalud } from './health-history.js';
import { evaluarSaludCartera } from './project-health.js';
import { construirMatrizResponsabilidades, evaluarGobernanzaCartera } from './responsibility-governance.js';
import { analizarLineaBaseCronograma } from './schedule-baseline.js';
import { REPORT_VISUAL_TOKENS } from './report-visual-kit.js';
import { estadoCicloProyecto, proyectoEnPausa, proyectosOperativos } from './project-lifecycle.js';

const TERMINALES_OPORTUNIDAD = new Set(['ganada', 'no_continuar', 'no_ganada']);
const INDICADORES_EJECUTIVOS = new Set([11, 12, 14, 22, 23, 26]);
const PRIORIDAD_AGENDA = { evento: 0, deadline: 1, entregable: 1, micro: 1, etapa: 2, macro: 2 };

const escapar = (valor) => String(valor ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;')
  .replaceAll('=', '&#61;');

const texto = (valor, fallback = '—') => {
  const limpio = String(valor ?? '').trim();
  return escapar(limpio || fallback);
};

const fechaLegible = (iso) => iso ? fmtLargo(iso) : 'Sin fecha';
const dinero = (valor) => new Intl.NumberFormat('es-PE', {
  style: 'currency', currency: 'PEN', maximumFractionDigits: 0,
}).format(Number(valor) || 0);

function nombreResponsable(data, id) {
  return data.responsables?.find((responsable) => responsable.id === id)?.nombre ?? 'Por asignar';
}

function responsablePrincipal(data, proyecto) {
  const asignaciones = asignacionesDe(data, proyecto.id);
  const principal = asignaciones.find((item) => item.responsabilidad === 'coordina') ?? asignaciones[0];
  return nombreResponsable(data, principal?.responsableId);
}

function estadoProyecto(proyecto) {
  if (proyectoEnPausa(proyecto)) return 'En pausa';
  return estadoCicloProyecto(proyecto.estado).label;
}

function filaProyecto(data, proyecto, hoy, salud, gobernanza, tendencia) {
  const lineaBase = analizarLineaBaseCronograma(data, proyecto.id);
  const entregables = (proyecto.entregables ?? [])
    .filter((entregable) => !entregableCerrado(entregable) && entregable.fecha)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const proximo = entregables.find((entregable) => entregable.fecha >= hoy) ?? entregables[0];
  const plazo = proyecto.deadline ? diffDays(hoy, proyecto.deadline) : null;
  const tono = salud?.estado === 'estable' ? 'ok' : salud?.estado === 'vigilado' ? 'warn' : 'danger';
  const senalPrincipal = salud?.principal
    ? `${salud.principal.label} · −${salud.principal.penalizacion}`
    : 'Plan bajo control';
  const senalesSecundarias = [
    salud?.resumen,
    lineaBase.desviadas && (lineaBase.flexible
      ? `Plan flexible: ${lineaBase.ajustes} ${lineaBase.ajustes === 1 ? 'ajuste' : 'ajustes'}`
      : `Base: ${lineaBase.desviadas} ${lineaBase.desviadas === 1 ? 'variación' : 'variaciones'}`),
    proximo && `Próximo: ${texto(proximo.nombre)} · ${texto(fechaLegible(proximo.fecha))}`,
  ].filter(Boolean).join(' · ') || 'Sin entregables pendientes';
  const asignaciones = asignacionesDe(data, proyecto.id);
  const personasEquipo = new Set(asignaciones.map((item) => item.responsableId)).size;
  const gobernanzaLabel = gobernanza?.estado === 'completo' ? 'Funciones completas'
    : gobernanza?.estado === 'por_formalizar' ? 'Funciones por asignar'
      : gobernanza?.estado === 'incompleto' ? `${gobernanza.faltantes.length} funciones pendientes`
        : gobernanza?.estado === 'revisar' ? 'Gobernanza por revisar' : 'Sin conducción';

  return `
    <tr data-health-score="${salud?.puntaje ?? 100}">
      <td>
        <strong>${texto(proyecto.codigo, 'S/C')}</strong>
        <span>${texto(proyecto.nombre, 'Proyecto sin nombre')}</span>
        <small>${texto(proyecto.cliente, 'Cliente por definir')}</small>
      </td>
      <td><span class="status ${tono}">${texto(salud?.nivelSaludLabel ?? salud?.estadoLabel, estadoProyecto(proyecto))}</span><small>${salud?.puntaje ?? 100}/100${tendencia == null ? '' : ` · <b class="trend ${tendencia > 0 ? 'up' : tendencia < 0 ? 'down' : ''}">${tendencia > 0 ? '+' : ''}${tendencia} puntos</b>`} · ${texto(ETAPA_ESTUDIO_LABEL[proyecto.etapaEstudio], 'Etapa por definir')}</small></td>
      <td><strong class="number">${progresoProyecto(data, proyecto.id)}%</strong><div class="progress"><i style="width:${progresoProyecto(data, proyecto.id)}%"></i></div></td>
      <td><strong>${texto(responsablePrincipal(data, proyecto))}</strong><small>${personasEquipo} ${personasEquipo === 1 ? 'persona' : 'personas'} · ${gobernanzaLabel}</small></td>
      <td><strong>${texto(fechaLegible(proyecto.deadline))}</strong><small>${plazo == null ? 'Sin plazo' : plazo < 0 ? `${Math.abs(plazo)} días vencido` : `${plazo} días restantes`}</small></td>
      <td><strong>${senalPrincipal}</strong><small>${senalesSecundarias}</small></td>
    </tr>`;
}

function tarjetaAtencion(data, item) {
  const proyecto = data.proyectos?.find((actual) => actual.id === item.proyectoId);
  return `
    <article class="attention-card ${item.prioridad}">
      <div><span>${texto(item.origen)}</span><b>${texto(item.prioridad).toUpperCase()}</b></div>
      <h3>${texto(item.titulo)}</h3>
      <p class="decision"><strong>Decisión requerida</strong>${texto(decisionRequerida(item))}</p>
      <p>${texto(item.detalle)}</p>
      <footer>${[proyecto?.codigo, nombreResponsable(data, item.responsableId), item.fecha && fechaLegible(item.fecha)].filter(Boolean).map(texto).join(' · ')}</footer>
    </article>`;
}

function tarjetaIndicador(indicador) {
  return `
    <article class="indicator-card">
      <span>IND ${String(indicador.id).padStart(2, '0')} · ${texto(indicador.grupo).toUpperCase()}</span>
      <strong>${texto(indicador.display)}</strong>
      <p>${texto(indicador.nombre)}</p>
      <footer><i style="width:${indicador.completitud}%"></i></footer>
      <small>${indicador.completitud}% con datos · ${texto(indicador.fuente)}</small>
    </article>`;
}

function circuitosComite(data, hoy) {
  const eventos = (data.eventos ?? []).filter((evento) => evento.origenComite?.tipo === 'cartera');
  const porId = new Map(eventos.map((evento) => [evento.id, evento]));
  return eventos.filter((evento) => !evento.origenComite?.reconvocadaDe).map((raiz) => {
    const sesiones = [];
    const vistos = new Set();
    let actual = raiz;
    while (actual && !vistos.has(actual.id)) {
      vistos.add(actual.id);
      sesiones.push(actual);
      actual = porId.get(actual.origenComite?.reconvocadaComo);
    }
    actual = sesiones.at(-1);
    const cerrada = Boolean(actual.origenComite?.acta?.cerradaEn);
    const cancelada = actual.estado === 'cancelado';
    const reconvocada = sesiones.length > 1 && !cerrada && !cancelada;
    const estado = cerrada ? 'Cerrado' : cancelada ? 'Cancelado' : reconvocada ? 'Reprogramado' : 'Programado';
    const tono = cerrada ? 'ok' : cancelada ? 'danger' : reconvocada ? 'ok' : '';
    const cancelaciones = sesiones.filter((sesion) => sesion.estado === 'cancelado').length;
    const detalle = cancelada
      ? actual.origenComite?.cancelacion?.motivo
      : reconvocada
        ? `${cancelaciones} ${cancelaciones === 1 ? 'cancelación preservada' : 'cancelaciones preservadas'} · continuidad desde ${fechaLegible(raiz.fecha)}`
        : cerrada
          ? `${actual.origenComite.acta.resoluciones?.length ?? 0} acuerdos publicados`
          : `${actual.origenComite?.agenda?.length ?? 0} decisiones en agenda fija`;
    return { actual, sesiones, estado, tono, detalle, vigente: !cerrada && !cancelada && actual.fecha >= hoy };
  }).sort((a, b) => Number(b.vigente) - Number(a.vigente)
    || (b.actual.fecha ?? '').localeCompare(a.actual.fecha ?? '')).slice(0, 3);
}

export function nombreCorteEjecutivo(hoy = hoyISO()) {
  return `arttracker-informe-de-cartera-${/^\d{4}-\d{2}-\d{2}$/.test(hoy) ? hoy : hoyISO()}.pdf`;
}

export function generarCorteEjecutivo(data, { hoy = hoyISO(), generadoEn = new Date() } = {}) {
  const proyectos = Array.isArray(data?.proyectos) ? data.proyectos : [];
  const activos = proyectosOperativos(proyectos);
  const saludCartera = evaluarSaludCartera(data, hoy);
  const tendenciaSalud = analizarTendenciaSalud(data, saludCartera, hoy);
  const referenciaTendencia = [...tendenciaSalud.serie].reverse().find((corte) => corte.fecha < hoy)
    ?? tendenciaSalud.ultimo;
  const deltaSalud = referenciaTendencia ? saludCartera.puntaje - referenciaTendencia.puntaje : null;
  const anteriorPorProyecto = new Map((referenciaTendencia?.proyectos ?? [])
    .map((proyecto) => [proyecto.proyectoId, proyecto.puntaje]));
  const saludPorProyecto = new Map(saludCartera.proyectos.map((salud) => [salud.proyectoId, salud]));
  const gobernanzaCartera = evaluarGobernanzaCartera(data);
  const matrizResponsabilidades = construirMatrizResponsabilidades(data);
  const gobernanzaPorProyecto = new Map(gobernanzaCartera.proyectos.map((lectura) => [lectura.proyectoId, lectura]));
  const lineasBase = activos.map((proyecto) => analizarLineaBaseCronograma(data, proyecto.id));
  const conLineaBase = lineasBase.filter((lineaBase) => lineaBase.existe).length;
  const desviacionesLineaBase = lineasBase.reduce((total, lineaBase) => total + lineaBase.desviacionesQueCuentan, 0);
  const atenciones = calcularAtenciones(data, hoy);
  const criticas = atenciones.filter((item) => item.prioridad === 'critica');
  const altas = atenciones.filter((item) => item.prioridad === 'alta');
  const cupoTrasCriticas = Math.max(0, 6 - criticas.length);
  const atencionLineaBase = atenciones.find((item) => item.tipo === 'linea-base');
  const atencionCapacidadFutura = atenciones.find((item) => item.tipo === 'capacidad-futura');
  const senalesEstructurales = [atencionLineaBase, atencionCapacidadFutura].filter(Boolean).slice(0, cupoTrasCriticas);
  const atencionesEjecutivas = [
    ...criticas.slice(0, 6),
    ...senalesEstructurales,
    ...atenciones.filter((item) => item.prioridad !== 'critica' && !senalesEstructurales.includes(item)),
  ].slice(0, 6);
  const oportunidades = (data.oportunidades ?? []).filter((oportunidad) => !TERMINALES_OPORTUNIDAD.has(oportunidad.estado));
  const valorOportunidades = oportunidades.reduce((total, oportunidad) => total + Number(oportunidad.valorEstimado ?? oportunidad.monto ?? 0), 0);
  const indicadores = calcularIndicadores(data);
  const medidos = indicadores.filter((indicador) => indicador.estado === 'medido').length;
  const indicadoresEjecutivos = indicadores.filter((indicador) => INDICADORES_EJECUTIVOS.has(indicador.id));
  const comites = circuitosComite(data, hoy);
  const agendaCandidata = derivarEventosCalendario(data)
    .filter((evento) => evento.estado !== 'cancelado')
    .filter((evento) => evento.fechaInicio >= hoy && diffDays(hoy, evento.fechaInicio) <= 14)
    .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio)
      || (PRIORIDAD_AGENDA[a.sourceKind] ?? 9) - (PRIORIDAD_AGENDA[b.sourceKind] ?? 9)
      || (a.horaInicio ?? '').localeCompare(b.horaInicio ?? ''));
  const agenda = [
    ...agendaCandidata.filter((evento) => evento.sourceKind === 'evento'),
    ...agendaCandidata.filter((evento) => evento.sourceKind !== 'evento'),
  ].slice(0, 8).sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio)
    || (PRIORIDAD_AGENDA[a.sourceKind] ?? 9) - (PRIORIDAD_AGENDA[b.sourceKind] ?? 9)
    || (a.horaInicio ?? '').localeCompare(b.horaInicio ?? ''));
  const momento = generadoEn instanceof Date && !Number.isNaN(generadoEn.getTime()) ? generadoEn : new Date();
  const fechaGeneracion = new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima',
  }).format(momento);

  return `<!doctype html>
<html lang="es-PE" data-arttracker-report="v1">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; style-src 'unsafe-inline'; img-src data:">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Informe de cartera · ArtTracker</title>
  <style>
    :root{${REPORT_VISUAL_TOKENS}--ink:var(--r-ink);--muted:var(--r-muted);--line:var(--r-line);--paper:var(--r-paper);--wash:var(--r-wash);--brand:var(--r-brand);--brand2:var(--r-brand-bright);--warn:var(--r-warn);--danger:var(--r-danger);--ok:var(--r-ok)}*{box-sizing:border-box}body{margin:0;background:var(--r-canvas);color:var(--ink);font:var(--r-text-note)/1.42 var(--r-font-ui)}main{width:var(--r-page-portrait-width);min-height:var(--r-page-portrait-height);margin:0 auto;background:var(--paper);padding:var(--r-page-padding-portfolio)}.eyebrow,.section-kicker{color:var(--brand);font-size:var(--r-text-micro);font-weight:800;letter-spacing:.13em;text-transform:uppercase}.masthead{display:flex;align-items:flex-start;justify-content:space-between;border-bottom:2px solid var(--ink);padding-bottom:var(--r-print-gap-2xl)}.brand{display:flex;gap:var(--r-space-2);align-items:center}.mark{display:grid;place-items:center;width:var(--r-mark-size);height:var(--r-mark-size);border-radius:var(--r-radius-small);background:var(--brand);color: var(--r-paper);font-size:var(--r-text-title);font-weight:800}.brand h1{font-size:var(--r-text-display);line-height:1;margin:2px 0 var(--r-space-1)}.brand p,.metadata p{margin:0;color:var(--muted)}.metadata{text-align:right;max-width:var(--r-metadata-width-portfolio)}.metadata strong{display:block;font-size:var(--r-text-note)}.hero{display:grid;grid-template-columns:1.8fr repeat(4,1fr);gap:var(--r-space-1);margin:var(--r-print-gap-xl) 0}.hero-intro,.metric{border:1px solid var(--line);border-radius:var(--r-radius-small);padding:var(--r-space-3);background:var(--wash)}.hero-intro{background:var(--ink);color: var(--r-paper)}.hero-intro h2{margin:var(--r-space-1) 0 var(--r-space-1);font-size:var(--r-text-emphasis)}.hero-intro p{margin:0;color:var(--r-on-dark-muted)}.metric span{display:block;color:var(--muted);font-size:var(--r-text-micro);font-weight:700;text-transform:uppercase}.metric strong{display:block;margin-top:var(--r-space-2);font-size:var(--r-text-display);line-height:1}.metric small{display:block;margin-top:var(--r-space-1);color:var(--muted)}section{margin-top:var(--r-print-gap-xl);break-inside:avoid}.break-before{break-before:page}section>header{display:flex;justify-content:space-between;align-items:end;margin-bottom:var(--r-print-gap-sm)}section h2{font-size:var(--r-text-section);margin:2px 0 0}section>header p{margin:0;color:var(--muted)}table{width:100%;border-collapse:collapse;table-layout:fixed}th{text-align:left;color:var(--muted);font-size:var(--r-text-micro);text-transform:uppercase;letter-spacing:.07em;padding:0 var(--r-space-2) var(--r-space-2);border-bottom:1px solid var(--ink)}td{padding:var(--r-space-2) var(--r-space-2);vertical-align:top;border-bottom:1px solid var(--line)}th:nth-child(1){width:22%}th:nth-child(2){width:12%}th:nth-child(3){width:10%}th:nth-child(4){width:14%}th:nth-child(5){width:15%}td strong,td span,td small{display:block}td small{margin-top:var(--r-space-1);color:var(--muted);font-size:var(--r-text-micro)}.number{font-size:var(--r-text-section)}.progress{height:var(--r-progress-height);margin-top:var(--r-space-2);border-radius:var(--r-radius-small);background:var(--r-line);overflow:hidden}.progress i{display:block;height:100%;background:var(--brand2)}.status{display:inline-block;width:max-content;border-radius:var(--r-radius-small);padding:2px var(--r-space-2);background:var(--r-status-bg);color:var(--ink);font-size:var(--r-text-micro);font-weight:800;text-transform:uppercase}.status.danger{background:var(--r-danger-bg);color:var(--danger)}.status.warn{background:var(--r-warning-bg);color:var(--warn)}.status.ok{background:var(--r-success-bg);color:var(--ok)}.trend{display:inline;color:var(--muted);font-weight:800}.trend.up{color:var(--ok)}.trend.down{color:var(--danger)}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:var(--r-space-2)}.attention-card,.indicator-card,.agenda-item{border:1px solid var(--line);border-radius:var(--r-radius-small);padding:var(--r-space-2);break-inside:avoid}.attention-card{border-left:var(--r-accent-rail) solid var(--brand2)}.attention-card.critica{border-left-color:var(--danger)}.attention-card.alta{border-left-color:var(--warn)}.attention-card>div{display:flex;justify-content:space-between;color:var(--muted);font-size:var(--r-text-micro);font-weight:800;letter-spacing:.08em}.attention-card.critica>div b{color:var(--danger)}.attention-card.alta>div b{color:var(--warn)}.attention-card h3{font-size:var(--r-text-micro);margin:var(--r-space-1) 0 2px}.attention-card p,.indicator-card p{margin:0;color:var(--muted)}.attention-card .decision{margin:var(--r-space-1) 0;padding:var(--r-space-1) var(--r-space-2);border-radius:var(--r-radius-small);background:var(--wash);color:var(--ink);font-size:var(--r-text-micro)}.attention-card .decision strong{display:block;color:var(--brand);font-size:var(--r-text-micro);letter-spacing:.06em;text-transform:uppercase}.attention-card footer{margin-top:var(--r-space-2);font-size:var(--r-text-micro);font-weight:700}.indicator-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--r-space-2)}.indicator-card span{color:var(--brand);font-size:var(--r-text-micro);font-weight:800;letter-spacing:.06em}.indicator-card strong{display:block;font-size:var(--r-text-emphasis);margin:var(--r-space-1) 0}.indicator-card footer{height:var(--r-progress-height);margin-top:var(--r-space-2);background:var(--r-line);border-radius:var(--r-radius-small);overflow:hidden}.indicator-card footer i{display:block;height:100%;background:var(--brand2)}.indicator-card small{display:block;color:var(--muted);margin-top:var(--r-space-1);font-size:var(--r-text-micro)}.agenda{display:grid;grid-template-columns:repeat(4,1fr);gap:var(--r-space-2)}.agenda-item time{display:block;color:var(--brand);font-size:var(--r-text-micro);font-weight:800}.agenda-item strong{display:block;margin-top:var(--r-space-1);font-size:var(--r-text-micro)}.agenda-item small{display:block;margin-top:var(--r-space-1);color:var(--muted)}.empty{grid-column:1/-1;border:1px dashed var(--line);padding:var(--r-space-3);color:var(--muted);text-align:center}.report-footer{display:flex;justify-content:space-between;gap:var(--r-space-3);border-top:1px solid var(--line);margin-top:var(--r-print-gap-sm);padding-top:var(--r-print-gap-xs);color:var(--muted);font-size:var(--r-text-micro)}.report-footer strong{color:var(--ink)}@page{size:A4;margin:0}@media print{body{background: var(--r-paper)}main{margin:0;box-shadow:none}section{break-inside:auto}.hero,.indicator-grid,.agenda,.attention-card,.indicator-card,.agenda-item{break-inside:avoid}}
    .committee-flow{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--r-space-2)}.committee-card{border:1px solid var(--line);border-left:var(--r-accent-rail) solid var(--brand);border-radius:var(--r-radius-small);padding:var(--r-space-2);background:var(--wash);break-inside:avoid}.committee-card.danger{border-left-color:var(--danger)}.committee-card.ok{border-left-color:var(--ok)}.committee-card>header{display:flex;align-items:center;justify-content:space-between;gap:var(--r-space-2)}.committee-card>header time{color:var(--muted);font-size:var(--r-text-micro)}.committee-card h3{margin:var(--r-space-2) 0 2px;font-size:var(--r-text-micro)}.committee-card p{margin:0;color:var(--muted);font-size:var(--r-text-micro)}.committee-card footer{margin-top:var(--r-space-2);color:var(--muted);font-size:var(--r-text-micro)}
    section>header{break-inside:avoid;break-after:avoid-page}.agenda-section{break-inside:avoid}
  </style>
</head>
<body>
<main>
  <header class="masthead">
    <div class="brand"><span class="mark">R</span><div><span class="eyebrow">ArtTracker · dirección de estudios</span><h1>Informe de cartera</h1><p>Proyectos, decisiones, capacidad e indicadores en un solo documento.</p></div></div>
    <div class="metadata"><strong>${texto(fechaLegible(hoy))}</strong><p>Generado ${texto(fechaGeneracion)}</p><p>Fuente: estado operativo persistido en ArtTracker</p></div>
  </header>

  <div class="hero">
    <div class="hero-intro"><span class="eyebrow">Lectura inmediata</span><h2>${criticas.length ? `${criticas.length} frentes exigen decisión` : 'Cartera sin frentes críticos'}</h2><p>${criticas.length ? `${altas.length} alertas adicionales requieren seguimiento cercano.` : `${altas.length} alertas de prioridad alta permanecen en observación.`}</p></div>
    <div class="metric"><span>Proyectos activos</span><strong>${activos.length}</strong><small>Salud ${saludCartera.puntaje}/100 · ${texto(saludCartera.estadoLabel)}${deltaSalud == null ? ' · primer registro' : ` · <b class="trend ${deltaSalud > 0 ? 'up' : deltaSalud < 0 ? 'down' : ''}">${deltaSalud > 0 ? '+' : ''}${deltaSalud} puntos</b>`}</small></div>
    <div class="metric"><span>Atención</span><strong>${criticas.length + altas.length}</strong><small>${criticas.length} críticas · ${altas.length} altas · ${desviacionesLineaBase} ${desviacionesLineaBase === 1 ? 'desvío' : 'desvíos'} · ${matrizResponsabilidades.concentradas} ${matrizResponsabilidades.concentradas === 1 ? 'concentración' : 'concentraciones'}</small></div>
    <div class="metric"><span>Oportunidades</span><strong>${oportunidades.length}</strong><small>${dinero(valorOportunidades)} potencial</small></div>
    <div class="metric"><span>Evidencia</span><strong>${medidos}/26</strong><small>indicadores completos</small></div>
  </div>

  <section>
    <header><div><span class="section-kicker">01 · Portafolio</span><h2>Salud de los estudios</h2></div><p>${saludCartera.puntaje}/100 ${texto(saludCartera.estadoLabel).toLowerCase()} · ${deltaSalud == null ? 'sin corte comparable' : `${deltaSalud > 0 ? '+' : ''}${deltaSalud} puntos frente al ${texto(fechaLegible(referenciaTendencia.fecha))}`} · ${gobernanzaCartera.conBrechas} ${gobernanzaCartera.conBrechas === 1 ? 'brecha funcional' : 'brechas funcionales'} · ${conLineaBase} con línea base</p></header>
    <table><thead><tr><th>Estudio</th><th>Salud</th><th>Avance</th><th>Conducción</th><th>Plazo</th><th>Alertas</th></tr></thead><tbody>
      ${[...activos].sort((a, b) => (saludPorProyecto.get(a.id)?.puntaje ?? 100) - (saludPorProyecto.get(b.id)?.puntaje ?? 100) || (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')).map((proyecto) => {
        const anterior = anteriorPorProyecto.get(proyecto.id);
        const actual = saludPorProyecto.get(proyecto.id);
        return filaProyecto(data, proyecto, hoy, actual, gobernanzaPorProyecto.get(proyecto.id), anterior == null ? null : actual.puntaje - anterior);
      }).join('') || '<tr><td colspan="6" class="empty">No hay proyectos activos en este informe.</td></tr>'}
    </tbody></table>
  </section>

  <section class="${activos.length > 4 ? 'break-before' : ''}">
    <header><div><span class="section-kicker">02 · Reunión de estatus</span><h2>Agenda de decisiones priorizadas</h2></div><p>${atencionesEjecutivas.length} de ${atenciones.length} · cada frente explicita la resolución requerida</p></header>
    <div class="grid">${atencionesEjecutivas.map((item) => tarjetaAtencion(data, item)).join('') || '<div class="empty">No hay alertas accionables en la ventana actual.</div>'}</div>
  </section>

  <section>
    <header><div><span class="section-kicker">03 · Desempeño</span><h2>Indicadores ejecutivos Pulso</h2></div><p>Cada indicador muestra qué parte tiene datos</p></header>
    <div class="indicator-grid">${indicadoresEjecutivos.map(tarjetaIndicador).join('')}</div>
  </section>

  <section>
    <header><div><span class="section-kicker">04 · Gobernanza</span><h2>Continuidad de las reuniones de estatus</h2></div><p>${comites.length} circuitos recientes · cancelaciones y sucesoras conservan vínculo explícito</p></header>
    <div class="committee-flow">${comites.map((comite) => `<article class="committee-card ${comite.tono}"><header><span class="status ${comite.tono}">${texto(comite.estado)}</span><time>${texto(fechaLegible(comite.actual.fecha))}${comite.actual.horaInicio ? ` · ${texto(comite.actual.horaInicio)}` : ''}</time></header><h3>${texto(comite.actual.titulo)}</h3><p>${texto(comite.detalle)}</p><footer>${comite.sesiones.length} ${comite.sesiones.length === 1 ? 'fecha programada' : 'fechas programadas'} · ${comite.actual.responsableIds?.length ?? 0} participantes</footer></article>`).join('') || '<div class="empty">Todavía no se ha programado una reunión de estatus de proyectos.</div>'}</div>
  </section>

  <section class="agenda-section">
    <header><div><span class="section-kicker">05 · Próximos 14 días</span><h2>Agenda de hitos y compromisos</h2></div><p>${agenda.length} eventos vigentes en la ventana</p></header>
    <div class="agenda">${agenda.map((evento) => `<article class="agenda-item"><time>${texto(fechaLegible(evento.fechaInicio))}${evento.horaInicio ? ` · ${texto(evento.horaInicio)}` : ''}</time><strong>${texto(evento.titulo)}</strong><small>${texto(proyectos.find((proyecto) => proyecto.id === evento.proyectoId)?.codigo, 'Cartera transversal')}${evento.esReconvocatoria ? ' · Reprogramado' : ''}</small></article>`).join('') || '<div class="empty">No hay compromisos programados en los próximos 14 días.</div>'}</div>
  </section>

  <footer class="report-footer"><span><strong>Criterio:</strong> el informe usa los datos registrados a la fecha; “Sin datos” no equivale a cero.</span><span>${proyectos.length} proyectos · ${data.bitacora?.length ?? 0} entradas de bitácora · ${data.responsables?.length ?? 0} responsables</span></footer>
</main>
</body>
</html>`;
}
