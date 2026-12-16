// Avatares de píxeles: cada persona arma el suyo eligiendo peinado (15
// estilos, sin dividir por género), accesorio y colores de pelo, piel, ojos y
// ropa. Sin dibujar: pedido del dueño, 16 dic, para que sea simple y elegante.
// El personaje es de 24×24 (16 dic: «más definición») con una paleta fija y
// dos tonos más de cada color. Se guarda como texto de 576 caracteres, uno por
// celda (fila por fila) del ALFABETO: «0» es transparente, «1»…«f» los colores
// de PALETA, «g»…«v» los mismos en sombra (contorno y volumen) y «w»…«L» los
// mismos con luz (brillo del pelo y de los ojos).
export const TAM_AVATAR = 24;
export const CELDAS_AVATAR = TAM_AVATAR * TAM_AVATAR;

export const PALETA = [
  null, // 0 transparente
  '#232a33', // 1 negro
  '#5a3a28', // 2 castaño
  '#f6d7bd', // 3 piel 1
  '#e7b48c', // 4 piel 2
  '#c68a5e', // 5 piel 3
  '#8e5a3a', // 6 piel 4
  '#4e3223', // 7 piel 5
  '#d9b25f', // 8 rubio
  '#b4573a', // 9 cobrizo
  '#a7adb4', // a gris
  '#4f86b8', // b azul
  '#4f9a7a', // c verde
  '#c9634f', // d terracota (boca)
  '#7a62a8', // e morado
  '#e8e4dc', // f crema
];
const oscurecer = (hex, f = 0.74) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('')}`;
const aclarar = (hex, f = 0.3) => `#${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (255 - v) * f).toString(16).padStart(2, '0'); }).join('')}`;
export const ALFABETO = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKL';
// Los 48 tonos: los 16 de la paleta, su sombra y su luz.
export const PALETA_COMPLETA = [...PALETA, ...PALETA.map((c) => (c ? oscurecer(c) : null)), ...PALETA.map((c) => (c ? aclarar(c) : null))];
const indice = (valor) => ALFABETO.indexOf(valor);
const sombraDe = (valor) => ALFABETO[16 + (indice(valor) % 16)];
const luzDe = (valor) => ALFABETO[32 + (indice(valor) % 16)];

const FORMATO = new RegExp(`^[${ALFABETO}]{${CELDAS_AVATAR}}$`);
export const avatarValido = (px) => typeof px === 'string' && FORMATO.test(px) && [...px].some((c) => PALETA_COMPLETA[indice(c)]);
export const avatarVacio = () => '0'.repeat(CELDAS_AVATAR);

// Las celdas con color, para dibujarlas: [{ x, y, color }].
export function celdasDeAvatar(px) {
  if (!avatarValido(px)) return [];
  const celdas = [];
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    const c = indice(px[i]);
    if (PALETA_COMPLETA[c]) celdas.push({ x: i % TAM_AVATAR, y: Math.floor(i / TAM_AVATAR), color: PALETA_COMPLETA[c] });
  }
  return celdas;
}
// Las mismas celdas juntas en tramos horizontales del mismo color (menos
// rectángulos que dibujar): [{ x, y, ancho, color }].
export function tramosDeAvatar(px) {
  const tramos = [];
  for (const c of celdasDeAvatar(px)) {
    const previo = tramos[tramos.length - 1];
    if (previo && previo.y === c.y && previo.x + previo.ancho === c.x && previo.color === c.color) previo.ancho += 1;
    else tramos.push({ x: c.x, y: c.y, ancho: 1, color: c.color });
  }
  return tramos;
}

