// Geometría y movimiento del riel en C (D23). Puro: sin React ni DOM, para
// poder validarlo con Node. El componente mide el DOM y le pasa números.

// Curva cúbica evaluada igual que CSS `cubic-bezier()`, para que la forma que
// se dibuja por cuadro y los ítems animados con CSS compartan el mismo ritmo.
export function curvaCubica(p1x, p1y, p2x, p2y) {
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const error = sx(t) - x;
      if (Math.abs(error) < 1e-5) return sy(t);
      const pendiente = dx(t);
      if (Math.abs(pendiente) < 1e-6) break;
      t -= error / pendiente;
    }
    let bajo = 0;
    let alto = 1;
    t = x;
    for (let i = 0; i < 40; i += 1) {
      const valor = sx(t);
      if (Math.abs(valor - x) < 1e-5) break;
      if (x > valor) bajo = t; else alto = t;
      t = (bajo + alto) / 2;
    }
    return sy(t);
  };
}

// Lee un token de easing («cubic-bezier(.32,1.2,.5,1)»). Si no es una cúbica,
// devuelve la salida dominante de la identidad.
export function curvaDesdeToken(valor) {
  const numeros = String(valor ?? '').match(/cubic-bezier\(([^)]+)\)/)?.[1]
    ?.split(',').map((n) => Number(n.trim()));
  if (numeros?.length === 4 && numeros.every(Number.isFinite)) return curvaCubica(...numeros);
  return curvaCubica(0.23, 1, 0.32, 1);
}

// Lee un token de duración («280ms», «.28s»). Sin valor legible: 0.
export function msDesdeToken(valor) {
  const texto = String(valor ?? '').trim();
  const numero = Number.parseFloat(texto);
  if (!Number.isFinite(numero)) return 0;
  return texto.endsWith('ms') ? numero : texto.endsWith('s') ? numero * 1000 : numero;
}

// Interpolación de un valor en el tiempo. `valorEn` es puro: recibe el
// instante y devuelve dónde está la animación.
export function crearTransicion(valor) {
  return { desde: valor, hasta: valor, inicio: 0, duracion: 1, retraso: 0, curva: (x) => x };
}

export function valorEn(transicion, ahora) {
  const avance = (ahora - transicion.inicio - transicion.retraso) / transicion.duracion;
  if (avance <= 0) return transicion.desde;
  if (avance >= 1) return transicion.hasta;
  return transicion.desde + (transicion.hasta - transicion.desde) * transicion.curva(avance);
}

export function haciaValor(transicion, hasta, { ahora, duracion, retraso = 0, curva }) {
  return {
    desde: valorEn(transicion, ahora),
    hasta,
    inicio: ahora,
    duracion: Math.max(1, duracion),
    retraso: Math.max(0, retraso),
    curva,
  };
}

export function terminada(transicion, ahora) {
  return ahora >= transicion.inicio + transicion.retraso + transicion.duracion;
}

// Posición vertical de la C: centrada en el módulo que la abre, sin salir de
// la franja útil del riel (que deja espacio para las esquinas cóncavas).
export function ubicarC({ centro, alto, minimo, maximo }) {
  const disponible = Math.max(0, maximo - minimo);
  const altura = Math.min(alto, disponible);
  const arriba = Math.min(Math.max(centro - altura / 2, minimo), maximo - altura);
  return { arriba, alto: altura };
}

// Ancho de la C al ensancharse: margen + icono + separación + el nombre más
// largo (ya limitado) + margen. Redondea hacia arriba para no cortar texto.
export function anchoExpandido({ margen, icono, separacion, textos, tope }) {
  const largo = Math.min(tope, Math.max(0, ...textos));
  return Math.ceil(margen + icono + separacion + largo + margen);
}

const r2 = (n) => Math.round(n * 100) / 100;

