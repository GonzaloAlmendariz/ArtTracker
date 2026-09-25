import {
  ESTADO_LABEL,
  diffDays,
  fmtLargo,
  hoyISO,
  macrosDe,
  microsDe,
  progresoProyecto,
  rangoMicro,
} from './domain.js';
import { actividadCoincideCronograma } from './gantt-model.js';
import { analizarRutaCritica, claveActividadCronograma } from './schedule-critical.js';
import { REPORT_VISUAL_TOKENS } from './report-visual-kit.js';
import { proyectoOperativo } from './project-lifecycle.js';

const NIVELES = {
  resumen: { etiqueta: 'Proyectos', detalle: 'Una lectura consolidada por proyecto' },
  etapas: { etiqueta: 'Fases', detalle: 'Proyectos y fases de trabajo' },
  detalle: { etiqueta: 'Macros y micros', detalle: 'Plan operativo con responsables y fechas' },
};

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

const lista = (valor) => Array.isArray(valor) ? valor : [];
const fechaValida = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor ?? '');
const fechaLegible = (fecha) => fechaValida(fecha) ? fmtLargo(fecha) : 'Sin fecha';

function responsable(data, id) {
  return lista(data?.responsables).find((persona) => persona.id === id)?.nombre ?? 'Por asignar';
}

function actividadNormalizada(kind, actividad, proyecto, red) {
  const rango = kind === 'micro'
    ? rangoMicro(actividad)
    : { inicio: actividad.inicio, fin: actividad.fin };
  const lectura = red.items.get(claveActividadCronograma(kind, actividad.id));
  return {
    ...actividad,
    kind,
    proyectoId: proyecto.id,
    inicioReal: rango.inicio,
    finReal: rango.fin,
    lectura,
  };
}

function rangoDe(fechas) {
  const validas = fechas.filter(fechaValida).sort();
  return validas.length ? { inicio: validas[0], fin: validas.at(-1) } : { inicio: null, fin: null };
}

function rangoProyecto(proyecto, actividades) {
  return rangoDe([
    ...lista(proyecto.etapas).flatMap((fase) => [fase.inicio, fase.fin]),
    ...actividades.flatMap((actividad) => [actividad.inicioReal, actividad.finReal]),
    proyecto.deadline,
  ]);
}

function solapaPeriodo(inicio, fin, periodoInicio, periodoFin) {
  if (!periodoInicio || !periodoFin) return true;
  if (!fechaValida(inicio) || !fechaValida(fin)) return false;
  return fin >= periodoInicio && inicio <= periodoFin;
}

function recortarRango(rango, periodoInicio, periodoFin) {
  if (!rango?.inicio || !rango?.fin || !solapaPeriodo(rango.inicio, rango.fin, periodoInicio, periodoFin)) return null;
  return {
    inicio: rango.inicio < periodoInicio ? periodoInicio : rango.inicio,
    fin: rango.fin > periodoFin ? periodoFin : rango.fin,
  };
}

function posicion(fecha, horizonte) {
  if (!fechaValida(fecha) || !horizonte.inicio || !horizonte.fin) return 0;
  const total = Math.max(1, diffDays(horizonte.inicio, horizonte.fin));
  return Math.max(0, Math.min(100, (diffDays(horizonte.inicio, fecha) / total) * 100));
}

function rangoVisual(inicio, fin, horizonte) {
  const izquierda = posicion(inicio, horizonte);
  const derecha = posicion(fin, horizonte);
  return {
    izquierda: izquierda.toFixed(2),
    ancho: Math.max(1.5, derecha - izquierda).toFixed(2),
  };
}

