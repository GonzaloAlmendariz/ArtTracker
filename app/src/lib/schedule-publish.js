// Publicación del cronograma como documento HTML autocontenido de solo
// lectura. A diferencia del PDF ejecutivo (schedule-report.js), esta salida
// está pensada para difundirse al equipo: reproduce la ventana visible y el
// nivel de detalle del workbench como un gantt estático, y agrega la agenda
// por persona (qué le espera a cada responsable y cuánto se espera que tome).
// Sin dependencias externas: CSS inline con los tokens de marca embebidos.
import {
  entregableCerrado,
  ESTADO_ENTREGABLE_LABEL,
  ESTADO_LABEL,
  ROL_LABEL,
  diffDays,
  fmtCorto,
  fmtLargo,
  hoyISO,
  macrosDe,
  microsDe,
  progresoProyecto,
  rangoMicro,
} from './domain.js';
import { REPORT_VISUAL_TOKENS } from './report-visual-kit.js';
import { esOficial, tieneCronogramaOficial } from './cronograma-oficial.js';

// Datos cortos lado a lado, sin «·» entre ellos: cada pieza en su span y un
// espacio amplio las separa (estilo .pz).
const piezas = (...partes) => partes.filter(Boolean).map((parte) => `<span class="pz">${parte}</span>`).join(' ');
const contarTexto = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const NIVEL_PUBLICADO = {
  resumen: 'Proyectos',
  etapas: 'Fases',
  detalle: 'Macros, micros y entregables',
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

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];

function duracionDias(inicio, fin) {
  if (!fechaValida(inicio) || !fechaValida(fin)) return null;
  const dias = diffDays(inicio, fin) + 1;
  return dias > 0 ? dias : null;
}

function etiquetaDuracion(inicio, fin) {
  const dias = duracionDias(inicio, fin);
  if (!dias) return 'Duración por definir';
  return `${dias} ${dias === 1 ? 'día' : 'días'}`;
}

function rangoDe(fechas) {
  const validas = fechas.filter(fechaValida).sort();
  return validas.length ? { inicio: validas[0], fin: validas.at(-1) } : null;
}

export function nombreCronogramaPublicado(alcance = 'cartera', hoy = hoyISO()) {
  const fecha = fechaValida(hoy) ? hoy : hoyISO();
  const slug = String(alcance || 'cartera').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'cartera';
  return `Cronograma-${slug}-${fecha}.html`;
}