// Los rasgos que se eligen y sus opciones (valor de color = índice de PALETA
// en hex). El personaje se arma por capas: la cara, el peinado y el
// accesorio. Letras: S piel, N piel en sombra, W blanco del ojo, E ojo,
// B ceja, M boca, T ropa, H pelo, h pelo en sombra, C gorra (color de la
// ropa), c gorra en sombra, A negro, G gris, Y dorado, V terracota, L brillo del pelo, I brillo del ojo (W, el blanco, solo se ve en los
// tonos de piel oscuros), m comisura, t pliegue de
// la ropa, k brillo de la gorra, Z brillo dorado; «.» deja
// lo de abajo. Al final, cada celda que toca el vacío pasa a su sombra
// (contorno) y la frente bajo el pelo también (volumen).
const _ = '........................';
const capa = (filas, desde = 0) => {
  const todas = [...Array(desde).fill(_), ...filas];
  return [...todas, ...Array(TAM_AVATAR - todas.length).fill(_)];
};
const CARA = capa([
  '........SSSSSSSS........',
  '......SSSSSSSSSSSS......',
  '.....SSSSSSSSSSSSSS.....',
  '.....SSSSSSSSSSSSSS.....',
  '.....SSSSSSSSSSSSSS.....',
  '.....SSSSSSSSSSSSSS.....',
  '.....SSBBBSSSSBBBSS.....',
  '....SSSSEISSSSEISSSS....',
  '....SSSWEESSSSEEWSSS....',
  '....SSSSSSSSSSSSSSSS....',
  '.....SSSSSSSNSSSSSS.....',
  '.....SSSSSSSSSSSSSS.....',
  '.....SSSSSmMMmSSSSS.....',
  '......SSSSSSSSSSSS......',
  '.......SSSSSSSSSS.......',
  '.........NNNNNN.........',
  '......TTTSSSSSSTTT......',
  '...TTTTTTtSSSStTTTTTT...',
  '..TTTTTTTTTttTTTTTTTTT..',
  '.TTTTTTTTTTTTTTTTTTTTTT.',
], 4);
// Lo de arriba de la cabeza que comparten varios peinados.
const COPA = ['.........HHHHHH.........', '......HHHLLLLHHHHH......', '.....HHHLLHHHHHHHHH.....', '....HHHHHHHHHHHHHHHH....', '....HHHHHHHHHHHHHHHH....'];
const LARGO_LADOS = [
  '...HHHH..........HHHH...', '...HHH............HHH...', '...HHH............HHH...', '...HHH............HHH...',
  '...HHH............HHH...', '...HHH............HHH...', '...HHH............HHH...', '...HHH............HHH...',
  '...HHHH..........HHHH...', '...HHHHH........HHHHH...', '..HHHHHH........HHHHHH..', '..HHHHH..........HHHHH..',
  '..HHHH............HHHH..',
];
const GORRA = ['...........CC...........', '........CCCCCCCC........', '......CCCkkkkCCCCC......', '.....CCCkkCCCCCCCCC.....',
  '....CCCCCCCCCCCCCCCC....', '....CCCCCCCCCCCCCCCC....', '...cccccccccccccccccc...'];
