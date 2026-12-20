// Dibujo del avatar a 48×48 (pedido del dueño, 20 dic: «redibujar todo a
// 48x48» para que se vea mejor). En vez de escribir cada pieza celda por
// celda, cada pieza se describe con formas simples (elipses, polígonos,
// trazos) en una grilla de 48 y se rasteriza: así las curvas salen limpias y
// afinar una pieza es mover un número.
//
// El resultado es una lista de 2304 letras (fila por fila) que luego
// avatar-pixeles.js tiñe con los colores elegidos. Letras: S piel, N piel en
// sombra, J piel con luz, j piel en sombra fija, W blanco del ojo, E ojo,
// I brillo del ojo, K párpado, B ceja, M boca, m comisura, n labio con luz,
// T ropa, t ropa en sombra, k ropa con luz, H pelo, h pelo en sombra, L pelo
// con luz, C/c/k color de la ropa (gorras, sombreros, máscaras), A negro,
// G gris, X gris con luz, x gris en sombra, Y dorado, y dorado en sombra,
// Z dorado con luz, V terracota, d terracota en sombra, F marfil, f marfil en
// sombra, Q cuerno, q cuerno en sombra, R brillo (color de ojos con luz),
// P/p/O ala de libélula, U/u ala nocturna, D blanco puro.
export const TAM = 32;
const CELDAS = TAM * TAM;
// Las formas se piensan en una grilla de diseño de 48 y se rasterizan a la
// de 32 (20 dic: el dueño prefirió 32×32 a 48×48). Lo fino (ojos, cejas,
// nariz, boca, lentes) se dibuja directo en la grilla de 32.
const DISENO = 48;
const ESC = TAM / DISENO;

// Lienzo: pinta letras con un modo. «sobre» pisa todo, «detras» solo donde
// no hay nada, «piel» solo sobre la piel y «lleno» solo donde ya hay algo.
const PIEL = new Set(['S', 'N', 'J', 'j']);
function lienzo() {
  const l = Array(CELDAS).fill('.');
  const poner = (x, y, letra, modo = 'sobre') => {
    if (x < 0 || y < 0 || x >= TAM || y >= TAM) return;
    const i = y * TAM + x;
    if (modo === 'detras' && l[i] !== '.') return;
    if (modo === 'piel' && !PIEL.has(l[i])) return;
    if (modo === 'lleno' && l[i] === '.') return;
    l[i] = letra;
  };
  // Recorre las celdas cuyo centro (en coordenadas de diseño) cumple
  // `dentro(x, y, gx, gy)`; gx y gy son la celda en la grilla real.
  const llenar = (dentro, letra, modo) => {
    for (let gy = 0; gy < TAM; gy += 1) for (let gx = 0; gx < TAM; gx += 1) if (dentro((gx + 0.5) / ESC, (gy + 0.5) / ESC, gx, gy)) poner(gx, gy, letra, modo);
  };
  const celda = (v) => Math.floor(v * ESC);
  const en = (x, y) => { const gx = celda(x); const gy = celda(y); return gx < 0 || gy < 0 || gx >= TAM || gy >= TAM ? '.' : l[gy * TAM + gx]; };
  // p: poner en coordenadas de diseño; pe: lo mismo y su reflejo.
  const p = (x, y, letra, modo) => poner(celda(x), celda(y), letra, modo);
  const pe = (x, y, letra, modo) => { poner(celda(x), celda(y), letra, modo); poner(TAM - 1 - celda(x), celda(y), letra, modo); };
  return { l, poner, llenar, en, p, pe };
}

