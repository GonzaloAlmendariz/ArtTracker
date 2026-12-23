// Páginas del reporte diario: el formulario que abre cada integrante desde
// su enlace, la portada de la dirección raíz y la demostración (/demo).
// Línea visual sobria: hoja clara, tipografía del sistema, un solo color de
// acento (el teal de ArtTracker) y color de estado solo donde informa.
// Lenguaje formal e impersonal: rótulos de gestión, sin tuteo ni coloquios.
//
// Sin dependencias: el formulario pide la hoja del día a /api/r/<token>,
// guarda un borrador en el navegador y envía el reporte. Todo texto que
// llega del servicio se pinta con textContent, nunca como HTML. El código
// del navegador no usa «${}»: vive dentro de String.raw y se entrega tal cual.

// Isotipo de ArtTracker (marca/logo/appicon.svg).
const ISOTIPO = String.raw`<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15.36" fill="#134E4A"/><rect x="8" y="40" width="20" height="8" rx="4" fill="#fff" opacity=".55"/><rect x="16" y="28" width="20" height="8" rx="4" fill="#fff" opacity=".8"/><rect x="26" y="16" width="16" height="8" rx="4" fill="#fff"/><rect x="46" y="16" width="8" height="8" rx="1.5" transform="rotate(45 50 20)" fill="#fff"/></svg>`;
const FAVICON = 'data:image/svg+xml,' + encodeURIComponent(ISOTIPO.replace('aria-hidden="true"', 'xmlns="http://www.w3.org/2000/svg"'));

