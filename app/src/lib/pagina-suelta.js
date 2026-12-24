// Una ventana de Astryx fija la página mientras está abierta y al cerrarse la
// deja como la encontró. Si una se abre antes de que otra termine de cerrarse,
// la segunda "la encontró" fija y así la deja: con el teclado del iPhone
// abierto, además corrida hacia arriba. Sin ninguna ventana abierta, se suelta.
const CAMPOS = ['overflow', 'position', 'top', 'left', 'right'];

export function soltarPaginaFija(doc = document) {
  const { body } = doc;
  if (body.style.position !== 'fixed' || doc.querySelector('dialog[open]')) return false;
  for (const campo of CAMPOS) body.style[campo] = '';
  doc.defaultView?.scrollTo(0, 0);
  return true;
}

export function vigilarPaginaFija(doc = document) {
  let reloj = null;
  const observador = new MutationObserver(() => {
    if (doc.body.style.position !== 'fixed') return;
    clearTimeout(reloj);
    // La ventana que cierra tarda en irse: se mira cuando ya no está.
    const mirar = () => { if (!soltarPaginaFija(doc) && doc.body.style.position === 'fixed') reloj = setTimeout(mirar, 1000); };
    reloj = setTimeout(mirar, 300);
  });
  observador.observe(doc.body, { attributes: true, attributeFilter: ['style'] });
  return () => { clearTimeout(reloj); observador.disconnect(); };
}