// Una sola lista de peinados para todas las personas (pedido del dueño, 16
// dic: sin dividir por género).
const PEINADOS = [
  ['Corto', capa([...COPA, '....HHHH........HHHH....', '....HHH..........HHH....', '....HH............HH....', '....H..............H....'], 2)],
  ['Largo', capa([...COPA, '...HHHHH........HHHHH...', ...LARGO_LADOS], 2)],
  ['Carré con flequillo', capa([...COPA, '....HHHHHHHHHHHHHHHH....', '....HHHHHHHHHHHHHHHH....', '....HHH..........HHH....', '....HHH..........HHH....', '....HHH..........HHH....', '....HHH..........HHH....', '....HHH..........HHH....',
    '....HHH..........HHH....', '....HHHH........HHHH....', '....HHHHH......HHHHH....'], 2)],
  ['Rapado', capa(['........hHhHhHhH........', '......hHhHhHhHhHhH......', '.....hHhHhHhHhHhHhH.....', '.....hh..........hh.....',
    '.....h............h.....'], 3)],
  ['Moño', capa(['..........HHHH..........', '.........HLLHHH.........', '.........HHHHHH.........', '..........hhhh..........',
    '.......HHHLLLLHHH.......', '.....HHHHHHHHHHHHHH.....', '....HHHHHHHHHHHHHHHH....', '....HHHH........HHHH....',
    '....HHH..........HHH....', '....HH............HH....', '....H..............H....'])],
  ['Cresta', capa(['...........HH...........', '..........HLHH..........', '..........HLHH..........', '..........HHHH..........',
    '..........HHhH..........', '.........HHHHHH.........', '.....hh..HHHHHH..hh.....', '.....h............h.....'])],
  ['Trenzas', capa([...COPA, '....HHHH........HHHH....', '...HHHH..........HHHH...', '...HHH............HHH...',
    '...HH..............HH...', '..HH................HH..', '..hh................hh..', '..HH................HH..',
    '..hh................hh..', '..HH................HH..', '..hh................hh..', '..HH................HH..',
    '..hh................hh..', '..HH................HH..', '..VV................VV..', '...H................H...'], 2)],
  ['Puntas', capa(['......H...H..H...H......', '......HH..HHHH..HH......', '.....HHHLLLHHHHHHHH.....', '....HHHLLHHHHHHHHHHH....',
    '....HHHHHHHHHHHHHHHH....', '....HHHHHHHHHHHHHHHH....', '....HHHH.HHHHH..HHHH....', '....HHH..........HHH....',
    '....HH............HH....'])],
  ['Coleta', capa(['.........HHHHHH.........', '......HHHLLLLHHHHH......', '.....HHHLLHHHHHHHHHVV...', '....HHHHHHHHHHHHHHHHHH..',
    '....HHHHHHHHHHHHHHHHHHH.', '....HHH.......HHHHH.HHH.', '....HH...........H..HHH.', '....H.............H.HHH.',
    '....................HHH.', '.....................HH.', '.....................HH.', '.....................HH.',
    '.....................HH.', '.....................HH.', '......................H.'], 2)],
  ['Afro', capa(['.......HHHHHHHHHH.......', '.....HHHHLLLLHHHHHH.....', '....HHHLLLHHHHHHHHHH....', '...HHHLLHHHHHHHHHHHHH...',
    '..HHHHHHHHHHHHHHHHHHHH..', '..HHHHHHHHHHHHHHHHHHHH..', '.HHHHHHHHHHHHHHHHHHHHHH.', '.HHHHHH..........HHHHHH.',
    '.HHHHH............HHHHH.', '.HHHH..............HHHH.', '.HHHH..............HHHH.', '..HH................HH..',
    '..HH................HH..', '...H................H...'], 1)],
  ['Flequillo de lado', capa([...COPA, '....HHHHHHHHHHH...HH....', '....HHHHHHHH.....HHH....', '....HHHHH.........HH....',
    '....HH............HH....', '....H..............H....'], 2)],
  ['Asimétrico', capa(['.....HHHHH..............', '....HHHLLLLHHH..........', '....HHLLHHHHHHHHH.......', '....HHHHHHHHHHHHHHH.....',
    '....HHHHHHHHHHHHHHHH....', '....HHHHHHHHHHHH..HH....', '....HHHHHHHHHHH....H....', '....HHHHHHHH.......H....',
    '....HHHHHH..............', '....HHHH................', '....HHH.................', '....HH..................',
    '....HH..................', '....H...................'], 1)],
  ['Sin pelo', capa([])],
  ['Gorra', capa([...GORRA, '....HH............HH....', '....H..............H....'], 1)],
  ['Gorra con pelo largo', capa([...GORRA, '...HHH............HHH...', ...LARGO_LADOS], 1)],
].map(([nombre, filas]) => ({ nombre, filas }));
export const TOTAL_PEINADOS = PEINADOS.length;
// Accesorios, encima del peinado.
const ACCESORIOS = {
  ninguno: capa([]),
  barba: capa(['.....H............H.....', '.....HH...hHHh...HH.....', '.....HHH........HHH.....', '......HHHH....HHHH......',
    '.......HHHHHHHHHH.......', '.........HHHHHH.........'], 14),
  lentes: capa(['.......AAAA..AAAA.......', '....AAAA..AAAA..AAAA....', '.......A..A..A..A.......', '.......AAAA..AAAA.......'], 10),
  sol: capa(['.......AAAA..AAAA.......', '....AAAAAGAAAAAGAAAA....', '.......AAAA..AAAA.......', '.......AAAA..AAAA.......'], 10),
  audifonos: capa(['........AAAAAAAA........', '......AA........AA......', '.....A............A.....', '....A..............A....',
    '....A..............A....', '....A..............A....', '....A..............A....', '....A..............A....',
    '...AAA............AAA...', '..ACCA............ACCA..', '..ACCA............ACCA..', '..ACCA............ACCA..',
    '..ACCA............ACCA..', '...AAA............AAA...'], 1),
  aretes: capa(['....Y..............Y....', '...YYY............YYY...', '....Y..............Y....'], 14),
  collar: capa(['.........Y....Y.........', '..........YYYY..........', '...........YY...........'], 20),
  vincha: capa(['....VVVVVVVVVVVVVVVV....', '....dddddddddddddddd....'], 5),
};
// Las capas, en el orden en que se pintan, ya como filas de letras.
export const CAPAS_AVATAR = { CARA, PEINADOS, ACCESORIOS };
const colores = (lista) => lista.map(([valor, nombre]) => ({ valor, nombre }));
export const OPCIONES_AVATAR = {
  peinado: PEINADOS.map((p, i) => ({ valor: i + 1, nombre: p.nombre })),
  pelo: colores([['1', 'Negro'], ['2', 'Castaño'], ['8', 'Rubio'], ['9', 'Cobrizo'], ['a', 'Gris'], ['e', 'Morado'], ['b', 'Azul']]),
  piel: colores([['3', 'Tono 1'], ['4', 'Tono 2'], ['5', 'Tono 3'], ['6', 'Tono 4'], ['7', 'Tono 5']]),
  ojos: colores([['1', 'Negros'], ['2', 'Café'], ['b', 'Azules'], ['c', 'Verdes'], ['a', 'Grises']]),
  accesorio: [
    { valor: 'ninguno', nombre: 'Sin accesorio' }, { valor: 'lentes', nombre: 'Lentes' }, { valor: 'barba', nombre: 'Barba' }, { valor: 'sol', nombre: 'Lentes de sol' },
    { valor: 'audifonos', nombre: 'Audífonos' }, { valor: 'aretes', nombre: 'Aretes' }, { valor: 'collar', nombre: 'Collar' },
    { valor: 'vincha', nombre: 'Vincha' },
  ],
  ropa: colores([['b', 'Azul'], ['c', 'Verde'], ['d', 'Terracota'], ['e', 'Morado'], ['8', 'Mostaza'], ['1', 'Negro'], ['f', 'Crema']]),
};
export const RASGOS = ['peinado', 'pelo', 'piel', 'ojos', 'ropa', 'accesorio'];
export const colorDe = (valor) => PALETA[parseInt(valor, 16)] ?? null;

