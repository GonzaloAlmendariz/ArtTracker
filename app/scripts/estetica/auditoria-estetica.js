// Medición del loop de estética 2 (ArtTracker, docs/loops/loop-estetica-2.md). Pegar en javascript_tool con la
// ruta abierta, el panel VISIBLE (una captura lo fronta) y ?demo. Devuelve
// cifras por categoría y hasta 4 ejemplos de cada una. `raiz` acota a una
// zona (selector CSS); sin raiz mide el contenido principal.
(() => {
  const raiz = window.__raizAuditoria ? document.querySelector(window.__raizAuditoria) : (document.querySelector('main') ?? document.body);
  const todos = [...raiz.querySelectorAll('*')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  const ejemplo = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(' ').filter(Boolean).slice(0, 2).join('.')} «${(e.innerText ?? e.textContent ?? '').trim().slice(0, 40)}»`;
  const conBorde = (cs) => ['Top', 'Right', 'Bottom', 'Left'].every((l) => parseFloat(cs[`border${l}Width`]) > 0 && cs[`border${l}Style`] !== 'none' && !/rgba\(.*, 0\)|transparent/.test(cs[`border${l}Color`]));
  const esControl = (e) => e.matches('button, input, select, textarea, [role="button"], [role="radio"], [role="tab"], .astryx-text-input, .astryx-textarea, .app-date-field *, [class*="chip"], [class*="badge"], [class*="token"], [class*="avatar"], .people-group *, [class*="rombo"], [class*="ciclo-"], [class*="nodo"], kbd, [role="group"], [class*="periodo-control"], [class*="seg-switch"], .cal-search, .cal-arrow-group, .indicadores-buscar, .decisiones-busqueda, .study-phase-marker, [class*="-icon"], [class*="-icono"], .compuerta-paso');
  const cifras = { cajasDobles: [], focosRecortados: [], cortadosSinCompleto: [], botonesSinNombre: [], notasConPuntuacion: [], textoDiminuto: [], desbordes: [] };

  for (const e of todos) {
    const cs = getComputedStyle(e);
    // Caja con borde y radio dentro de otra caja con borde (tarjeta en tarjeta).
    if (!esControl(e) && conBorde(cs) && parseFloat(cs.borderTopLeftRadius) > 2 && e.getBoundingClientRect().height > 28) {
      let p = e.parentElement;
      while (p && p !== raiz.parentElement) {
        const pcs = getComputedStyle(p);
        if (conBorde(pcs) && parseFloat(pcs.borderTopLeftRadius) > 2 && !esControl(p)) { cifras.cajasDobles.push(e); break; }
        p = p.parentElement;
      }
    }
    // Enfocable pegado al borde de un ancestro que recorta.
    if (e.matches('button, a[href], input, textarea, select, [tabindex="0"]') && !e.matches('.resumen-proyecto-cabeza, [contenteditable="true"], .asignacion-resource-add *, .capacity-activity-list button, .cal-day-item') && !e.closest('.view-region-body, .capacity-heatmap-scroll, .gantt-scroll, .gantt-asa, .gantt-zoom, .cal-arrow-group, .coord-flujo-fila')) {
      const r = e.getBoundingClientRect();
      let p = e.parentElement;
      while (p && p !== document.body) {
        const pcs = getComputedStyle(p);
        if (/hidden|auto|scroll|clip/.test(pcs.overflow + pcs.overflowX + pcs.overflowY)) {
          const q = p.getBoundingClientRect();
          // Lo que queda fuera por el scroll vertical no es un recorte del anillo.
          const scrollV = /auto|scroll/.test(pcs.overflowY);
          const fuera = r.bottom > q.bottom || r.top < q.top;
          if (r.left - q.left < 4 || q.right - r.right < 4 || (!scrollV && !fuera && (r.top - q.top < 4 || q.bottom - r.bottom < 4))) cifras.focosRecortados.push(e);
          break;
        }
        p = p.parentElement;
      }
    }
    // Texto cortado con «…» sin el completo a mano.
    if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && !e.title && !e.getAttribute('aria-label') && !e.closest('[title]')) cifras.cortadosSinCompleto.push(e);
    // Botón o enlace sin nombre accesible.
    if (e.matches('button, a[href], [role="button"]') && !(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.title || (e.innerText ?? '').trim())) cifras.botonesSinNombre.push(e);
    // Nota de ayuda que es una oración (dueño, 3 oct: «sigue agregando notas con puntos y comas»).
    if (e.matches('small, p, .app-date-field-ayuda, [class*="ayuda"], [class*="hint"], [class*="nota"], [class*="-note"]') && !e.closest('.nota-contenido, .editor-rico, .recorrido-comentario, [class*="bitacora"] article, .cierre-contado, .resumen-conversado')) {
      // «a. m.» y «p. m.» no son puntuación de oración (los meses van sin punto: «5 oct»).
      const t = (e.innerText ?? '').trim().replace(/\b(a|p)\. m\./g, 'am');
      if (t.length > 12 && t.length < 220 && (t.includes(';') || /\.\s+\S/.test(t) || /\.$/.test(t))) cifras.notasConPuntuacion.push(e);
    }
    // Texto por debajo de 11 px.
    if (e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(cs.fontSize) < 11 && parseFloat(cs.fontSize) > 0 && !e.closest('.anillo-centro')) cifras.textoDiminuto.push(e);
    // Algo que se sale de su región por la derecha.
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.right > window.innerWidth + 1 && !e.closest('.gantt-scroll, [class*="scroll"]')) cifras.desbordes.push(e);
  }
  const salida = { ruta: location.hash, ancho: innerWidth, alto: innerHeight, visible: document.visibilityState };
  for (const [k, v] of Object.entries(cifras)) salida[k] = { n: v.length, ej: v.slice(0, 4).map(ejemplo) };
  return salida;
})();
