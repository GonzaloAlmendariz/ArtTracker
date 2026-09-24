// Catálogo completo de Lucide para el selector de proyecto. Se importa bajo
// demanda: la aplicación no necesita resolver 1,544 iconos para arrancar.
export const TOTAL_ICONOS = 1544;
let catalogoPromise;
export const cargarCatalogoIconos = () => {
  catalogoPromise ??= import('lucide-react').then((modulo) => modulo.icons);
  return catalogoPromise;
};

// Vista inicial del picker: selección curada, relevante al dominio cuanti.
export const ICONOS_POPULARES = [
  'ClipboardList', 'BarChart3', 'ChartPie', 'TrendingUp', 'Phone', 'Headset',
  'Users', 'UserRound', 'Building2', 'Landmark', 'School', 'GraduationCap',
  'BookOpen', 'Library', 'FlaskConical', 'Microscope', 'Stethoscope', 'HeartPulse',
  'Sprout', 'TreePine', 'Globe', 'Map', 'MapPin', 'Compass',
  'Bus', 'Truck', 'Factory', 'Pickaxe', 'HardHat', 'Wrench',
  'Vote', 'Scale', 'Shield', 'Gavel', 'Baby', 'PersonStanding',
  'Home', 'Store', 'Coins', 'PiggyBank', 'Wheat', 'Fish',
  'Palette', 'Camera', 'Radio', 'Newspaper', 'MessageCircle', 'Tent',
];

// Sinónimos español → término lucide (búsqueda amable en es-PE)
const SINONIMOS = {
  telefono: 'phone', llamada: 'phone', celular: 'smartphone',
  encuesta: 'clipboard', formulario: 'clipboard', ficha: 'clipboard',
  grafico: 'chart', datos: 'chart', tabla: 'table', tendencia: 'trending',
  gente: 'users', personas: 'users', persona: 'user', equipo: 'users',
  nino: 'baby', bebe: 'baby', adolescente: 'person',
  escuela: 'school', colegio: 'school', universidad: 'graduation',
  educacion: 'book', libro: 'book', lectura: 'book', biblioteca: 'library',
  salud: 'heart', hospital: 'hospital', medico: 'stethoscope',
  ciudad: 'building', edificio: 'building', municipio: 'landmark', banco: 'landmark',
  gobierno: 'landmark', justicia: 'scale', ley: 'gavel', voto: 'vote',
  proteccion: 'shield', seguridad: 'shield', refugio: 'tent', campamento: 'tent',
  mina: 'pickaxe', mineria: 'pickaxe', fabrica: 'factory', obra: 'hard-hat',
  campo: 'wheat', agro: 'wheat', planta: 'sprout', arbol: 'tree', pez: 'fish',
  agua: 'droplet', mar: 'waves', mapa: 'map', lugar: 'map-pin', mundo: 'globe',
  transporte: 'bus', carro: 'car', camion: 'truck', avion: 'plane',
  dinero: 'coins', economia: 'piggy-bank', tienda: 'store', mercado: 'shopping',
  arte: 'palette', diseno: 'palette', foto: 'camera', musica: 'music',
  radio: 'radio', noticia: 'newspaper', mensaje: 'message', correo: 'mail',
  ciencia: 'flask', laboratorio: 'flask', investigacion: 'microscope',
  casa: 'home', hogar: 'home', energia: 'zap', luz: 'lightbulb',
  calendario: 'calendar', tiempo: 'clock', meta: 'target', premio: 'award',
  brujula: 'compass', barco: 'ship', ancla: 'anchor',
};

const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const aKebab = (nombre) => nombre.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

export function buscarIconos(catalogo, query, max = 96) {
  const q = normalizar(query.trim());
  if (!q) return ICONOS_POPULARES.filter((nombre) => nombre in catalogo);
  const terminos = new Set([q]);
  for (const [es, en] of Object.entries(SINONIMOS)) {
    if (es.includes(q) || q.includes(es)) terminos.add(en);
  }
  const resultados = [];
  for (const nombre of Object.keys(catalogo)) {
    const kebab = aKebab(nombre);
    for (const t of terminos) {
      if (kebab.includes(t)) { resultados.push(nombre); break; }
    }
    if (resultados.length >= max) break;
  }
  return resultados;
}

// Migración desde los emojis de la etapa anterior y del vault COW PULSO
export const EMOJI_A_ICONO = {
  '📞': 'Phone', '⚖️': 'Scale', '🏕️': 'Tent', '🧮': 'Calculator',
  '🎨': 'Palette', '🛡️': 'Shield', '🧒': 'Baby', '⚙️': 'Settings',
  '📚': 'BookOpen', '🗳️': 'Vote', '📉': 'TrendingDown', '📈': 'TrendingUp',
  '🏙️': 'Building2', '⛏️': 'Pickaxe', '📊': 'BarChart3', '🏥': 'Hospital',
  '🎓': 'GraduationCap', '🌱': 'Sprout', '🧭': 'Compass', '🧪': 'FlaskConical',
  '🏦': 'Landmark', '🚌': 'Bus', '🌊': 'Waves', '💬': 'MessageCircle',
  '🔬': 'Microscope', '📋': 'ClipboardList', '♀️': 'PersonStanding',
};
export function migrarIcono(valor) {
  if (!valor) return null;
  const limpio = String(valor).trim();
  if (EMOJI_A_ICONO[limpio]) return EMOJI_A_ICONO[limpio];
  return /^[A-Z][A-Za-z0-9]*$/.test(limpio) ? limpio : null;
}