// Contorno del riel con la C: el borde baja por el canto del riel, se abre
// con una esquina cóncava, rodea la C con esquinas convexas y vuelve al canto.
// `relleno` pinta riel + C como una sola superficie; `borde` es solo la línea.
export function trazoRielC({
  riel, ancho, arriba, alto, total, concava, convexa, inicioBorde = 0,
}) {
  const x0 = riel;
  const borde = x0 - 0.5;
  if (ancho < 0.5 || alto < 0.5) {
    return {
      relleno: `M0 0H${r2(x0)}V${r2(total)}H0Z`,
      borde: `M${r2(borde)} ${r2(inicioBorde)}V${r2(total)}`,
    };
  }
  const r = Math.min(concava, ancho / 2);
  const R = Math.min(convexa, ancho / 2, alto / 2);
  const contorno = (x) => [
    `V${r2(arriba - r)}`,
    `A${r2(r)} ${r2(r)} 0 0 0 ${r2(x + r)} ${r2(arriba)}`,
    `H${r2(x0 + ancho - R)}`,
    `A${r2(R)} ${r2(R)} 0 0 1 ${r2(x0 + ancho)} ${r2(arriba + R)}`,
    `V${r2(arriba + alto - R)}`,
    `A${r2(R)} ${r2(R)} 0 0 1 ${r2(x0 + ancho - R)} ${r2(arriba + alto)}`,
    `H${r2(x + r)}`,
    `A${r2(r)} ${r2(r)} 0 0 0 ${r2(x)} ${r2(arriba + alto + r)}`,
    `V${r2(total)}`,
  ].join('');
  return {
    relleno: `M0 0H${r2(x0)}${contorno(x0)}H0Z`,
    borde: `M${r2(borde)} ${r2(inicioBorde)}${contorno(borde)}`,
  };
}

// Solo la C (sin el riel), cerrada y en sentido horario, con los abocinados
// cóncavos que la sueldan al canto del riel. Vacía si no tiene ancho.
export function trazoC({ riel, ancho, arriba, alto, concava, convexa }) {
  if (ancho < 0.5 || alto < 0.5) return '';
  const x0 = riel;
  const r = Math.min(concava, ancho / 2);
  const R = Math.min(convexa, ancho / 2, alto / 2);
  return [
    `M${r2(x0)} ${r2(arriba - r)}`,
    `A${r2(r)} ${r2(r)} 0 0 0 ${r2(x0 + r)} ${r2(arriba)}`,
    `H${r2(x0 + ancho - R)}`,
    `A${r2(R)} ${r2(R)} 0 0 1 ${r2(x0 + ancho)} ${r2(arriba + R)}`,
    `V${r2(arriba + alto - R)}`,
    `A${r2(R)} ${r2(R)} 0 0 1 ${r2(x0 + ancho - R)} ${r2(arriba + alto)}`,
    `H${r2(x0 + r)}`,
    `A${r2(r)} ${r2(r)} 0 0 0 ${r2(x0)} ${r2(arriba + alto + r)}`,
    'Z',
  ].join('');
}

// Pestaña del módulo activo. `avance` 0 = botón redondeado suelto; 1 = su
// lado derecho llega al canto del riel y se abre con filetes cóncavos hacia
// la C, para que módulo y C se lean como una sola pieza.
export function trazoPestana({ izquierda, derecha, riel, arriba, alto, radio, filete, avance }) {
  const p = Math.min(1, Math.max(0, avance));
  const der = derecha + (riel - derecha) * p;
  const abajo = arriba + alto;
  const rl = Math.min(radio, alto / 2, (der - izquierda) / 2);
  const izquierdo = [
    `H${r2(izquierda + rl)}`,
    `A${r2(rl)} ${r2(rl)} 0 0 1 ${r2(izquierda)} ${r2(abajo - rl)}`,
    `V${r2(arriba + rl)}`,
    `A${r2(rl)} ${r2(rl)} 0 0 1 ${r2(izquierda + rl)} ${r2(arriba)}`,
    'Z',
  ].join('');
  if (p < 0.5) {
    const rr = rl;
    return [
      `M${r2(izquierda + rl)} ${r2(arriba)}`,
      `H${r2(der - rr)}`,
      `A${r2(rr)} ${r2(rr)} 0 0 1 ${r2(der)} ${r2(arriba + rr)}`,
      `V${r2(abajo - rr)}`,
      `A${r2(rr)} ${r2(rr)} 0 0 1 ${r2(der - rr)} ${r2(abajo)}`,
      izquierdo,
    ].join('');
  }
  const f = Math.min(filete * (p - 0.5) * 2, der - izquierda - rl);
  return [
    `M${r2(izquierda + rl)} ${r2(arriba)}`,
    `H${r2(der - f)}`,
    `A${r2(f)} ${r2(f)} 0 0 0 ${r2(der)} ${r2(arriba - f)}`,
    `V${r2(abajo + f)}`,
    `A${r2(f)} ${r2(f)} 0 0 0 ${r2(der - f)} ${r2(abajo)}`,
    izquierdo,
  ].join('');
}
