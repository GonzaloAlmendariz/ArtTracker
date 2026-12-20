// Avatares de píxeles: cada persona arma el suyo eligiendo peinado (15
// estilos, sin dividir por género), accesorio y colores de pelo, piel, ojos y
// ropa, y además orejas, marcas, tocado y espalda. Sin dibujar: pedido del dueño, 16 dic, para que sea simple y elegante.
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
// lo de abajo. Al final, cada masa (cara, pelo, ropa) lleva un plano de
// sombra a la derecha, la frente bajo el pelo también se oscurece y un borde
// del color de la pieza rodea la silueta por fuera (20 dic, pedido del dueño).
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
  '....SSSKKSSSSSSKKSSS....',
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
  // Gota roja colgando de un enganche dorado: se distingue también sobre pelo rubio.
  aretes: capa(['....Y..............Y....', '...yVy............yVy...', '....V..............V....'], 14),
  collar: capa(['.........Y....Y.........', '..........YYYY..........', '...........YY...........'], 20),
  vincha: capa(['....VVVVVVVVVVVVVVVV....', '....dddddddddddddddd....'], 5),
  // La cinta del parche va hacia la oreja y sube por detrás del pelo; no
  // cruza la frente (observación del dueño, 20 dic).
  parche: capa(['............A...........', '.............A..........', '.............AAAA.......', '.............AGAAAAA....',
    '.............AAAA.......', '..............AA........'], 8),
  // Los huecos dejan ver el ojo; el blanco de afuera se pinta blanco.
  antifaz: capa(['.....CCCCCCCCCCCCCC.....', '....CCCC..CCCC..CCCC....', '....CCCO..CCCC..OCCC....', '.....CCCCCC..CCCCCC.....'], 10),
  monoculo: capa(['..............YYY.......', '.............Y...Y......', '.............Y...Y......', '..............YYY.Y.....',
    '..................Y.....', '...................Y....', '...................Y....'], 10),
  visor: capa(['....AAAAAAAAAAAAAAAA....', '....ARRRRRRRRRRRRRRA....', '....AAAAAAAAAAAAAAAA....'], 10),
  mascara: capa(['....CCCCCCCCCCCCCCCC....', '.....CCCCCCCCCCCCCC.....', '.....CCkCCCCCCCCCCC.....', '.....CCCCCCCCCCCCCC.....',
    '......CCCCCCCCCCCC......', '.......cccccccccc.......'], 13),
};
// Piezas del 20 dic (pedido del dueño: que alguien pueda ser hada, elfo,
// minotauro, androide, pirata o lo que quiera combinando piezas, sin presets
// ni una sección aparte de «fantasía»). Las simétricas
// se escriben por la mitad izquierda (12 celdas) y se reflejan.
const espejo = (mitades, desde = 0) => capa(mitades.map((m) => m + [...m].reverse().join('')), desde);
// Mirada: cambia los ojos de la cara (y las cejas en el cíclope).
const MIRADAS = {
  normal: capa([]),
  // Ojos grandes: pestaña oscura arriba, iris de tres por dos y el brillo del lado de la luz.
  grande: capa(['.......AAA....AAA.......', '.......IEE....IEE.......', '.......EEE....EEE.......'], 10),
  cerrada: capa(['.......SAS....SAS.......', '.......ASA....ASA.......'], 11),
  ciclope: capa(['.........BBBBBB.........', '.......SSFFFFFFSS.......', '.......SSFFEEFFSS.......', '.......SSFFEEFFSS.......',
    '..........FFFF..........'], 9),
  tres: capa(['...........FF...........', '..........FEIF..........', '...........FF...........'], 6),
};
// Orejas: encima del peinado, para que asomen entre el pelo.
const OREJAS = {
  humanas: capa([]),
  elficas: espejo(['.S..........', '.SS.........', '..SN........', '..SNS.......', '...SS.......', '...S........'], 8),
  felinas: espejo(['.....H......', '.....HH.....', '.....HNH....', '....HNNHH...', '....HHHHH...'], 1),
  silvestres: espejo(['..SS........', 'SSNS........', '.SSS........'], 10),
  conejo: espejo(['.......HH...', '......HNNH..', '......HNNH..', '......HNNH..', '......HNNH..', '.......HH...']),
  redondas: espejo(['....HHH.....', '...HHNHH....', '...HNNHH....', '....HHH.....'], 2),
};
// Tocado: lo que nace o flota sobre la cabeza.
const TOCADOS = {
  ninguno: capa([]),
  cuernos: espejo(['...q........', '..QQ........', '..QQ........', '..QQQ.......', '...QQQQ.....', '.....qQ.....'], 1),
  cuernecillos: espejo(['.......q....', '.......Q....', '......QQ....', '......qQ....']),
  antena: capa(['...........RR...........', '...........RR...........', '............G...........', '............G...........'], 0),
  antenas: espejo(['......RR....', '......RR....', '.......G....', '.......G....'], 1),
  aureola: capa(['.......YZZYYYYYY........', '......y..........y......']),
  corona: capa(['.......Y...YY...Y.......', '.......YY..YY..YY.......', '.......YYZZYYYYYY.......', '.......YYVYYYYVYY.......', '.......yyyyyyyyyy.......'], 1),
  gorro: capa(['...........kk...........', '..........kkkk..........', '........CCCCCCCC........', '......CCCCCCCCCCCC......',
    '.....CCkkCCCCCCCCCC.....', '....CCCCCCCCCCCCCCCC....', '....cCcCcCcCcCcCcCcC....', '....cCcCcCcCcCcCcCcC....'], 1),
  pañuelo: capa(['........VVVVVVVV........', '......VVVVVVVVVVVV......', '.....VVVFVVVVVFVVVV.....', '....VVVVVVVFVVVVVVVV....',
    '....ddddddddddddddddVV..', '...................VV.V.', '...................V....'], 3),
  copa: capa(['........CCCCCCCC........', '........CkkCCCCC........', '........CkCCCCCC........', '........CCCCCCCC........',
    '........VVVVVVVV........', '........cccccccc........', '.....CCCCCCCCCCCCCC.....', '.....cccccccccccccc.....'], 0),
  mago: capa(['...........Cc...........', '..........CCCc..........', '..........CZCc..........', '.........CCCCCc.........',
    '.........CCCCCc.........', '........CCCZCCCc........', '........CCCCCCCc........', '...cCCCCCCCCCCCCCCCCc...',
    '....cccccccccccccccc....']),
  casco: capa(['..Q..................Q..', '..QQ.......XX.......QQ..', '...QQ...GGGGGGGG...QQ...', '....QQGGXXGGGGGGGGQQ....',
    '.....GGXGGGGGGGGGGGG....', '....GGGGGGGGGGGGGGGGG...', '....xxxxxxxxxxxxxxxx....', '....xYxxxxYxxxxYxxxx....'], 1),
  flor: capa(['................V.......', '...............VYV......', '................V.......'], 5),
};
// Espalda (alas o capa): detrás de todo; solo se pinta donde no hay nada más.
// Nacen de los hombros y suben por los costados, sin pasar por detrás de la
// cabeza (observación del dueño, 20 dic).
// Alas y capa: nacen detrás de los hombros y el borde del cuadro las corta
// (se ve solo una parte, como en un retrato de busto).
const ESPALDA = {
  ninguna: capa([]),
  capa: espejo(['.....VV.....', '...VVVVV....', '.VVVVVd.....', 'VVVVd.......', 'VVVd........', 'VVd.........'], 18),
  libelula: espejo(['U...........', 'PU..........', 'pPU.........', '.pPU........', '..pPU.......', 'U..pPU......', 'PU..pU......', 'pPU.pU......', '.pPPPU......', '..pppU......'], 12),
  plumaje: espejo(['U...........', 'FU..........', 'FFU.........', 'fFFU........', 'FfFFU.......', 'FFfFFU......', 'fFFfFFU.....', 'FfFFfFFU....', 'FFfFFfFU....', 'fFFfFFfU....'], 12),
  nocturnas: espejo(['U...........', 'uU..........', 'uuU.........', 'UuuU........', 'uUuuU.......', 'uuUuuU......', 'UuuUuuU.....', 'uUuuUuuU....', 'uuUuuUuU....', 'uuuUuuUU....'], 12),
};
// Marcas: sobre la piel que queda a la vista.
const MARCAS = {
  ninguna: capa([]),
  hocico: capa(['.........JJJJJJ.........', '........JJjJJjJJ........', '........JJJJJJJJ........', '.........JmMMmJ.........'], 14),
  circuitos: capa(['...........RR...........', ...Array(5).fill(_), '.....N............N.....', '.....NN..........NN.....',
    '......N..........N......', _, '.......N........N.......'], 7),
  pecas: capa(['......N.N.....N.N.......', '.......N.......N........'], 13),
  destellos: capa(['......Z..........Z......', '.....ZYZ........ZYZ.....', '......Z..........Z......'], 12),
  colmillos: capa(['..........F..F..........'], 17),
  defensas: capa(['.........F....F.........', '.........F....F.........'], 15),
  escamas: capa(['.....jJj........jJj.....', '......jJj......jJj......', '.....jJj........jJj.....'], 13),
  // En la mejilla izquierda, para no chocar con el parche.
  cicatriz: capa(['.......j................', '......jjj...............', '......jjj...............', '.......j................'], 13),
  nariz: capa(['...........VV...........', '...........VV...........'], 13),
  // Manchas de panda: gotas que bajan desde los ojos, sin tapar el brillo.
  manchas: capa(['.......AAA....AAA.......', '......AA..A..A..AA......', '......A...A..A...A......', '......AAAA....AAAA......',
    '.......AA..AA..AA.......'], 10),
  calavera: capa(['.......V.V....V.V.......', '.......AAA....AAA.......', '.......AIA....AIA.......', '...........AA...........',
    _, '..........A..A..........', '.........AAAAAA.........', '..........A..A..........'], 10),
  rejilla: capa(['.....X............X.....', _, '........AAAAAAAA........', '........AXAXXAXA........', '........AAAAAAAA........'], 13),
  // Placa sobre el lado derecho: mejilla y ojo, con el ojo rojo encendido.
  ciborg: capa(['.............xGGGG......', '.............xGGGGG.....', '.............xVZGGGG....', '.............xVVVGGG....',
    '.............xGGGGXG....', '..............xGGGG.....', '...............xxxx.....'], 9),
  bigotes: capa(['...........VV...........'], 14),
};
// Lo que va encima de todo (salvo el accesorio): los bigotes salen por
// encima del pelo que cae a los costados.
const MARCAS_ENCIMA = {
  bigotes: capa(['...GGG............GGG...', '...GG..............GG...'], 14),
};
// Expresión: cejas y boca (20 dic: «que no estén todos serios»).
// Las capas, en el orden en que se pintan, ya como filas de letras.
export const CAPAS_AVATAR = { CARA, PEINADOS, ACCESORIOS, MIRADAS, OREJAS, TOCADOS, ESPALDA, MARCAS, MARCAS_ENCIMA };
const colores = (lista) => lista.map(([valor, nombre]) => ({ valor, nombre }));
export const OPCIONES_AVATAR = {
  peinado: PEINADOS.map((p, i) => ({ valor: i + 1, nombre: p.nombre })),
  pelo: colores([['1', 'Negro'], ['2', 'Castaño'], ['8', 'Rubio'], ['9', 'Cobrizo'], ['a', 'Gris'], ['f', 'Platino'], ['e', 'Morado'], ['b', 'Azul'], ['c', 'Verde']]),
  // Los cinco tonos humanos y, después, los de fantasía.
  piel: colores([['3', 'Tono 1'], ['4', 'Tono 2'], ['5', 'Tono 3'], ['6', 'Tono 4'], ['7', 'Tono 5'],
    ['f', 'Marfil'], ['a', 'Plata'], ['c', 'Musgo'], ['b', 'Marea'], ['e', 'Lavanda'], ['9', 'Cobre'], ['2', 'Nogal']]),
  ojos: colores([['1', 'Negros'], ['2', 'Café'], ['b', 'Azules'], ['c', 'Verdes'], ['a', 'Grises'], ['e', 'Violeta'], ['8', 'Ámbar'], ['d', 'Carmesí']]),
  accesorio: [
    { valor: 'ninguno', nombre: 'Sin accesorio' }, { valor: 'lentes', nombre: 'Lentes' }, { valor: 'barba', nombre: 'Barba' }, { valor: 'sol', nombre: 'Lentes de sol' },
    { valor: 'audifonos', nombre: 'Audífonos' }, { valor: 'aretes', nombre: 'Aretes' }, { valor: 'collar', nombre: 'Collar' },
    { valor: 'vincha', nombre: 'Vincha' }, { valor: 'parche', nombre: 'Parche' }, { valor: 'antifaz', nombre: 'Antifaz' },
    { valor: 'monoculo', nombre: 'Monóculo' }, { valor: 'mascara', nombre: 'Máscara' }, { valor: 'visor', nombre: 'Visor' },
  ],
  ropa: colores([['b', 'Azul'], ['c', 'Verde'], ['d', 'Terracota'], ['e', 'Morado'], ['8', 'Mostaza'], ['1', 'Negro'], ['a', 'Gris'], ['2', 'Café'], ['f', 'Crema']]),
  marcas: [{ valor: 'ninguna', nombre: 'Sin marcas' }, { valor: 'pecas', nombre: 'Pecas' }, { valor: 'destellos', nombre: 'Destellos' },
    { valor: 'bigotes', nombre: 'Bigotes' }, { valor: 'nariz', nombre: 'Nariz de payaso' }, { valor: 'cicatriz', nombre: 'Cicatriz' },
    { valor: 'escamas', nombre: 'Escamas' }, { valor: 'colmillos', nombre: 'Colmillos' }, { valor: 'defensas', nombre: 'Defensas' },
    { valor: 'hocico', nombre: 'Hocico' }, { valor: 'manchas', nombre: 'Manchas' }, { valor: 'calavera', nombre: 'Calavera' },
    { valor: 'circuitos', nombre: 'Circuitos' }, { valor: 'rejilla', nombre: 'Rejilla' }, { valor: 'ciborg', nombre: 'Placa metálica' }],
  mirada: [{ valor: 'normal', nombre: 'Natural' }, { valor: 'grande', nombre: 'Ojos grandes' }, { valor: 'cerrada', nombre: 'Ojos cerrados' },
    { valor: 'tres', nombre: 'Tercer ojo' }, { valor: 'ciclope', nombre: 'Un solo ojo' }],
  orejas: [{ valor: 'humanas', nombre: 'Humanas' }, { valor: 'elficas', nombre: 'Élficas' }, { valor: 'felinas', nombre: 'Felinas' },
    { valor: 'redondas', nombre: 'Redondas' }, { valor: 'conejo', nombre: 'De conejo' }, { valor: 'silvestres', nombre: 'Silvestres' }],
  tocado: [{ valor: 'ninguno', nombre: 'Sin tocado' }, { valor: 'flor', nombre: 'Flor' }, { valor: 'gorro', nombre: 'Gorro de lana' },
    { valor: 'pañuelo', nombre: 'Pañuelo' }, { valor: 'copa', nombre: 'Sombrero de copa' }, { valor: 'mago', nombre: 'Sombrero de mago' },
    { valor: 'corona', nombre: 'Corona' }, { valor: 'aureola', nombre: 'Aureola' }, { valor: 'casco', nombre: 'Casco nórdico' },
    { valor: 'cuernos', nombre: 'Cuernos' }, { valor: 'cuernecillos', nombre: 'Cuernecillos' }, { valor: 'antena', nombre: 'Antena' }, { valor: 'antenas', nombre: 'Antenas' }],
  espalda: [{ valor: 'ninguna', nombre: 'Nada' }, { valor: 'capa', nombre: 'Capa' }, { valor: 'libelula', nombre: 'Alas de libélula' },
    { valor: 'plumaje', nombre: 'Alas de plumas' }, { valor: 'nocturnas', nombre: 'Alas nocturnas' }],
};
export const RASGOS = ['peinado', 'pelo', 'piel', 'ojos', 'ropa', 'accesorio', 'mirada', 'marcas', 'orejas', 'tocado', 'espalda'];
// Rasgos que llegaron después: un avatar guardado antes no los trae y toma
// el primero (sin pieza).
const POR_OMISION = { accesorio: 'ninguno', mirada: 'normal', marcas: 'ninguna', orejas: 'humanas', tocado: 'ninguno', espalda: 'ninguna' };
export const RASGOS_NUEVOS = ['mirada', 'orejas', 'tocado', 'espalda', 'marcas'];
export const colorDe = (valor) => PALETA[parseInt(valor, 16)] ?? null;