// Rasgos limpios o null si alguno no es una opción.
export function rasgosValidos(rasgos) {
  if (!rasgos || typeof rasgos !== 'object') return null;
  const limpios = {};
  for (const r of RASGOS) {
    // Los avatares guardados antes de los accesorios no traen uno.
    const valor = r === 'accesorio' && rasgos[r] == null ? 'ninguno' : rasgos[r];
    if (!OPCIONES_AVATAR[r].some((o) => o.valor === valor)) return null;
    limpios[r] = valor;
  }
  return limpios;
}

// El dibujo de 576 celdas que corresponde a unos rasgos (o null).
export function construirAvatar(rasgos) {
  const r = rasgosValidos(rasgos);
  if (!r) return null;
  const tinta = {
    S: r.piel, N: sombraDe(r.piel), W: r.piel === '6' || r.piel === '7' ? 'f' : r.piel, E: r.ojos, B: sombraDe(r.pelo), M: 'd', T: r.ropa, H: r.pelo, h: sombraDe(r.pelo),
    C: r.ropa, c: sombraDe(r.ropa), A: '1', G: 'a', Y: '8', V: 'd', d: sombraDe('d'),
    L: luzDe(r.pelo), I: 'f', m: sombraDe('d'), t: sombraDe(r.ropa), k: luzDe(r.ropa), Z: luzDe('8'),
  };
  const cara = CARA.join('');
  const pelo = PEINADOS[r.peinado - 1].filas.join('');
  const extra = ACCESORIOS[r.accesorio].join('');
  const letras = [];
  // La vincha no se pinta encima de una gorra.
  const tapada = (i) => r.accesorio === 'vincha' && 'Cc'.includes(pelo[i]);
  for (let i = 0; i < CELDAS_AVATAR; i += 1) letras.push(extra[i] !== '.' && !tapada(i) ? extra[i] : pelo[i] !== '.' ? pelo[i] : cara[i]);
  const vacia = (x, y) => x >= 0 && x < TAM_AVATAR && y >= 0 && y < TAM_AVATAR && letras[y * TAM_AVATAR + x] === '.';
  let px = '';
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    const letra = letras[i];
    const valor = tinta[letra] ?? '0';
    const x = i % TAM_AVATAR;
    const y = Math.floor(i / TAM_AVATAR);
    const borde = valor !== '0' && (vacia(x - 1, y) || vacia(x + 1, y) || vacia(x, y - 1) || vacia(x, y + 1));
    const bajoPelo = letra === 'S' && y > 0 && 'HhCc'.includes(letras[i - TAM_AVATAR]);
    px += (borde || bajoPelo) && indice(valor) < 16 ? sombraDe(valor) : valor;
  }
  return px;
}