function etiquetaRiesgo(actividad, hoy) {
  if (actividad.estado !== 'hecha' && fechaValida(actividad.finReal) && actividad.finReal < hoy) {
    const dias = Math.abs(diffDays(actividad.finReal, hoy));
    return { tono: 'danger', orden: 0, etiqueta: 'Fuera de fecha', detalle: `${dias} ${dias === 1 ? 'día' : 'días'} de atraso` };
  }
  if (actividad.lectura?.critica) {
    return { tono: 'danger', orden: 1, etiqueta: 'Sin margen', detalle: 'Un retraso compromete la fecha final' };
  }
  if (actividad.lectura?.ajustada) {
    const margen = actividad.lectura.holgura;
    return { tono: 'warn', orden: 2, etiqueta: 'Margen ajustado', detalle: `${margen} ${margen === 1 ? 'día disponible' : 'días disponibles'}` };
  }
  if (actividad.lectura?.conflicto) {
    return { tono: 'warn', orden: 3, etiqueta: 'Secuencia por revisar', detalle: 'La dependencia necesita validación' };
  }
  return { tono: 'ok', orden: 9, etiqueta: 'En control', detalle: 'Sin señal crítica de plazo' };
}

function filaProyecto(item, horizonte) {
  const barra = item.rangoVisible ? rangoVisual(item.rangoVisible.inicio, item.rangoVisible.fin, horizonte) : null;
  const atraso = item.proyecto.deadline && item.proyecto.deadline < item.hoy && item.pendientes > 0;
  const fechaFinalVisible = fechaValida(item.proyecto.deadline)
    && item.proyecto.deadline >= horizonte.inicio && item.proyecto.deadline <= horizonte.fin;
  return `<tr>
    <td><strong>${texto(item.proyecto.codigo, 'S/C')}</strong><span>${texto(item.proyecto.nombre, 'Proyecto sin nombre')}</span><small>${texto(item.proyecto.cliente, 'Cliente por definir')}</small></td>
    <td><strong>${item.avance}%</strong><div class="progress"><i style="width:${item.avance}%"></i></div><small>${item.pendientes} pendientes · ${item.atrasadas} fuera de fecha</small></td>
    <td><strong>${texto(fechaLegible(item.proyecto.deadline))}</strong><small class="${atraso ? 'danger-text' : ''}">${atraso ? 'Fecha final comprometida' : 'Fecha final vigente'}</small></td>
    <td><div class="timeline">${barra ? `<span class="bar ${atraso ? 'danger' : ''}" style="left:${barra.izquierda}%;width:${barra.ancho}%"></span>` : ''}${fechaFinalVisible ? `<i class="deadline" style="left:${posicion(item.proyecto.deadline, horizonte).toFixed(2)}%"></i>` : ''}</div><small>${barra ? `${texto(fechaLegible(item.rango.inicio))} — ${texto(fechaLegible(item.rango.fin))}` : 'Sin actividad dentro de la ventana'}</small></td>
  </tr>`;
}

function filasFases(items) {
  return items.flatMap((item) => {
    const porFase = new Map(lista(item.proyecto.etapas).map((fase) => [fase.id, []]));
    for (const actividad of item.actividades) {
      const faseId = actividad.kind === 'macro'
        ? actividad.etapaId
        : item.macrosPorId.get(actividad.macroId)?.etapaId;
      if (!porFase.has(faseId)) porFase.set(faseId || '_sin_fase', []);
      porFase.get(faseId || '_sin_fase').push(actividad);
    }
    return [...porFase.entries()].map(([faseId, actividades]) => {
      const fase = lista(item.proyecto.etapas).find((actual) => actual.id === faseId);
      if (!fase && actividades.length === 0) return '';
      if (item.filtrosActivos && actividades.length === 0) return '';
      if (item.ventanaActiva && actividades.length === 0
        && !solapaPeriodo(fase?.inicio, fase?.fin, item.fechaInicio, item.fechaFin)) return '';
      const rango = rangoDe([
        fase?.inicio, fase?.fin,
        ...actividades.flatMap((actividad) => [actividad.inicioReal, actividad.finReal]),
      ]);
      const hechas = actividades.filter((actividad) => actividad.estado === 'hecha').length;
      const avance = actividades.length ? Math.round((hechas / actividades.length) * 100) : 0;
      const alertas = actividades.filter((actividad) => etiquetaRiesgo(actividad, item.hoy).orden < 3).length;
      return `<tr>
        <td><strong>${texto(item.proyecto.codigo)}</strong><span>${texto(item.proyecto.nombre)}</span></td>
        <td><strong>${texto(fase?.nombre, 'Sin fase asignada')}</strong><small>${texto(fechaLegible(rango.inicio))} — ${texto(fechaLegible(rango.fin))}</small></td>
        <td><strong>${actividades.length}</strong><small>${actividades.length === 1 ? 'macro o micro' : 'macros y micros'}</small></td>
        <td><strong>${avance}%</strong><div class="progress"><i style="width:${avance}%"></i></div></td>
        <td><span class="status ${alertas ? 'warn' : 'ok'}">${alertas ? `${alertas} por atender` : 'En control'}</span></td>
      </tr>`;
    }).filter(Boolean);
  }).join('');
}

