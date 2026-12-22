// Barrido geométrico de la interfaz, al estilo de los gates de FlowTracker.
// Recorre cada sección declarada en navigation.js (y sus modos de vista por
// URL) con datos de demostración (?demo), en tema claro, a 1440×900 y a
// 1180×720, y mide lo que el ojo nota primero:
//   choque              dos piezas (controles, chips, barras, iconos o la
//                       tinta de un texto) que se pisan;
//   pegados             dos piezas de una misma fila a menos de 4 px;
//   desborda            la tinta de un texto sale de la fila o el botón que
//                       la contiene (sin recortarla) e invade al vecino;
//   texto-cortado       texto recortado sin elipsis;
//   estrujado           una frase que cae palabra por palabra (≥3 líneas de
//                       menos de 14 caracteres);
//   sin-respiro         texto a menos de 8 px del borde de su región;
//   control-fuera       un control que sale de la ventana;
//   tabla-ancha         una tabla más ancha que su contenedor: esconde
//                       columnas enteras tras un scroll lateral sin pista;
//   tilde               una caja que recorta (elipsis) con interlineado tan
//                       corto que corta la tilde de «Á», «Ó», «Ñ»…;
//   casi-cabe           una región con scroll a la que le sobran menos de
//                       24 px: la última línea queda cortada a media altura
//                       y nada indica que se pueda desplazar;
//   anillo              el texto del centro de un anillo a menos de 3 px del
//                       trazo (el centro se excluye de «choque» a propósito,
//                       así que se mide aparte contra el círculo interior);
//   scroll-horizontal   la página entera se desplaza de lado;
//   sin-medicion        menos de 10 piezas medidas: un verde sobre nada no
//                       es un verde.
// Las excepciones van en el propio gate, cada una con su razón; no hay lista
// de pendientes. Un arreglo se da por cerrado cuando, al revertirlo, este
// gate vuelve a rojo. No toca datos: solo navega por hash.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:choques -- [--url http://localhost:5199] [--ruta /panorama] [--json informe.json]
// Chromium: ARTTRACKER_QA_CHROME=/ruta/al/binario; si no, el canal «chrome».
import process from 'node:process';
import fs from 'node:fs';
import { abrirNavegador, opcion as leerOpcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const opcion = (nombre, defecto) => leerOpcion(args, nombre, defecto);
const BASE = opcion('--url', 'http://localhost:5199').replace(/\/$/, '');
const FILTRO = opcion('--ruta', '');
const VISTAS = [
  { nombre: 'escritorio', width: 1440, height: 900 },
  { nombre: 'compacta', width: 1180, height: 720 },
];

// Se ejecuta dentro de la página. Devuelve hallazgos con selector legible y
// cuántas piezas midió: un verde sobre cero mediciones no es un verde.
function medir() {
  const TOL = 2;
  const HUECO_MIN = 4; // entre piezas vecinas de una misma fila (--space-1)
  const RESPIRO_MIN = 8; // del texto al borde de su región (--space-2)
  const describir = (n) => {
    const partes = [];
    let actual = n;
    while (actual && actual !== document.body && partes.length < 3) {
      const clase = [...actual.classList].filter((c) => !c.startsWith('is-') && !/^x[0-9a-z]{5,8}$/.test(c)).slice(0, 2).join('.');
      partes.unshift(`${actual.tagName.toLowerCase()}${clase ? `.${clase}` : ''}`);
      actual = actual.parentElement;
    }
    const texto = (n.innerText || n.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${partes.join(' > ')}${texto ? ` «${texto}»` : ''}`;
  };
  // Oculto a la vista, aunque siga en el árbol de accesibilidad.
  const oculto = (n) => {
    for (let a = n; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return true;
      if (cs.clipPath !== 'none' || (cs.clip && cs.clip !== 'auto')) return true;
      if (cs.display === 'contents') continue;
      // Caja de 1 px que además recorta: patrón sr-only. Una columna de ancho
      // cero sin recorte no oculta nada: su texto se derrama sobre el vecino.
      const r = a.getBoundingClientRect();
      if ((r.width <= 1 || r.height <= 1) && /hidden|clip/.test(`${cs.overflowX}${cs.overflowY}`)) return true;
    }
    return false;
  };
  // Rectángulo realmente visible: recortado por cada ancestro con overflow.
  // `desde` permite partir de otra caja (la tinta de un texto) y recortarla
  // solo con los ancestros.
  const recorte = (n, desde = n.getBoundingClientRect()) => {
    const r = desde;
    const caja = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    for (let a = n.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const ra = a.getBoundingClientRect();
        caja.left = Math.max(caja.left, ra.left); caja.top = Math.max(caja.top, ra.top);
        caja.right = Math.min(caja.right, ra.right); caja.bottom = Math.min(caja.bottom, ra.bottom);
      }
      if (cs.position === 'fixed') break;
    }
    const ancho = document.documentElement.clientWidth;
    caja.left = Math.max(caja.left, 0); caja.top = Math.max(caja.top, 0);
    caja.right = Math.min(caja.right, ancho); caja.bottom = Math.min(caja.bottom, innerHeight);
    return caja.right - caja.left > TOL && caja.bottom - caja.top > TOL ? caja : null;
  };
  // Con un diálogo abierto se mide el diálogo (lo que se ve y se opera).
  const raiz = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.app-main') ?? document.body;
  // Franjas fijas (position: sticky) con fondo opaco: lo que se desplaza
  // por debajo queda tapado, no choca. Se recorta la pieza por el lado donde
  // la franja se pega (la cinta del cronograma, al pie; encabezados, arriba).
  const opaco = (el) => {
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
      const c = getComputedStyle(a).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if (c && (c.length < 4 || c[3] >= 0.9)) return true;
      if (c && c[3] > 0) return false;
    }
    return false;
  };
  const franjas = [...raiz.querySelectorAll('*')].filter((el) => {
    const cs = getComputedStyle(el);
    return cs.position === 'sticky' && (cs.top !== 'auto' || cs.bottom !== 'auto') && opaco(el);
  }).map((el) => ({ el, cs: getComputedStyle(el) }));
  const tapar = (n, caja) => {
    for (const { el, cs } of franjas) {
      if (el.contains(n)) continue;
      const rf = el.getBoundingClientRect();
      if (caja.right <= rf.left || caja.left >= rf.right || caja.bottom <= rf.top || caja.top >= rf.bottom) continue;
      if (cs.bottom !== 'auto') caja.bottom = Math.min(caja.bottom, rf.top);
      else caja.top = Math.max(caja.top, rf.bottom);
    }
    return caja.bottom - caja.top > TOL && caja.right - caja.left > TOL ? caja : null;
  };
  // Superposiciones a propósito; cada una con su razón.
  const EXCLUIR = [
    '[aria-hidden="true"]', '.sr-only', '.visually-hidden',
    '.anillo-centro', // la cifra va centrada dentro del anillo
    '.np-fila-toque', // el botón que cubre su fila del plan; va debajo de lo que se lee
    '.gantt-hoy', '.cal-ahora', // líneas de «hoy» que cruzan la grilla
  ].join(',');
  const APILABLES = '.avatar'; // pilas de avatares: se solapan entre sí, no con el resto

  // 1. Piezas atómicas: controles, chips, iconos, barras y hojas con texto.
  const esHojaDeTexto = (n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
  const CONTROLES = 'button, a, input, select, textarea, [role="button"], [role="tab"], .chip, .progress, .avatar';
  // Un control compuesto (una fila o tarjeta clicable, con chips o barras
  // dentro) es un contenedor: se mide su interior, no su caja entera.
  const ALTO_CONTROL = 44;
  const compuesto = (n) => n.matches(CONTROLES)
    && (n.getBoundingClientRect().height > ALTO_CONTROL || !!n.querySelector(CONTROLES));
  const controlAtomicoDe = (n) => {
    for (let a = n.parentElement; a && a !== raiz; a = a.parentElement) {
      if (a.matches(CONTROLES) && !compuesto(a)) return a;
    }
    return null;
  };
  // Tinta de un texto: la caja de sus letras, recortada por el propio
  // elemento solo si recorta (elipsis).
  const tintaDe = (n) => {
    const rango = document.createRange();
    rango.selectNodeContents(n);
    const t = rango.getBoundingClientRect();
    const propio = /hidden|clip/.test(getComputedStyle(n).overflowX) ? n.getBoundingClientRect() : null;
    return propio
      ? { left: Math.max(t.left, propio.left), top: Math.max(t.top, propio.top), right: Math.min(t.right, propio.right), bottom: Math.min(t.bottom, propio.bottom) }
      : t;
  };
  const piezas = [];
  const desbordes = [];
  for (const n of raiz.querySelectorAll('*')) {
    if (n.closest(EXCLUIR)) continue;
    const esControl = n.matches(CONTROLES) && !compuesto(n);
    // Marcas gráficas sin texto (rombos de fecha final y de entregable)
    // cuentan como íconos: también pueden tapar un rótulo.
    const esIcono = n.matches('svg, img, .gantt-deadline, .gantt-deliverable-node');
    if (!(esControl || esIcono || esHojaDeTexto(n))) continue;
    // Lo que va dentro de un control simple es parte del control.
    if (controlAtomicoDe(n)) continue;
    if (n.parentElement?.closest('svg')) continue;
    if (oculto(n)) continue;
    let caja = recorte(n);
    if (!caja) continue;
    // Para el texto cuenta la tinta, no la caja: un bloque ancho con dos
    // palabras no choca con nada que quede en su espacio vacío, y un texto que
    // se sale de su columna sí choca con lo que haya al lado. La tinta la
    // recortan los ancestros, y el propio elemento solo si recorta (elipsis).
    if (!esControl && !esIcono) {
      caja = recorte(n, tintaDe(n));
      if (!caja) continue;
    }
    // Dentro de una fila o botón compuesto, ninguna pieza (la tinta de un
    // texto, un avatar, un ícono) debe salir de su caja: aunque no pise a
    // nadie, invade la fila vecina o queda cortada por el contenedor.
    const fila = n.parentElement?.closest(CONTROLES);
    if (fila && raiz.contains(fila) && !/hidden|clip/.test(`${getComputedStyle(fila).overflowX}${getComputedStyle(fila).overflowY}`)) {
      const rf = fila.getBoundingClientRect();
      const propia = esControl || esIcono ? n.getBoundingClientRect() : tintaDe(n);
      const sale = Math.max(rf.left - propia.left, propia.right - rf.right, rf.top - propia.top, propia.bottom - rf.bottom);
      if (sale > TOL) desbordes.push({ tipo: 'desborda', a: describir(n), b: describir(fila), px: `${Math.round(sale)}` });
    }
    caja = tapar(n, caja);
    if (!caja) continue;
    piezas.push({ n, caja, alto: caja.bottom - caja.top, control: esControl });
  }
  const juntosAPropósito = (padre) => {
    const cs = getComputedStyle(padre);
    if (/^(inline|block)$/.test(cs.display)) return true;
    return /flex|grid/.test(cs.display) && (cs.columnGap === 'normal' || parseFloat(cs.columnGap) === 0);
  };
  // Dos tramos seguidos del mismo párrafo («**Estado:** el campo…»): al partirse
  // en renglones, la caja del segundo abarca al primero sin pisarlo.
  const mismoParrafo = (a, b) => a.parentElement === b.parentElement
    && [a, b].every((n) => getComputedStyle(n).display === 'inline') && getComputedStyle(a.parentElement).display === 'block';
  const hallazgos = [...desbordes];
  for (let i = 0; i < piezas.length; i += 1) {
    const a = piezas[i];
    for (let j = i + 1; j < piezas.length; j += 1) {
      const b = piezas[j];
      if (a.n.contains(b.n) || b.n.contains(a.n) || mismoParrafo(a.n, b.n)) continue;
      const ancho = Math.min(a.caja.right, b.caja.right) - Math.max(a.caja.left, b.caja.left);
      const alto = Math.min(a.caja.bottom, b.caja.bottom) - Math.max(a.caja.top, b.caja.top);
      const apilados = a.n.matches(APILABLES) && b.n.matches(APILABLES) && a.n.parentElement === b.n.parentElement;
      if (ancho > TOL && alto > TOL) {
        if (!apilados) hallazgos.push({ tipo: 'choque', a: describir(a.n), b: describir(b.n), px: `${Math.round(ancho)}×${Math.round(alto)}` });
      } else if (!apilados && alto > Math.min(a.alto, b.alto) * 0.5 && ancho > -HUECO_MIN && ancho <= TOL
        // Controles hermanos que se tocan a propósito (segmentados, grupos,
        // pasos), también cuando cada uno va en su envoltorio (li, tooltip).
        && !(a.control && b.control && a.n.parentElement?.parentElement === b.n.parentElement?.parentElement)
        // Una cifra compuesta: «68» y «/100» son hermanos que el autor juntó
        // sin hueco (en línea, o en un flex/grid sin gap).
        && !(!a.control && !b.control && a.n.parentElement === b.n.parentElement && juntosAPropósito(a.n.parentElement))) {
        // Misma fila y casi tocándose: sin aire entre dos piezas distintas.
        hallazgos.push({ tipo: 'pegados', a: describir(a.n), b: describir(b.n), px: `${Math.round(-ancho)}` });
      }
    }
  }

  // 1b. Anillos: la cifra y su rótulo deben caber en el hueco, con aire.
  // Se mide cada esquina de cada línea contra el radio interior. Cada tipo
  // de anillo calcula su hueco a su manera.
  const HOLGURA_ANILLO = 3;
  const ANILLOS = [
    // Trazo SVG (AnilloDistribucion): radio del trazo menos medio grosor.
    { sel: '.anillo-distribucion', hueco: (n) => {
      const svg = n.querySelector('svg');
      const pista = n.querySelector('.anillo-track');
      if (!svg || !pista) return null;
      const s = svg.getBoundingClientRect();
      const escala = s.width / svg.viewBox.baseVal.width;
      return { caja: s, radio: (Number(pista.getAttribute('r')) - Number(pista.getAttribute('stroke-width')) / 2) * escala };
    }, texto: (n) => n.querySelector('.anillo-centro') },
    // Anillo de avance (AnilloAvance: salud de cartera, indicadores, Tu
    // espacio): mismo trazo SVG, en una caja de 100.
    { sel: '.anillo-avance', hueco: (n) => {
      const svg = n.querySelector('svg');
      const pista = n.querySelector('.anillo-avance-pista');
      if (!svg || !pista) return null;
      const s = svg.getBoundingClientRect();
      const escala = s.width / svg.viewBox.baseVal.width;
      return { caja: s, radio: (Number(pista.getAttribute('r')) - Number(pista.getAttribute('stroke-width')) / 2) * escala };
    }, texto: (n) => n.querySelector('.anillo-avance-centro') },
  ];
  for (const { sel, hueco, texto } of ANILLOS) {
    for (const figura of raiz.querySelectorAll(sel)) {
      const medida = hueco(figura);
      const centro = texto(figura);
      if (!medida || !centro || oculto(centro)) continue;
      const cx = medida.caja.left + medida.caja.width / 2;
      const cy = medida.caja.top + medida.caja.height / 2;
      let peor = -Infinity;
      for (const pieza of centro.querySelectorAll('strong, span, small')) {
        if (oculto(pieza) || !esHojaDeTexto(pieza)) continue;
        const rango = document.createRange();
        rango.selectNodeContents(pieza);
        for (const q of rango.getClientRects()) {
          for (const [x, y] of [[q.left, q.top], [q.right, q.top], [q.left, q.bottom], [q.right, q.bottom]]) {
            peor = Math.max(peor, Math.hypot(x - cx, y - cy) - medida.radio);
          }
        }
      }
      if (peor > -HOLGURA_ANILLO) hallazgos.push({ tipo: 'anillo', a: describir(figura), px: `${Math.round(peor + HOLGURA_ANILLO)}` });
    }
  }

  // 1c. Tablas más anchas que su contenedor: la columna final (a menudo la
  // de acciones) queda fuera de la tarjeta sin que nada lo indique.
  for (const tabla of raiz.querySelectorAll('table')) {
    if (oculto(tabla)) continue;
    // Una grilla con la primera columna fija (semanas, proyectos) está
    // hecha para desplazarse de lado: ahí el scroll es el diseño.
    const primera = tabla.querySelector('th, td');
    if (primera && getComputedStyle(primera).position === 'sticky') continue;
    const contenedor = tabla.parentElement;
    const sobra = tabla.getBoundingClientRect().width - contenedor.clientWidth;
    if (sobra > TOL) hallazgos.push({ tipo: 'tabla-ancha', a: describir(contenedor), px: `${Math.round(sobra)}` });
  }

  // 1d. Tildes recortadas: una caja con overflow oculto y un interlineado
  // corto corta el acento de las mayúsculas. Se compara la altura real de
  // la tilde (measureText) con el espacio sobre la línea base que deja la
  // caja: ascendente de la fuente + medio interlineado.
  const lienzo = document.createElement('canvas').getContext('2d');
  for (const n of raiz.querySelectorAll('*')) {
    if (n.closest(EXCLUIR) || !esHojaDeTexto(n) || oculto(n)) continue;
    const cs = getComputedStyle(n);
    if (!/hidden|clip/.test(`${cs.overflowX}${cs.overflowY}`)) continue;
    const texto = [...n.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('');
    const visible = cs.textTransform === 'uppercase' ? texto.toLocaleUpperCase('es') : texto;
    const acentuadas = visible.match(/[ÁÉÍÓÚÑÜ]/g);
    if (!acentuadas) continue;
    lienzo.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const muestra = lienzo.measureText(acentuadas.join(''));
    const base = lienzo.measureText('x');
    const tamano = parseFloat(cs.fontSize);
    const alto = cs.lineHeight === 'normal' ? tamano * 1.2 : parseFloat(cs.lineHeight);
    const medioInterlineado = (alto - (base.fontBoundingBoxAscent + base.fontBoundingBoxDescent)) / 2;
    const espacio = base.fontBoundingBoxAscent + medioInterlineado;
    const sale = muestra.actualBoundingBoxAscent - espacio;
    if (sale > 0.5) hallazgos.push({ tipo: 'tilde', a: describir(n), px: `${sale.toFixed(1)}` });
  }

  // 1e. Regiones que casi caben: un scroll vertical de pocos píxeles corta
  // la última línea a media altura y no se lee como desplazable.
  const CASI = 24;
  for (const n of raiz.querySelectorAll('*')) {
    if (n.closest(EXCLUIR) || oculto(n)) continue;
    const cs = getComputedStyle(n);
    if (!/auto|scroll/.test(cs.overflowY) || n.clientHeight < 40) continue;
    const sobra = n.scrollHeight - n.clientHeight;
    if (sobra > TOL && sobra <= CASI) hallazgos.push({ tipo: 'casi-cabe', a: describir(n), px: `${sobra}` });
  }

  // 2. Texto cortado sin elipsis (la elipsis es truncado intencional).
  for (const n of raiz.querySelectorAll('*')) {
    if (n.closest(EXCLUIR) || !esHojaDeTexto(n) || oculto(n)) continue;
    const cs = getComputedStyle(n);
    const clamp = /\d/.test(cs.webkitLineClamp ?? '');
    if (/hidden|clip/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + TOL && cs.textOverflow !== 'ellipsis' && !clamp) {
      hallazgos.push({ tipo: 'texto-cortado', a: describir(n), px: `${n.scrollWidth - n.clientWidth}` });
    }
    if (/hidden|clip/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + TOL && !clamp) {
      hallazgos.push({ tipo: 'texto-cortado-alto', a: describir(n), px: `${n.scrollHeight - n.clientHeight}` });
    }
  }

  // 3. Texto estrujado: una columna tan angosta que la frase cae palabra por
  // palabra (tres líneas o más con menos de 14 caracteres por línea).
  for (const n of raiz.querySelectorAll('*')) {
    // En lo que se escribe, las palabras reconocidas van en su propia caja y lo
    // que queda suelto parecería una columna angosta.
    if (n.closest('.ProseMirror')) continue;
    if (n.closest(EXCLUIR) || !esHojaDeTexto(n) || oculto(n) || !recorte(n)) continue;
    // Solo el texto propio: una cifra apilada sobre su etiqueta no es un corte.
    const nodos = [...n.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim());
    const texto = nodos.map((c) => c.textContent.trim()).join(' ');
    if (texto.length < 4) continue;
    const tops = new Set();
    for (const c of nodos) {
      const rango = document.createRange();
      rango.selectNodeContents(c);
      for (const r of rango.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top / 4));
    }
    // Con line-clamp, cuentan solo las líneas que se ven.
    const clamp = Number.parseInt(getComputedStyle(n).webkitLineClamp, 10);
    const lineas = Number.isFinite(clamp) && clamp > 0 ? Math.min(tops.size, clamp) : tops.size;
    if (lineas >= 3 && texto.length / lineas < 14) {
      hallazgos.push({ tipo: 'estrujado', a: describir(n), px: `${lineas} líneas` });
    }
  }

  // 4. Respiro: el texto no toca el borde de su región (medido en la tinta).
  let regiones = 0;
  for (const region of raiz.querySelectorAll('.view-region, .mod-kpi, .panel')) {
    if (oculto(region)) continue;
    const pr = region.getBoundingClientRect();
    if (pr.width < 80 || pr.height < 40) continue;
    regiones += 1;
    for (const n of region.querySelectorAll('*')) {
      if (n.closest(EXCLUIR) || !esHojaDeTexto(n) || oculto(n)) continue;
      // Si un ancestro dentro de la región scrollea, el borde es el suyo.
      let enScroller = false;
      for (let a = n.parentElement; a && a !== region; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (/auto|scroll/.test(cs.overflowX) && a.scrollWidth > a.clientWidth + TOL) { enScroller = true; break; }
      }
      if (enScroller) continue;
      const rango = document.createRange();
      rango.selectNodeContents(n);
      const t = rango.getBoundingClientRect();
      if (t.width === 0) continue;
      // Con elipsis la tinta sigue más allá de la caja: manda la caja.
      const caja = recorte(n);
      if (!caja) continue;
      const izq = Math.max(t.left, caja.left) - pr.left;
      const der = pr.right - Math.min(t.right, caja.right);
      if (izq < RESPIRO_MIN - TOL || der < RESPIRO_MIN - TOL) {
        hallazgos.push({ tipo: 'sin-respiro', a: describir(n), b: describir(region), px: `${Math.round(Math.min(izq, der))}` });
      }
    }
  }

  // 5. Controles fuera de la ventana y scroll horizontal de página.
  const anchoVentana = document.documentElement.clientWidth;
  for (const n of raiz.querySelectorAll('button, a[href], input, select, textarea, [role="tab"]')) {
    if (n.closest(EXCLUIR) || oculto(n)) continue;
    const r = n.getBoundingClientRect();
    if (r.left < -1 || r.right > anchoVentana + 1) {
      if (recorte(n)) hallazgos.push({ tipo: 'control-fuera', a: describir(n), px: `${Math.round(Math.max(-r.left, r.right - anchoVentana))}` });
    }
  }
  const sobra = document.documentElement.scrollWidth - anchoVentana;
  if (sobra > TOL) hallazgos.push({ tipo: 'scroll-horizontal', a: 'documento', px: `${sobra}` });

  return { hallazgos, piezas: piezas.length, regiones };
}

const navegador = await abrirNavegador();
let total = 0;
const informe = [];
for (const vista of VISTAS) {
  const pagina = await navegador.newPage({ viewport: { width: vista.width, height: vista.height } });
  const errores = [];
  pagina.on('pageerror', (e) => errores.push(e.message));
  const proyectoId = await prepararPagina(pagina, BASE);
  for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
    await pagina.mouse.move(vista.width - 4, vista.height - 4);
    const { hallazgos, piezas, regiones } = await pagina.evaluate(medir);
    if (piezas < 10) hallazgos.push({ tipo: 'sin-medicion', a: `${piezas} piezas, ${regiones} regiones`, px: '0' });
    const unicos = [...new Map(hallazgos.map((h) => [`${h.tipo}|${h.a}|${h.b ?? ''}`, h])).values()];
    total += unicos.length;
    informe.push({ vista: vista.nombre, ruta, hallazgos: unicos });
    const marca = unicos.length ? `✗ ${unicos.length}` : '✓';
    console.log(`${marca.padEnd(5)} ${vista.nombre.padEnd(10)} ${ruta}`);
    for (const h of unicos.slice(0, 12)) {
      console.log(`        ${h.tipo} · ${h.a}${h.b ? `  ⟂  ${h.b}` : ''} · ${/^[-\d.×]+$/.test(h.px) ? `${h.px} px` : h.px}`);
    }
    if (unicos.length > 12) console.log(`        … y ${unicos.length - 12} más`);
  }
  if (errores.length) console.log(`  errores de página (${vista.nombre}):`, [...new Set(errores)]);
  await pagina.close();
}
await navegador.close();
const salida = opcion('--json', '');
if (salida) fs.writeFileSync(salida, JSON.stringify(informe, null, 2));
console.log(`\n${total === 0 ? 'Sin choques.' : `${total} hallazgos.`}`);
process.exit(total === 0 ? 0 : 1);