const ESTILOS = String.raw`
  /* Tokens de ArtTracker (app/src/app/tokens.css). Siempre en tema claro. */
  :root {
    --surface-paper: #FFFFFF; --surface-mist: #F1F6F5; --surface-canvas: #EDF3F2; --surface-deep: #E4EEEC;
    --border: #DCE7E5; --border-strong: #C3D4D1;
    --ink: #162320; --ink-secondary: #5A6B67; --ink-tertiary: #637370;
    --primary: #134E4A; --primary-deep: #0F766E; --primary-soft: rgba(19, 78, 74, .08); --primary-border: rgba(19, 78, 74, .18); --on-primary: #FFFFFF;
    --success-bg: #DCFCE7; --success-fg: #166534; --warn-bg: #FFF4E0; --warn-fg: #8A5000;
    --danger-bg: #FEF2F2; --danger-fg: #991B1B; --info-bg: #E6F0EE; --info-fg: #134E4A;
    --shadow-low: 0 1px 2px rgba(19, 78, 74, .04); --shadow-soft: 0 6px 18px rgba(19, 78, 74, .06);
    --radius-control: 10px; --radius-card: 14px; --radius-small: 6px; --radius-pill: 999px;
    --text-body: 15px; --text-note: 13px; --text-caption: 12px; --text-micro: 11px;
    --dur-fast: 160ms; --dur-press: 120ms; --ease-out: cubic-bezier(.23, 1, .32, 1);
    color-scheme: light;
  }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body {
    margin: 0; overflow-x: hidden; min-height: 100vh; background: var(--surface-canvas); color: var(--ink);
    font: var(--text-body)/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  main { max-width: 1120px; margin: 0 auto; padding: 0 24px 48px; display: grid; gap: 24px; }
  h1, h2, h3, p { margin: 0; }
  button, textarea { font: inherit; color: inherit; }
  button { cursor: pointer; -webkit-tap-highlight-color: transparent; }
  :focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
  svg { display: block; flex: none; }
  .ico { width: 16px; height: 16px; }

  /* Barra superior, como la cabecera de la app */
  .marca {
    display: flex; align-items: center; gap: 10px; margin: 0 calc(50% - 50vw); padding: 12px max(24px, calc(50vw - 50% + 24px));
    border-bottom: 1px solid var(--border); background: var(--surface-paper); color: var(--ink-tertiary); font-size: var(--text-note);
  }
  .marca > svg:first-child { width: 24px; height: 24px; }
  .marca b { color: var(--ink); font-weight: 700; }
  .marca .seccion-app { display: inline-flex; align-items: center; gap: 6px; padding-left: 10px; border-left: 1px solid var(--border); color: var(--ink-secondary); font-weight: 600; }
  .marca .seccion-app svg { width: 15px; height: 15px; color: var(--primary); }

  .hoja { display: grid; grid-template-columns: 320px minmax(0, 1fr); gap: 24px; align-items: start; }
  .lateral { position: sticky; top: 16px; display: grid; gap: 16px; }
  .contenido { display: grid; gap: 20px; min-width: 0; }
  main > .tarjeta, main > .portada { width: 100%; max-width: 640px; justify-self: center; }

  /* Micro-label de la app, con su ícono */
  .micro-label {
    display: flex; align-items: center; gap: 6px; color: var(--ink-secondary);
    font-size: var(--text-micro); font-weight: 600; letter-spacing: .06em; text-transform: uppercase;
  }
  .micro-label svg { width: 14px; height: 14px; color: var(--primary); }

  /* Región: tarjeta de la app */
  .region { display: grid; gap: 12px; padding: 16px; border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface-paper); box-shadow: var(--shadow-low); }
  .region > p { color: var(--ink-secondary); font-size: var(--text-note); }

  /* Persona */
  .persona { display: flex; align-items: center; gap: 12px; }
  .avatar {
    width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: 50%;
    background: var(--surface-deep); color: var(--ink-secondary); font-size: var(--text-note); font-weight: 800;
  }
  .persona h1 { font-size: 19px; line-height: 1.25; font-weight: 700; letter-spacing: -.01em; }
  .persona .fecha { color: var(--ink-secondary); font-size: var(--text-note); }
  .persona .fecha::first-letter { text-transform: uppercase; }
  .plazo {
    display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: var(--radius-control);
    background: var(--primary-soft); color: var(--primary); font-size: var(--text-note); font-weight: 600; line-height: 1.4;
  }
  .plazo svg { width: 16px; height: 16px; margin-top: 1px; }
  .plazo[data-tono="tarde"] { background: var(--warn-bg); color: var(--warn-fg); }
  .plazo[data-tono="ok"] { background: var(--success-bg); color: var(--success-fg); }

  /* Proyectos */
  .proyectos { display: grid; gap: 6px; }
  .proyecto {
    display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 8px 12px;
    border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-paper); text-align: left;
    transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out);
  }
  .proyecto:hover { border-color: var(--primary-border); }
  .proyecto .punto { width: 10px; height: 10px; flex: none; border-radius: 50%; background: var(--c, var(--border-strong)); }
  .proyecto .texto { flex: 1; min-width: 0; display: grid; gap: 1px; }
  .proyecto .nombre { font-size: 14px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
  .proyecto small { color: var(--ink-tertiary); font-size: var(--text-caption); }
  .proyecto .casilla {
    width: 18px; height: 18px; flex: none; display: grid; place-items: center;
    border: 1.5px solid var(--border-strong); border-radius: 5px; background: var(--surface-paper);
  }
  .proyecto[aria-pressed="true"] { border-color: var(--primary); background: var(--primary-soft); }
  .proyecto[aria-pressed="true"] .casilla { border-color: var(--primary); background: var(--primary); }
  .proyecto[aria-pressed="true"] .casilla::after { content: ''; width: 9px; height: 5px; margin-top: -2px; border: solid var(--on-primary); border-width: 0 0 2px 2px; transform: rotate(-45deg); }

  /* Secciones del contenido */
  .seccion { display: grid; gap: 10px; }
  .seccion > p { margin-top: -4px; color: var(--ink-secondary); font-size: var(--text-note); }

  /* Bloque de tareas: región con cabecera */
  .bloque { border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface-paper); box-shadow: var(--shadow-low); overflow: hidden; }
  .bloque > header { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-bottom: 1px solid var(--border); }
  .bloque > header .punto { width: 10px; height: 10px; flex: none; border-radius: 50%; background: var(--c, var(--primary)); }
  .bloque > header h3 { flex: 1; min-width: 0; font-size: 15px; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
  .pildora {
    flex: none; padding: 1px 8px; border-radius: var(--radius-pill);
    background: var(--warn-bg); color: var(--warn-fg); font-size: var(--text-micro); font-weight: 700; white-space: nowrap;
  }
  .pildora[data-completo] { background: var(--success-bg); color: var(--success-fg); }
  .tarea { display: grid; gap: 8px; padding: 14px 16px; }
  .tarea + .tarea { border-top: 1px solid var(--border); }
  .tarea-titulo { font-size: 14px; font-weight: 640; line-height: 1.35; overflow-wrap: anywhere; }
  /* Lo acordado en reunión es una frase del acta: se lee como texto, no como título. */
  .tarea[data-tipo="compromiso"] .tarea-titulo { font-weight: 450; color: var(--ink); }
  .tarea-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; margin-top: 3px; color: var(--ink-tertiary); font-size: var(--text-micro); }
  /* Tipo de tarea: cada uno con su propia marca, para no confundirlos. */
  .tipo { padding: 0 6px; border: 1px solid transparent; border-radius: var(--radius-small); font-weight: 700; }
  .tipo[data-tipo="micro"] { background: var(--primary-soft); color: var(--primary); border-color: var(--primary-border); }
  .tipo[data-tipo="compromiso"] { background: var(--warn-bg); color: var(--warn-fg); }
  .tipo[data-tipo="fija"] { background: var(--surface-mist); color: var(--ink-secondary); }
  .tipo[data-tipo="evento"] { display: inline-flex; align-items: center; gap: 4px; background: var(--primary-soft); color: var(--primary); border-color: var(--primary-border); }
  .tipo[data-tipo="evento"] svg { width: 11px; height: 11px; }
  /* Fase del plan: divisor discreto. Proceso: la macro que agrupa tareas. */
  .fase-titulo { padding: 12px 16px 4px; border-top: 1px solid var(--border); color: var(--ink-secondary); font-size: var(--text-micro); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
  .bloque > header + .fase-titulo { border-top: 0; }
  .proceso { display: flex; align-items: baseline; gap: 8px; padding: 8px 16px 4px; }
  .proceso strong { flex: 1; min-width: 0; font-size: var(--text-note); font-weight: 700; overflow-wrap: anywhere; }
  .proceso small { color: var(--ink-tertiary); font-size: var(--text-micro); white-space: nowrap; }
  .proceso + .tarea { border-top: 0; }
  .fase-titulo + .tarea, .fase-titulo + .proceso { border-top: 0; }
  .tarea[data-en-fase] { padding-left: 32px; position: relative; }
  .tarea[data-en-fase]::before { content: ''; position: absolute; left: 20px; top: 0; bottom: 0; width: 2px; background: var(--primary-border); }
  .grupo-titulo { padding: 10px 16px 6px; border-top: 1px solid var(--border); color: var(--ink-secondary); font-size: var(--text-micro); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
  .companeros { display: flex; align-items: center; gap: 6px; margin-top: 4px; color: var(--ink-tertiary); font-size: var(--text-caption); }
  .companeros svg { width: 14px; height: 14px; }
  /* Entregables de la tarea */
  .entregables { display: grid; gap: 6px; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-mist); }
  .entregables > p { display: flex; align-items: center; gap: 6px; color: var(--ink-secondary); font-size: var(--text-micro); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
  .entregables > p svg { width: 14px; height: 14px; color: var(--primary); }
  .entregable { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 12px; padding-top: 6px; border-top: 1px solid var(--border); }
  .entregables > p + .entregable { border-top: 0; padding-top: 0; }
  .entregable-copia { min-width: 0; display: grid; gap: 1px; }
  .entregable-copia strong { font-size: var(--text-note); font-weight: 650; overflow-wrap: anywhere; }
  .entregable-copia small { color: var(--ink-tertiary); font-size: var(--text-micro); }
  .informar { display: inline-flex; border: 1px solid var(--border-strong); border-radius: var(--radius-control); overflow: hidden; background: var(--surface-paper); }
  .informar button { min-height: 28px; padding: 2px 10px; border: 0; background: transparent; color: var(--ink-secondary); font-size: var(--text-caption); font-weight: 600; white-space: nowrap; }
  .informar button + button { border-left: 1px solid var(--border-strong); }
  .informar button[aria-pressed="true"] { background: var(--primary); color: var(--on-primary); }
  .funcion { color: var(--ink-secondary); font-size: var(--text-caption); }
  /* Producto de la tarea y su ciclo */
  .producto { display: grid; gap: 2px; margin-top: 8px; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-mist); }
  .producto-rotulo { display: flex; align-items: center; gap: 6px; color: var(--ink-secondary); font-size: var(--text-micro); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
  .producto-rotulo svg { width: 14px; height: 14px; color: var(--primary); }
  .producto-nombre { font-size: var(--text-note); font-weight: 650; overflow-wrap: anywhere; }
  .producto small { color: var(--ink-tertiary); font-size: var(--text-caption); }
  .producto-estado { display: flex; align-items: center; gap: 6px; margin-top: 4px; color: var(--primary); font-size: var(--text-caption); font-weight: 650; }
  .producto-estado svg { width: 14px; height: 14px; }
  .producto-estado[data-fase="visto_bueno"] { color: var(--success-fg); }
  .producto-comentarios { display: grid; gap: 4px; margin-top: 6px; padding: 8px 10px; border-left: 3px solid var(--warn-fg); border-radius: var(--radius-small); background: var(--surface-paper); font-size: var(--text-caption); line-height: 1.45; overflow-wrap: anywhere; }
  .producto-comentarios b { color: var(--warn-fg); font-weight: 650; }
  .envio-revision { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; padding: 8px 10px; border: 1px solid var(--primary-border); border-radius: var(--radius-control); background: var(--primary-soft); }
  .envio-revision p { color: var(--ink-secondary); font-size: var(--text-caption); }
  .envio-revision .boton { width: auto; min-height: 34px; font-size: var(--text-note); }
  .opcion[aria-pressed="true"][data-valor="listo"] { border-color: var(--success-fg); background: var(--success-bg); color: var(--success-fg); }
  .resumen li b[data-valor="listo"] { color: var(--success-fg); }
  .resumen li b[data-valor="coordinacion"] { color: var(--primary); }
  /* Índice del reporte */
  .indice { display: grid; gap: 4px; }
  .indice-item {
    display: flex; align-items: flex-start; gap: 10px; padding: 8px 10px; border: 1px solid transparent;
    border-radius: var(--radius-control); background: transparent; text-align: left;
    transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
  }
  .indice-item:hover { background: var(--surface-mist); border-color: var(--border); }
  .indice-item > svg { width: 16px; height: 16px; margin-top: 2px; color: var(--ink-tertiary); }
  .indice-item[data-estado="avance"] > svg { color: var(--primary); }
  .indice-item[data-estado="terminada"] > svg { color: var(--success-fg); }
  .indice-item .texto { flex: 1; min-width: 0; display: grid; gap: 1px; }
  .indice-item .nombre { display: flex; align-items: center; gap: 6px; font-size: var(--text-note); font-weight: 650; line-height: 1.3; overflow-wrap: anywhere; }
  .indice-item .punto { width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--c, var(--primary)); }
  .indice-item small { color: var(--ink-tertiary); font-size: var(--text-caption); }
  .indice-item[data-estado="terminada"] small { color: var(--success-fg); }
  [data-ancla] { scroll-margin-top: 16px; }
  .tarea { scroll-margin: 80px; }
  [data-llegada] { animation: llegada 1.6s var(--ease-out); }
  @keyframes llegada { 0%, 40% { box-shadow: 0 0 0 3px var(--primary-border); } 100% { box-shadow: 0 0 0 3px transparent; } }
  /* Ciclo del entregable: pasado, registrado y lo que se puede informar. */
  .ciclo { display: flex; flex-wrap: wrap; margin: 0; padding: 0; list-style: none; }
  .ciclo li { display: flex; align-items: center; }
  .ciclo li + li::before { content: ''; width: 10px; height: 1px; margin: 0 2px; background: var(--border-strong); }
  .ciclo span, .ciclo button {
    min-height: 26px; display: inline-flex; align-items: center; padding: 2px 9px; border: 1px solid var(--border);
    border-radius: var(--radius-pill); background: var(--surface-paper); color: var(--ink-tertiary);
    font-size: var(--text-caption); font-weight: 600; white-space: nowrap;
  }
  .ciclo li[data-fase="pasado"] span { border-style: dashed; background: transparent; }
  .ciclo li[data-fase="registrado"] span { border-color: var(--ink-secondary); color: var(--ink); background: var(--surface-paper); font-weight: 700; }
  .ciclo button { border-color: var(--primary-border); color: var(--primary); cursor: pointer; }
  .ciclo button:hover { background: var(--primary-soft); }
  .ciclo button[aria-pressed="true"] { border-color: var(--primary); background: var(--primary); color: var(--on-primary); }
  .entregable { grid-template-columns: minmax(0, 1fr); }
  /* Otros proyectos */
  .quitar { flex: none; padding: 2px 8px; border: 0; background: transparent; color: var(--ink-tertiary); font-size: var(--text-caption); font-weight: 600; }
  .quitar:hover { color: var(--danger-fg); }
  .agregar-otro { display: flex; gap: 8px; }
  .agregar-otro select {
    flex: 1; min-width: 0; min-height: 36px; padding: 0 10px; border: 1px solid var(--border-strong);
    border-radius: var(--radius-control); background: var(--surface-paper); color: var(--ink); font: inherit; font-size: var(--text-note);
  }
  #pie-texto[data-completo="true"] { color: var(--success-fg); }
  /* ¿Quién registra el reporte? */
  .seleccion, .confirmar { max-width: 760px !important; }
  .quien { display: grid; gap: 8px; margin-top: 6px; }
  .quien-item {
    display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--border);
    border-radius: var(--radius-control); background: var(--surface-paper); text-align: left;
    transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out);
  }
  .quien-item:hover { border-color: var(--primary); background: var(--primary-soft); }
  .quien-item .texto { flex: 1; min-width: 0; display: grid; gap: 1px; }
  .quien-item strong { font-size: 15px; font-weight: 650; }
  .quien-item small { color: var(--ink-tertiary); font-size: var(--text-caption); }
  .quien-estado { display: inline-flex; align-items: center; gap: 6px; color: var(--ink-tertiary); font-size: var(--text-caption); font-weight: 650; white-space: nowrap; }
  .quien-estado svg { width: 15px; height: 15px; }
  .quien-item[data-enviado] .quien-estado { color: var(--success-fg); }
  .fecha-mayus::first-letter { text-transform: uppercase; }
  .nota-suave { color: var(--ink-tertiary) !important; font-size: var(--text-caption) !important; }
  .cambiar { justify-self: start; padding: 0; border: 0; background: none; color: var(--primary); font-size: var(--text-caption); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; }
  /* Confirmación */
  .confirmar-grupo { display: grid; gap: 4px; }
  .confirmar-grupo h3 { margin-top: 8px; font-size: 14px; font-weight: 700; }
  .confirmar-grupo .resumen { margin: 0; }
  .confirmar-grupo .tipo { font-size: var(--text-micro); }
  .confirmar-nota { display: block; margin-top: 2px; color: var(--ink-secondary); font-size: var(--text-caption); }
  .confirmar-acciones { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 10px; margin-top: 8px; }
  .confirmar-acciones .boton { width: auto; }
  .confirmar-acciones .boton-secundario { justify-self: auto; }
  #pie-texto[data-alerta] { color: var(--danger-fg); }
  .funcion b { color: var(--ink); font-weight: 650; }
  /* Hacia el equipo, una fecha pasada no se pinta de rojo. */
  .tarea-meta .vencida { color: var(--ink-tertiary); }
  .anterior { display: flex; gap: 6px; align-items: flex-start; margin-top: 6px; color: var(--ink-secondary); font-size: var(--text-caption); line-height: 1.4; overflow-wrap: anywhere; }
  .anterior svg { width: 14px; height: 14px; margin-top: 1px; color: var(--ink-tertiary); }
  .anterior b { font-weight: 650; }

  /* Opciones: los botones de estado del Cierre del día */
  .opciones { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
  .opciones[data-cortas] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .opciones[data-largas] { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .opcion {
    min-height: 34px; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    padding: 4px 8px; border: 1px solid var(--border); border-radius: var(--radius-control);
    background: var(--surface-paper); color: var(--ink-secondary); font-size: var(--text-note); font-weight: 640; line-height: 1.2;
    transition: background-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), transform var(--dur-press) var(--ease-out);
  }
  .opcion svg { width: 15px; height: 15px; }
  .opcion:hover { border-color: var(--primary); color: var(--ink); }
  .opcion:active { transform: scale(.97); }
  .opcion[aria-pressed="true"][data-valor="avance"] { border-color: var(--primary); background: var(--info-bg); color: var(--info-fg); }
  .opcion[aria-pressed="true"][data-valor="terminada"] { border-color: var(--success-fg); background: var(--success-bg); color: var(--success-fg); }
  .opcion[aria-pressed="true"][data-valor="trabada"] { border-color: var(--warn-fg); background: var(--warn-bg); color: var(--warn-fg); }
  .opcion[aria-pressed="true"][data-valor="nada"] { border-color: var(--border-strong); background: var(--surface-mist); color: var(--ink); }
  .opcion[aria-pressed="true"][data-valor="reprogramada"] { border-color: var(--warn-fg); background: var(--warn-bg); color: var(--warn-fg); }
  .nota { display: grid; gap: 4px; }
  .nota > span { color: var(--ink-secondary); font-size: var(--text-micro); font-weight: 700; }
  .nota[data-obligatoria] > span { color: var(--danger-fg); }
  .nota[data-obligatoria] > span::after { content: ' (obligatorio)'; font-weight: 500; }
  textarea {
    width: 100%; min-height: 60px; resize: none; overflow: hidden; field-sizing: content; padding: 8px 10px;
    border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-paper); font-size: var(--text-note); line-height: 1.45;
  }
  textarea:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-soft); }
  textarea::placeholder { color: var(--ink-tertiary); }
  textarea[aria-invalid="true"] { border-color: var(--danger-fg); }
  .falta { color: var(--danger-fg); font-size: var(--text-caption); font-weight: 600; }
  .extra { padding: 12px 16px 14px; border-top: 1px solid var(--border); background: var(--surface-mist); }
  .sin-tareas { padding: 12px 16px; color: var(--ink-tertiary); font-size: var(--text-note); }

  .vacio { padding: 14px 16px; border: 1px dashed var(--border-strong); border-radius: var(--radius-card); color: var(--ink-tertiary); font-size: var(--text-note); }
  .aviso { padding: 10px 14px; border-radius: var(--radius-control); background: var(--danger-bg); color: var(--danger-fg); font-size: var(--text-note); font-weight: 600; }
  .ejemplo { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: var(--radius-control); background: var(--warn-bg); color: var(--warn-fg); font-size: var(--text-caption); line-height: 1.45; }
  .ejemplo svg { width: 14px; height: 14px; margin-top: 2px; }

  /* Envío */
  .pie { display: grid; gap: 10px; }
  .pie p { display: grid; gap: 2px; color: var(--ink-secondary); font-size: var(--text-note); font-weight: 600; }
  .guardado { color: var(--ink-tertiary); font-size: var(--text-caption); font-weight: 500; opacity: 0; transition: opacity .3s ease; }
  .guardado[data-visible] { opacity: 1; }
  .barra { height: 4px; border-radius: var(--radius-pill); background: var(--surface-deep); overflow: hidden; }
  .barra i { display: block; height: 100%; width: 0; background: var(--primary); transition: width .3s var(--ease-out); }
  .boton {
    width: 100%; min-height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    padding: 0 18px; border: 0; border-radius: var(--radius-control);
    background: var(--primary); color: var(--on-primary); font-size: 14px; font-weight: 650;
    transition: transform var(--dur-press) var(--ease-out), opacity var(--dur-fast) var(--ease-out);
  }
  .boton svg { width: 16px; height: 16px; }
  .boton:active { transform: scale(.98); }
  .boton[disabled] { opacity: .4; cursor: default; }
  .atajo { color: var(--ink-tertiary); font-size: var(--text-caption); text-align: center; }
  .boton-secundario {
    justify-self: start; min-height: 36px; padding: 0 14px; border: 1px solid var(--border-strong);
    border-radius: var(--radius-control); background: var(--surface-paper); font-size: 14px; font-weight: 640;
  }

  /* Tarjeta simple: confirmación, avisos, portada */
  .tarjeta { display: grid; gap: 10px; padding: 20px; border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface-paper); box-shadow: var(--shadow-low); }
  .tarjeta h1 { font-size: 19px; line-height: 1.25; font-weight: 700; }
  .tarjeta p { color: var(--ink-secondary); font-size: 14px; }
  .estado-ok { display: flex; align-items: center; gap: 8px; color: var(--success-fg); font-size: var(--text-micro); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
  .estado-ok svg { width: 18px; height: 18px; }
  .resumen { display: grid; margin: 6px 0; padding: 0; list-style: none; border-top: 1px solid var(--border); }
  .resumen li { display: flex; align-items: center; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--border); font-size: var(--text-note); }
  .resumen li span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .resumen li b { display: inline-flex; align-items: center; gap: 5px; font-size: var(--text-caption); font-weight: 650; white-space: nowrap; }
  .resumen li b svg { width: 14px; height: 14px; }
  .resumen li b[data-valor="avance"] { color: var(--info-fg); }
  .resumen li b[data-valor="terminada"] { color: var(--success-fg); }
  .resumen li b[data-valor="trabada"] { color: var(--warn-fg); }
  .resumen li b[data-valor="nada"] { color: var(--ink-tertiary); }
  .resumen li b[data-valor="reprogramada"] { color: var(--warn-fg); }
  .cargando { display: grid; gap: 10px; }
  .cargando i { display: block; height: 14px; border-radius: 4px; background: var(--surface-mist); }
  .cargando i:nth-child(1) { width: 45%; height: 20px; }
  .cargando i:nth-child(3) { width: 70%; }
  .portada { display: grid; gap: 6px; padding-top: 8px; }
  .portada h1 { font-size: 22px; line-height: 1.25; font-weight: 700; }
  .portada p { color: var(--ink-secondary); }
  [hidden] { display: none !important; }

  /* Pantallas angostas: una columna y envío fijo abajo. */
  @media (max-width: 1000px) {
    .entregable { grid-template-columns: minmax(0, 1fr); }
    .informar { justify-self: start; }
  }
  @media (max-width: 860px) {
    main { max-width: 640px; padding: 0 16px 120px; }
    .marca { padding: 12px max(16px, calc(50vw - 50% + 16px)); }
    .hoja { grid-template-columns: minmax(0, 1fr); gap: 20px; }
    .lateral { position: static; }
    .pie {
      position: fixed; inset: auto 0 0 0; z-index: 2; grid-template-columns: minmax(0, 1fr) auto; align-items: center;
      padding: 10px 16px calc(10px + env(safe-area-inset-bottom)); border-top: 1px solid var(--border); background: var(--surface-paper);
    }
    .pie .barra, .pie .atajo { display: none; }
    .boton { width: auto; }
    .opciones { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .opciones[data-cortas], .opciones[data-largas] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;

const cabecera = (titulo) => String.raw`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="light">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#FFFFFF">
<title>${titulo}</title>
<link rel="icon" href="${FAVICON}">
<style>${ESTILOS}</style>
</head>`;

// Íconos de ArtTracker (Lucide, los mismos alias semánticos de
// app/src/lib/icons.js): trazos copiados de lucide-react.
const ICONOS = {
  cierre: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="m9 14 2 2 4-4"/>',
  avance: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="1"/>',
  terminada: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  trabada: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  nada: '<circle cx="12" cy="12" r="10"/>',
  reprogramada: '<path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h5"/><path d="M17.5 17.5 16 16.3V14"/><circle cx="16" cy="16" r="6"/>',
  evento: '<path d="M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41l-7.59-7.59a2.41 2.41 0 0 0-3.41 0Z"/>',
  hora: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16.5 12"/>',
  proyectos: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M8 10v4"/><path d="M12 10v2"/><path d="M16 10v6"/>',
  actividades: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  proyecto: '<path d="M12 12h.01"/><path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><path d="M22 13a18.15 18.15 0 0 1-20 0"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  descripcion: '<path d="M15 12H3"/><path d="M17 18H3"/><path d="M21 6H3"/>',
  historial: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  calendario: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  participantes: '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
  entregable: '<path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m3 15 2 2 4-4"/>',
  aprobado: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>'
};
const svg = (nombre) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[nombre]}</svg>`;
const marca = () => `<p class="marca">${ISOTIPO}<b>ArtTracker</b><span class="seccion-app">${svg('cierre')}Reporte diario</span></p>`;

