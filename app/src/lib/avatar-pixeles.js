// Avatares de píxeles: cada persona arma el suyo eligiendo peinado y colores
// de pelo, piel, ojos y ropa (sin dibujar: pedido del dueño, 16 dic, para que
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

// Los rasgos que se eligen y sus opciones (valor = índice de PALETA en hex).
// Plantillas: H pelo, S piel, E ojo, M boca, T ropa, C gorra (color de la ropa).
const PLANTILLAS = {
  corto: ['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HHSSSSSSHH.', '.HSSSSSSSSH.', '.SSESSSSESS.',
    '.SSSSSSSSSS.', '..SSSMMSSS..', '...SSSSSS...', '....SSSS....', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'],
  largo: ['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HHSSSSSSHH.', '.HSSSSSSSSH.', '.HSESSSSESH.',
    '.HSSSSSSSSH.', '.HSSSMMSSSH.', '.HHSSSSSSHH.', '.HH.SSSS.HH.', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'],
  gorra: ['............', '...CCCCCC...', '..CCCCCCCC..', '.CCCCCCCCCC.', '.SSSSSSSSSS.', '.SSESSSSESS.',
    '.SSSSSSSSSS.', '..SSSMMSSS..', '...SSSSSS...', '....SSSS....', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'],
  sinpelo: ['............', '....SSSS....', '..SSSSSSSS..', '.SSSSSSSSSS.', '.SSSSSSSSSS.', '.SSESSSSESS.',
    '.SSSSSSSSSS.', '..SSSMMSSS..', '...SSSSSS...', '....SSSS....', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'],
};
export const OPCIONES_AVATAR = {
  peinado: [
    { valor: 'corto', nombre: 'Corto' }, { valor: 'largo', nombre: 'Largo' },
    { valor: 'gorra', nombre: 'Gorra' }, { valor: 'sinpelo', nombre: 'Sin pelo' },
  ],
  pelo: [
    { valor: '1', nombre: 'Negro' }, { valor: '2', nombre: 'Castaño' }, { valor: '8', nombre: 'Rubio' },
    { valor: '9', nombre: 'Cobrizo' }, { valor: 'a', nombre: 'Gris' },
  ],
  piel: [
    { valor: '3', nombre: 'Tono 1' }, { valor: '4', nombre: 'Tono 2' }, { valor: '5', nombre: 'Tono 3' },
    { valor: '6', nombre: 'Tono 4' }, { valor: '7', nombre: 'Tono 5' },
  ],
  ojos: [
    { valor: '1', nombre: 'Negros' }, { valor: '2', nombre: 'Café' }, { valor: 'b', nombre: 'Azules' },
    { valor: 'c', nombre: 'Verdes' }, { valor: 'a', nombre: 'Grises' },
  ],
  ropa: [
    { valor: 'b', nombre: 'Azul' }, { valor: 'c', nombre: 'Verde' }, { valor: 'd', nombre: 'Terracota' },
    { valor: 'e', nombre: 'Morado' }, { valor: '8', nombre: 'Mostaza' }, { valor: '1', nombre: 'Negro' }, { valor: 'f', nombre: 'Crema' },
  ],
};
export const RASGOS = ['peinado', 'pelo', 'piel', 'ojos', 'ropa'];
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
  const colores = { H: r.pelo, S: r.piel, E: r.ojos, M: 'd', T: r.ropa, C: r.ropa, '.': '0' };
  return PLANTILLAS[r.peinado].join('').split('').map((letra) => colores[letra] ?? '0').join('');
}

const elegir = (opciones, azar) => opciones[Math.floor(azar() * opciones.length) % opciones.length];
export const rasgosAlAzar = (azar = Math.random) => Object.fromEntries(RASGOS.map((r) => [r, elegir(OPCIONES_AVATAR[r], azar).valor]));
export const avatarAlAzar = (azar = Math.random) => construirAvatar(rasgosAlAzar(azar));

// De quién es un avatar: la persona; coordinación sin persona usa «coordinacion».
export const DUENO_COORDINACION = 'coordinacion';
export const claveDeAvatar = ({ personaId = null, autorId = null } = {}) => personaId ?? autorId ?? DUENO_COORDINACION;