// Formas (en coordenadas continuas; el centro de la grilla es x = 24).
const enElipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const enRect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
function enPoligono(pts) {
  return (x, y) => {
    let dentro = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
    return dentro;
  };
}
// Un tubo que se adelgaza a lo largo de un camino (cuernos, antenas, trenzas).
function enTubo(camino, r0, r1) {
  const pasos = [];
  for (let k = 0; k < camino.length - 1; k += 1) {
    const [ax, ay] = camino[k];
    const [bx, by] = camino[k + 1];
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
    for (let s = 0; s <= n; s += 1) pasos.push([ax + ((bx - ax) * s) / n, ay + ((by - ay) * s) / n]);
  }
  return (x, y) => pasos.some(([px, py], k) => {
    const r = r0 + ((r1 - r0) * k) / Math.max(1, pasos.length - 1);
    return (x - px) ** 2 + (y - py) ** 2 <= r * r;
  });
}
const y_ = (...fs) => (x, y) => fs.every((f) => f(x, y));
const o_ = (...fs) => (x, y) => fs.some((f) => f(x, y));
const sin = (f, g) => (x, y) => f(x, y) && !g(x, y);
// La misma forma reflejada al otro lado de la cara.
const espejo = (f) => (x, y, gx, gy) => f(x, y, gx, gy) || f(DISENO - x, y, TAM - 1 - gx, gy);
// Un trazo de un píxel (Bresenham) entre dos puntos de diseño.
function trazo(lz, x0, y0, x1, y1, letra, modo, reflejo = false) {
  const g = (v) => Math.floor(v * ESC);
  const r = (v) => (reflejo ? TAM - 1 - v : v);
  let [x, y] = [r(g(x0)), g(y0)];
  const [xf, yf] = [r(g(x1)), g(y1)];
  const dx = Math.abs(xf - x);
  const dy = -Math.abs(yf - y);
  const sx = x < xf ? 1 : -1;
  const sy = y < yf ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    lz.p(x, y, letra, modo);
    if (x === xf && y === yf) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
const trazoEspejo = (lz, x0, y0, x1, y1, letra, modo) => {
  trazo(lz, x0, y0, x1, y1, letra, modo);
  trazo(lz, x0, y0, x1, y1, letra, modo, true);
};

// ── Cuerpo y cabeza ────────────────────────────────────────────────────────
const CABEZA = o_(enElipse(24, 20, 13.2, 12.8), enElipse(24, 25.5, 11.2, 10.2));
const OREJA_HUMANA = espejo(enElipse(11.6, 24, 2.4, 3.4));
const CUELLO = enRect(19.5, 32, 28.5, 39);
const TORSO = o_(enElipse(24, 58, 25, 18), enElipse(24, 50, 17, 10));

function cuerpo(lz) {
  lz.llenar(TORSO, 'T');
  // Pliegues del cuello de la ropa.
  lz.llenar(enPoligono([[18, 39], [30, 39], [24, 46]]), 'S');
  lz.llenar(y_(enPoligono([[17, 39.4], [31, 39.4], [24, 47.5]]), sin(() => true, enPoligono([[18, 39], [30, 39], [24, 46]]))), 't');
  lz.llenar(CUELLO, 'S');
  lz.llenar(y_(CUELLO, (x, y) => y < 35.5), 'N');
}
function cabeza(lz, orejasHumanas) {
  if (orejasHumanas) {
    lz.llenar(OREJA_HUMANA, 'S');
    lz.llenar(espejo(enElipse(12, 24.3, 1, 2)), 'N');
  }
  lz.llenar(CABEZA, 'S');
  // Mejilla y mandíbula del lado derecho, apenas en sombra (volumen).
  lz.llenar(y_(CABEZA, (x, y) => x > 32.6 && y > 18), 'N');
}

// ── Mirada (directo en la grilla de 32) ───────────────────────────────
// Ojo izquierdo en x 10–12 y derecho en 19–21, filas 15–16; párpado en 14.
const reflejar = (lz, x, y, letra, modo) => { lz.poner(x, y, letra, modo); lz.poner(TAM - 1 - x, y, letra, modo); };
function ojos(lz, grande = false) {
  if (grande) {
    for (const [x, y, letra] of [[9, 14, 'W'], [10, 14, 'E'], [11, 14, 'I'], [12, 14, 'E'], [9, 15, 'W'], [10, 15, 'E'], [11, 15, 'E'], [12, 15, 'E'],
      [10, 16, 'E'], [11, 16, 'E'], [12, 16, 'I'], [9, 13, 'K'], [10, 13, 'K'], [11, 13, 'K'], [12, 13, 'K']]) {
      lz.poner(x, y, letra);
      lz.poner(TAM - 1 - x, y, letra === 'W' ? 'W' : letra);
    }
    return;
  }
  for (const [x, y, letra] of [[10, 15, 'W'], [11, 15, 'I'], [12, 15, 'E'], [10, 16, 'W'], [11, 16, 'E'], [12, 16, 'E']]) lz.poner(x, y, letra);
  for (const [x, y, letra] of [[21, 15, 'W'], [20, 15, 'I'], [19, 15, 'E'], [21, 16, 'W'], [20, 16, 'E'], [19, 16, 'E']]) lz.poner(x, y, letra);
}
function cejas(lz) {
  for (const [x, y] of [[9, 12], [10, 11], [11, 11], [12, 11]]) reflejar(lz, x, y, 'B');
}
const MIRADAS = {
  normal(lz) { cejas(lz); ojos(lz); },
  grande(lz) { cejas(lz); ojos(lz, true); },
  cerrada(lz) {
    cejas(lz);
    for (const [x, y] of [[10, 16], [11, 15], [12, 15], [13, 16]]) reflejar(lz, x - (x > 12 ? 0 : 0), y, 'K');
  },
  ciclope(lz) {
    for (let x = 12; x <= 19; x += 1) lz.poner(x, x === 12 || x === 19 ? 12 : 11, 'B');
    lz.llenar(enElipse(24, 23.2, 5.4, 4), 'W');
    lz.llenar(enElipse(24, 23.4, 2.6, 2.8), 'E');
    lz.poner(15, 14, 'I');
    for (let x = 13; x <= 18; x += 1) lz.poner(x, 13, 'K');
  },
  tres(lz) {
    MIRADAS.normal(lz);
    lz.poner(15, 9, 'W'); lz.poner(16, 9, 'W');
    lz.poner(15, 10, 'I'); lz.poner(16, 10, 'E');
    lz.poner(15, 11, 'E'); lz.poner(16, 11, 'E');
  },
};
function nariz(lz) {
  lz.poner(15, 19, 'N'); lz.poner(16, 19, 'N');
}
function boca(lz) {
  for (let x = 14; x <= 17; x += 1) lz.poner(x, 21, 'M');
  lz.poner(13, 20, 'm'); lz.poner(18, 20, 'm');
}

// ── Pelo ─────────────────────────────────────────────────────────────────
// Cada peinado: «atras» (detrás de la cabeza) y «frente» (sobre la frente).
// El frente es una tapa redonda recortada por una línea de nacimiento.
const TAPA = enElipse(24, 17.5, 14.2, 12.6);
const tapa = (linea, extra = null) => (lz) => {
  lz.llenar((x, y) => TAPA(x, y) && y < linea(x), 'H');
  if (extra) extra(lz);
  // Brillo del pelo arriba a la izquierda.
  lz.llenar(y_(enElipse(18.5, 9.5, 5.5, 1.8), (x, y) => lz.en(x, y) === 'H'), 'L');
};
const flequillo = (base, alto, periodo = 4) => (x) => base + (Math.floor(x / periodo) % 2 ? alto : 0);
const LARGO_ATRAS = (lz, hasta = 44) => lz.llenar(o_(enElipse(24, 20, 15.5, 14.5), y_(enRect(8.5, 20, 39.5, hasta - 3), () => true), enElipse(24, hasta - 3, 15.5, 3)), 'H', 'detras');
const MECHONES = (lz, hasta = 42) => {
  lz.llenar(espejo(enPoligono([[10, 18], [15.5, 18], [14.5, 30], [13, hasta], [9, hasta]])), 'H');
  lz.llenar(espejo(enPoligono([[13.5, 24], [14.5, 24], [13.6, hasta - 2]])), 'h');
};
const RASTROJO = (lz, linea, ancho = 0) => lz.llenar((x, y) => TAPA(x, y) && y < linea(x) && (ancho === 0 || Math.abs(x - 24) > ancho), 'h');
const PEINADOS = [
  { nombre: 'Corto', frente: tapa((x) => (x < 13 || x > 35 ? 22 : flequillo(14, 1.5)(x))) },
  {
    nombre: 'Largo',
    atras: (lz) => LARGO_ATRAS(lz),
    frente: (lz) => { tapa((x) => (Math.abs(x - 24) < 1 ? 11 : 13.5 + Math.abs(x - 24) * 0.12))(lz); MECHONES(lz); },
  },
  {
    nombre: 'Carré con flequillo',
    atras: (lz) => lz.llenar(o_(enElipse(24, 20, 15.5, 14.5), enRect(9, 20, 39, 33)), 'H', 'detras'),
    frente: (lz) => {
      tapa((x) => (x < 15 || x > 33 ? 35 : 18.5))(lz);
      lz.llenar(espejo(enRect(9, 18, 15, 34)), 'H');
      for (let x = 15; x <= 32; x += 3) lz.p(x, 18, 'h');
    },
  },
  {
    nombre: 'Rapado',
    frente: (lz) => {
      const linea = (x) => (x < 13 || x > 35 ? 20 : 12.5);
      lz.llenar((x, y) => TAPA(x, y) && y < linea(x), 'h');
      lz.llenar(enElipse(18.5, 8.5, 4, 1.4), 'H');
    },
  },
  {
    nombre: 'Moño',
    frente: (lz) => {
      tapa((x) => 13 + Math.abs(x - 24) * 0.15 + (x < 12.5 || x > 35.5 ? 8 : 0))(lz);
      lz.llenar(enElipse(24, 3.8, 5.2, 3.8), 'H');
      lz.llenar(enElipse(22.5, 2.6, 2.2, 1.2), 'L');
      lz.llenar(enRect(20, 6.5, 28, 7.5), 'h');
    },
  },
  {
    nombre: 'Cresta',
    frente: (lz) => {
      RASTROJO(lz, (x) => (x < 13 || x > 35 ? 20 : 12.5), 4.5);
      lz.llenar(enPoligono([[19.5, 14], [20, 2], [22, 6], [24, 0], [26, 6], [28, 2], [28.5, 14]]), 'H');
      lz.llenar(enPoligono([[21, 12], [21.5, 5], [23, 8]]), 'L');
    },
  },
  {
    nombre: 'Trenzas',
    frente: (lz) => {
      tapa((x) => (Math.abs(x - 24) < 1 ? 10 : 14 + Math.abs(x - 24) * 0.1 + (x < 12.5 || x > 35.5 ? 6 : 0)))(lz);
      for (let k = 0; k < 6; k += 1) {
        const y = 24 + k * 3.6;
        lz.llenar(espejo(enElipse(10.5, y, 2.6, 2)), 'H');
        lz.llenar(espejo(enElipse(10, y - 0.6, 1, 0.6)), 'L');
      }
      lz.llenar(espejo(enRect(9, 44, 12, 45.5)), 'V');
    },
  },
  {
    nombre: 'Puntas',
    frente: (lz) => {
      tapa((x) => (x < 13 || x > 35 ? 22 : 15 + (Math.floor(x / 3) % 3 === 0 ? 3 : 0)))(lz);
      lz.llenar(enPoligono([[11, 12], [8, 3], [15, 7], [16, 0], [21, 5], [24, -1], [27, 5], [32, 0], [33, 7], [40, 3], [37, 12]]), 'H');
      lz.llenar(enPoligono([[16, 8], [16, 2], [19, 6]]), 'L');
    },
  },
  {
    nombre: 'Coleta',
    atras: (lz) => {
      lz.llenar(enTubo([[34, 10], [41, 15], [43, 25], [42, 34], [39, 40]], 4.2, 1.6), 'H', 'detras');
      lz.llenar(enElipse(35.5, 9.5, 2.4, 2), 'V', 'detras');
    },
    frente: tapa((x) => (x < 13 || x > 35.5 ? 21 : 13.5 + (x > 24 ? (x - 24) * 0.2 : 0))),
  },
  {
    nombre: 'Afro',
    atras: (lz) => {
      lz.llenar(enElipse(24, 17, 20.5, 16.5), 'H', 'detras');
    },
    frente: (lz) => {
      tapa((x) => (x < 12.5 || x > 35.5 ? 30 : 13.8 + ((x - 24) / 10) ** 2 * 2))(lz);
      lz.llenar((x, y, gx, gy) => enElipse(24, 17, 20.5, 16.5)(x, y) && lz.en(x, y) === 'H' && (gx * 7 + gy * 3) % 11 === 0, 'h');
    },
  },
  {
    nombre: 'Flequillo de lado',
    frente: tapa((x) => (x < 12.5 ? 22 : x > 35.5 ? 22 : 21 - (x - 12) * 0.36)),
  },
  {
    nombre: 'Asimétrico',
    atras: (lz) => lz.llenar(o_(enElipse(18, 20, 10, 14), enRect(9, 20, 18, 35)), 'H', 'detras'),
    frente: (lz) => {
      tapa((x) => (x < 12.5 ? 36 : x > 35.5 ? 17 : 23 - (x - 12) * 0.4))(lz);
      lz.llenar(enPoligono([[9, 18], [16, 18], [15, 30], [12, 36], [9, 36]]), 'H');
      lz.llenar(enPoligono([[13, 24], [14, 24], [12.6, 34]]), 'h');
    },
  },
  { nombre: 'Sin pelo', frente: (lz) => lz.llenar(y_(enElipse(19, 10.5, 4, 1.6), (x, y) => lz.en(x, y) === 'S'), 'J') },
  {
    nombre: 'Gorra',
    frente: (lz) => {
      lz.llenar(espejo(enRect(11, 15, 13.5, 21)), 'H');
      lz.llenar(y_(enElipse(24, 15.5, 14.5, 12), (x, y) => y < 16.5), 'C');
      lz.llenar(y_(enElipse(19, 8, 5, 2.2), (x, y) => y < 16), 'k');
      lz.llenar(enRect(23.5, 3, 24.5, 4), 'c');
      lz.llenar(enElipse(24, 17, 16, 2.3), 'c');
    },
  },
  {
    nombre: 'Gorra con pelo largo',
    atras: (lz) => LARGO_ATRAS(lz),
    frente: (lz) => { MECHONES(lz); PEINADOS[13].frente(lz); },
  },
];
export const NOMBRES_PEINADOS = PEINADOS.map((p) => p.nombre);

// ── Orejas ───────────────────────────────────────────────────────────────
const OREJAS = {
  humanas: null,
  elficas: (lz) => {
    lz.llenar(espejo(enPoligono([[13, 20], [3.5, 12.5], [7, 20], [11, 28.5], [13.5, 27]])), 'S');
    lz.llenar(espejo(enPoligono([[12, 21], [6.5, 15.5], [9.5, 21.5], [11.5, 26]])), 'N');
  },
  felinas: (lz) => {
    lz.llenar(espejo(enPoligono([[11.5, 13], [11, 0.5], [21, 7.5]])), 'H');
    lz.llenar(espejo(enPoligono([[13, 11], [12.6, 4], [18, 8]])), 'N');
  },
  redondas: (lz) => {
    lz.llenar(espejo(enElipse(12.5, 8, 5, 5)), 'H');
    lz.llenar(espejo(enElipse(12.8, 8.3, 2.6, 2.6)), 'N');
  },
  conejo: (lz) => {
    lz.llenar(espejo(enElipse(18, 1, 3.6, 10)), 'H');
    lz.llenar(espejo(enElipse(18, 2, 1.6, 7.5)), 'N');
  },
  silvestres: (lz) => {
    lz.llenar(espejo(enPoligono([[13, 21], [3, 19.5], [0.5, 22.5], [5, 25.5], [13, 26]])), 'S');
    lz.llenar(espejo(enPoligono([[12, 22], [5, 21], [4, 22.8], [7, 24], [12, 24.5]])), 'N');
  },
};

// ── Marcas (sobre la piel) ───────────────────────────────────────────────
const MARCAS = {
  ninguna: null,
  pecas: (lz) => {
    for (const [x, y] of [[14, 28], [16, 27], [17, 29], [15, 30], [19, 28]]) { lz.pe(x, y, 'j', 'piel'); }
  },
  destellos: (lz) => {
    for (const cx of [14, 33]) {
      lz.p(cx, 27, 'Y'); lz.p(cx - 1, 28, 'Z'); lz.p(cx, 28, 'Y'); lz.p(cx + 1, 28, 'Z'); lz.p(cx, 29, 'Y');
      lz.p(cx, 26, 'Z'); lz.p(cx, 30, 'Z');
    }
  },
  bigotes: (lz) => {
    for (const [x, y] of [[6, 18], [7, 18], [8, 19], [9, 19], [6, 21], [7, 20], [8, 20], [9, 20]]) reflejar(lz, x, y, 'x');
    lz.poner(15, 19, 'V'); lz.poner(16, 19, 'V');
  },
  nariz: (lz) => {
    lz.llenar(enElipse(24, 28, 2.8, 2.5), 'V');
    lz.p(23, 27, 'O');
  },
  cicatriz: (lz) => {
    trazo(lz, 30, 26, 34, 33, 'j', 'piel');
    for (const [x, y] of [[30, 28], [32, 30], [33, 32]]) { lz.p(x - 1, y, 'j', 'piel'); lz.p(x + 1, y - 1, 'j', 'piel'); }
  },
  escamas: (lz) => {
    lz.llenar((x, y, gx, gy) => {
      const fx = gx;
      const fy = gy;
      const zona = enElipse(15.5, 29, 4.8, 3.6)(x, y) || enElipse(32.5, 29, 4.8, 3.6)(x, y) || enElipse(24, 13.5, 6, 2.6)(x, y);
      return zona && fy % 2 === 0 && (fx + (fy % 4 === 0 ? 0 : 2)) % 4 !== 1;
    }, 'j', 'piel');
  },
  colmillos: (lz) => {
    for (const x of [21, 26]) { lz.p(x, 32, 'D'); lz.p(x, 33, 'D'); lz.p(x, 34, 'f'); }
  },
  defensas: (lz) => {
    for (const x of [19, 28]) for (let y = 28; y <= 31; y += 1) lz.p(x + (y < 29 ? (x < 24 ? -1 : 1) : 0), y, y === 28 ? 'f' : 'D');
  },
  hocico: (lz) => {
    lz.llenar(enElipse(24, 30, 7.5, 5), 'J');
    lz.llenar(espejo(enElipse(21, 29, 1.2, 1)), 'j');
    for (let x = 21; x <= 26; x += 1) lz.p(x, 33, 'M');
    lz.llenar(y_(enElipse(24, 30, 7.5, 5), (x, y) => y > 34.3), 'j');
  },
  manchas: (lz) => {
    lz.llenar(espejo(enElipse(17.6, 23.5, 4.8, 4.2)), 'A', 'piel');
    lz.llenar(espejo(enElipse(17.6, 23.5, 4.8, 4.2)), 'A', 'lleno');
    MIRADAS.normal.ojosSolos?.(lz);
  },
  calavera: (lz) => {
    lz.llenar(espejo(enElipse(17.4, 23.4, 3.8, 3.4)), 'A');
    for (const [x, y] of [[9, 12], [11, 11], [13, 12]]) reflejar(lz, x, y, 'V');
    lz.p(18, 22, 'D'); lz.p(30, 22, 'D');
    lz.llenar(enPoligono([[22.5, 27], [25.5, 27], [24, 29.6]]), 'A');
    for (let x = 12; x <= 19; x += 1) lz.poner(x, 21, 'A');
    for (const x of [13, 15, 16, 18]) lz.poner(x, 22, 'A');
  },
  circuitos: (lz) => {
    const linea = (pts) => { for (let k = 0; k < pts.length - 1; k += 1) trazo(lz, ...pts[k], ...pts[k + 1], 'x', 'piel'); };
    linea([[13, 27], [16, 27], [16, 31], [19, 31]]);
    linea([[34, 27], [31, 27], [31, 31], [29, 31]]);
    for (const [x, y] of [[19, 31], [29, 31], [16, 27], [31, 27]]) lz.p(x, y, 'R');
    lz.llenar(enElipse(24, 14, 1.6, 1.6), 'R');
  },
  rejilla: (lz) => {
    lz.llenar(enRect(18, 29, 30, 35), 'A');
    for (let y = 30; y <= 34; y += 2) for (let x = 19; x <= 29; x += 1) lz.p(x, y, 'x');
    for (const x of [13, 34]) { lz.llenar(enElipse(x + 0.5, 26.5, 1.3, 1.3), 'x'); lz.p(x, 26, 'X'); }
    for (let x = 21; x <= 26; x += 1) lz.p(x, 31, '.', 'lleno');
    for (let x = 18; x <= 30; x += 1) lz.p(x, 31, 'A');
  },
  ciborg: (lz) => {
    const placa = (x, y) => CABEZA(x, y) && x > 24.5 && y > 14;
    lz.llenar(placa, 'G');
    lz.llenar(y_(placa, (x, y) => x > 33.5), 'x');
    trazo(lz, 24, 14, 24, 35, 'x');
    lz.llenar(enElipse(30.5, 23.5, 3.2, 2.6), 'A');
    lz.llenar(enElipse(30.5, 23.5, 1.8, 1.4), 'V');
    lz.p(30, 23, 'Z');
    for (const [x, y] of [[27, 17], [33, 17], [27, 30], [32, 32]]) lz.p(x, y, 'X');
  },
};

// ── Tocado ───────────────────────────────────────────────────────────────
const TOCADOS = {
  ninguno: null,
  flor: (lz) => {
    for (const [dx, dy] of [[0, -2.2], [2.1, -0.7], [1.3, 1.8], [-1.3, 1.8], [-2.1, -0.7]]) lz.llenar(enElipse(35 + dx, 12 + dy, 1.7, 1.7), 'V');
    lz.llenar(enElipse(35, 12, 1.2, 1.2), 'Y');
  },
  gorro: (lz) => {
    lz.llenar(y_(enElipse(24, 14.5, 15, 12.5), (x, y) => y < 17.5), 'C');
    lz.llenar(y_(enElipse(19, 7.5, 5, 2), (x, y) => y < 17), 'k');
    lz.llenar(enRect(9, 14.5, 39, 19.5), 'C');
    lz.llenar((x, y, gx, gy) => enRect(9, 14.5, 39, 19.5)(x, y) && gx % 2 === 0, 'c');
    lz.llenar(enElipse(24, 2.6, 3.6, 3), 'k');
  },
  pañuelo: (lz) => {
    lz.llenar(y_(TAPA, (x, y) => y < 18), 'V');
    lz.llenar((x, y, gx, gy) => TAPA(x, y) && y < 18 && (gx * 3 + gy * 5) % 9 === 0, 'F');
    lz.llenar(enRect(10, 16.5, 38, 18), 'd');
    lz.llenar(enPoligono([[37, 15], [44, 19], [41, 24]]), 'V');
    lz.llenar(enPoligono([[38, 17], [43, 26], [39, 27]]), 'd');
  },
  copa: (lz) => {
    lz.llenar(enRect(15, -1, 33, 12), 'C');
    lz.llenar(enRect(16.5, 0, 18.5, 11), 'k');
    lz.llenar(enRect(15, 9, 33, 11.5), 'V');
    lz.llenar(enElipse(24, 13, 15.5, 2.4), 'c');
  },
  mago: (lz) => {
    lz.llenar(enPoligono([[11, 14], [21, 4], [27, -2], [33, -1], [29, 3], [37, 14]]), 'C');
    lz.llenar(enPoligono([[15, 13], [22, 5], [21, 13]]), 'k');
    lz.llenar(enElipse(24, 14.5, 18, 2.6), 'c');
    for (const [x, y] of [[26, 7], [30, 11], [19, 10]]) { lz.p(x, y, 'Z'); lz.p(x - 1, y, 'Y'); lz.p(x + 1, y, 'Y'); lz.p(x, y - 1, 'Y'); lz.p(x, y + 1, 'Y'); }
  },
  corona: (lz) => {
    lz.llenar(enPoligono([[14, 12], [14, 3], [18, 7], [21, 1], [24, 6], [27, 1], [30, 7], [34, 3], [34, 12]]), 'Y');
    lz.llenar(enRect(14, 10, 34, 12.5), 'y');
    lz.llenar(enPoligono([[15.5, 10], [15.5, 6], [17.5, 8]]), 'Z');
    for (const x of [19, 24, 29]) lz.llenar(enElipse(x + 0.5, 8.5, 1.3, 1.3), 'V');
  },
  aureola: (lz) => {
    lz.llenar(sin(enElipse(24, 3, 11, 2.6), enElipse(24, 3, 8, 1.2)), 'Y');
    lz.llenar(sin(enElipse(24, 2.5, 11, 2.3), o_(enElipse(24, 3, 9, 1.8), (x) => x > 24)), 'Z');
  },
  casco: (lz) => {
    lz.llenar(enTubo([[13, 12], [7, 10], [4, 5], [4, 0]], 2.6, 0.8), 'Q');
    lz.llenar(enTubo([[35, 12], [41, 10], [44, 5], [44, 0]], 2.6, 0.8), 'Q');
    lz.llenar(y_(enElipse(24, 15, 15, 12), (x, y) => y < 16.5), 'G');
    lz.llenar(y_(enElipse(19, 7.5, 5, 2), (x, y) => y < 16), 'X');
    lz.llenar(enRect(9, 14.5, 39, 18), 'x');
    for (let x = 12; x <= 36; x += 4) lz.p(x, 16, 'Y');
    lz.llenar(enRect(23, 4, 25, 18), 'x');
  },
  cuernos: (lz) => {
    lz.llenar(espejo(enTubo([[14, 12], [8, 10], [4, 6], [4, 1]], 2.8, 0.7)), 'Q');
    lz.llenar(espejo(enTubo([[13, 13.5], [8, 11.5]], 1.1, 0.8)), 'q');
  },
  cuernecillos: (lz) => {
    lz.llenar(espejo(enTubo([[18, 9], [16, 4], [17, 1]], 2, 0.6)), 'Q');
  },
  antena: (lz) => {
    lz.llenar(enRect(23, 2, 25, 8), 'x');
    lz.llenar(enElipse(24, 2.5, 2.3, 2.3), 'R');
    lz.p(23, 1, 'D');
  },
  antenas: (lz) => {
    lz.llenar(espejo(enTubo([[19, 9], [15, 3]], 0.9, 0.9)), 'x');
    lz.llenar(espejo(enElipse(14.5, 2.5, 2.4, 2.4)), 'R');
  },
};

// ── Accesorios ───────────────────────────────────────────────────────────
const marco = (lz, x0, y0, x1, y1, letra) => {
  for (let x = x0 + 1; x < x1; x += 1) { lz.poner(x, y0, letra); lz.poner(x, y1, letra); }
  for (let y = y0 + 1; y < y1; y += 1) { lz.poner(x0, y, letra); lz.poner(x1, y, letra); }
};
const ACCESORIOS = {
  ninguno: null,
  lentes: (lz) => {
    marco(lz, 8, 13, 14, 18, 'A'); marco(lz, 17, 13, 23, 18, 'A');
    lz.poner(15, 14, 'A'); lz.poner(16, 14, 'A');
    reflejar(lz, 7, 14, 'A');
    lz.poner(9, 14, 'D'); lz.poner(18, 14, 'D');
  },
  sol: (lz) => {
    for (let y = 13; y <= 17; y += 1) for (let x = 8; x <= 14; x += 1) if (!((y === 17) && (x === 8 || x === 14))) reflejar(lz, x, y, 'A');
    lz.poner(15, 14, 'A'); lz.poner(16, 14, 'A');
    reflejar(lz, 7, 14, 'A');
    for (const [x, y] of [[9, 16], [10, 15], [11, 14]]) { lz.poner(x, y, 'G'); lz.poner(x + 9, y, 'G'); }
  },
  barba: (lz) => {
    lz.llenar(sin(y_(o_(CABEZA, enElipse(24, 30, 13, 10)), (x, y) => y > 26.5 && x > 11.5 && x < 36.5),
      o_(enElipse(24, 31.3, 4.2, 1.6), (x, y) => y < 29 && Math.abs(x - 24) < 9)), 'H');
    lz.llenar(enRect(18.5, 28.6, 29.5, 29.8), 'H');
    lz.llenar(enRect(21, 30.4, 27, 31.6), 'M');
    lz.llenar((x, y, gx, gy) => lz.en(x, y) === 'H' && y > 30 && (gx * 5 + gy * 3) % 11 === 0, 'h');
  },
  audifonos: (lz) => {
    lz.llenar(sin(y_(enElipse(24, 19, 15.5, 15.5), (x, y) => y < 21), enElipse(24, 19, 13.6, 13.6)), 'A');
    lz.llenar(espejo(enRect(6.5, 19, 12.5, 29)), 'A');
    lz.llenar(espejo(enRect(7.5, 20, 11.5, 28)), 'C');
    lz.llenar(espejo(enRect(8, 20.5, 9, 24)), 'k');
  },
  aretes: (lz) => {
    for (const x of [11, 36]) { lz.p(x, 28, 'Y'); lz.llenar(enElipse(x + 0.5, 31, 1.4, 1.6), 'Y'); lz.p(x, 30, 'Z'); }
  },
  collar: (lz) => {
    lz.llenar(y_(sin(enElipse(24, 38, 8.5, 6.5), enElipse(24, 38, 7.4, 5.4)), (x, y) => y > 39), 'Y');
    lz.llenar(enElipse(24, 45.3, 1.6, 1.8), 'V');
    lz.p(23, 44, 'Z');
  },
  // La vincha no se pinta encima de una gorra.
  vincha: (lz) => {
    const libre = (x, y) => !'Cck'.includes(lz.en(x, y));
    lz.llenar(y_(o_(TAPA, CABEZA), enRect(0, 12.5, 48, 15.5), libre), 'V');
    lz.llenar(y_(o_(TAPA, CABEZA), enRect(0, 14.6, 48, 15.5), (x, y) => lz.en(x, y) === 'V'), 'd');
  },
  parche: (lz) => {
    trazo(lz, 27, 20, 12, 13, 'A');
    trazo(lz, 33, 22, 37, 20, 'A');
    lz.llenar(enElipse(30.5, 23.8, 3.6, 3.2), 'A');
    lz.p(29, 22, 'G');
  },
  antifaz: (lz) => {
    const banda = o_(enElipse(17.5, 23.2, 6.5, 4.4), enElipse(30.5, 23.2, 6.5, 4.4), enRect(17, 20, 31, 24));
    const huecos = o_(enRect(15, 21.5, 20, 25), enRect(28, 21.5, 33, 25));
    lz.llenar(sin(banda, huecos), 'C');
    lz.llenar(sin(y_(banda, (x, y) => y < 21.2), huecos), 'k');
    lz.llenar(huecos, 'D');
    ojos(lz);
    for (let x = 9; x <= 22; x += 1) lz.poner(x, 14, 'C');
  },
  monoculo: (lz) => {
    lz.llenar(sin(enElipse(30.5, 23.5, 4.4, 4.2), enElipse(30.5, 23.5, 3.3, 3.1)), 'Y');
    lz.p(28, 21, 'Z');
    trazo(lz, 34, 26, 37, 34, 'Y');
    trazo(lz, 37, 34, 36, 40, 'Y');
  },
  mascara: (lz) => {
    lz.llenar(y_(o_(CABEZA, enRect(13, 27, 35, 36)), (x, y) => y > 26.5 && x > 11 && x < 37), 'C');
    trazo(lz, 15, 29, 33, 29, 'c');
    trazo(lz, 17, 32, 31, 32, 'c');
    lz.llenar(enRect(13, 26, 35, 27), 'k');
  },
  visor: (lz) => {
    lz.llenar(o_(enRect(11, 20, 37, 27), espejo(enElipse(11.5, 23.5, 2, 3.5))), 'A');
    lz.llenar(enRect(13, 22, 35, 25), 'R');
    lz.llenar(enRect(14, 22, 26, 22.9), 'D');
  },
};

// ── Espalda ──────────────────────────────────────────────────────────────
const ESPALDA = {
  ninguna: null,
  capa: (lz) => {
    lz.llenar(enPoligono([[9, 37], [39, 37], [46, 48], [2, 48]]), 'V', 'detras');
    lz.llenar(espejo(enPoligono([[9, 37], [11.5, 38], [5, 48], [2, 48]])), 'd', 'detras');
  },
  libelula: (lz) => {
    const arriba = espejo((x, y) => enElipse(0, 0, 7.5, 11)((x - 9) * 0.8 + (y - 15) * 0.6, -(x - 9) * 0.6 + (y - 15) * 0.8));
    const abajo = espejo((x, y) => enElipse(0, 0, 5, 7.5)((x - 9) * 0.8 - (y - 32) * 0.6, (x - 9) * 0.6 + (y - 32) * 0.8));
    lz.llenar(o_(arriba, abajo), 'p', 'detras');
    lz.llenar(o_((x, y) => arriba(x - 0.9, y) && arriba(x + 0.9, y) && arriba(x, y - 0.9) && arriba(x, y + 0.9),
      (x, y) => abajo(x - 0.9, y) && abajo(x + 0.9, y) && abajo(x, y - 0.9) && abajo(x, y + 0.9)), 'P', 'lleno');
    trazoEspejo(lz, 14, 22, 5, 9, 'O', 'lleno');
    trazoEspejo(lz, 14, 27, 7, 35, 'O', 'lleno');
  },
  plumaje: (lz) => {
    const ala = espejo(o_(enElipse(8, 20, 6, 10), enElipse(6, 31, 3.6, 5.5)));
    lz.llenar(ala, 'f', 'detras');
    lz.llenar((x, y) => ala(x, y) && ala(x - 1, y) && ala(x + 1, y) && ala(x, y - 1), 'F', 'lleno');
    for (const y of [16, 21, 26, 31]) trazoEspejo(lz, 2, y, 8, y - 4, 'f', 'lleno');
  },
  nocturnas: (lz) => {
    const ala = espejo(enPoligono([[14, 27], [12, 14], [6, 3], [3, 12], [0, 15], [3, 22], [1, 27], [6, 28], [7, 33], [11, 30]]));
    lz.llenar(ala, 'u', 'detras');
    trazoEspejo(lz, 12, 15, 6, 3, 'U', 'lleno');
    trazoEspejo(lz, 11, 18, 1, 15, 'U', 'lleno');
    trazoEspejo(lz, 11, 22, 2, 26, 'U', 'lleno');
    trazoEspejo(lz, 12, 25, 7, 32, 'U', 'lleno');
  },
};

export const PIEZAS = { MIRADAS, OREJAS, MARCAS, TOCADOS, ACCESORIOS, ESPALDA };

// Las letras del personaje, de atrás hacia adelante.
export function dibujar(r) {
  const lz = lienzo();
  const peinado = PEINADOS[r.peinado - 1];
  ESPALDA[r.espalda]?.(lz);
  peinado.atras?.(lz);
  cuerpo(lz);
  cabeza(lz, r.orejas === 'humanas');
  // Las orejas que salen a los costados van detrás del pelo; las de arriba,
  // encima.
  const orejasAtras = r.orejas === 'elficas' || r.orejas === 'silvestres';
  if (orejasAtras) OREJAS[r.orejas](lz);
  MIRADAS[r.mirada](lz);
  nariz(lz);
  boca(lz);
  MARCAS[r.marcas]?.(lz);
  // El cíclope y los manchones conservan el ojo visible encima de la mancha.
  if (r.marcas === 'manchas') MIRADAS[r.mirada](lz);
  peinado.frente(lz);
  // Los bigotes salen por encima del pelo que cae a los costados.
  if (r.marcas === 'bigotes') MARCAS.bigotes(lz);
  if (orejasAtras) OREJAS[r.orejas](lz);
  if (!orejasAtras && r.orejas !== 'humanas') OREJAS[r.orejas](lz);
  TOCADOS[r.tocado]?.(lz);
  ACCESORIOS[r.accesorio]?.(lz);
  return lz.l;
}
