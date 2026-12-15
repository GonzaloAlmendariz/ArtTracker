// Avatares de píxeles: cada persona dibuja el suyo en una cuadrícula de 12×12
// con una paleta fija. Se guarda como texto de 144 caracteres, uno por celda
// (fila por fila): «0» es transparente y «1»…«f» son los colores de PALETA.
export const TAM_AVATAR = 12;
export const CELDAS_AVATAR = TAM_AVATAR * TAM_AVATAR;

export const PALETA = [
  null, // 0: transparente
  '#1f2733', // 1 casi negro
  '#f7f8f6', // 2 blanco
  '#f2c9a0', // 3 piel clara
  '#d19a6a', // 4 piel media
  '#8d5a3b', // 5 piel oscura
  '#4a2f22', // 6 castaño
  '#e8b64c', // 7 amarillo
  '#e07a5f', // 8 coral
  '#c0392b', // 9 rojo
  '#3d8b6e', // a verde
  '#8cc7a1', // b verde claro
  '#3b6ea8', // c azul
  '#9cc3e6', // d celeste
  '#7d5ba6', // e morado
  '#9aa1a9', // f gris
];
export const NOMBRE_COLOR = ['Borrador', 'Negro', 'Blanco', 'Piel clara', 'Piel media', 'Piel oscura', 'Castaño', 'Amarillo', 'Coral', 'Rojo', 'Verde', 'Verde claro', 'Azul', 'Celeste', 'Morado', 'Gris'];

const FORMATO = new RegExp(`^[0-9a-f]{${CELDAS_AVATAR}}$`);
export const avatarValido = (px) => typeof px === 'string' && FORMATO.test(px) && /[1-9a-f]/.test(px);
export const avatarVacio = () => '0'.repeat(CELDAS_AVATAR);

// Pinta la celda (x, y) con el color `c` (0–15).
export function pintarCelda(px, x, y, c) {
  if (x < 0 || y < 0 || x >= TAM_AVATAR || y >= TAM_AVATAR) return px;
  const i = y * TAM_AVATAR + x;
  const valor = Number(c).toString(16);
  return px[i] === valor ? px : `${px.slice(0, i)}${valor}${px.slice(i + 1)}`;
}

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

// Un personaje al azar para empezar: pelo (o gorra), piel, ojos, boca y polera.
// H pelo, S piel, E ojo, M boca, T polera, C gorra.
const PLANTILLAS = [
  ['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HHSSSSSSHH.', '.HSSSSSSSSH.', '.SSESSSSESS.',
    '.SSSSSSSSSS.', '..SSSMMSSS..', '...SSSSSS...', '....SSSS....', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'],
  ['....HHHH....', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HHSSSSSSHH.', '.HSSSSSSSSH.', '.HSESSSSESH.',
    '.HSSSSSSSSH.', '.HSSSMMSSSH.', '.HHSSSSSSHH.', '.HH.SSSS.HH.', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'],
  ['............', '...CCCCCC...', '..CCCCCCCC..', '.CCCCCCCCCC.', '.SSSSSSSSSS.', '.SSESSSSESS.',
    '.SSSSSSSSSS.', '..SSSMMSSS..', '...SSSSSS...', '....SSSS....', '.TTTTTTTTTT.', 'TTTTTTTTTTTT'],
];
const elegir = (opciones, azar) => opciones[Math.floor(azar() * opciones.length) % opciones.length];

export function avatarAlAzar(azar = Math.random) {
  const plantilla = elegir(PLANTILLAS, azar);
  const polera = elegir(['7', '8', '9', 'a', 'b', 'c', 'd', 'e'], azar);
  const colores = {
    H: elegir(['6', '1', '7', '5', '9', 'f', 'e'], azar),
    S: elegir(['3', '4', '5'], azar),
    E: '1',
    M: elegir(['8', '9'], azar),
    T: polera,
    C: elegir(['7', '8', '9', 'a', 'b', 'c', 'd', 'e'].filter((c) => c !== polera), azar),
    '.': '0',
  };
  return plantilla.join('').split('').map((letra) => colores[letra] ?? '0').join('');
}

// De quién es un avatar: la persona; coordinación sin persona usa «coordinacion».
export const DUENO_COORDINACION = 'coordinacion';
export const claveDeAvatar = ({ personaId = null, autorId = null } = {}) => personaId ?? autorId ?? DUENO_COORDINACION;
