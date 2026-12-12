// Texto cortado legible (U39 de docs/loops/loop-usabilidad.md): cuando un texto se
// ve con elipsis, al pasar el mouse muestra el texto completo en un `title`.
// Se pone solo mientras de verdad se corta y nunca pisa una ayuda existente
// (un `title` propio, un Tooltip de Astryx o un nombre accesible que ya lo
// diga). El lector de pantalla ya lee el texto entero; esto es para el mouse.

const MARCA = 'tituloCortado';
const NIVELES = 3;

const normalizar = (texto) => (texto ?? '').replace(/\s+/g, ' ').trim();

// Recibe las medidas de un elemento y dice si su texto se ve cortado.
export function estaCortado({ textOverflow, lineClamp, scrollWidth, clientWidth, scrollHeight, clientHeight }) {
  const multilinea = Boolean(lineClamp) && lineClamp !== 'none';
  if (multilinea) return scrollHeight > clientHeight + 1;
  if (textOverflow !== 'ellipsis') return false;
  return scrollWidth > clientWidth + 1;
}

// Un ancestro cercano ya ofrece el texto: `title` o nombre accesible que lo
// contiene, o una ayuda enlazada (Tooltip de Astryx).
function yaSeLee(el, texto) {
  const inicio = texto.slice(0, 24);
  for (let nodo = el, i = 0; nodo && i <= NIVELES; nodo = nodo.parentElement, i += 1) {
    if (nodo.dataset?.[MARCA] !== undefined) continue;
    if (nodo.hasAttribute?.('aria-describedby')) return true;
    const propio = `${normalizar(nodo.getAttribute?.('title'))} ${normalizar(nodo.getAttribute?.('aria-label'))}`;
    if (propio.includes(inicio)) return true;
  }
  return false;
}

// Busca, desde el elemento bajo el mouse hacia arriba, el que corta el texto.
function elementoCortado(objetivo, vista) {
  for (let el = objetivo, i = 0; el && el.nodeType === 1 && i <= NIVELES; el = el.parentElement, i += 1) {
    const estilo = vista.getComputedStyle(el);
    const medidas = {
      textOverflow: estilo.textOverflow,
      lineClamp: estilo.webkitLineClamp,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    };
    if (medidas.textOverflow === 'ellipsis' || (medidas.lineClamp && medidas.lineClamp !== 'none')) {
      return estaCortado(medidas) ? el : null;
    }
  }
  return null;
}

export function actualizarTitulo(objetivo, vista) {
  const el = elementoCortado(objetivo, vista);
  const marcado = objetivo.closest?.('[data-titulo-cortado]');
  if (marcado && marcado !== el) {
    marcado.removeAttribute('title');
    delete marcado.dataset[MARCA];
  }
  if (!el) return null;
  const texto = normalizar(el.innerText ?? el.textContent);
  if (!texto) return null;
  if (el.dataset[MARCA] === undefined && yaSeLee(el, texto)) return null;
  el.setAttribute('title', texto);
  el.dataset[MARCA] = '';
  return texto;
}

export function instalarTituloDeCortados(doc = document) {
  const vista = doc.defaultView;
  const alPasar = (evento) => {
    if (evento.target?.nodeType === 1) actualizarTitulo(evento.target, vista);
  };
  doc.addEventListener('mouseover', alPasar, { passive: true });
  return () => doc.removeEventListener('mouseover', alPasar);
}
