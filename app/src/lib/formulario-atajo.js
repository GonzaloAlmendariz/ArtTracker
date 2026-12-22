// ⌘↵ / Ctrl+↵ en un formulario (17 dic 2026, accesibilidad al crear, responder
// y cambiar): guarda con el botón principal del diálogo sin buscarlo con el
// mouse o el dedo. Si el botón principal está apagado porque falta un dato,
// el atajo no queda mudo: lleva el foco al primer campo vacío y lo dice.
// Lógica sin React para poder probarla con un DOM mínimo.

export function esMac(plataforma = globalThis.navigator?.platform ?? '') {
  return /mac|iphone|ipad|ipod/i.test(plataforma);
}

export function textoAtajo(plataforma) {
  return esMac(plataforma) ? '⌘↵' : 'Ctrl ↵';
}

const visible = (el) => Boolean(el.offsetParent || el.getClientRects?.().length);

// El botón principal es el último primario visible (el del pie del diálogo).
export function botonPrincipal(raiz) {
  if (!raiz) return null;
  return [...raiz.querySelectorAll('.astryx-button.primary, .btn-cta')].filter(visible).at(-1) ?? null;
}

export function estaApagado(boton) {
  return Boolean(boton?.disabled) || boton?.getAttribute('aria-disabled') === 'true';
}

const CAMPOS = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=search]), textarea, select, [contenteditable="true"]';

function vacio(el) {
  if (el.isContentEditable) return !el.textContent.trim();
  return !String(el.value ?? '').trim();
}

// El primer campo obligatorio vacío; si ninguno se declara obligatorio, el
// primer campo de texto o lista vacío.
export function primerCampoVacio(raiz) {
  const campos = [...raiz.querySelectorAll(CAMPOS)].filter((el) => visible(el) && !el.disabled && !el.readOnly);
  const obligatorio = campos.find((el) => (el.required || el.getAttribute('aria-required') === 'true') && vacio(el));
  return obligatorio ?? campos.find(vacio) ?? null;
}

// El nombre que se lee del campo: su <label>, aria-label o placeholder.
export function rotuloDe(el) {
  const etiquetada = el.getAttribute('aria-labelledby');
  const porId = etiquetada && el.ownerDocument.getElementById(etiquetada)?.textContent;
  const label = el.labels?.[0]?.textContent;
  return String(el.getAttribute('aria-label') || porId || label || el.getAttribute('placeholder') || 'un dato').replace(/\s*\*\s*$/, '').trim();
}

export function esAtajoGuardar(evento) {
  return Boolean(evento.key === 'Enter' && (evento.metaKey || evento.ctrlKey) && !evento.isComposing && !evento.defaultPrevented);
}

// Aplica el atajo en `raiz`. Devuelve qué pasó: 'guardado', 'falta' (con el
// texto a anunciar) o null si no hay botón principal.
export function aplicarAtajoGuardar(raiz) {
  const boton = botonPrincipal(raiz);
  if (!boton) return null;
  if (!estaApagado(boton)) {
    boton.click();
    return { resultado: 'guardado' };
  }
  const campo = primerCampoVacio(raiz);
  const accion = boton.textContent.trim();
  if (campo) {
    campo.focus();
    return { resultado: 'falta', texto: `Falta completar "${rotuloDe(campo)}" para "${accion}".` };
  }
  return { resultado: 'falta', texto: `Todavía no se puede "${accion}": revisa los datos del formulario.` };
}
