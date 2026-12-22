import { CURVA_REACOMODO, movimientoReducido } from './reacomodo.js';

// La marca de la pestaña activa viaja de la anterior a la nueva, como en los
// selectores de vista. Cada pestaña es otra ruta y su cabecera puede volver a
// crearse, así que la última activa de cada grupo se recuerda aquí.
const DURACION = 320;
const VIGENCIA = 1500; // si se salió de estas pestañas hace rato, no viaja
const ultimas = new Map(); // grupo → { clave, salio }

const lugarEn = (tira, el) => {
  const t = tira.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: r.left - t.left - tira.clientLeft + tira.scrollLeft, y: r.top - t.top - tira.clientTop, ancho: r.width, alto: r.height };
};

export function viajar(tira, grupo) {
  const activa = tira?.querySelector('.pestanas-destino-item.active');
  if (!activa) return;
  const clave = activa.getAttribute('href');
  const previa = ultimas.get(grupo);
  ultimas.set(grupo, { clave });
  if (!previa || previa.clave === clave || (previa.salio && Date.now() - previa.salio > VIGENCIA)) return;
  const anterior = [...tira.querySelectorAll('.pestanas-destino-item')].find((el) => el.getAttribute('href') === previa.clave);
  if (!anterior || !activa.animate || movimientoReducido()) return;
  const desde = lugarEn(tira, anterior);
  const hasta = lugarEn(tira, activa);
  if (!desde.ancho || !hasta.ancho) return; // tira oculta en este tamaño
  tira.querySelector('.pestana-viajera')?.remove();
  delete tira.dataset.viajando;
  // Sin transición: si no, se leería el fondo a medio cambiar.
  activa.style.transition = 'none';
  const { backgroundColor, boxShadow, borderRadius } = getComputedStyle(activa);
  const marca = document.createElement('span');
  marca.className = 'pestana-viajera';
  marca.setAttribute('aria-hidden', 'true');
  Object.assign(marca.style, {
    backgroundColor, boxShadow, borderRadius,
    left: `${hasta.x}px`, top: `${hasta.y}px`, width: `${hasta.ancho}px`, height: `${hasta.alto}px`,
  });
  tira.prepend(marca);
  tira.dataset.viajando = '';
  marca.animate([
    { transform: `translate(${desde.x - hasta.x}px, ${desde.y - hasta.y}px)`, width: `${desde.ancho}px` },
    { transform: 'none', width: `${hasta.ancho}px` },
  ], { duration: DURACION, easing: CURVA_REACOMODO }).onfinish = () => {
    if (!marca.isConnected) return; // otra marca tomó su lugar
    marca.remove();
    delete tira.dataset.viajando;
    // El fondo propio vuelve en el acto; la transición, en el cuadro siguiente.
    requestAnimationFrame(() => { activa.style.transition = ''; });
  };
}

// Al desmontarse la cabecera: desde aquí corre el tiempo para seguir el viaje.
export function salirDePestanas(grupo) {
  const ultima = ultimas.get(grupo);
  if (ultima) ultimas.set(grupo, { ...ultima, salio: Date.now() });
}
