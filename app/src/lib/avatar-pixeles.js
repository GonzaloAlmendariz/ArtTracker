// Avatares de píxeles: cada persona arma el suyo eligiendo peinado (15
// estilos, sin dividir por género), accesorio y colores de pelo, piel, ojos y
// ropa. Sin dibujar: pedido del dueño, 16 dic, para que sea simple y elegante.
// El personaje es de 12×12 con una paleta fija. Se guarda como texto de 144
// caracteres, uno por celda (fila por fila): «0» es transparente y «1»…«f» son los colores de PALETA.
export const TAM_AVATAR = 12;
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

const FORMATO = new RegExp(`^[0-9a-f]{${CELDAS_AVATAR}}$`);
export const avatarValido = (px) => typeof px === 'string' && FORMATO.test(px) && /[1-9a-f]/.test(px);
export const avatarVacio = () => '0'.repeat(CELDAS_AVATAR);

// Las celdas con color, para dibujarlas: [{ x, y, color }].
export function celdasDeAvatar(px) {
  if (!avatarValido(px)) return [];
  const celdas = [];
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    const c = parseInt(px[i], 16);
    if (c) celdas.push({ x: i % TAM_AVATAR, y: Math.floor(i / TAM_AVATAR), color: PALETA[c] });
  }
  return celdas;
}

// Los rasgos que se eligen y sus opciones (valor de color = índice de PALETA
// en hex). El personaje se arma por capas: la cara, el peinado y el
// accesorio. Letras: S piel, E ojo, M boca, T ropa, H pelo,
// C gorra (color de la ropa); «.» deja lo de abajo.
const _ = '............';
const CARA = [_, _, '...SSSSSS...', '..SSSSSSSS..', '.SSSSSSSSSS.', '.SWESSSSEWS.', '.SSSSSSSSSS.',
  '..SSSMMSSS..', '...SSSSSS...', '....SSSS....', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'];
const relleno = (filas) => [...filas, ...Array(12 - filas.length).fill(_)];
// Una sola lista de peinados para todas las personas (pedido del dueño, 16
// dic: sin dividir por género).
const PEINADOS = [
  ['Corto', ['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HH......HH.', '.H........H.']],
  ['Largo', ['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HH......HH.', '.H........H.', '.H........H.',
    '.H........H.', '.H........H.', '.HH......HH.', '.HH......HH.']],
  ['Carré con flequillo', ['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HHHHHHHHHH.', '.H........H.', '.H........H.',
    '.H........H.', '.HH......HH.']],
  ['Rapado', [_, _, '...HHHHHH...', '..H......H..', '.H........H.']],
  ['Moño', ['....HHHH....', '....HHHH....', '..HHHHHHHH..', '.HH......HH.', '.H........H.']],
  ['Cresta', ['.....HH.....', '.....HH.....', '....HHHH....', '....HHHH....']],
  ['Trenzas', ['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HH......HH.', '.H........H.', '.H........H.',
    '.H........H.', '.H........H.', '.H........H.', 'HH........HH', 'H..........H', 'H..........H']],
  ['Puntas', ['..H.H..H.H..', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HH......HH.']],
  ['Coleta', ['.........HH.', '....HHHH.HH.', '..HHHHHHHHH.', '.HH......HHH', '.H........HH', '.H.........H']],
  ['Afro', ['..HHHHHHHH..', '.HHHHHHHHHH.', 'HHHHHHHHHHHH', 'HHH......HHH', 'HH........HH', 'HH........HH', 'HH........HH']],
  ['Flequillo de lado', ['...HHHHHH...', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HHHHHH..HH.', '.H........H.']],
  ['Asimétrico', ['HHHHHH......', '.HHHHHHH....', '.HHHHHHHHH..', '.HHHH.....H.', '.HH.........']],
  ['Sin pelo', []],
  ['Gorra', [_, '...CCCCCC...', '..CCCCCCCC..', '.CCCCCCCCCC.', '.H........H.']],
  ['Gorra con pelo largo', [_, '...CCCCCC...', '..CCCCCCCC..', '.CCCCCCCCCC.', '.H........H.', '.H........H.',
    '.H........H.', '.H........H.', '.HH......HH.']],
].map(([nombre, filas]) => ({ nombre, filas: relleno(filas) }));
export const TOTAL_PEINADOS = PEINADOS.length;
// Accesorios, encima del peinado. A negro, Y dorado, V terracota, H color del pelo.
const ACCESORIOS = {
  ninguno: relleno([]),
  barba: relleno([_, _, _, _, _, _, '.H........H.', '..HHH..HHH..', '...HHHHHH...']),
  lentes: relleno([_, _, _, _, '..AAAAAAAA..', '..A.A..A.A..']),
  sol: relleno([_, _, _, _, '..AAAAAAAA..', '..AAA..AAA..']),
  audifonos: relleno([_, '...AAAAAA...', '..A......A..', '.A........A.', 'AA........AA', 'AA........AA', 'AA........AA']),
  aretes: relleno([_, _, _, _, _, _, _, '.Y........Y.']),
  collar: relleno([_, _, _, _, _, _, _, _, _, _, '...YYYYYY...', '.....YY.....']),
  vincha: relleno([_, _, '..VVVVVVVV..']),
};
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

// El dibujo de 144 celdas que corresponde a unos rasgos (o null).
export function construirAvatar(rasgos) {
  const r = rasgosValidos(rasgos);
  if (!r) return null;
  // En los tonos de piel más oscuros, un punto claro junto a cada ojo para que
  // se lea la mirada.
  const blanco = r.piel === '6' || r.piel === '7' ? 'f' : r.piel;
  const tinta = { S: r.piel, W: blanco, E: r.ojos, M: 'd', T: r.ropa, H: r.pelo, C: r.ropa, A: '1', Y: '8', V: 'd' };
  const cara = CARA.join('');
  const pelo = PEINADOS[r.peinado - 1].filas.join('');
  const extra = ACCESORIOS[r.accesorio].join('');
  let px = '';
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    const letra = extra[i] !== '.' ? extra[i] : pelo[i] !== '.' ? pelo[i] : cara[i];
    px += tinta[letra] ?? '0';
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
export const rasgosAlAzar = (azar = Math.random) => Object.fromEntries(RASGOS.map((r) => [r, elegir(OPCIONES_AVATAR[r], azar).valor]));
export const avatarAlAzar = (azar = Math.random) => construirAvatar(rasgosAlAzar(azar));

// De quién es un avatar: la persona; coordinación sin persona usa «coordinacion».
export const DUENO_COORDINACION = 'coordinacion';
export const claveDeAvatar = ({ personaId = null, autorId = null } = {}) => personaId ?? autorId ?? DUENO_COORDINACION;
