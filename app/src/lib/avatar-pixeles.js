// Avatares de píxeles: cada persona arma el suyo eligiendo peinado (15
// estilos, sin dividir por género), accesorio y colores de pelo, piel, ojos y
// ropa, y además mirada, orejas, marcas, tocado y espalda. Sin dibujar a mano:
// pedido del dueño, 16 dic, para que sea simple y elegante.
// El personaje es de 32×32 (20 dic, antes 24×24) con una paleta fija y
// dos tonos más de cada color. Se guarda como texto de 1024 caracteres, uno por
// celda (fila por fila) del ALFABETO: «0» es transparente, «1»…«f» los colores
// de PALETA, «g»…«v» los mismos en sombra (contorno y volumen) y «w»…«L» los
// mismos con luz (brillo del pelo y de los ojos).
import { dibujar, NOMBRES_PEINADOS, TAM } from './avatar-formas.js';

export const TAM_AVATAR = TAM;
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
// en hex). El dibujo, con formas a 32×32, está en avatar-formas.js.
const colores = (lista) => lista.map(([valor, nombre]) => ({ valor, nombre }));
export const OPCIONES_AVATAR = {
  peinado: NOMBRES_PEINADOS.map((nombre, i) => ({ valor: i + 1, nombre })),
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
  mirada: [{ valor: 'normal', nombre: 'Natural' }, { valor: 'grande', nombre: 'Ojos grandes' }, { valor: 'cerrada', nombre: 'Sonriente' },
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
export const TOTAL_PEINADOS = NOMBRES_PEINADOS.length;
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

// El dibujo de 1024 celdas que corresponde a unos rasgos (o null).
export function construirAvatar(rasgos) {
  const r = rasgosValidos(rasgos);
  if (!r) return null;
  const tinta = {
    S: r.piel, N: sombraDe(r.piel), J: luzDe(r.piel), j: sombraDe(r.piel), W: luzDe('f'), E: r.ojos, I: luzDe('f'), K: '1', B: sombraDe(r.pelo),
    M: 'd', m: sombraDe('d'), n: luzDe('d'), T: r.ropa, t: sombraDe(r.ropa), k: luzDe(r.ropa), H: r.pelo, h: sombraDe(r.pelo), L: luzDe(r.pelo),
    C: r.ropa, c: sombraDe(r.ropa), A: '1', G: 'a', X: luzDe('a'), x: sombraDe('a'), Y: '8', y: sombraDe('8'), Z: luzDe('8'),
    V: 'd', d: sombraDe('d'), F: 'f', f: sombraDe('f'), D: luzDe('f'), Q: 'f', q: sombraDe('f'), R: luzDe(r.ojos),
    P: luzDe('b'), p: 'b', O: luzDe('f'), U: '1', u: sombraDe('e'),
  };
  const letras = dibujar(r);
  const vacia = (x, y) => x >= 0 && x < TAM_AVATAR && y >= 0 && y < TAM_AVATAR && letras[y * TAM_AVATAR + x] === '.';
  let px = '';
  for (let i = 0; i < CELDAS_AVATAR; i += 1) {
    const letra = letras[i];
    const valor = tinta[letra] ?? '0';
    const x = i % TAM_AVATAR;
    const y = Math.floor(i / TAM_AVATAR);
    // Contorno: lo que toca el vacío pasa a su sombra; la frente bajo el pelo
    // o el sombrero, también.
    const borde = valor !== '0' && (vacia(x - 1, y) || vacia(x + 1, y) || vacia(x, y - 1) || vacia(x, y + 1));
    const bajoPelo = letra === 'S' && y > 0 && 'HhLCcGxV'.includes(letras[i - TAM_AVATAR]);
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