function filasActividades(items) {
  return items.flatMap((item) => item.actividades.map((actividad) => {
    const faseId = actividad.kind === 'macro'
      ? actividad.etapaId
      : item.macrosPorId.get(actividad.macroId)?.etapaId;
    const fase = lista(item.proyecto.etapas).find((actual) => actual.id === faseId);
    const riesgo = etiquetaRiesgo(actividad, item.hoy);
    return `<tr>
      <td><strong>${texto(item.proyecto.codigo)}</strong><span>${texto(fase?.nombre, 'Sin fase asignada')}</span></td>
      <td><span class="type">${actividad.kind === 'macro' ? 'Macro' : 'Micro'}</span><strong>${texto(actividad.nombre, 'Macro o micro sin nombre')}</strong></td>
      <td><strong>${texto(responsable(item.data, actividad.responsableId))}</strong><small>${texto(ESTADO_LABEL[actividad.estado], 'Estado por definir')}</small></td>
      <td><strong>${texto(fechaLegible(actividad.inicioReal))}</strong><small>hasta ${texto(fechaLegible(actividad.finReal))}</small></td>
      <td><span class="status ${riesgo.tono}">${texto(riesgo.etiqueta)}</span><small>${texto(riesgo.detalle)}</small></td>
    </tr>`;
  })).join('');
}

function filasRiesgos(items, hoy) {
  const riesgos = items.flatMap((item) => item.actividades.map((actividad) => ({
    item,
    actividad,
    riesgo: etiquetaRiesgo(actividad, hoy),
  }))).filter((item) => item.riesgo.orden < 9)
    .sort((a, b) => a.riesgo.orden - b.riesgo.orden
      || String(a.actividad.finReal ?? '').localeCompare(String(b.actividad.finReal ?? '')))
    .slice(0, 10);
  if (!riesgos.length) return '<div class="empty">No se identificaron macros ni micros que exijan una decisión inmediata de plazo.</div>';
  return `<div class="risk-grid">${riesgos.map(({ item, actividad, riesgo }) => `<article class="risk-card ${riesgo.tono}">
    <header><span>${texto(item.proyecto.codigo)}</span><b>${texto(riesgo.etiqueta)}</b></header>
    <h3>${texto(actividad.nombre, 'Macro o micro sin nombre')}</h3>
    <p>${texto(riesgo.detalle)}</p>
    <footer>${texto(responsable(item.data, actividad.responsableId))} · ${texto(fechaLegible(actividad.finReal))}</footer>
  </article>`).join('')}</div>`;
}

export function nombreCronogramaEjecutivo(alcance = 'cartera', hoy = hoyISO()) {
  const fecha = fechaValida(hoy) ? hoy : hoyISO();
  const slug = String(alcance || 'cartera').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'cartera';
  return `arttracker-cronograma-${slug}-${fecha}.pdf`;
}