// El estilo siguiente o anterior, dando la vuelta.
export const otroPeinado = (actual, paso) => ((((Number(actual) || 1) - 1 + paso) % TOTAL_PEINADOS) + TOTAL_PEINADOS) % TOTAL_PEINADOS + 1;
// La opción siguiente o anterior de cualquier rasgo, dando la vuelta.
export function otraOpcion(rasgo, actual, paso) {
  const lista = OPCIONES_AVATAR[rasgo];
  const i = Math.max(0, lista.findIndex((o) => o.valor === actual));
  return lista[(i + paso + lista.length) % lista.length].valor;
}
export const nombreDeOpcion = (rasgo, valor) => OPCIONES_AVATAR[rasgo]?.find((o) => o.valor === valor)?.nombre ?? '';

const elegir = (opciones, azar) => opciones[Math.floor(azar() * opciones.length) % opciones.length];
// Al azar, la ropa (y la gorra) nunca del mismo color que el pelo, para que
// no se fundan.
export function rasgosAlAzar(azar = Math.random) {
  const rasgos = Object.fromEntries(RASGOS.map((r) => [r, elegir(OPCIONES_AVATAR[r], azar).valor]));
  if (rasgos.ropa === rasgos.pelo) rasgos.ropa = elegir(OPCIONES_AVATAR.ropa.filter((o) => o.valor !== rasgos.pelo), azar).valor;
  return rasgos;
}
export const avatarAlAzar = (azar = Math.random) => construirAvatar(rasgosAlAzar(azar));

// De quién es un avatar: la persona; coordinación sin persona usa «coordinacion».
export const DUENO_COORDINACION = 'coordinacion';
export const claveDeAvatar = ({ personaId = null, autorId = null } = {}) => personaId ?? autorId ?? DUENO_COORDINACION;