export function generarCronogramaPublicado(data, {
  proyectoIds = [],
  hoy = hoyISO(),
  fechaInicio = null,
  fechaFin = null,
  nivel = 'detalle',
  incluirHechas = true,
} = {}) {
  const nivelNormalizado = NIVEL_PUBLICADO[nivel] ? nivel : 'detalle';
  const idsVisibles = new Set(proyectoIds);
  const proyectos = lista(data?.proyectos).filter((proyecto) => idsVisibles.has(proyecto.id));

  const porProyecto = proyectos.map((proyecto) => {
    const macros = macrosDe(data, proyecto.id).map((macro) => ({
      ...macro,
      kind: 'macro',
      inicioReal: macro.inicio,
      finReal: macro.fin,
    }));
    const micros = microsDe(data, proyecto.id).map((micro) => {
      const rango = rangoMicro(micro);
      return { ...micro, kind: 'micro', inicioReal: rango.inicio, finReal: rango.fin };
    });
    return { proyecto, macros, micros, avance: progresoProyecto(data, proyecto.id) };
  });

  // Ventana: la declarada por el workbench o, en su defecto, el rango real.
  const rangoDatos = rangoDe(porProyecto.flatMap(({ proyecto, macros, micros }) => [
    ...lista(proyecto.etapas).flatMap((fase) => [fase.inicio, fase.fin]),
    ...macros.flatMap((item) => [item.inicioReal, item.finReal]),
    ...micros.flatMap((item) => [item.inicioReal, item.finReal]),
    ...lista(proyecto.entregables).map((item) => item.fecha),
    proyecto.deadline,
  ]));
  const ventana = fechaValida(fechaInicio) && fechaValida(fechaFin) && fechaInicio <= fechaFin
    ? { inicio: fechaInicio, fin: fechaFin }
    : rangoDatos ?? { inicio: hoy, fin: hoy };
  const totalDias = Math.max(1, diffDays(ventana.inicio, ventana.fin) + 1);

  const pos = (fecha) => {
    const offset = diffDays(ventana.inicio, fecha);
    return Math.max(0, Math.min(100, (offset / totalDias) * 100));
  };
  const posFinal = (fecha) => {
    const offset = diffDays(ventana.inicio, fecha) + 1;
    return Math.max(0, Math.min(100, (offset / totalDias) * 100));
  };
  const solapa = (inicio, fin) => fechaValida(inicio) && fechaValida(fin)
    && fin >= ventana.inicio && inicio <= ventana.fin;

  const barra = (inicio, fin, clase = '') => {
    if (!solapa(inicio, fin)) return '';
    const izquierda = pos(inicio < ventana.inicio ? ventana.inicio : inicio);
    const derecha = posFinal(fin > ventana.fin ? ventana.fin : fin);
    const ancho = Math.max(1.1, derecha - izquierda);
    return `<span class="bar ${clase}" style="left:${izquierda.toFixed(2)}%;width:${ancho.toFixed(2)}%"></span>`;
  };
  const rombo = (fecha, estado, vencido) => {
    if (!fechaValida(fecha) || fecha < ventana.inicio || fecha > ventana.fin) return '';
    return `<i class="rombo ${vencido ? 'is-vencido' : ''} estado-${escapar(estado ?? 'pendiente')}" style="left:${pos(fecha).toFixed(2)}%"></i>`;
  };
  const marcaHoy = fechaValida(hoy) && hoy >= ventana.inicio && hoy <= ventana.fin
    ? `<i class="hoy" style="left:${pos(hoy).toFixed(2)}%"></i>`
    : '';
  const linea = (contenido) => `<span class="linea">${marcaHoy}${contenido}</span>`;

  // Escala de meses de la ventana, con anchos proporcionales.
  const meses = [];
  {
    let cursor = ventana.inicio;
    while (cursor <= ventana.fin) {
      const [anio, mes] = cursor.split('-').map(Number);
      const finMesDia = new Date(anio, mes, 0).getDate();
      const finMes = `${anio}-${String(mes).padStart(2, '0')}-${String(finMesDia).padStart(2, '0')}`;
      const hasta = finMes < ventana.fin ? finMes : ventana.fin;
      meses.push({
        etiqueta: `${MESES_CORTOS[mes - 1]} ${anio}`,
        ancho: ((diffDays(cursor, hasta) + 1) / totalDias) * 100,
      });
      const siguiente = mes === 12 ? `${anio + 1}-01-01` : `${anio}-${String(mes + 1).padStart(2, '0')}-01`;
      cursor = siguiente;
    }
  }
  const escala = `<div class="escala">${meses.map((mes) => `<span style="width:${mes.ancho.toFixed(2)}%">${mes.ancho > 4 ? escapar(mes.etiqueta) : ''}</span>`).join('')}</div>`;

  const visible = (actividad) => incluirHechas || actividad.estado !== 'hecha';
  const entregableVisible = (entregable) => incluirHechas || !entregableCerrado(entregable);

  const bloqueProyecto = ({ proyecto, macros, micros, avance }) => {
    const filas = [];
    // Lo interno va marcado si hay un cronograma oficial (dueño, 1 oct).
    const marcar = tieneCronogramaOficial(data, proyecto.id);
    const tipo = (item, kind, nombre) => (marcar && !esOficial(item, { proyecto, kind }) ? `${nombre} interna` : nombre);
    const rangoTotal = rangoDe([
      ...macros.flatMap((item) => [item.inicioReal, item.finReal]),
      ...micros.flatMap((item) => [item.inicioReal, item.finReal]),
      ...lista(proyecto.etapas).flatMap((fase) => [fase.inicio, fase.fin]),
    ]);
    filas.push(`<div class="fila is-proyecto">
      <span class="rotulo"><strong>${texto(proyecto.nombre, 'Proyecto sin nombre')}</strong><small>${piezas(texto(proyecto.codigo, 'S/C'), `${avance}% de avance`, `fecha final ${texto(fechaLegible(proyecto.deadline))}`)}</small></span>
      ${linea(`${rangoTotal ? barra(rangoTotal.inicio, rangoTotal.fin, 'is-proyecto') : ''}${fechaValida(proyecto.deadline) ? rombo(proyecto.deadline, 'deadline', proyecto.deadline < hoy) : ''}`)}
    </div>`);

    if (nivelNormalizado !== 'resumen') {
      for (const fase of lista(proyecto.etapas)) {
        const macrosFase = macros.filter((item) => item.etapaId === fase.id);
        const microsFase = micros.filter((item) => macrosFase.some((macro) => macro.id === item.macroId));
        const items = [...macrosFase, ...microsFase];
        const rangoReal = rangoDe(items.flatMap((item) => [item.inicioReal, item.finReal]))
          ?? rangoDe([fase.inicio, fase.fin]);
        const puntos = items.reduce((suma, item) => suma + (item.estado === 'hecha' ? 1 : item.estado === 'en_curso' ? 0.5 : 0), 0);
        const avanceFase = items.length ? Math.round((puntos / items.length) * 100) : 0;
        filas.push(`<div class="fila is-fase">
          <span class="rotulo"><strong>${texto(fase.nombre, 'Fase sin nombre')}</strong><small>${piezas(contarTexto(macrosFase.length, 'macro', 'macros'), contarTexto(microsFase.length, 'micro', 'micros'), `${avanceFase}%`)}</small></span>
          ${linea(rangoReal ? barra(rangoReal.inicio, rangoReal.fin, 'is-fase') : '')}
        </div>`);
        if (nivelNormalizado === 'detalle') {
          for (const macro of macrosFase.filter(visible)) {
            filas.push(`<div class="fila is-actividad">
              <span class="rotulo"><strong>${texto(macro.nombre, 'Macro sin nombre')}</strong><small>${piezas(tipo(macro, 'macro', 'Macro'), texto(ESTADO_LABEL[macro.estado], 'Estado por definir'), `${texto(fechaLegible(macro.inicioReal))} al ${texto(fechaLegible(macro.finReal))}`)}</small></span>
              ${linea(barra(macro.inicioReal, macro.finReal, `is-macro estado-${escapar(macro.estado ?? 'pendiente')}`))}
            </div>`);
            for (const micro of microsFase.filter((item) => item.macroId === macro.id).filter(visible)) {
              filas.push(`<div class="fila is-actividad is-micro">
                <span class="rotulo"><strong>${texto(micro.nombre, 'Micro sin nombre')}</strong><small>${piezas(tipo(micro, 'micro', 'Micro'), texto(ESTADO_LABEL[micro.estado], 'Estado por definir'), `${texto(fechaLegible(micro.inicioReal))} al ${texto(fechaLegible(micro.finReal))}`)}</small></span>
                ${linea(barra(micro.inicioReal, micro.finReal, `is-micro estado-${escapar(micro.estado ?? 'pendiente')}`))}
              </div>`);
            }
          }
        }
      }
    }

    const compromisos = lista(proyecto.entregables)
      .filter((entregable) => fechaValida(entregable.fecha))
      .filter(entregableVisible);
    if (compromisos.length) {
      filas.push(`<div class="fila is-compromisos">
        <span class="rotulo"><strong>Entregas</strong><small>${piezas(contarTexto(compromisos.length, 'entregable', 'entregables'), 'rombo por estado')}</small></span>
        ${linea(compromisos.map((entregable) => rombo(
          entregable.fecha,
          entregable.estado,
          !entregableCerrado(entregable) && entregable.fecha < hoy,
        )).join(''))}
      </div>`);
    }

    return `<article class="proyecto">${filas.join('')}</article>`;
  };

  // Agenda por persona: solo responsables con trabajo real dentro de la
  // ventana publicada. Personas sin actividades ni entregables se omiten.
  const agenda = lista(data?.responsables).map((persona) => {
    const actividades = porProyecto.flatMap(({ proyecto, macros, micros }) =>
      [...macros, ...micros]
        .filter((item) => item.responsableId === persona.id && item.estado !== 'hecha')
        .filter((item) => solapa(item.inicioReal, item.finReal))
        .map((item) => ({ ...item, proyectoCodigo: proyecto.codigo })))
      .sort((a, b) => String(a.inicioReal).localeCompare(String(b.inicioReal)));
    const entregables = porProyecto.flatMap(({ proyecto }) =>
      lista(proyecto.entregables)
        .filter((item) => item.responsableId === persona.id && !entregableCerrado(item))
        .filter((item) => fechaValida(item.fecha))
        .map((item) => ({ ...item, proyectoCodigo: proyecto.codigo })))
      .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    return { persona, actividades, entregables };
  }).filter((item) => item.actividades.length || item.entregables.length);

  const tarjetaPersona = ({ persona, actividades, entregables }) => `<article class="persona">
    <header><strong>${texto(persona.nombre, 'Persona sin nombre')}</strong><span>${texto(ROL_LABEL[persona.rol], 'Cargo por confirmar')}</span></header>
    ${actividades.length ? `<ul class="tareas">${actividades.map((item) => `<li>
      <span class="cuando">${item.finReal < hoy ? '<b class="fuera">Fuera de fecha</b>' : `<b>${texto(fmtCorto(item.inicioReal))}</b>`}</span>
      <span class="que"><strong>${texto(item.nombre, 'Actividad sin nombre')}</strong><small>${piezas(texto(item.proyectoCodigo), item.kind === 'macro' ? 'Macro' : 'Micro', texto(ESTADO_LABEL[item.estado], 'Estado por definir'))}</small></span>
      <span class="cuanto"><strong>${texto(fmtCorto(item.inicioReal))} al ${texto(fmtCorto(item.finReal))}</strong><small>${escapar(etiquetaDuracion(item.inicioReal, item.finReal))}</small></span>
    </li>`).join('')}</ul>` : '<p class="sin-items">Sin macros ni micros en la ventana publicada.</p>'}
    ${entregables.length ? `<ul class="compromisos">${entregables.map((item) => `<li>
      <span class="que"><strong>${texto(item.nombre, 'Entregable sin nombre')}</strong><small>${piezas(texto(item.proyectoCodigo), 'entregable comprometido')}</small></span>
      <span class="cuanto"><strong>${texto(fechaLegible(item.fecha))}</strong><small class="${item.fecha < hoy ? 'fuera' : ''}">${piezas(item.fecha < hoy ? 'Fuera de fecha' : '', texto(ESTADO_ENTREGABLE_LABEL[item.estado], 'Estado por definir'))}</small></span>
    </li>`).join('')}</ul>` : ''}
  </article>`;

  const proyectoUnico = proyectos.length === 1 ? proyectos[0] : null;
  const identidad = proyectoUnico
    ? piezas(texto(proyectoUnico.codigo, 'S/C'), texto(proyectoUnico.nombre, 'Proyecto sin nombre'), proyectoUnico.cliente ? texto(proyectoUnico.cliente) : '')
    : `Cartera de ${contarTexto(proyectos.length, 'proyecto', 'proyectos')}`;
  const fechaGeneracion = fechaLegible(fechaValida(hoy) ? hoy : hoyISO());

  return `<!doctype html>
<html lang="es-PE" data-arttracker-report="v1">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; style-src 'unsafe-inline'; img-src data:">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Cronograma publicado de ArtTracker</title>
  <style>
    :root{${REPORT_VISUAL_TOKENS}--ink:var(--r-ink);--muted:var(--r-muted);--line:var(--r-line);--paper:var(--r-paper);--wash:var(--r-wash);--brand:var(--r-brand);--brand2:var(--r-brand-bright);--warn:var(--r-warn);--danger:var(--r-danger);--ok:var(--r-ok)}
    *{box-sizing:border-box}
    body{margin:0;background:var(--r-canvas);color:var(--ink);font:var(--r-text-note)/1.45 var(--r-font-ui)}
    main{max-width:var(--r-page-portrait-width);margin:0 auto;background:var(--paper);padding:var(--r-page-padding-portfolio)}
    .eyebrow,.section-kicker{color:var(--brand);font-size:var(--r-text-micro);font-weight:800;letter-spacing:.13em;text-transform:uppercase}
    .masthead{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--r-space-3);border-bottom:2px solid var(--ink);padding-bottom:var(--r-print-gap-lg)}
    .brand{display:flex;gap:var(--r-space-2);align-items:center}
    .mark{display:grid;place-items:center;width:var(--r-mark-size);height:var(--r-mark-size);border-radius:var(--r-radius-small);background:var(--brand);color:var(--r-paper);font-size:var(--r-text-title);font-weight:800}
    .brand h1{font-size:var(--r-text-display);line-height:1;margin:2px 0 var(--r-space-1)}
    .brand p,.metadata p{margin:0;color:var(--muted)}
    .metadata{text-align:right}
    .metadata strong{display:block;font-size:var(--r-text-note)}
    section{margin-top:var(--r-print-gap-xl)}
    section>header{display:flex;justify-content:space-between;align-items:end;margin-bottom:var(--r-print-gap-sm)}
    section h2{font-size:var(--r-text-section);margin:2px 0 0}
    section>header p{margin:0;color:var(--muted)}
    .escala{display:flex;border:1px solid var(--line);border-bottom:0;border-radius:var(--r-radius-small) var(--r-radius-small) 0 0;overflow:hidden;background:var(--wash)}
    .escala span{display:block;padding:var(--r-space-1) var(--r-space-2);border-right:1px solid var(--line);color:var(--muted);font-size:var(--r-text-micro);font-weight:800;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;overflow:hidden}
    .escala span:last-child{border-right:0}
    .proyecto{border:1px solid var(--line);border-top:0}
    .proyecto:last-of-type{border-radius:0 0 var(--r-radius-small) var(--r-radius-small)}
    .fila{display:grid;grid-template-columns:34% 1fr;border-top:1px solid var(--line);break-inside:avoid}
    .fila.is-proyecto{background:var(--wash)}
    .fila.is-fase{background:var(--r-info-bg)}
    .rotulo{display:grid;gap:1px;min-width:0;padding:var(--r-space-2);border-right:1px solid var(--line)}
    .rotulo strong{font-size:var(--r-text-note);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fila.is-proyecto .rotulo strong{font-size:var(--r-text-body)}
    .fila.is-fase .rotulo strong{color:var(--brand)}
    .fila.is-micro .rotulo{padding-left:var(--r-space-4)}
    .fila.is-micro .rotulo strong{font-weight:600}
    .rotulo small{color:var(--muted);font-size:var(--r-text-micro);white-space:normal;overflow-wrap:anywhere}
    .pz+.pz{margin-left:.6em}
    .linea{position:relative;min-height:var(--r-space-4);margin:var(--r-space-2);background:repeating-linear-gradient(90deg,transparent 0,transparent calc(8.333% - 1px),var(--r-chart-grid) calc(8.333% - 1px),var(--r-chart-grid) 8.333%)}
    .bar{position:absolute;top:50%;height:var(--r-timeline-bar);transform:translateY(-50%);border-radius:var(--r-radius-small);background:var(--brand2)}
    .bar.is-proyecto{background:var(--brand);opacity:.85}
    .bar.is-fase{height:var(--r-progress-height);background:var(--brand2);opacity:.8}
    .bar.is-macro{background:var(--brand2)}
    .bar.is-macro.estado-pendiente,.bar.is-micro.estado-pendiente{background:var(--r-brand-wash);border:1px solid var(--brand2)}
    .bar.is-macro.estado-hecha,.bar.is-micro.estado-hecha{opacity:.4}
    .bar.is-micro{height:var(--r-progress-height)}
    .rombo{position:absolute;top:50%;width:var(--r-space-2);height:var(--r-space-2);transform:translate(-50%,-50%) rotate(45deg);border:1.5px solid var(--brand);background:var(--r-brand-wash)}
    .rombo.estado-en_curso{background:var(--brand2);border-color:var(--brand2)}
    .rombo.estado-en_revision{background:var(--r-warning-bg);border-color:var(--warn)}
    .rombo.estado-aprobado{background:var(--brand2);border-color:var(--brand)}
    .rombo.estado-entregado{background:var(--r-success-bg);border-color:var(--ok)}
    .rombo.estado-deadline{background:var(--paper);border-color:var(--ink)}
    .rombo.is-vencido{background:var(--r-danger-bg);border-color:var(--danger)}
    .hoy{position:absolute;top:0;bottom:0;width:0;border-left:2px solid var(--danger);opacity:.55}
    .agenda-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:var(--r-space-2)}
    .persona{border:1px solid var(--line);border-radius:var(--r-radius-small);padding:var(--r-space-2);break-inside:avoid}
    .persona>header{display:flex;justify-content:space-between;align-items:baseline;gap:var(--r-space-2);border-bottom:1px solid var(--line);padding-bottom:var(--r-space-1);margin-bottom:var(--r-space-1)}
    .persona>header strong{font-size:var(--r-text-body)}
    .persona>header span{color:var(--muted);font-size:var(--r-text-micro);font-weight:700;text-transform:uppercase;letter-spacing:.06em}
    .persona ul{list-style:none;margin:0;padding:0}
    .persona li{display:grid;grid-template-columns:auto 1fr auto;gap:var(--r-space-2);align-items:baseline;padding:var(--r-space-1) 0;border-bottom:1px dashed var(--line)}
    .persona ul.compromisos li{grid-template-columns:1fr auto}
    .persona li:last-child{border-bottom:0}
    .cuando b{color:var(--brand);font-size:var(--r-text-micro)}
    .cuando b.fuera{color:var(--danger)}
    .que{min-width:0}
    .que strong{display:block;font-size:var(--r-text-note);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .que small,.cuanto small{display:block;color:var(--muted);font-size:var(--r-text-micro)}
    .cuanto{text-align:right}
    .cuanto strong{font-size:var(--r-text-note);white-space:nowrap}
    .cuanto small.fuera{color:var(--danger);font-weight:700}
    .sin-items{margin:0;color:var(--muted);font-size:var(--r-text-micro)}
    .empty{border:1px dashed var(--line);padding:var(--r-space-3);color:var(--muted);text-align:center}
    .report-footer{display:flex;justify-content:space-between;gap:var(--r-space-3);border-top:1px solid var(--line);margin-top:var(--r-print-gap-md);padding-top:var(--r-print-gap-xs);color:var(--muted);font-size:var(--r-text-micro)}
    .report-footer strong{color:var(--ink)}
    @page{size:A4;margin:0}
    @media print{body{background:var(--r-paper)}main{margin:0}section{break-inside:auto}.fila,.persona{break-inside:avoid}}
  </style>
</head>
<body>
<main>
  <header class="masthead">
    <div class="brand"><span class="mark">R</span><div><span class="eyebrow">ArtTracker: cronograma publicado</span><h1>Plan de trabajo del equipo</h1><p>${identidad}</p></div></div>
    <div class="metadata"><strong>${texto(fechaLegible(ventana.inicio))} — ${texto(fechaLegible(ventana.fin))}</strong><p>Detalle: ${texto(NIVEL_PUBLICADO[nivelNormalizado])}</p><p>Generado ${texto(fechaGeneracion)}</p></div>
  </header>

  <section>
    <header><div><span class="section-kicker">01 Plan visible</span><h2>Cronograma en la ventana publicada</h2></div><p>Barra por trabajo, rombo por entrega y línea roja para hoy</p></header>
    ${porProyecto.length ? `${escala}${porProyecto.map(bloqueProyecto).join('')}` : '<div class="empty">No hay proyectos operativos en el alcance publicado.</div>'}
  </section>

  <section>
    <header><div><span class="section-kicker">02 Agenda por persona</span><h2>Qué le espera a cada responsable</h2></div><p>Macros y micros abiertos en la ventana, con duración esperada</p></header>
    ${agenda.length ? `<div class="agenda-grid">${agenda.map(tarjetaPersona).join('')}</div>` : '<div class="empty">Ninguna persona tiene macros, micros ni entregables abiertos en la ventana publicada.</div>'}
  </section>

  <footer class="report-footer"><span><strong>Documento de lectura</strong> publicado desde el cronograma de ArtTracker</span><span>Refleja el estado operativo al momento de publicar; no reemplaza el workbench.</span></footer>
</main>
</body>
</html>`;
}