export function generarCronogramaEjecutivo(data, {
  proyectoIds = [],
  responsableId = 'todos',
  soloFueraDeFecha = false,
  incluirHechas = true,
  nivel = 'etapas',
  hoy = hoyISO(),
  fechaInicio = null,
  fechaFin = null,
  generadoEn = new Date(),
} = {}) {
  const nivelNormalizado = NIVELES[nivel] ? nivel : 'detalle';
  const ids = new Set(lista(proyectoIds));
  const proyectos = lista(data?.proyectos).filter((proyecto) =>
    ids.size ? ids.has(proyecto.id) : proyectoOperativo(proyecto));
  const filtrosActivos = responsableId !== 'todos' || soloFueraDeFecha || !incluirHechas;
  const ventanaActiva = fechaValida(fechaInicio) && fechaValida(fechaFin) && fechaInicio <= fechaFin;
  const periodoInicio = ventanaActiva ? fechaInicio : null;
  const periodoFin = ventanaActiva ? fechaFin : null;

  const items = proyectos.map((proyecto) => {
    const macros = macrosDe(data, proyecto.id);
    const micros = microsDe(data, proyecto.id);
    const red = analizarRutaCritica(proyecto, macros, micros);
    const todas = [
      ...macros.map((actividad) => actividadNormalizada('macro', actividad, proyecto, red)),
      ...micros.map((actividad) => actividadNormalizada('micro', actividad, proyecto, red)),
    ];
    const actividades = todas.filter((actividad) => incluirHechas || actividad.estado !== 'hecha')
      .filter((actividad) => actividadCoincideCronograma(actividad, { responsableId, soloFueraDeFecha, hoy }))
      .filter((actividad) => solapaPeriodo(
        actividad.inicioReal, actividad.finReal, periodoInicio, periodoFin,
      ));
    const rangoCompleto = rangoProyecto(proyecto, todas);
    return {
      data,
      hoy,
      proyecto,
      red,
      actividades,
      macrosPorId: new Map(macros.map((macro) => [macro.id, macro])),
      rango: rangoCompleto,
      rangoVisible: ventanaActiva ? recortarRango(rangoCompleto, periodoInicio, periodoFin) : rangoCompleto,
      avance: progresoProyecto(data, proyecto.id),
      pendientes: actividades.filter((actividad) => actividad.estado !== 'hecha').length,
      atrasadas: actividades.filter((actividad) => actividad.estado !== 'hecha' && actividad.finReal < hoy).length,
      filtrosActivos,
      ventanaActiva,
      fechaInicio: periodoInicio,
      fechaFin: periodoFin,
    };
  });

  const actividades = items.flatMap((item) => item.actividades);
  const horizonte = ventanaActiva
    ? { inicio: periodoInicio, fin: periodoFin }
    : rangoDe(items.flatMap((item) => [item.rango.inicio, item.rango.fin]));
  const pendientes = actividades.filter((actividad) => actividad.estado !== 'hecha').length;
  const atrasadas = actividades.filter((actividad) => actividad.estado !== 'hecha' && actividad.finReal < hoy).length;
  const criticas = actividades.filter((actividad) => actividad.lectura?.critica).length;
  const dependencias = actividades.filter((actividad) => actividad.predecesoraClave).length;
  const avance = items.length
    ? Math.round(items.reduce((total, item) => total + item.avance, 0) / items.length)
    : 0;
  const momento = generadoEn instanceof Date && !Number.isNaN(generadoEn.getTime()) ? generadoEn : new Date();
  const fechaGeneracion = new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima',
  }).format(momento);
  const nombreResponsable = responsableId === 'todos' ? 'Todo el equipo' : responsable(data, responsableId);
  const alcance = proyectos.length === 1
    ? `${proyectos[0].codigo} · ${proyectos[0].nombre}`
    : `${proyectos.length} proyectos`;
  const criterio = [
    NIVELES[nivelNormalizado].etiqueta,
    nombreResponsable,
    soloFueraDeFecha ? 'solo macros y micros fuera de fecha' : 'todas las fechas',
    incluirHechas ? 'incluye macros y micros hechos' : 'oculta macros y micros hechos',
    ventanaActiva
      ? `ventana ${fechaLegible(periodoInicio)} — ${fechaLegible(periodoFin)}`
      : 'horizonte completo',
  ].join(' · ');

  return `<!doctype html>
<html lang="es-PE" data-arttracker-report="v1">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; style-src 'unsafe-inline'; img-src data:">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Cronograma ejecutivo · ArtTracker</title>
  <style>
    :root{${REPORT_VISUAL_TOKENS}--ink:var(--r-ink);--muted:var(--r-muted);--line:var(--r-line);--paper:var(--r-paper);--wash:var(--r-wash);--brand:var(--r-brand);--brand2:var(--r-brand-bright);--warn:var(--r-warn);--danger:var(--r-danger);--ok:var(--r-ok)}*{box-sizing:border-box}body{margin:0;background:var(--r-canvas);color:var(--ink);font:var(--r-text-micro)/1.4 var(--r-font-ui)}main{width:var(--r-page-landscape-width);min-height:var(--r-page-landscape-height);margin:0 auto;background:var(--paper);padding:var(--r-page-padding-schedule)}.eyebrow,.section-kicker{color:var(--brand);font-size:var(--r-text-micro);font-weight:800;letter-spacing:.13em;text-transform:uppercase}.masthead{display:flex;align-items:flex-start;justify-content:space-between;border-bottom:2px solid var(--ink);padding-bottom:var(--r-print-gap-lg)}.brand{display:flex;gap:var(--r-space-2);align-items:center}.mark{display:grid;place-items:center;width:var(--r-mark-size);height:var(--r-mark-size);border-radius:var(--r-radius-small);background:var(--brand);color: var(--r-paper);font-size:var(--r-text-title);font-weight:800}.brand h1{font-size:var(--r-text-title);line-height:1;margin:2px 0 var(--r-space-1)}.brand p,.metadata p{margin:0;color:var(--muted)}.metadata{text-align:right;max-width:var(--r-metadata-width-schedule)}.metadata strong{display:block;font-size:var(--r-text-micro)}.hero{display:grid;grid-template-columns:1.65fr repeat(5,1fr);gap:var(--r-space-1);margin:var(--r-print-gap-lg) 0}.hero-intro,.metric{border:1px solid var(--line);border-radius:var(--r-radius-small);padding:var(--r-space-2);background:var(--wash)}.hero-intro{background:var(--ink);color: var(--r-paper)}.hero-intro h2{margin:var(--r-space-1) 0 2px;font-size:var(--r-text-section)}.hero-intro p{margin:0;color:var(--r-on-dark-muted)}.metric span{display:block;color:var(--muted);font-size:var(--r-text-micro);font-weight:800;text-transform:uppercase}.metric strong{display:block;margin-top:var(--r-space-1);font-size:var(--r-text-title);line-height:1}.metric small{display:block;margin-top:var(--r-space-1);color:var(--muted);font-size:var(--r-text-micro)}section{margin-top:var(--r-print-gap-lg)}section>header{display:flex;justify-content:space-between;align-items:end;margin-bottom:var(--r-section-header-gap)}section h2{font-size:var(--r-text-body);margin:1px 0 0}section>header p{margin:0;color:var(--muted);max-width:var(--r-section-copy-max);text-align:right}table{width:100%;border-collapse:collapse;table-layout:fixed}th{text-align:left;color:var(--muted);font-size:var(--r-text-micro);text-transform:uppercase;letter-spacing:.07em;padding:0 var(--r-space-2) var(--r-space-1);border-bottom:1px solid var(--ink)}td{padding:var(--r-space-2) var(--r-space-2);vertical-align:top;border-bottom:1px solid var(--line)}td strong,td span,td small{display:block}td small{margin-top:2px;color:var(--muted);font-size:var(--r-text-micro)}.portfolio-table th:nth-child(1){width:25%}.portfolio-table th:nth-child(2){width:13%}.portfolio-table th:nth-child(3){width:15%}.portfolio-table th:nth-child(4){width:47%}.detail-table th:nth-child(1){width:19%}.detail-table th:nth-child(2){width:29%}.detail-table th:nth-child(3){width:18%}.detail-table th:nth-child(4){width:16%}.progress{height:var(--r-progress-height);margin-top:var(--r-space-1);border-radius:var(--r-radius-small);background:var(--r-line);overflow:hidden}.progress i{display:block;height:100%;background:var(--brand2)}.timeline{position:relative;height:var(--r-timeline-height);margin:1px 0 var(--r-space-1);border-radius:var(--r-radius-small);background:repeating-linear-gradient(90deg,var(--r-chart-grid) 0,var(--r-chart-grid) calc(12.5% - 1px),var(--r-line) calc(12.5% - 1px),var(--r-line) 12.5%)}.timeline .bar{position:absolute;top:var(--r-timeline-bar-offset);height:var(--r-timeline-bar);border-radius:var(--r-radius-small);background:var(--brand2)}.timeline .bar.danger{background:var(--danger)}.timeline .deadline{position:absolute;top:1px;width:2px;height:calc(var(--r-timeline-height) - 2px);background:var(--ink)}.status,.type{display:inline-block;width:max-content;border-radius:var(--r-radius-small);padding:2px var(--r-space-2);background:var(--r-status-bg);color:var(--ink);font-size:var(--r-text-micro);font-weight:800;text-transform:uppercase}.status.danger{background:var(--r-danger-bg);color:var(--danger)}.status.warn{background:var(--r-warning-bg);color:var(--warn)}.status.ok{background:var(--r-success-bg);color:var(--ok)}.type{margin-bottom:var(--r-space-1);background:var(--r-info-bg);color:var(--brand)}.danger-text{color:var(--danger)}.risk-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:var(--r-space-1)}.risk-card{border:1px solid var(--line);border-left:var(--r-accent-rail) solid var(--brand2);border-radius:var(--r-radius-small);padding:var(--r-space-2);break-inside:avoid}.risk-card.danger{border-left-color:var(--danger)}.risk-card.warn{border-left-color:var(--warn)}.risk-card header{display:flex;justify-content:space-between;color:var(--muted);font-size:var(--r-text-micro);font-weight:800;text-transform:uppercase}.risk-card.danger header b{color:var(--danger)}.risk-card.warn header b{color:var(--warn)}.risk-card h3{font-size:var(--r-text-micro);margin:var(--r-space-1) 0 2px}.risk-card p{margin:0;color:var(--muted);font-size:var(--r-text-micro)}.risk-card footer{margin-top:var(--r-space-1);font-size:var(--r-text-micro);font-weight:700}.empty{border:1px dashed var(--line);padding:var(--r-space-2);color:var(--muted);text-align:center}.report-footer{display:flex;justify-content:space-between;gap:var(--r-space-3);border-top:1px solid var(--line);margin-top:var(--r-print-gap-md);padding-top:var(--r-print-gap-xs);color:var(--muted);font-size:var(--r-text-micro)}.report-footer strong{color:var(--ink)}@page{size:A4 landscape;margin:0}@media print{body{background: var(--r-paper)}main{margin:0}section{break-inside:auto}.hero,.risk-card,tr{break-inside:avoid}}
    section>header{break-after:avoid-page}
  </style>
</head>
<body>
<main>
  <header class="masthead">
    <div class="brand"><span class="mark">R</span><div><span class="eyebrow">ArtTracker · dirección de estudios</span><h1>Cronograma ejecutivo</h1><p>Secuencia, responsables y riesgo de plazo en una sola lectura.</p></div></div>
    <div class="metadata"><strong>${texto(fechaLegible(hoy))}</strong><p>${texto(alcance)}</p><p>Generado ${texto(fechaGeneracion)}</p></div>
  </header>

  <div class="hero">
    <div class="hero-intro"><span class="eyebrow">Lectura inmediata</span><h2>${atrasadas ? `${atrasadas} macros/micros fuera de fecha` : 'Plan sin vencimientos pendientes'}</h2><p>${criticas ? `${criticas} macros/micros no tienen margen antes de la fecha final.` : 'No se identificaron macros ni micros sin margen en el alcance visible.'}</p></div>
    <div class="metric"><span>Proyectos</span><strong>${items.length}</strong><small>${texto(NIVELES[nivelNormalizado].detalle)}</small></div>
    <div class="metric"><span>Pendientes</span><strong>${pendientes}</strong><small>${actividades.length} macros/micros visibles</small></div>
    <div class="metric"><span>Fuera de fecha</span><strong>${atrasadas}</strong><small>requieren reprogramación o cierre</small></div>
    <div class="metric"><span>Sin margen</span><strong>${criticas}</strong><small>riesgo sobre la fecha final</small></div>
    <div class="metric"><span>Avance</span><strong>${avance}%</strong><small>${dependencias} ${dependencias === 1 ? 'dependencia visible' : 'dependencias visibles'}</small></div>
  </div>

  <section>
    <header><div><span class="section-kicker">01 · Horizonte</span><h2>Proyectos y fechas finales</h2></div><p>${ventanaActiva ? 'Ventana visible · ' : ''}${texto(fechaLegible(horizonte.inicio))} — ${texto(fechaLegible(horizonte.fin))}</p></header>
    ${items.length ? `<table class="portfolio-table"><thead><tr><th>Proyecto</th><th>Avance</th><th>Fecha final</th><th>Horizonte relativo</th></tr></thead><tbody>${items.map((item) => filaProyecto(item, horizonte)).join('')}</tbody></table>` : '<div class="empty">No hay proyectos que coincidan con el alcance exportado.</div>'}
  </section>

  ${nivelNormalizado === 'etapas' ? `<section>
    <header><div><span class="section-kicker">02 · Estructura</span><h2>Fases de trabajo</h2></div><p>Las cantidades reflejan los filtros activos al exportar.</p></header>
    <table class="detail-table"><thead><tr><th>Proyecto</th><th>Fase</th><th>Contenido</th><th>Avance</th><th>Plazo</th></tr></thead><tbody>${filasFases(items) || '<tr><td colspan="5">No hay fases que coincidan con el foco visible.</td></tr>'}</tbody></table>
  </section>` : ''}

  ${nivelNormalizado === 'detalle' ? `<section>
    <header><div><span class="section-kicker">02 · Ejecución</span><h2>Macros, micros y responsables</h2></div><p>Estado operativo al momento de la exportación.</p></header>
    <table class="detail-table"><thead><tr><th>Proyecto y fase</th><th>Macro o micro</th><th>Responsable</th><th>Fechas</th><th>Riesgo de plazo</th></tr></thead><tbody>${filasActividades(items) || '<tr><td colspan="5">No hay macros ni micros que coincidan con el foco visible.</td></tr>'}</tbody></table>
  </section>` : ''}

  <section>
    <header><div><span class="section-kicker">${nivelNormalizado === 'resumen' ? '02' : '03'} · Atención</span><h2>Prioridades de plazo</h2></div><p>Vencimientos, macros o micros sin margen y secuencias que requieren validación.</p></header>
    ${filasRiesgos(items, hoy)}
  </section>

  <footer class="report-footer"><span><strong>Criterio visible</strong> · ${texto(criterio)}</span><span>Fuente: estado operativo persistido en ArtTracker · Documento ejecutivo, no reemplaza la ficha del proyecto.</span></footer>
</main>
</body>
</html>`;
}
