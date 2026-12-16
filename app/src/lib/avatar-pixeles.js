// Avatares de píxeles: cada persona arma el suyo eligiendo sexo, peinado
// (8 estilos) y colores de pelo, piel, ojos y ropa (sin dibujar: pedido del dueño, 16 dic, para que
// sea simple y elegante). El personaje es de 12×12 con una paleta fija. Se guarda como texto de 144 caracteres, uno por celda
// (fila por fila): «0» es transparente y «1»…«f» son los colores de PALETA.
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
// en hex). El personaje se arma por capas: la cara según el sexo y, encima,
// el peinado. Letras: S piel, E ojo, M boca, T ropa, H pelo,
// C gorra (color de la ropa); «.» deja lo de abajo.
const _ = '............';
const CARAS = {
  hombre: [_, _, '...SSSSSS...', '..SSSSSSSS..', '.SSSSSSSSSS.', '.SSESSSSESS.', '.SSSSSSSSSS.',
    '..SSSMMSSS..', '...SSSSSS...', '....SSSS....', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'],
  mujer: [_, _, '...SSSSSS...', '..SSSSSSSS..', '.SSSSSSSSSS.', '.SSESSSSESS.', '.SSSSSSSSSS.',
    '..SSSMMSSS..', '...SSSSSS...', '....SSSS....', '..TTTTTTTT..', '.TTTTTTTTTT.'],
};
const relleno = (filas) => [...filas, ...Array(12 - filas.length).fill(_)];
const PEINADOS = {
  hombre: [
    relleno(['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HH......HH.', '.H........H.']), // corto
    relleno([_, _, '...HHHHHH...', '..H......H..', '.H........H.']), // rapado
    relleno(['.....HH.....', '.....HH.....', '....HHHH....', '....HHHH....']), // cresta
    relleno(['..H.H..H.H..', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HH......HH.']), // puntas
    relleno(['..HHHHHHHH..', '.HHHHHHHHHH.', 'HHHHHHHHHHHH', 'HHH......HHH', 'HH........HH', 'HH........HH']), // afro
    relleno(['...HHHHHH...', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HHHHHH..HH.', '.H........H.']), // flequillo de lado
    relleno([_, _, _, _, _, _, '.H........H.', '..HHH..HHH..', '...HHHHHH...']), // calvo con barba
    relleno([_, '...CCCCCC...', '..CCCCCCCC..', '.CCCCCCCCCC.', '.H........H.']), // gorra
  ],
  mujer: [
    relleno(['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HH......HH.', '.H........H.', '.H........H.',
      '.H........H.', '.H........H.', '.HH......HH.', '.HH......HH.']), // largo
    relleno(['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HHHHHHHHHH.', '.H........H.', '.H........H.',
      '.H........H.', '.HH......HH.']), // carré con flequillo
    relleno(['....HHHH....', '....HHHH....', '..HHHHHHHH..', '.HH......HH.', '.H........H.']), // moño
    relleno(['..HHHHHHHH..', '.HHHHHHHHHH.', 'HHHHHHHHHHHH', 'HHH......HHH', 'HH........HH', 'HH........HH',
      'HH........HH']), // afro
    relleno(['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HH......HH.', '.H........H.', '.H........H.',
      '.H........H.', '.H........H.', '.H........H.', 'HH........HH', 'H..........H', 'H..........H']), // trenzas
    relleno(['HHHHHH......', '.HHHHHHH....', '.HHHHHHHHH..', '.HHHH.....H.', '.HH.........']), // asimétrico
    relleno(['.........HH.', '....HHHH.HH.', '..HHHHHHHHH.', '.HH......HHH', '.H........HH', '.H.........H']), // coleta
    relleno([_, '...CCCCCC...', '..CCCCCCCC..', '.CCCCCCCCCC.', '.H........H.', '.H........H.',
      '.H........H.', '.H........H.', '.HH......HH.']), // gorra con pelo largo
  ],
};
export const TOTAL_PEINADOS = 8;
const colores = (lista) => lista.map(([valor, nombre]) => ({ valor, nombre }));
export const OPCIONES_AVATAR = {
  sexo: [{ valor: 'hombre', nombre: 'Hombre' }, { valor: 'mujer', nombre: 'Mujer' }],
  peinado: Array.from({ length: TOTAL_PEINADOS }, (_x, i) => ({ valor: i + 1, nombre: `Estilo ${i + 1}` })),
  pelo: colores([['1', 'Negro'], ['2', 'Castaño'], ['8', 'Rubio'], ['9', 'Cobrizo'], ['a', 'Gris'], ['e', 'Morado'], ['b', 'Azul']]),
  piel: colores([['3', 'Tono 1'], ['4', 'Tono 2'], ['5', 'Tono 3'], ['6', 'Tono 4'], ['7', 'Tono 5']]),
  ojos: colores([['1', 'Negros'], ['2', 'Café'], ['b', 'Azules'], ['c', 'Verdes'], ['a', 'Grises']]),
  ropa: colores([['b', 'Azul'], ['c', 'Verde'], ['d', 'Terracota'], ['e', 'Morado'], ['8', 'Mostaza'], ['1', 'Negro'], ['f', 'Crema']]),
};
export const RASGOS = ['sexo', 'peinado', 'pelo', 'piel', 'ojos', 'ropa'];
export const colorDe = (valor) => PALETA[parseInt(valor, 16)] ?? null;

// Rasgos limpios o null si alguno no es una opción.
export function rasgosValidos(rasgos) {
  if (!rasgos || typeof rasgos !== 'object') return null;
  const limpios = {};
  for (const r of RASGOS) {
    if (!OPCIONES_AVATAR[r].some((o) => o.valor === rasgos[r])) return null;
    limpios[r] = rasgos[r];
  }
  return limpios;
}

// El dibujo de 144 celdas que corresponde a unos rasgos (o null).
export function construirAvatar(rasgos) {
  const r = rasgosValidos(rasgos);
  if (!r) return null;
  const tinta = { S: r.piel, E: r.ojos, M: r.sexo === 'mujer' ? '9' : 'd', T: r.ropa, H: r.pelo, C: r.ropa };
  const cara = CARAS[r.sexo].join('');
  const pelo = PEINADOS[r.sexo][r.peinado - 1].join('');
  let px = '';
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    const letra = pelo[i] !== '.' ? pelo[i] : cara[i];
    px += tinta[letra] ?? '0';
  }
  return px;
}

// El estilo siguiente o anterior, dando la vuelta.
export const otroPeinado = (actual, paso) => ((((Number(actual) || 1) - 1 + paso) % TOTAL_PEINADOS) + TOTAL_PEINADOS) % TOTAL_PEINADOS + 1;

const elegir = (opciones, azar) => opciones[Math.floor(azar() * opciones.length) % opciones.length];
export const rasgosAlAzar = (azar = Math.random) => Object.fromEntries(RASGOS.map((r) => [r, elegir(OPCIONES_AVATAR[r], azar).valor]));
export const avatarAlAzar = (azar = Math.random) => construirAvatar(rasgosAlAzar(azar));

// De quién es un avatar: la persona; coordinación sin persona usa «coordinacion».
export const DUENO_COORDINACION = 'coordinacion';
export const claveDeAvatar = ({ personaId = null, autorId = null } = {}) => personaId ?? autorId ?? DUENO_COORDINACION;