// Rasgos limpios o null si alguno no es una opción.
export function rasgosValidos(rasgos) {
  if (!rasgos || typeof rasgos !== 'object') return null;
  const limpios = {};
  for (const r of RASGOS) {
    const valor = rasgos[r] == null && r in POR_OMISION ? POR_OMISION[r] : rasgos[r];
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
    S: r.piel, N: sombraDe(r.piel), W: r.piel === '6' || r.piel === '7' ? 'f' : r.piel, E: r.ojos, K: luzDe('d'), B: sombraDe(r.pelo), M: 'd', T: r.ropa, H: r.pelo, h: sombraDe(r.pelo),
    C: r.ropa, c: sombraDe(r.ropa), A: '1', G: 'a', Y: '8', V: 'd', d: sombraDe('d'),
    L: luzDe(r.pelo), I: 'f', m: sombraDe('d'), t: sombraDe(r.ropa), k: luzDe(r.ropa), Z: luzDe('8'),
    // Piezas del 20 dic: J/j luz y sombra de la piel, Q/q cuerno, R brillo
    // del ojo (antenas, circuitos), y dorado en sombra, P/p/O ala de
    // libélula, F/f plumas (F también colmillos), U/u ala nocturna, X/x gris
    // con luz y en sombra (casco).
    J: luzDe(r.piel), j: sombraDe(r.piel), Q: 'f', q: sombraDe('f'), R: luzDe(r.ojos), y: sombraDe('8'),
    P: luzDe('b'), p: 'b', O: luzDe('f'), F: 'f', f: 'a', U: '1', u: sombraDe('e'), X: luzDe('a'), x: sombraDe('a'),
  };
  const mirada = MIRADAS[r.mirada].join('');
  const cara = [...CARA.join('')].map((c, i) => (mirada[i] !== '.' ? mirada[i] : c)).join('');
  const pelo = PEINADOS[r.peinado - 1].filas.join('');
  const extra = ACCESORIOS[r.accesorio].join('');
  const orejas = OREJAS[r.orejas].join('');
  const tocado = TOCADOS[r.tocado].join('');
  const alas = ESPALDA[r.espalda].join('');
  const marcas = MARCAS[r.marcas].join('');
  const encima = (MARCAS_ENCIMA[r.marcas] ?? capa([])).join('');
  const letras = [];
  // La vincha no se pinta encima de una gorra.
  const tapada = (i) => r.accesorio === 'vincha' && 'Cc'.includes(pelo[i]);
  // De abajo arriba: alas, cara, marcas (solo en la piel a la vista), peinado,
  // orejas, tocado y accesorio.
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    let letra = alas[i];
    if (cara[i] !== '.') letra = marcas[i] !== '.' ? marcas[i] : cara[i];
    if (pelo[i] !== '.') letra = pelo[i];
    if (orejas[i] !== '.') letra = orejas[i];
    if (tocado[i] !== '.') letra = tocado[i];
    if (encima[i] !== '.') letra = encima[i];
    if (extra[i] !== '.' && !tapada(i)) letra = extra[i];
    letras.push(letra);
  }
  // Luz desde la izquierda: cara, pelo y ropa llevan un plano de sombra en su
  // lado derecho (volumen sin oscurecer cada borde).
  const MARCA = 'VAGYZFjJdRXx';
  const MASAS = [['SEIWBMmKNJj', 3], ['HhL', 2], ['Tt', 3], ['Cck', 2]];
  const plano = (x, y, letra) => {
    const masa = MASAS.find(([m]) => m.includes(letra));
    if (!masa || letra !== masa[0][0]) return false;
    for (let k = 1; k <= masa[1]; k += 1) {
      const otra = x + k >= TAM_AVATAR ? '.' : letras[y * TAM_AVATAR + x + k];
      if (!masa[0].includes(otra) && !(masa[0][0] === 'S' && MARCA.includes(otra))) return true;
    }
    return false;
  };
  let px = '';
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    const letra = letras[i];
    const valor = tinta[letra] ?? '0';
    const x = i % TAM_AVATAR;
    const y = Math.floor(i / TAM_AVATAR);
    const bajoPelo = letra === 'S' && y > 0 && 'HhCcQq'.includes(letras[i - TAM_AVATAR]);
    px += (plano(x, y, letra) || bajoPelo) && indice(valor) < 16 ? sombraDe(valor) : valor;
  }
  const en = (x, y) => (x >= 0 && x < TAM_AVATAR && y >= 0 && y < TAM_AVATAR ? px[y * TAM_AVATAR + x] : '0');
  let fuera = '';
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    const x = i % TAM_AVATAR, y = Math.floor(i / TAM_AVATAR);
    if (px[i] !== '0') { fuera += px[i]; continue; }
    const vecino = [en(x, y + 1), en(x - 1, y), en(x + 1, y), en(x, y - 1)].find((c) => c !== '0');
    if (!vecino) { fuera += '0'; continue; }
    // Borde por fuera de la silueta, del color de la pieza vecina: su sombra si es clara, tinta si ya es oscura.
    const base = ALFABETO[indice(vecino) % 16];
    fuera += '1267'.includes(base) || 'de'.includes(base) ? 'h' : sombraDe(base);
  }
  return fuera;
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
// Las piezas nuevas y los tonos de piel no humanos salen una de cada
// cuatro veces: «Al azar» sigue dando sobre todo personas.
const PIEL_HUMANA = OPCIONES_AVATAR.piel.slice(0, 5);
export function rasgosAlAzar(azar = Math.random) {
  const rasgos = Object.fromEntries(RASGOS.map((r) => [r, elegir(OPCIONES_AVATAR[r], azar).valor]));
  if (azar() >= 0.25) {
    for (const r of RASGOS_NUEVOS) rasgos[r] = OPCIONES_AVATAR[r][0].valor;
    rasgos.piel = elegir(PIEL_HUMANA, azar).valor;
  }
  if (rasgos.ropa === rasgos.pelo) rasgos.ropa = elegir(OPCIONES_AVATAR.ropa.filter((o) => o.valor !== rasgos.pelo), azar).valor;
  return rasgos;
}
export const avatarAlAzar = (azar = Math.random) => construirAvatar(rasgosAlAzar(azar));

// De quién es un avatar: la persona; coordinación sin persona usa «coordinacion».
export const DUENO_COORDINACION = 'coordinacion';
export const claveDeAvatar = ({ personaId = null, autorId = null } = {}) => personaId ?? autorId ?? DUENO_COORDINACION;