const SCRIPT = String.raw`
(function () {
  'use strict';
  var tramos = location.pathname.split('/').filter(Boolean);
  // Tres entradas: /r/<enlace personal>, /equipo/<enlace del equipo> (cada
  // quien elige quién es) y /demo (datos ficticios).
  var EQUIPO = tramos[0] === 'equipo' ? tramos[1] : null;
  var token = EQUIPO ? null : tramos[tramos.length - 1];
  var API = '/api/r/' + token;
  var CLAVE_YO = 'reporte:yo:' + (EQUIPO || 'demo');
  // /demo: la misma página con datos ficticios; nada sale del navegador.
  var DEMO = token === 'demo';
  var app = document.getElementById('app');
  var MARCA = document.querySelector('.marca').outerHTML;
  var ICONOS = ${JSON.stringify(ICONOS)};
  function icono(nombre) {
    var t = document.createElement('template');
    t.innerHTML = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONOS[nombre] + '</svg>';
    return t.content.firstChild;
  }
  // "En espera" se dibuja con el reloj, no con un triángulo de alerta.
  function iconoAvance(valor) { return icono(valor === 'trabada' ? 'hora' : valor === 'listo' ? 'aprobado' : valor); }
  function rotulo(nombre, texto) { return el('h2', { clase: 'micro-label' }, [icono(nombre), texto]); }

  // Orden de progreso: sin avance → en avance → completada; el impedimento
  // va aparte, al final, porque es una excepción y no un paso.
  var OPCIONES = [
    { valor: 'nada', texto: 'Sin avance' },
    { valor: 'avance', texto: 'En avance' },
    { valor: 'terminada', texto: 'Completada' },
    { valor: 'trabada', texto: 'En espera' }
  ];
  var OPCIONES_DIARIA = [
    { valor: 'nada', texto: 'No realizada' },
    { valor: 'terminada', texto: 'Realizada' },
    { valor: 'trabada', texto: 'En espera' }
  ];
  // Un evento (una capacitación, por ejemplo) se informa como cualquier tarea
  // y, además, puede moverse a otro día.
  var OPCIONES_EVENTO = [
    { valor: 'nada', texto: 'Sin avance' },
    { valor: 'avance', texto: 'En avance' },
    { valor: 'terminada', texto: 'Realizado' },
    { valor: 'trabada', texto: 'En espera' },
    { valor: 'reprogramada', texto: 'Reprogramado' }
  ];
  var NOTA = {
    avance: { rotulo: 'Detalle del avance', ayuda: 'Ej.: revisión de 40 encuestas del piloto' },
    terminada: { rotulo: 'Resultado obtenido (opcional)', ayuda: 'Ej.: base depurada enviada a coordinación' },
    listo: { rotulo: 'Nota para coordinación (opcional)', ayuda: 'Ej.: se revisaron los 180 casos y quedan dos dudas en la sección 3' },
    trabada: { rotulo: '¿Qué se espera o qué apoyo se necesita?', ayuda: 'Ej.: confirmación de la muestra por parte del cliente', obligatoria: true },
    nada: { rotulo: 'Motivo (opcional)', ayuda: 'Ej.: prioridad asignada a otro proyecto' },
    reprogramada: { rotulo: '¿Para qué fecha queda y por qué?', ayuda: 'Ej.: jueves 8 de octubre, por cambio del local', obligatoria: true }
  };
  var NOTA_EVENTO = { terminada: { rotulo: 'Comentario (opcional)', ayuda: 'Ej.: asistieron 18 de 20 encuestadores' } };
  function notaDe(tarea, avance) { return (tarea.evento && NOTA_EVENTO[avance]) || NOTA[avance]; }
  var ETIQUETA = { avance: 'En avance', terminada: 'Completada', trabada: 'En espera', nada: 'Sin avance', listo: 'Listo para revisión' };
  var ETIQUETA_DIARIA = { terminada: 'Realizada', trabada: 'En espera', nada: 'No realizada' };
  var ETIQUETA_EVENTO = { terminada: 'Realizado', reprogramada: 'Reprogramado' };
  function etiqueta(tipo, avance) { return (tipo === 'fija' ? ETIQUETA_DIARIA[avance] : tipo === 'evento' ? ETIQUETA_EVENTO[avance] : null) || ETIQUETA[avance]; }
  // El evento es una tarea del plan con su propia manera de responderse.
  function tipoDe(tarea) { return tarea.evento ? 'evento' : tarea.tipo; }
  // Sin vocabulario interno de ArtTracker (macro, micro, compromiso,
  // entregable): el equipo solo ve tareas, etapas y productos por entregar.
  // Solo lo acordado en una reunión lleva una marca, porque explica su origen.
  var TIPO = { compromiso: 'Acordado en reunión', evento: 'Evento de un día' };

  var hoja = null;
  var estado = { proyectos: [], tareas: {}, entregables: {}, enviados: {}, extras: {}, general: '' };
  // Tarea con producto: su estado es el del producto. "Listo para revisión"
  // y "Corrección lista" se confirman con un botón, porque avisan en el momento.
  var OPCIONES_PRODUCTO = [
    { valor: 'nada', texto: 'Sin avance' },
    { valor: 'avance', texto: 'En avance' },
    { valor: 'listo', texto: 'Listo para revisión' },
    { valor: 'trabada', texto: 'En espera' }
  ];
  var OPCIONES_CORRECCION = [
    { valor: 'avance', texto: 'Corrigiendo' },
    { valor: 'listo', texto: 'Corrección lista' },
    { valor: 'trabada', texto: 'En espera' }
  ];
  var claveBorrador = '';
  var enviando = false;

  function el(etiqueta, atributos, hijos) {
    var nodo = document.createElement(etiqueta);
    if (atributos) Object.keys(atributos).forEach(function (k) {
      var v = atributos[k];
      if (v == null || v === false) return;
      if (k === 'texto') nodo.textContent = v;
      else if (k === 'clase') nodo.className = v;
      else if (k.indexOf('on') === 0) nodo.addEventListener(k.slice(2), v);
      else if (k === 'estilo') nodo.setAttribute('style', v);
      else nodo.setAttribute(k, v === true ? '' : v);
    });
    (hijos || []).forEach(function (h) { if (h) nodo.appendChild(typeof h === 'string' ? document.createTextNode(h) : h); });
    return nodo;
  }
  // Los campos crecen con el texto; no hay esquina para agrandarlos.
  function ajustar(area) { area.style.height = 'auto'; area.style.height = area.scrollHeight + 2 + 'px'; }
  document.addEventListener('input', function (evento) { if (evento.target.tagName === 'TEXTAREA') ajustar(evento.target); });
  function ajustarTodos() { Array.prototype.forEach.call(document.querySelectorAll('textarea'), ajustar); }
  function marca() {
    var t = document.createElement('template');
    t.innerHTML = MARCA;
    return t.content.firstChild;
  }
  function fechaLarga(iso) {
    return new Date(iso + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function diaSemana(iso) {
    return new Date(iso + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long' });
  }
  function fechaCorta(iso) {
    return new Date(iso + 'T12:00:00').toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }).replace('.', '');
  }
  function listaNombres(nombres) {
    return nombres.length > 1 ? nombres.slice(0, -1).join(', ') + ' y ' + nombres[nombres.length - 1] : nombres[0];
  }
  function horaBonita(hhmm) {
    var p = hhmm.split(':'); var h = Number(p[0]);
    return (h % 12 || 12) + ':' + p[1] + ' ' + (h >= 12 ? 'p. m.' : 'a. m.');
  }
  function horaDe(isoInstante) {
    return new Date(isoInstante).toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Lima' });
  }
  function colorSeguro(c) { return /^#[0-9a-fA-F]{3,8}$/.test(c || '') ? c : ''; }
  function limiteMs() { return Date.parse(hoja.fecha + 'T' + hoja.horaLimite + ':00-05:00'); }
  function textoPlazo() {
    if (hoja.reporte) return { texto: 'Enviado a las ' + horaDe(hoja.reporte.enviadoEn) + '. Puede modificarse hasta el cierre del día', tono: 'ok' };
    var min = Math.ceil((limiteMs() - Date.now()) / 60000);
    if (min <= 0) return { texto: 'El plazo venció a las ' + horaBonita(hoja.horaLimite) + '. El reporte aún puede enviarse', tono: 'tarde' };
    var resto = min < 60 ? min + ' min' : Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + (min % 60) + ' min' : '');
    return { texto: 'Plazo de envío: ' + horaBonita(hoja.horaLimite) + (min <= 240 ? ' (quedan ' + resto + ')' : ''), tono: '' };
  }

  var relojGuardado = null;
  function guardarBorrador() {
    try { localStorage.setItem(claveBorrador, JSON.stringify(estado)); } catch (e) { return; }
    var aviso = document.getElementById('pie-guardado');
    if (!aviso) return;
    aviso.setAttribute('data-visible', '');
    clearTimeout(relojGuardado);
    relojGuardado = setTimeout(function () { aviso.removeAttribute('data-visible'); }, 1800);
  }
  function leerBorrador() {
    try { return JSON.parse(localStorage.getItem(claveBorrador) || 'null'); } catch (e) { return null; }
  }
  function borrarBorrador() {
    try { localStorage.removeItem(claveBorrador); } catch (e) { /* sin almacenamiento */ }
  }
  function desdeReporte(reporte) {
    var s = { proyectos: (reporte.proyectos || []).slice(), tareas: {}, entregables: {}, enviados: {}, extras: {}, general: reporte.general || '' };
    (reporte.entregables || []).forEach(function (e) { s.entregables[e.id] = e.estado; });
    (reporte.tareas || []).forEach(function (t) { s.tareas[t.clave] = { avance: t.avance, nota: t.nota || '' }; });
    (reporte.extras || []).forEach(function (x) { s.extras[x.proyectoId || 'otros'] = x.nota; });
    return s;
  }

  // Las tareas que se muestran: un acuerdo que repite una tarea del
  // cronograma (igualA) no se pide dos veces.
  function propias() { return hoja.tareas.filter(function (t) { return !t.igualA; }); }
  function repetidasDe(clave) { return hoja.tareas.filter(function (t) { return t.igualA === clave; }); }
  // Una tarea diaria de un proyecto (por ejemplo, escanear las fichas del día
  // mientras dura el campo) va dentro de ese proyecto; sin proyecto, en
  // "Tareas diarias".
  function tareasDe(proyectoId) {
    return propias().filter(function (t) {
      if (t.tipo === 'fija') return Boolean(proyectoId) && t.proyectoId === proyectoId;
      return (t.proyectoId || null) === proyectoId;
    });
  }
  // Todas las tareas asignadas se registran: ninguna queda oculta.
  function visible() { return true; }
  function proyectosConTareas() {
    var ids = {};
    hoja.tareas.forEach(function (t) { if (t.proyectoId) ids[t.proyectoId] = true; });
    return hoja.proyectos.filter(function (p) { return ids[p.id]; });
  }
  // Urgencia de un grupo: primero lo vencido, luego lo que vence antes.
  function urgencia(tareas) {
    var llave = '9';
    tareas.forEach(function (t) { var k = (t.vencida ? '0' : '1') + (t.fin || '9999-12-31'); if (k < llave) llave = k; });
    return llave;
  }
  // Los grupos del reporte, en el orden en que conviene llenarlos.
  function grupos() {
    var salida = [];
    var fijas = propias().filter(function (t) { return t.tipo === 'fija' && !t.proyectoId; });
    if (fijas.length) salida.push({ ancla: 'diarias', titulo: 'Tareas diarias', tareas: fijas });
    proyectosConTareas()
      .map(function (p) { return { ancla: 'p-' + p.id, proyecto: p, titulo: p.nombre, tareas: tareasDe(p.id) }; })
      .sort(function (a, b) { return urgencia(a.tareas) < urgencia(b.tareas) ? -1 : urgencia(a.tareas) > urgencia(b.tareas) ? 1 : a.titulo.localeCompare(b.titulo, 'es'); })
      .forEach(function (g) { salida.push(g); });
    var sueltas = tareasDe(null);
    if (sueltas.length) salida.push({ ancla: 'otras', titulo: 'Otras tareas asignadas', tareas: sueltas });
    return salida;
  }
  function irA(ancla) {
    var destino = app.querySelector('[data-ancla="' + ancla + '"]');
    if (!destino) return;
    destino.scrollIntoView({ block: 'start', behavior: 'smooth' });
    destino.setAttribute('data-llegada', '');
    setTimeout(function () { destino.removeAttribute('data-llegada'); }, 1600);
  }
  // El producto de una tarea y dónde está su ciclo. Un aviso enviado desde
  // aquí cuenta como "listo" aunque la hoja todavía no lo sepa.
  function productoDe(tarea) { return (tarea.entregables || [])[0] || null; }
  function faseDe(tarea) {
    var p = productoDe(tarea);
    if (!p) return null;
    if (estado.enviados && estado.enviados[p.id]) return 'listo';
    return (p.ciclo && p.ciclo.fase) || 'elaboracion';
  }
  // Con coordinación: en revisión o con visto bueno; ese día no se pide nada.
  function enManosDeCoordinacion(tarea) { var f = faseDe(tarea); return f === 'listo' || f === 'revision' || f === 'visto_bueno'; }
  function opcionesDe(tarea) {
    if (tarea.evento) return OPCIONES_EVENTO;
    if (tarea.tipo === 'fija') return OPCIONES_DIARIA;
    var f = faseDe(tarea);
    if (!f) return OPCIONES;
    if (f === 'comentarios') return OPCIONES_CORRECCION;
    if (f === 'elaboracion') return OPCIONES_PRODUCTO;
    return null;
  }
  function etiquetaDe(tarea, avance) {
    if (faseDe(tarea) === 'comentarios') return { avance: 'Corrigiendo', listo: 'Corrección lista', trabada: 'En espera' }[avance] || etiqueta(tarea.tipo, avance);
    return etiqueta(tipoDe(tarea), avance);
  }
  function respondida(tarea) {
    if (enManosDeCoordinacion(tarea)) return true;
    var r = estado.tareas[tarea.clave];
    return Boolean(r && r.avance);
  }
  // "Listo para revisión" elegido pero sin enviar todavía.
  function faltaEnviar() {
    return propias().find(function (t) {
      var r = estado.tareas[t.clave];
      return r && r.avance === 'listo' && productoDe(t) && !(estado.enviados && estado.enviados[productoDe(t).id]);
    });
  }
  function faltaMotivo() {
    return hoja.tareas.find(function (t) {
      var r = estado.tareas[t.clave];
      return r && (r.avance === 'trabada' || r.avance === 'reprogramada') && !String(r.nota || '').trim() && visible(t);
    });
  }
  function cuandoFue(iso) {
    var dias = Math.round((Date.parse(hoja.fecha + 'T12:00:00Z') - Date.parse(iso + 'T12:00:00Z')) / 86400000);
    return dias === 1 ? 'Reporte anterior (ayer)' : 'Reporte anterior (' + diaSemana(iso) + ')';
  }

  // ── Pintado ───────────────────────────────────────────────────────────────
  function pintarTarjeta(titulo, texto) {
    app.replaceChildren(marca(), el('div', { clase: 'tarjeta' }, [el('h1', { texto: titulo }), el('p', { texto: texto })]));
  }

  function enviarARevision(tarea, boton) {
    var p = productoDe(tarea);
    boton.disabled = true;
    boton.querySelector('span').textContent = 'Enviando…';
    var listo = function (enviadoEn) {
      estado.enviados[p.id] = enviadoEn;
      guardarBorrador();
      pintar();
    };
    if (DEMO) { setTimeout(function () { listo(new Date().toISOString()); }, 300); return; }
    fetch(API + '/listo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entregableId: p.id }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res.ok) { listo(res.aviso.enviadoEn); return; }
        pintar(); mostrarMensaje(res.error || 'No fue posible enviar el aviso. Puede reintentarse.');
      })
      .catch(function () { pintar(); mostrarMensaje('Sin conexión. El aviso puede reintentarse en un momento.'); });
  }

  // El producto de la tarea: qué es, cuándo se revisa y dónde está su ciclo.
  function pintarProducto(tarea) {
    var p = productoDe(tarea);
    if (!p) return null;
    var f = faseDe(tarea);
    var c = p.ciclo || {};
    var fechas = [c.fechaRevision ? 'Para revisión: ' + fechaCorta(c.fechaRevision) : null, p.fecha ? 'Entrega: ' + fechaCorta(p.fecha) : null].filter(Boolean).join('. ');
    var hijos = [
      el('p', { clase: 'producto-rotulo' }, [icono('entregable'), 'Producto']),
      el('strong', { clase: 'producto-nombre', texto: p.nombre }),
      fechas ? el('small', { texto: fechas }) : null
    ];
    if (f === 'listo' || f === 'revision') {
      var enviadoLocal = estado.enviados && estado.enviados[p.id];
      hijos.push(el('p', { clase: 'producto-estado', 'data-fase': 'revision' }, [icono('hora'),
        enviadoLocal ? 'Enviado a revisión a las ' + horaDe(enviadoLocal) + ', en revisión de coordinación' : 'En revisión de coordinación' + (c.ronda > 1 ? ', versión ' + c.ronda : '')]));
    } else if (f === 'visto_bueno') {
      hijos.push(el('p', { clase: 'producto-estado', 'data-fase': 'visto_bueno' }, [icono('aprobado'), 'Con visto bueno de coordinación']));
    } else if (f === 'comentarios') {
      hijos.push(el('div', { clase: 'producto-comentarios' }, [
        el('p', null, [el('b', { texto: 'Comentarios de coordinación, versión ' + c.ronda }), c.plazo ? '. Plazo de corrección: ' + fechaCorta(c.plazo) : '']),
        c.comentarios ? el('p', { texto: c.comentarios }) : null
      ]));
    }
    // Otros productos de la misma tarea, solo como referencia.
    (tarea.entregables || []).slice(1).forEach(function (otro) {
      hijos.push(el('small', { texto: 'También: ' + otro.nombre + (otro.fecha ? ', entrega ' + fechaCorta(otro.fecha) : '') }));
    });
    return el('div', { clase: 'producto', 'data-fase': f }, hijos);
  }

  function pintarTarea(tarea, enFase) {
    var r = estado.tareas[tarea.clave] || {};
    var opciones = opcionesDe(tarea);
    var grupo = opciones ? el('div', { clase: 'opciones', role: 'group', 'aria-label': 'Estado de ' + tarea.titulo, 'data-cortas': opciones.length <= 3, 'data-largas': opciones.length >= 5 }) : null;
    (opciones || []).forEach(function (o) {
      grupo.appendChild(el('button', {
        type: 'button', clase: 'opcion', 'data-valor': o.valor, 'aria-pressed': String(r.avance === o.valor),
        onclick: function () {
          var actual = estado.tareas[tarea.clave] || {};
          var elegida = actual.avance !== o.valor;
          estado.tareas[tarea.clave] = elegida ? { avance: o.valor, nota: actual.nota || '' } : null;
          // El detalle del avance o del impedimento se escribe sin otro toque.
          guardarBorrador(); pintar(elegida && (o.valor === 'avance' || o.valor === 'trabada') ? tarea.clave : null);
        }
      }, [iconoAvance(o.valor), el('span', { texto: o.texto })]));
    });
    var meta = TIPO[tipoDe(tarea)] ? [el('span', { clase: 'tipo', 'data-tipo': tipoDe(tarea) }, [tarea.evento ? icono('evento') : null, TIPO[tipoDe(tarea)]])] : [];
    if (tarea.plazo) meta.push(el('span', { clase: tarea.vencida ? 'vencida' : '', texto: tarea.plazo }));
    var hijos = [
      el('div', null, [
        el('p', { clase: 'tarea-titulo', texto: tarea.titulo }),
        el('p', { clase: 'tarea-meta' }, meta),
        repetidasDe(tarea.clave).length
          ? el('p', { clase: 'companeros' }, [icono('cierre'), 'También acordado en reunión' + (repetidasDe(tarea.clave)[0].plazo ? ', ' + repetidasDe(tarea.clave)[0].plazo.toLowerCase() : '')])
          : null,
        tarea.companeros && tarea.companeros.length
          ? el('p', { clase: 'companeros' }, [icono('participantes'), 'Compartida con ' + listaNombres(tarea.companeros)])
          : null,
        tarea.anterior ? el('p', { clase: 'anterior' }, [
          icono('historial'),
          el('span', null, [
            el('b', { texto: cuandoFue(tarea.anterior.fecha) + ': ' + etiqueta(tipoDe(tarea), tarea.anterior.avance) + '.' }),
            tarea.anterior.nota ? ' ' + tarea.anterior.nota : null
          ])
        ]) : null
      ]),
      grupo
    ];
    var producto = pintarProducto(tarea);
    if (producto) hijos.splice(1, 0, producto);
    if (r.avance && opciones) {
      var n = notaDe(tarea, r.avance);
      var area = el('textarea', { rows: '2', placeholder: n.ayuda, 'data-clave': tarea.clave, maxlength: '1000' });
      area.value = r.nota || '';
      area.addEventListener('input', function () { estado.tareas[tarea.clave].nota = area.value; guardarBorrador(); actualizarPie(); });
      hijos.push(el('label', { clase: 'nota', 'data-obligatoria': Boolean(n.obligatoria) }, [el('span', { texto: n.rotulo }), area]));
    }
    // Enviar a revisión: confirmación explícita, porque avisa en el momento.
    if (r.avance === 'listo' && opciones && productoDe(tarea)) {
      var correccion = faseDe(tarea) === 'comentarios';
      var boton = el('button', { type: 'button', clase: 'boton boton-envio', 'data-enviar': tarea.clave }, [icono('aprobado'), el('span', { texto: correccion ? 'Enviar la corrección' : 'Enviar a revisión' })]);
      boton.addEventListener('click', function () { enviarARevision(tarea, boton); });
      hijos.push(el('div', { clase: 'envio-revision' }, [
        el('p', { texto: 'Al enviar, coordinación recibe el aviso de inmediato.' }),
        boton
      ]));
    }
    return el('div', { clase: 'tarea', 'data-tipo': tarea.tipo, 'data-tarea': tarea.clave, 'data-en-fase': Boolean(enFase) }, hijos);
  }

  function pintarExtra(llave) {
    var area = el('textarea', { rows: '2', placeholder: 'Actividades no incluidas en la lista', maxlength: '1500' });
    area.value = estado.extras[llave] || '';
    area.addEventListener('input', function () { estado.extras[llave] = area.value; guardarBorrador(); actualizarPie(); });
    return el('label', { clase: 'nota extra' }, [el('span', { texto: 'Otras actividades en este proyecto (opcional)' }), area]);
  }

  // Un proyecto: cabecera con la función de la persona; debajo, las fases
  // (macros con micros) que agrupan sus micros, las macros que se registran
  // por sí mismas y, al final, los compromisos.
  function pintarBloque(titulo, color, tareas, llaveExtra, funciones) {
    var hechas = tareas.filter(respondida).length;
    var completo = hechas > 0 && hechas === tareas.length;
    var cuenta = tareas.length ? (completo ? 'Todo registrado' : hechas + ' de ' + tareas.length + ' registradas') : null;
    var cuerpo = [];
    if (titulo) {
      cuerpo.push(el('header', { estilo: color ? '--c:' + color : null }, [
        el('i', { clase: 'punto' }),
        el('div', { estilo: 'flex:1;min-width:0;display:grid;gap:1px' }, [
          el('h3', { texto: titulo }),
          funciones && funciones.length ? el('p', { clase: 'funcion' }, ['Función en el proyecto: ', el('b', { texto: funciones.join(', ') })]) : null
        ]),
        cuenta ? el('span', { clase: 'pildora', texto: cuenta, 'data-completo': completo }) : null
      ]));
    }
    // Orden del modelo: fase del plan → proceso (macro con tareas) → tareas.
    // Lo acordado en reunión va al final, fuera de las fases.
    var fases = [];
    var porFase = {};
    var compromisos = [];
    tareas.forEach(function (t) {
      if (t.tipo === 'compromiso') { compromisos.push(t); return; }
      var llave = t.fase ? t.fase.id : '';
      if (!porFase[llave]) { porFase[llave] = []; fases.push({ llave: llave, fase: t.fase }); }
      porFase[llave].push(t);
    });
    var hayFases = fases.some(function (f) { return f.fase; });
    fases.forEach(function (f) {
      if (hayFases) cuerpo.push(el('p', { clase: 'fase-titulo', texto: f.fase ? f.fase.nombre : 'Otras tareas' }));
      var procesos = [];
      var porProceso = {};
      var sueltas = [];
      porFase[f.llave].forEach(function (t) {
        if ((t.tipo === 'micro' || t.tipo === 'fija') && t.macro) {
          if (!porProceso[t.macro.id]) { porProceso[t.macro.id] = []; procesos.push(t.macro); }
          porProceso[t.macro.id].push(t);
        } else sueltas.push(t);
      });
      procesos.forEach(function (macro) {
        var parte = porProceso[macro.id];
        cuerpo.push(el('div', { clase: 'proceso' }, [
          el('strong', { texto: macro.nombre }),
          el('small', { texto: parte.length === 1 ? '1 tarea' : parte.length + ' tareas' })
        ]));
        parte.forEach(function (t) { cuerpo.push(pintarTarea(t, true)); });
      });
      sueltas.forEach(function (t) { cuerpo.push(pintarTarea(t, false)); });
    });
    if (compromisos.length && hayFases) cuerpo.push(el('p', { clase: 'fase-titulo', texto: 'Acordado en reuniones' }));
    compromisos.forEach(function (t) { cuerpo.push(pintarTarea(t, false)); });
    if (!tareas.length) cuerpo.push(el('p', { clase: 'sin-tareas', texto: 'Sin tareas programadas para hoy.' }));
    if (llaveExtra) cuerpo.push(pintarExtra(llaveExtra));
    return el('section', { clase: 'bloque' }, cuerpo);
  }

  function pintarPlazo() {
    var nodo = document.getElementById('plazo');
    if (!nodo || !hoja) return;
    var p = textoPlazo();
    nodo.replaceChildren(icono('hora'), el('span', { texto: p.texto }));
    if (p.tono) nodo.setAttribute('data-tono', p.tono); else nodo.removeAttribute('data-tono');
  }

  function pintar(enfocarClave) {
    // Repintar no debe mandar el foco del teclado al inicio de la página: la
    // opción recién elegida sigue enfocada.
    var activo = document.activeElement;
    var tareaActiva = activo && activo.classList && activo.classList.contains('opcion') ? activo.closest('[data-tarea]') : null;
    var previo = tareaActiva ? { clave: tareaActiva.getAttribute('data-tarea'), valor: activo.getAttribute('data-valor') } : null;
    var lateral = [];
    var partes = [];
    var iniciales = hoja.nombre.split(' ').filter(Boolean).slice(0, 2).map(function (p) { return p.charAt(0).toUpperCase(); }).join('');
    lateral.push(el('section', { clase: 'region' }, [
      el('div', { clase: 'persona' }, [
        el('span', { clase: 'avatar', 'aria-hidden': 'true', texto: iniciales }),
        el('div', null, [
          el('h1', { texto: hoja.nombre }),
          hoja.cargo ? el('p', { clase: 'fecha', texto: hoja.cargo }) : null,
          el('p', { clase: 'fecha', texto: fechaLarga(hoja.fecha) })
        ])
      ]),
      el('p', { clase: 'plazo', id: 'plazo' }),
      DEMO ? el('p', { clase: 'ejemplo' }, [icono('trabada'), el('span', { texto: 'Demostración con datos ficticios. La información ingresada no se guarda ni se envía.' })]) : null,
      EQUIPO || DEMO ? el('button', { type: 'button', clase: 'cambiar', texto: 'No soy ' + hoja.nombre.split(' ')[0], onclick: cambiarPersona }) : null
    ]));

    // Índice: cada grupo con su avance; lleva a su bloque.
    var lista = grupos();
    var indice = el('nav', { clase: 'indice', 'aria-label': 'Índice del reporte' });
    lista.forEach(function (g) {
      var hechas = g.tareas.filter(respondida).length;
      var estadoGrupo = hechas === 0 ? 'nada' : hechas === g.tareas.length ? 'terminada' : 'avance';
      var color = g.proyecto ? colorSeguro(g.proyecto.color) : '';
      var funciones = g.proyecto ? ((hoja.funciones || {})[g.proyecto.id] || []).join(', ') : '';
      indice.appendChild(el('button', {
        type: 'button', clase: 'indice-item', 'data-estado': estadoGrupo, estilo: color ? '--c:' + color : null,
        onclick: function () { irA(g.ancla); }
      }, [
        icono(estadoGrupo),
        el('span', { clase: 'texto' }, [
          el('span', { clase: 'nombre' }, [g.proyecto ? el('i', { clase: 'punto', 'aria-hidden': 'true' }) : null, g.titulo]),
          funciones ? el('small', { texto: funciones }) : null,
          el('small', { texto: hechas + ' de ' + g.tareas.length + ' registradas' })
        ])
      ]));
    });
    lateral.push(el('section', { clase: 'region' }, [
      rotulo('proyectos', 'Índice del reporte'),
      lista.length ? indice : el('p', { clase: 'vacio', texto: 'Sin tareas asignadas hoy.' })
    ]));

    lista.forEach(function (g) {
      if (g.proyecto) return;
      partes.push(el('section', { clase: 'seccion', 'data-ancla': g.ancla }, [
        rotulo('actividades', g.titulo), pintarBloque(null, '', g.tareas, null)
      ]));
    });
    var deProyectos = lista.filter(function (g) { return g.proyecto; });
    if (deProyectos.length) {
      // Los proyectos van entre las tareas diarias y las otras tareas.
      var posicionProyectos = lista[0] && lista[0].ancla === 'diarias' ? 1 : 0;
      partes.splice(posicionProyectos, 0, el('section', { clase: 'seccion' }, [rotulo('proyecto', 'Proyectos asignados')].concat(
        deProyectos.map(function (g) {
          var bloque = pintarBloque(g.titulo, colorSeguro(g.proyecto.color), g.tareas, g.proyecto.id, (hoja.funciones || {})[g.proyecto.id]);
          bloque.setAttribute('data-ancla', g.ancla);
          return bloque;
        })
      )));
    }

    // Otros proyectos: opcional, para actividades fuera de lo asignado.
    var conTareas = {};
    proyectosConTareas().forEach(function (p) { conTareas[p.id] = true; });
    var otros = hoja.proyectos.filter(function (p) { return !conTareas[p.id]; });
    if (otros.length) {
      var agregados = otros.filter(function (p) { return estado.proyectos.indexOf(p.id) >= 0; });
      var disponibles = otros.filter(function (p) { return estado.proyectos.indexOf(p.id) < 0; });
      var hijos = [rotulo('proyectos', 'Otros proyectos (opcional)'), el('p', { texto: 'Proyectos sin tareas programadas para hoy. Se registran solo si hubo actividad.' })];
      agregados.forEach(function (p) {
        var bloque = pintarBloque(p.nombre, colorSeguro(p.color), [], p.id, (hoja.funciones || {})[p.id]);
        bloque.querySelector('header').appendChild(el('button', {
          type: 'button', clase: 'quitar', texto: 'Quitar',
          onclick: function () { estado.proyectos.splice(estado.proyectos.indexOf(p.id), 1); delete estado.extras[p.id]; guardarBorrador(); pintar(); }
        }));
        hijos.push(bloque);
      });
      if (disponibles.length) {
        var selector = el('select', { 'aria-label': 'Proyecto' }, [el('option', { value: '', texto: 'Seleccionar proyecto' })].concat(
          disponibles.map(function (p) { return el('option', { value: p.id, texto: p.nombre }); })
        ));
        hijos.push(el('div', { clase: 'agregar-otro' }, [
          selector,
          el('button', { type: 'button', clase: 'boton-secundario', texto: 'Agregar', onclick: function () {
            if (!selector.value) return;
            estado.proyectos.push(selector.value); guardarBorrador(); pintar();
          } })
        ]));
      }
      partes.push(el('section', { clase: 'seccion' }, hijos));
    }

    var general = el('textarea', { rows: '3', placeholder: 'Consultas, requerimientos o información relevante del día', maxlength: '2000' });
    general.value = estado.general;
    general.addEventListener('input', function () { estado.general = general.value; guardarBorrador(); actualizarPie(); });
    partes.push(el('section', { clase: 'seccion' }, [
      rotulo('descripcion', 'Observaciones generales'),
      el('section', { clase: 'region' }, [el('label', { clase: 'nota' }, [el('span', { texto: 'Observaciones (opcional)' }), general])])
    ]));
    partes.push(el('div', { id: 'mensaje', role: 'alert' }));

    lateral.push(el('div', { clase: 'region pie' }, [
      el('p', null, [el('span', { id: 'pie-texto' }), el('span', { clase: 'guardado', id: 'pie-guardado', texto: 'Borrador guardado en esta computadora' })]),
      el('div', { clase: 'barra', 'aria-hidden': 'true' }, [el('i', { id: 'pie-barra' })]),
      el('button', { type: 'button', clase: 'boton', id: 'enviar', onclick: function () { enviar(false); } }, [icono('cierre'), el('span', { texto: hoja.reporte ? 'Guardar cambios' : 'Enviar reporte' })]),
      el('span', { clase: 'atajo', texto: (/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl') + ' + Enter para enviar' })
    ]));

    app.replaceChildren(marca(), el('div', { clase: 'hoja' }, [
      el('aside', { clase: 'lateral' }, lateral),
      el('div', { clase: 'contenido' }, partes)
    ]));
    pintarPlazo();
    actualizarPie();
    ajustarTodos();
    var area = enfocarClave ? app.querySelector('textarea[data-clave="' + CSS.escape(enfocarClave) + '"]') : null;
    if (area) area.focus({ preventScroll: true });
    else if (previo) {
      var opcion = app.querySelector('[data-tarea="' + CSS.escape(previo.clave) + '"] .opcion[data-valor="' + CSS.escape(previo.valor) + '"]');
      if (opcion) opcion.focus({ preventScroll: true });
    }
  }

  function pendientes() { return propias().filter(function (t) { return !respondida(t); }); }
  // Si el dueño no exige todas las tareas, el reporte se envía con las que haya.
  function exigeTodas() { return Boolean(hoja && hoja.obligatorio === true); }
  function actualizarPie() {
    var texto = document.getElementById('pie-texto');
    if (!texto) return;
    var total = propias().length;
    var faltan = pendientes().length;
    var extras = Object.keys(estado.extras).some(function (k) { return String(estado.extras[k] || '').trim(); }) || estado.general.trim();
    var registradas = total - faltan;
    texto.textContent = total
      ? (!faltan ? 'Todas las tareas registradas'
        : exigeTodas() ? (faltan === 1 ? 'Falta 1 tarea por registrar' : 'Faltan ' + faltan + ' tareas por registrar')
          : registradas + ' de ' + total + ' registradas; se puede enviar así')
      : (extras ? 'Listo para enviar' : 'Sin información registrada');
    texto.setAttribute('data-completo', String(total > 0 && !faltan));
    document.getElementById('pie-barra').style.width = (total ? Math.round((registradas / total) * 100) : (extras ? 100 : 0)) + '%';
    // Sin exigir todas, basta con una respuesta propia (una tarea en revisión
    // de coordinación no cuenta: no hay nada que enviar de ella).
    var respondidas = propias().filter(function (t) { var r = estado.tareas[t.clave]; return r && r.avance; }).length;
    document.getElementById('enviar').disabled = enviando || (exigeTodas() ? (!total && !extras) : (!respondidas && !extras));
  }

  function mostrarMensaje(texto) {
    var caja = document.getElementById('mensaje');
    caja.replaceChildren(el('p', { clase: 'aviso', texto: texto }));
    caja.scrollIntoView({ block: 'center' });
  }

  function enviar(confirmado) {
    confirmado = confirmado === true;
    if (!hoja || !document.getElementById(confirmado ? 'confirmar' : 'enviar')) return;
    var falta = exigeTodas() ? pendientes() : [];
    if (falta.length) {
      // Todas las tareas asignadas se registran: se lleva a la primera pendiente.
      var tarjeta = app.querySelector('[data-tarea="' + CSS.escape(falta[0].clave) + '"]');
      if (tarjeta) {
        tarjeta.scrollIntoView({ block: 'center', behavior: 'smooth' });
        tarjeta.setAttribute('data-llegada', '');
        setTimeout(function () { tarjeta.removeAttribute('data-llegada'); }, 1600);
      }
      var aviso = document.getElementById('pie-texto');
      if (aviso) aviso.setAttribute('data-alerta', '');
      return;
    }
    var trabada = faltaMotivo();
    if (trabada) {
      pintar(trabada.clave);
      var campo = app.querySelector('textarea[data-clave="' + CSS.escape(trabada.clave) + '"]');
      if (campo) {
        campo.setAttribute('aria-invalid', 'true');
        campo.insertAdjacentElement('afterend', el('small', { clase: 'falta', role: 'alert', texto: trabada.evento ? 'Falta indicar la nueva fecha.' : 'Falta indicar qué se espera.' }));
        campo.scrollIntoView({ block: 'center' });
      }
      return;
    }
    var sinEnviar = faltaEnviar();
    if (sinEnviar) {
      var tarjeta = app.querySelector('[data-tarea="' + CSS.escape(sinEnviar.clave) + '"]');
      if (tarjeta) {
        tarjeta.scrollIntoView({ block: 'center', behavior: 'smooth' });
        tarjeta.setAttribute('data-llegada', '');
        setTimeout(function () { tarjeta.removeAttribute('data-llegada'); }, 1600);
      }
      mostrarMensaje('Falta enviar a revisión "' + productoDe(sinEnviar).nombre + '".');
      return;
    }
    var tareas = hoja.tareas.filter(visible).map(function (t) {
      var r = estado.tareas[t.igualA || t.clave];
      if (!r || !r.avance) return null;
      // "Listo para revisión" ya avisó por su cuenta; en el reporte es una tarea completada.
      return { clave: t.clave, avance: r.avance === 'listo' ? 'terminada' : r.avance, nota: String(r.nota || '').trim(), listo: r.avance === 'listo' };
    }).filter(Boolean);
    var entregablesInformados = [];
    var extras = Object.keys(estado.extras).map(function (k) {
      return { proyectoId: k === 'otros' ? null : k, nota: String(estado.extras[k] || '').trim() };
    }).filter(function (x) {
      return x.nota && (!x.proyectoId || proyectosConTareas().some(function (p) { return p.id === x.proyectoId; }) || estado.proyectos.indexOf(x.proyectoId) >= 0);
    });
    var trabajados = proyectosConTareas().map(function (p) { return p.id; })
      .concat(estado.proyectos.filter(function (id) { return String(estado.extras[id] || '').trim(); }));
    // Antes de enviar, una revisión completa de lo registrado.
    if (!confirmado) { pintarConfirmacion(tareas, entregablesInformados, extras); window.scrollTo(0, 0); return; }
    enviando = true;
    var rotuloBoton = document.querySelector('#confirmar span');
    if (rotuloBoton) rotuloBoton.textContent = 'Enviando…';
    if (DEMO) {
      var ahora = new Date().toISOString();
      setTimeout(function () {
        enviando = false;
        var nombresEnt = {};
        hoja.tareas.forEach(function (t) { (t.entregables || []).forEach(function (e) { nombresEnt[e.id] = e.nombre; }); });
        hoja.reporte = { enviadoEn: ahora, aTiempo: Date.now() <= limiteMs(), tareas: tareas, extras: extras,
          entregables: entregablesInformados.map(function (e) { return { id: e.id, estado: e.estado, nombre: nombresEnt[e.id] }; }), general: estado.general.trim(), proyectos: trabajados };
        pintarEnviado();
        window.scrollTo(0, 0);
      }, 400);
      return;
    }
    fetch(API, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fecha: hoja.fecha, proyectos: trabajados, tareas: tareas.map(function (t) { return { clave: t.clave, avance: t.avance, nota: t.nota }; }), extras: extras, general: estado.general.trim() })
    }).then(function (r) { return r.json().then(function (cuerpo) { return { ok: r.ok, cuerpo: cuerpo }; }); })
      .then(function (res) {
        enviando = false;
        if (!res.ok || !res.cuerpo.ok) { pintar(); mostrarMensaje(res.cuerpo.error || 'No fue posible enviar el reporte. El envío puede reintentarse.'); return; }
        hoja.reporte = res.cuerpo.reporte;
        borrarBorrador();
        pintarEnviado();
        window.scrollTo(0, 0);
      })
      .catch(function () { enviando = false; pintar(); mostrarMensaje('Sin conexión. El borrador se conserva en este dispositivo. El envío puede reintentarse.'); });
  }

  // El resumen de lo registrado es el mismo al confirmar y al ver lo enviado:
  // los grupos del formulario, en su orden, con los mismos rótulos.
  function bloquesResumen(tareas, extras, general) {
    var porClave = {};
    tareas.forEach(function (t) { porClave[t.clave] = t; });
    var bloques = grupos().map(function (g) {
      var filas = g.tareas.map(function (t) {
        var r = porClave[t.clave];
        // Una tarea cuyo producto está con coordinación no trae opción del día.
        if (!r && !enManosDeCoordinacion(t)) return null;
        // En el reporte guardado, "Listo para revisión" queda como completada.
        var valor = r ? ((r.listo || (productoDe(t) && r.avance === 'terminada')) ? 'listo' : r.avance) : null;
        var texto = r ? etiquetaDe(t, valor) : (faseDe(t) === 'visto_bueno' ? 'Con visto bueno' : 'En revisión de coordinación');
        return el('li', null, [
          el('span', null, [
            t.titulo,
            r && r.nota ? el('small', { clase: 'confirmar-nota', texto: r.nota }) : null
          ]),
          el('b', { 'data-valor': valor || 'coordinacion' }, [valor ? iconoAvance(valor) : icono('hora'), texto])
        ]);
      }).filter(Boolean);
      return filas.length ? el('section', { clase: 'confirmar-grupo' }, [el('h3', { texto: g.titulo }), el('ul', { clase: 'resumen' }, filas)]) : null;
    }).filter(Boolean);
    var nombresProyecto = {};
    hoja.proyectos.forEach(function (p) { nombresProyecto[p.id] = p.nombre; });
    var otrasNotas = (extras || []).map(function (x) { return el('li', null, [el('span', null, [el('b', { texto: (nombresProyecto[x.proyectoId] || 'Otras actividades') + ': ' }), x.nota])]); });
    if (String(general || '').trim()) otrasNotas.push(el('li', null, [el('span', null, [el('b', { texto: 'Observaciones: ' }), String(general).trim()])]));
    if (otrasNotas.length) bloques.push(el('section', { clase: 'confirmar-grupo' }, [el('h3', { texto: 'Otras actividades y observaciones' }), el('ul', { clase: 'resumen' }, otrasNotas)]));
    return bloques;
  }
  function pintarConfirmacion(tareas, entregablesInformados, extras) {
    var bloques = bloquesResumen(tareas, extras, estado.general);
    app.replaceChildren(marca(), el('div', { clase: 'tarjeta confirmar' }, [
      el('p', { clase: 'micro-label' }, [icono('cierre'), 'Confirmación del reporte']),
      el('h1', { texto: hoja.nombre }),
      el('p', { clase: 'fecha-mayus', texto: fechaLarga(hoja.fecha) + '. Conviene revisar la información antes de enviarla; una vez enviada, puede modificarse durante el día.' }),
    ].concat(bloques).concat([
      el('div', { clase: 'confirmar-acciones' }, [
        el('button', { type: 'button', clase: 'boton-secundario', texto: 'Volver a editar', onclick: function () { pintar(); window.scrollTo(0, 0); } }),
        el('button', { type: 'button', clase: 'boton', id: 'confirmar', onclick: function () { enviar(true); } }, [icono('terminada'), el('span', { texto: 'Confirmar y enviar' })])
      ])
    ])));
  }

  // Enlace del equipo: primero se elige quién registra el reporte.
  function recordarYo(tokenPersona) { try { localStorage.setItem(CLAVE_YO, tokenPersona); } catch (e) { /* sin almacenamiento */ } }
  function olvidarYo() { try { localStorage.removeItem(CLAVE_YO); } catch (e) { /* sin almacenamiento */ } }
  function leerYo() { try { return localStorage.getItem(CLAVE_YO); } catch (e) { return null; } }
  var listaEquipo = null;
  function pintarSeleccion(datos) {
    listaEquipo = datos;
    var fichas = el('div', { clase: 'quien' }, datos.personas.map(function (p) {
      var iniciales = p.nombre.split(' ').filter(Boolean).slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join('');
      return el('button', { type: 'button', clase: 'quien-item', 'data-enviado': Boolean(p.enviadoEn), onclick: function () { recordarYo(p.token); cargarPersona(p.token); } }, [
        el('span', { clase: 'avatar', 'aria-hidden': 'true', texto: iniciales }),
        el('span', { clase: 'texto' }, [el('strong', { texto: p.nombre }), el('small', { texto: [p.cargo, !p.tareas ? 'Sin tareas asignadas' : p.tareas === 1 ? '1 tarea asignada' : p.tareas + ' tareas asignadas'].filter(Boolean).join(', ') })]),
        el('span', { clase: 'quien-estado' }, [icono(p.enviadoEn ? 'terminada' : 'nada'), p.enviadoEn ? 'Enviado ' + horaDe(p.enviadoEn) : 'Pendiente'])
      ]);
    }));
    app.replaceChildren(marca(), el('div', { clase: 'tarjeta seleccion' }, [
      el('p', { clase: 'micro-label' }, [icono('participantes'), 'Reporte diario del equipo']),
      el('h1', { texto: '¿Quién registra el reporte?' }),
      el('p', { clase: 'fecha-mayus', texto: fechaLarga(datos.fecha) + (datos.horaLimite ? '. Plazo de envío: ' + horaBonita(datos.horaLimite) : '') }),
      el('p', { clase: 'nota-suave', texto: 'Esta computadora recordará la selección para los próximos días.' }),
      DEMO ? el('p', { clase: 'ejemplo' }, [icono('trabada'), el('span', { texto: 'Demostración con datos ficticios. La información ingresada no se guarda ni se envía.' })]) : null,
      fichas
    ]));
  }
  function cambiarPersona() {
    olvidarYo();
    // Con el enlace del equipo se vuelve a pedir la lista: así se ve quién ya envió.
    if (EQUIPO || !listaEquipo) { location.reload(); return; }
    pintarSeleccion(listaEquipo);
    window.scrollTo(0, 0);
  }

  function pintarEnviado() {
    var r = hoja.reporte;
    app.replaceChildren(
      marca(),
      el('div', { clase: 'tarjeta confirmar' }, [
        el('p', { clase: 'estado-ok' }, [icono('aprobado'), 'Reporte enviado']),
        el('h1', { texto: hoja.nombre }),
        el('p', { clase: 'fecha-mayus', texto: fechaLarga(hoja.fecha) + '. Registrado a las ' + horaDe(r.enviadoEn) + (r.aTiempo ? ', dentro del plazo.' : ', fuera del plazo.') }),
        DEMO ? el('p', { clase: 'ejemplo' }, [icono('trabada'), el('span', { texto: 'Demostración: no se guardó información.' })]) : null,
      ].concat(bloquesResumen(r.tareas || [], r.extras || [], r.general || '')).concat([
        el('div', { clase: 'confirmar-acciones' }, [
          el('button', { type: 'button', clase: 'boton-secundario', texto: 'Modificar reporte', onclick: function () { estado = desdeReporte(r); pintar(); window.scrollTo(0, 0); } }),
          EQUIPO || DEMO ? el('button', { type: 'button', clase: 'cambiar', texto: 'Registrar el reporte de otra persona', onclick: cambiarPersona }) : null
        ])
      ]))
    );
  }

  // En la demostración siempre queda margen: 5:40 p. m. o, si ya pasó, dos
  // horas más tarde (sin cruzar la medianoche).
  function limiteDeEjemplo() {
    var lima = new Date(Date.now() - 5 * 3600000);
    var min = lima.getUTCHours() * 60 + lima.getUTCMinutes();
    if (min < 17 * 60 + 20) return '17:40';
    var destino = Math.min(23 * 60 + 50, Math.ceil((min + 120) / 10) * 10);
    return String(Math.floor(destino / 60)).padStart(2, '0') + ':' + String(destino % 60).padStart(2, '0');
  }
  var EJEMPLO_EQUIPO = [
    { token: 'demo-ana', nombre: 'Ana Torres', cargo: 'Analista' },
    { token: 'demo-luis', nombre: 'Luis Paredes', cargo: 'Practicante' },
    { token: 'demo-maria', nombre: 'María Quispe', cargo: 'Practicante' }
  ];
  function hojaDeEjemplo(persona) {
    var nombreEjemplo = persona ? persona.nombre : 'Ana Torres';
    var cargoEjemplo = persona ? persona.cargo : 'Analista';
    var hoy = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
    var ayer = new Date(Date.parse(hoy + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
    var manana = new Date(Date.parse(hoy + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
    return {
      ok: true, fecha: hoy, horaLimite: limiteDeEjemplo(), nombre: nombreEjemplo, cargo: cargoEjemplo, reporte: null,
      funciones: { 'p-hab': ['Ejecuta', 'Procesamiento'], 'p-sat': ['Informa'] },
      proyectos: [
        { id: 'p-hab', nombre: 'Estudio de hábitos digitales', color: '#C2410C' },
        { id: 'p-sat', nombre: 'Encuesta de satisfacción ciudadana', color: '#2563EB' },
        { id: 'p-cli', nombre: 'Diagnóstico de clima laboral', color: '#7C3AED' }
      ],
      tareas: [
        { clave: 'fija:1', tipo: 'fija', titulo: 'Registro de fichas del día anterior', proyectoId: null, plazo: 'Lunes a viernes' },
        { clave: 'fija:2', tipo: 'fija', titulo: 'Escaneo de las fichas del día', proyectoId: 'p-sat', plazo: 'Lunes a viernes, mientras dure el campo',
          fase: { id: 'f-campo', nombre: 'Trabajo de campo' }, macro: { id: 'm-campo', nombre: 'Supervisión del trabajo de campo' } },
        { clave: 'micro:1', tipo: 'micro', titulo: 'Depuración de la base del piloto', proyectoId: 'p-hab', plazo: 'Día 2 de 4',
          fase: { id: 'f-proc', nombre: 'Procesamiento' }, macro: { id: 'm-proc', nombre: 'Limpieza y sistematización de la base' }, companeros: ['Sergio Vargas'],
          anterior: { fecha: ayer, avance: 'avance', nota: 'Revisión de 60 de 180 casos.' },
          entregables: [{ id: 'd-base', nombre: 'Base depurada del piloto', fecha: manana, estado: 'en_curso', estadoTexto: 'En curso',
            ciclo: { fase: 'elaboracion', ronda: 0, comentarios: '', plazo: null, fechaRevision: hoy } }] },
        { clave: 'micro:3', tipo: 'micro', titulo: 'Codificación de preguntas abiertas', proyectoId: 'p-hab', plazo: 'Día 1 de 3',
          fase: { id: 'f-proc', nombre: 'Procesamiento' }, macro: { id: 'm-proc', nombre: 'Limpieza y sistematización de la base' },
          entregables: [{ id: 'd-codigos', nombre: 'Libro de códigos de preguntas abiertas', fecha: manana, estado: 'en_revision', estadoTexto: 'En revisión',
            ciclo: { fase: 'revision', ronda: 1, comentarios: '', plazo: null, fechaRevision: hoy } }] },
        { clave: 'macro:1', tipo: 'macro', titulo: 'Tablas de frecuencias para el informe', proyectoId: 'p-hab', plazo: 'Día 1 de 5',
          fase: { id: 'f-inf', nombre: 'Análisis e informes' },
          entregables: [{ id: 'd-tablas', nombre: 'Tablas de frecuencias (Excel)', fecha: manana, estado: 'en_curso', estadoTexto: 'En curso',
            ciclo: { fase: 'comentarios', ronda: 2, comentarios: 'Agregar el total por fila y revisar las etiquetas de la pregunta 12.', plazo: manana, fechaRevision: hoy } }] },
        { clave: 'macro:2', tipo: 'macro', evento: true, titulo: 'Capacitación de encuestadores', proyectoId: 'p-sat', plazo: 'Para hoy',
          fase: { id: 'f-campo', nombre: 'Trabajo de campo' } },
        { clave: 'micro:2', tipo: 'micro', titulo: 'Ajuste de preguntas filtro', proyectoId: 'p-sat', plazo: 'Fecha prevista: lunes', vencida: true,
          fase: { id: 'f-dis', nombre: 'Diseño' }, macro: { id: 'm-inst', nombre: 'Revisión del instrumento' }, companeros: ['Carla Ríos', 'Sergio Vargas'],
          anterior: { fecha: ayer, avance: 'trabada', nota: 'Pendiente la versión final del cuestionario.' } },
        { clave: 'compromiso:2', tipo: 'compromiso', titulo: 'Enviar la versión corregida del cuestionario al cliente', proyectoId: 'p-sat', plazo: 'Fecha prevista: mañana' },
        { clave: 'compromiso:1', tipo: 'compromiso', titulo: 'Envío del acta de reunión al equipo', proyectoId: null, plazo: 'Para hoy' }
      ]
    };
  }
  function arrancar(datos) {
    hoja = datos;
    claveBorrador = 'reporte:' + token + ':' + hoja.fecha;
    var borrador = leerBorrador();
    if (borrador) { estado = borrador; estado.entregables = estado.entregables || {}; estado.enviados = estado.enviados || {}; }
    else if (hoja.reporte) estado = desdeReporte(hoja.reporte);
    // estado.proyectos guarda los proyectos sin tareas que se muestran como
    // opcionales; de entrada, aquellos donde la persona tiene una función.
    var conTareas = proyectosConTareas().map(function (p) { return p.id; });
    if (!borrador && !hoja.reporte) {
      estado.proyectos = hoja.proyectos.filter(function (p) { return (hoja.funciones || {})[p.id] && conTareas.indexOf(p.id) < 0; }).map(function (p) { return p.id; });
    }
    estado.proyectos = (estado.proyectos || []).filter(function (id) { return conTareas.indexOf(id) < 0; });
    if (hoja.reporte && !borrador) pintarEnviado(); else pintar();
    setInterval(pintarPlazo, 30000);
  }

  // En computadora: ⌘/Ctrl + Enter envía desde cualquier campo.
  document.addEventListener('keydown', function (evento) {
    if (evento.key !== 'Enter' || !(evento.metaKey || evento.ctrlKey)) return;
    if (document.getElementById('confirmar')) { evento.preventDefault(); enviar(true); return; }
    var boton = document.getElementById('enviar');
    if (boton && !boton.disabled) { evento.preventDefault(); enviar(); }
  });

  function cargarPersona(tokenPersona) {
    token = tokenPersona;
    API = '/api/r/' + token;
    estado = { proyectos: [], tareas: {}, entregables: {}, enviados: {}, extras: {}, general: '' };
    if (DEMO) {
      var persona = EJEMPLO_EQUIPO.find(function (p) { return p.token === tokenPersona; });
      arrancar(hojaDeEjemplo(persona));
      window.scrollTo(0, 0);
      return;
    }
    fetch(API, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (datos) {
        if (!datos.ok) { if (EQUIPO) olvidarYo(); pintarTarjeta('Enlace no disponible', datos.error || 'Este enlace no está activo.'); return; }
        if (datos.hoyNoToca) {
          pintarTarjeta(datos.nombre, 'No corresponde enviar reporte hoy. El próximo reporte corresponde al ' + fechaLarga(datos.proximo) + '.');
          return;
        }
        arrancar(datos);
        window.scrollTo(0, 0);
      })
      .catch(function () { pintarTarjeta('Sin conexión', 'No fue posible cargar el reporte. Es necesario revisar la conexión a internet y abrir nuevamente el enlace.'); });
  }

  if (DEMO) {
    var hoyDemo = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
    var datosDemo = { ok: true, fecha: hoyDemo, horaLimite: limiteDeEjemplo(), personas: EJEMPLO_EQUIPO.map(function (p) { return { token: p.token, nombre: p.nombre, cargo: p.cargo, tareas: 7, enviadoEn: null }; }) };
    listaEquipo = datosDemo;
    var yoDemo = leerYo();
    if (yoDemo && EJEMPLO_EQUIPO.some(function (p) { return p.token === yoDemo; })) cargarPersona(yoDemo); else pintarSeleccion(datosDemo);
    return;
  }
  if (EQUIPO) {
    if (!/^[a-f0-9]{32}$/.test(EQUIPO)) { pintarTarjeta('Enlace incompleto', 'El enlace del equipo no es válido.'); return; }
    fetch('/api/equipo/' + EQUIPO, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (datos) {
        if (!datos.ok) { pintarTarjeta('Enlace no disponible', datos.error || 'Este enlace no está activo.'); return; }
        if (datos.hoyNoToca) { pintarTarjeta('Reporte diario', 'No corresponde enviar reporte hoy. El próximo reporte corresponde al ' + fechaLarga(datos.proximo) + '.'); return; }
        listaEquipo = datos;
        var yo = leerYo();
        if (yo && datos.personas.some(function (p) { return p.token === yo; })) cargarPersona(yo); else pintarSeleccion(datos);
      })
      .catch(function () { pintarTarjeta('Sin conexión', 'No fue posible cargar el reporte. Es necesario revisar la conexión a internet y abrir nuevamente el enlace.'); });
    return;
  }
  if (!/^[a-f0-9]{32}$/.test(token || '')) { pintarTarjeta('Enlace incompleto', 'El enlace no es válido. Es necesario abrirlo nuevamente desde el mensaje recibido.'); return; }
  cargarPersona(token);
})();
`;

const PAGINA = cabecera('Reporte diario') + String.raw`
<body>
<main id="app" aria-live="polite">
  ${marca()}
  <div class="tarjeta cargando" aria-label="Cargando el reporte"><i></i><i></i><i></i></div>
</main>
<script>${SCRIPT}</script>
</body>
</html>`;

const INICIO = cabecera('Reporte diario del equipo') + String.raw`
<body>
<main>
  ${marca()}
  <header class="portada">
    <p class="micro-label">${svg('cierre')}Reporte diario</p>
    <h1>Registro diario de avance del equipo</h1>
    <p>Cada integrante registra, mediante un enlace personal, los proyectos trabajados y el estado de sus tareas.</p>
  </header>
  <div class="tarjeta">
    <h1>Acceso al reporte</h1>
    <p>El formulario se abre desde el enlace personal enviado por coordinación. Si el enlace no está disponible, debe solicitarse uno nuevo.</p>
  </div>
</main>
</body>
</html>`;

export const paginaFormulario = () => PAGINA;
export const paginaInicio = () => INICIO;
