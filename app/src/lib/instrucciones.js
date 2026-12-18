// Lee la nota de una actividad como instrucciones con partes: «Qué se
// entrega:», «Insumos:», «Listo cuando:», «Dónde:». Cada parte se muestra en
// su fila; los insumos y los criterios de «Listo cuando» van como lista. Lo
// que no empieza con un rótulo conocido queda como texto. General: no supone
// nombres de herramientas ni de personas.

const normalizar = (texto) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const PARTES_INSTRUCCIONES = [
  { id: 'entrega', titulo: 'Qué se entrega', claves: ['que se entrega', 'entregable', 'producto', 'entrega'] },
  { id: 'insumos', titulo: 'Insumos', claves: ['insumos', 'insumo', 'materiales', 'fuentes'] },
  { id: 'listo', titulo: 'Listo cuando', claves: ['listo cuando', 'criterios', 'criterio de cierre', 'se da por hecho cuando'] },
  { id: 'donde', titulo: 'Dónde', claves: ['donde', 'donde se entrega', 'entrega en'] },
];

function rotuloDe(parrafo) {
  const m = parrafo.match(/^\s*([^:\n]{2,30}):\s*/);
  if (!m) return null;
  const clave = normalizar(m[1].trim());
  const parte = PARTES_INSTRUCCIONES.find((p) => p.claves.includes(clave));
  return parte ? { parte, resto: parrafo.slice(m[0].length).trim() } : null;
}

// Parte un texto en piezas por los separadores dados, sin cortar dentro de
// «», comillas ni paréntesis.
function partirFuera(texto, esCorte) {
  const piezas = [];
  let nivel = 0;
  let actual = '';
  for (let i = 0; i < texto.length; i += 1) {
    const c = texto[i];
    if ('«(“['.includes(c)) nivel += 1;
    if ('»)”]'.includes(c)) nivel = Math.max(0, nivel - 1);
    const corte = nivel === 0 ? esCorte(texto, i) : 0;
    if (corte) {
      piezas.push(actual);
      actual = '';
      i += corte - 1;
    } else {
      actual += c;
    }
  }
  piezas.push(actual);
  return piezas.map((p) => p.trim().replace(/[.;,]$/, '').trim()).filter(Boolean);
}

// Solo se sube la inicial de una palabra común: un nombre de archivo, un
// código o un enlace («base.csv», «limpieza_v3.R», «https://…») se respeta.
const mayuscula = (texto) => {
  const primera = texto.split(/\s/, 1)[0] ?? '';
  if (!/^[a-záéíóúñü]+[,;:]?$/.test(primera)) return texto;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// «a, b, c y d» → [a, b, c, d]. Solo si hay al menos una coma: «x y z» solo
// puede ser un nombre.
export function listaDeInsumos(texto) {
  if (!/,/.test(texto)) return [texto.trim()];
  const piezas = partirFuera(texto, (t, i) => (t[i] === ',' ? 1 : 0));
  const ultima = piezas.pop();
  // Solo la primera « y » fuera de comillas: «… y las rondas 3 y 4» es una pieza.
  let partida = false;
  const finales = partirFuera(ultima, (t, i) => {
    if (partida || !t.startsWith(' y ', i)) return 0;
    partida = true;
    return 3;
  });
  return [...piezas, ...finales].map(mayuscula);
}

// Criterios: separados por «;» o por fin de oración.
export function listaDeCriterios(texto) {
  return partirFuera(texto, (t, i) => {
    if (t[i] === ';') return 1;
    if (t[i] === '.' && t[i + 1] === ' ' && /[A-ZÁÉÍÓÚÑ¿«]/.test(t[i + 2] ?? '')) return 2;
    return 0;
  }).map(mayuscula);
}

export function leerInstrucciones(texto) {
  const parrafos = String(texto ?? '').split(/\n{2,}|\n(?=[^\n:]{2,30}:)/).map((p) => p.trim()).filter(Boolean);
  const partes = [];
  const libre = [];
  for (const parrafo of parrafos) {
    const rotulo = rotuloDe(parrafo);
    if (!rotulo || !rotulo.resto) { libre.push(parrafo); continue; }
    const { parte, resto } = rotulo;
    const item = { id: parte.id, titulo: parte.titulo, texto: mayuscula(resto) };
    if (parte.id === 'insumos') item.lista = listaDeInsumos(resto);
    if (parte.id === 'listo') item.lista = listaDeCriterios(resto);
    if (item.lista && item.lista.length < 2) delete item.lista;
    partes.push(item);
  }
  return { partes, libre };
}
