import { fmtLargo, hoyISO } from './domain.js';
import { ESTADO_RESOLUCION_LABEL } from './committee-planning.js';
import { evaluarPreparacionComite } from './committee-readiness.js';
import { REPORT_VISUAL_TOKENS } from './report-visual-kit.js';

const escapar = (valor) => String(valor ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;')
  .replaceAll('=', '&#61;');
const texto = (valor, fallback = '—') => escapar(String(valor ?? '').trim() || fallback);
const fecha = (valor) => valor ? fmtLargo(valor) : 'Sin fecha';
const rango = (evento) => `${fecha(evento.fecha)}${evento.horaInicio ? ` · ${evento.horaInicio}${evento.horaFin ? `–${evento.horaFin}` : ''}` : ''}`;

export function nombreDossierComite(evento, hoy = hoyISO()) {
  const fechaBase = /^\d{4}-\d{2}-\d{2}$/.test(evento?.fecha ?? '') ? evento.fecha : hoy;
  const id = String(evento?.id ?? 'sesion').replace(/[^a-z0-9_-]+/gi, '-').slice(0, 48);
  return `rumbo-reunion-estatus-${fechaBase}-${id}.pdf`.toLowerCase();
}

export function generarDossierComite(data, eventoId, { generadoEn = new Date() } = {}) {
  const eventos = Array.isArray(data?.eventos) ? data.eventos : [];
  const evento = eventos.find((item) => item.id === eventoId);
  const origen = evento?.origenComite;
  if (!evento || origen?.tipo !== 'cartera' || !Array.isArray(origen.agenda) || !origen.agenda.length) {
    throw new TypeError('La reunión de estatus no tiene agenda.');
  }
  const personas = new Map((data.responsables ?? []).map((item) => [item.id, item]));
  const proyectos = new Map((data.proyectos ?? []).map((item) => [item.id, item]));
  const acta = origen.acta?.cerradaEn ? origen.acta : null;
  const resoluciones = new Map((acta?.resoluciones ?? []).map((item) => [item.itemId, item]));
  const participantes = (evento.responsableIds ?? []).map((id) => personas.get(id)?.nombre).filter(Boolean);
  const confirmaciones = new Map((origen.confirmaciones ?? []).map((item) => [item.responsableId, item.estado]));
  const estadoParticipacion = { pendiente: 'pendiente', confirmada: 'confirmada', declinada: 'no asistirá' };
  const participantesDetalle = (evento.responsableIds ?? []).map((id) => {
    const nombre = personas.get(id)?.nombre;
    return nombre ? `${nombre} (${estadoParticipacion[confirmaciones.get(id)] ?? 'pendiente'})` : null;
  }).filter(Boolean);
  const cancelado = evento.estado === 'cancelado';
  const estado = acta ? 'Cerrado' : cancelado ? 'Cancelado' : origen.reconvocadaDe ? 'Reprogramado' : 'Programado';
  const tono = acta ? 'ok' : cancelado ? 'danger' : 'brand';
  const predecesora = eventos.find((item) => item.id === origen.reconvocadaDe);
  const sucesora = eventos.find((item) => item.id === origen.reconvocadaComo);
  const reprogramaciones = (origen.reprogramaciones ?? []).filter((item) => item?.desde?.fecha && item?.hasta?.fecha).slice(-20);
  const logisticaHistorial = (origen.logisticaHistorial ?? []).filter((item) =>
    item?.fechaCambio && item?.desde && item?.hasta).slice(-6);
  const agendaPorId = new Map(origen.agenda.map((item) => [item.itemId, item]));
  const conduccionHistorial = (origen.conduccionHistorial ?? []).filter((item) =>
    item?.itemId && item?.fechaCambio && typeof item?.hastaResponsableId === 'string').slice(-12);
  const preparacion = evaluarPreparacionComite(data, evento.id);
  const momento = generadoEn instanceof Date && !Number.isNaN(generadoEn.getTime()) ? generadoEn : new Date();
  const sello = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' }).format(momento);

  return `<!doctype html>
<html lang="es-PE" data-rumbo-report="v1">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; style-src 'unsafe-inline'; img-src data:">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Informe de la reunión de estatus · Rumbo</title>
  <style>
    :root{${REPORT_VISUAL_TOKENS}--ink:var(--r-ink);--muted:var(--r-muted);--line:var(--r-line);--wash:var(--r-wash);--brand:var(--r-brand);--danger:var(--r-danger);--ok:var(--r-ok);--warn:var(--r-warn)}*{box-sizing:border-box}body{margin:0;background:var(--r-canvas);color:var(--ink);font:var(--r-text-note)/1.45 var(--r-font-ui)}main{width:var(--r-page-portrait-width);min-height:var(--r-page-portrait-height);margin:0 auto;padding:var(--r-page-padding-committee);background: var(--r-paper)}.masthead{display:flex;justify-content:space-between;gap:var(--r-committee-masthead-gap);padding-bottom:var(--r-print-gap-2xl);border-bottom:2px solid var(--ink)}.brand{display:flex;align-items:center;gap:var(--r-space-2)}.mark{width:var(--r-mark-size);height:var(--r-mark-size);display:grid;place-items:center;border-radius:var(--r-radius-small);background:var(--brand);color: var(--r-paper);font-size:var(--r-text-title);font-weight:900}.eyebrow{color:var(--brand);font-size:var(--r-text-micro);font-weight:850;letter-spacing:.13em;text-transform:uppercase}h1{margin:var(--r-space-1) 0 0;font-size:var(--r-text-display)}.meta{text-align:right;color:var(--muted);font-size:var(--r-text-micro)}.meta strong{display:block;color:var(--ink);font-size:var(--r-text-micro)}.summary{display:grid;grid-template-columns:1.6fr repeat(3,1fr);gap:var(--r-space-2);margin-top:var(--r-print-gap-xl)}.summary>div{min-height:var(--r-summary-min);padding:var(--r-space-3);border:1px solid var(--line);border-radius:var(--r-radius-small);background:var(--wash)}.summary .lead{background:var(--ink);color: var(--r-paper)}.summary span{display:block;color:var(--muted);font-size:var(--r-text-micro);font-weight:800;letter-spacing:.08em;text-transform:uppercase}.summary .lead span{color:var(--r-brand-line)}.summary strong{display:block;margin-top:var(--r-space-2);font-size:var(--r-text-body)}.status{display:inline-block;width:max-content;padding:var(--r-space-1) var(--r-space-2);border-radius:var(--r-radius-pill);background:var(--r-brand-wash);color:var(--brand);font-size:var(--r-text-micro);font-weight:850;text-transform:uppercase}.status.danger{background:var(--r-danger-bg);color:var(--danger)}.status.ok{background:var(--r-success-bg);color:var(--ok)}section{margin-top:var(--r-print-gap-2xl);break-inside:avoid}section>header{display:flex;align-items:end;justify-content:space-between;margin-bottom:var(--r-print-gap-sm)}section h2{margin:2px 0 0;font-size:var(--r-text-section)}section>header p{margin:0;color:var(--muted);font-size:var(--r-text-micro)}.agenda{display:grid;gap:var(--r-space-2)}.item{display:grid;grid-template-columns:var(--r-control-size) minmax(0,1fr) var(--r-committee-resolution-width);gap:var(--r-space-2);padding:var(--r-space-2);border:1px solid var(--line);border-left:var(--r-accent-rail) solid var(--brand);border-radius:var(--r-radius-small);break-inside:avoid}.item.critica{border-left-color:var(--danger)}.item.alta{border-left-color:var(--warn)}.number{width:var(--r-control-size);height:var(--r-control-size);display:grid;place-items:center;border:1px solid var(--line);border-radius:var(--r-radius-small);background: var(--r-paper);color:var(--muted);font-size:var(--r-text-micro);font-weight:850}.item header{display:flex;justify-content:space-between;gap:var(--r-space-2);color:var(--muted);font-size:var(--r-text-micro);font-weight:800;text-transform:uppercase}.item h3{margin:var(--r-space-1) 0 2px;font-size:var(--r-text-micro)}.item p{margin:0;color:var(--muted);font-size:var(--r-text-micro)}.resolution{padding:var(--r-space-2);border-radius:var(--r-radius-small);background:var(--wash)}.resolution strong{display:block;color:var(--brand);font-size:var(--r-text-micro);text-transform:uppercase}.resolution p{margin-top:var(--r-space-1);color:var(--ink)}.resolution small{display:block;margin-top:var(--r-space-1);color:var(--muted);font-size:var(--r-text-micro)}.trace{display:grid;grid-template-columns:repeat(2,1fr);gap:var(--r-space-2)}.trace article{padding:var(--r-space-2);border:1px solid var(--line);border-radius:var(--r-radius-small)}.trace span{display:block;color:var(--brand);font-size:var(--r-text-micro);font-weight:850;text-transform:uppercase}.trace strong{display:block;margin-top:var(--r-space-1);font-size:var(--r-text-micro)}.trace p{margin:var(--r-space-1) 0 0;color:var(--muted);font-size:var(--r-text-micro)}.empty{grid-column:1/-1;padding:var(--r-space-3);border:1px dashed var(--line);color:var(--muted);text-align:center}.footer{display:flex;justify-content:space-between;margin-top:var(--r-print-gap-2xl);padding-top:var(--r-print-gap-sm);border-top:1px solid var(--line);color:var(--muted);font-size:var(--r-text-micro)}@page{size:A4;margin:0}@media print{body{background: var(--r-paper)}main{margin:0}.item,section{break-inside:avoid}}
    .summary{grid-template-columns:1.6fr repeat(4,1fr)}.readiness-note{display:flex;align-items:flex-start;gap:var(--r-space-2);margin-top:var(--r-space-1);padding:var(--r-space-2) var(--r-space-2);border:1px solid var(--line);border-radius:var(--r-radius-small);color:var(--muted);font-size:var(--r-text-micro)}.readiness-note strong{color:var(--ink)}
    section>header{break-after:avoid-page}
  </style>
</head>
<body><main>
  <header class="masthead"><div class="brand"><span class="mark">R</span><div><span class="eyebrow">Rumbo · Reunión de estatus de proyectos</span><h1>Informe de la reunión de estatus</h1></div></div><div class="meta"><strong>${texto(evento.titulo)}</strong><span>Generado ${texto(sello)}</span></div></header>
  <div class="summary">
    <div class="lead"><span>Reunión</span><strong>${texto(rango(evento))}</strong><small class="status ${tono}">${texto(estado)}</small></div>
    <div><span>Decisiones</span><strong>${origen.agenda.length}</strong></div>
    <div><span>Participantes</span><strong>${participantes.length}</strong></div>
    <div><span>Aviso</span><strong>${Number(evento.recordatorioMinutos) > 0 ? `${Number(evento.recordatorioMinutos)} min antes` : 'Sin aviso'}</strong></div>
    <div><span>Preparación</span><strong>${preparacion?.puntaje ?? 0}%</strong></div>
  </div>
  ${preparacion?.faltantes.length ? `<div class="readiness-note"><strong>Completar antes de la reunión:</strong><span>${preparacion.faltantes.map((item) => `${texto(item.label)} — ${texto(item.detalle)}`).join(' · ')}</span></div>` : ''}
  <section><header><div><span class="eyebrow">01 · Agenda</span><h2>Decisiones por tomar</h2></div><p>${texto(participantesDetalle.join(', '), 'Participantes por confirmar')}</p></header>
    <div class="agenda">${origen.agenda.map((item, indice) => {
      const proyecto = proyectos.get(item.proyectoId);
      const conductor = personas.get(item.responsableId);
      const resolucion = resoluciones.get(item.itemId);
      const responsable = personas.get(resolucion?.responsableId);
      return `<article class="item ${texto(item.prioridad, 'media')}"><span class="number">${String(indice + 1).padStart(2, '0')}</span><div><header><span>${texto(item.prioridad, 'Revisión')}</span><b>${texto(proyecto?.codigo, 'Cartera')}</b></header><h3>${texto(item.titulo)}</h3><p>${texto(item.decision, 'Definir decisión, responsable y fecha.')}</p></div><div class="resolution">${resolucion ? `<strong>${texto(ESTADO_RESOLUCION_LABEL[resolucion.estado], 'Registrada')}</strong><p>${texto(resolucion.acuerdo)}</p><small>${texto(responsable?.nombre, 'Responsable registrado')}${resolucion.seguimientoFecha ? ` · seguimiento ${texto(fecha(resolucion.seguimientoFecha))}` : ''}</small>` : `<strong>Conduce</strong><p>${texto(conductor?.nombre, 'Por asignar')}</p><small>Decisión pendiente</small>`}</div></article>`;
    }).join('')}</div>
  </section>
  <section><header><div><span class="eyebrow">02 · Historial</span><h2>Cambios de la reunión</h2></div><p>La agenda se mantiene y cada cambio queda registrado</p></header><div class="trace">
    ${predecesora ? `<article><span>Origen</span><strong>${texto(rango(predecesora))}</strong><p>Reunión nueva tras una cancelada.</p></article>` : ''}
    ${reprogramaciones.map((item) => `<article><span>Reprogramación · ${texto(fecha(item.fechaCambio))}</span><strong>${texto(rango({ fecha: item.hasta.fecha, horaInicio: item.hasta.horaInicio, horaFin: item.hasta.horaFin }))}</strong><p>Antes: ${texto(rango({ fecha: item.desde.fecha, horaInicio: item.desde.horaInicio, horaFin: item.desde.horaFin }))}</p></article>`).join('')}
    ${(evento.ubicacion || evento.enlace) ? `<article><span>Lugar y enlace actuales</span><strong>${texto(evento.ubicacion, 'Por enlace')}</strong><p>${texto(evento.enlace, 'Reunión presencial')}</p></article>` : ''}
    ${logisticaHistorial.map((item) => `<article><span>Cambio de lugar o enlace · ${texto(fecha(item.fechaCambio))}</span><strong>${texto(item.hasta.ubicacion, item.hasta.enlace ? 'Por enlace' : 'Sin ubicación')}</strong><p>Antes: ${texto(item.desde.ubicacion || item.desde.enlace, 'Sin lugar ni enlace')}</p></article>`).join('')}
    ${conduccionHistorial.map((item) => `<article><span>Cambio de quién conduce · ${texto(fecha(item.fechaCambio))}</span><strong>${texto(agendaPorId.get(item.itemId)?.titulo, 'Decisión de agenda')}</strong><p>${texto(personas.get(item.desdeResponsableId)?.nombre, 'Sin asignar')} → ${texto(personas.get(item.hastaResponsableId)?.nombre, 'Responsable no disponible')}</p></article>`).join('')}
    ${cancelado ? `<article><span>Cancelación · ${texto(fecha(origen.cancelacion?.fecha))}</span><strong>Reunión archivada</strong><p>${texto(origen.cancelacion?.motivo)}</p></article>` : ''}
    ${sucesora ? `<article><span>Continuidad</span><strong>${texto(rango(sucesora))}</strong><p>La agenda continúa en una nueva reunión enlazada.</p></article>` : ''}
    ${!predecesora && !reprogramaciones.length && !logisticaHistorial.length && !conduccionHistorial.length && !evento.ubicacion && !evento.enlace && !cancelado && !sucesora ? '<div class="empty">Primera fecha · todavía sin cambios registrados.</div>' : ''}
  </div></section>
  <footer class="footer"><span>Fuente: agenda y responsables guardados en Rumbo.</span><span>${texto(evento.id)}</span></footer>
</main></body></html>`;
}
