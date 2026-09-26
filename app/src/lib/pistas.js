// Pistas de primer uso (U12): una frase y «Entendido». Se recuerdan por equipo
// en el almacenamiento local, no en los datos: son del uso, no del estudio.
export const PISTAS_KEY = 'arttracker:pistas-vistas';

export function pistasVistas(storage) {
  try {
    const valor = JSON.parse(storage?.getItem(PISTAS_KEY) ?? '[]');
    return new Set(Array.isArray(valor) ? valor.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

export function marcarPistaVista(storage, id) {
  const vistas = pistasVistas(storage);
  vistas.add(id);
  try { storage?.setItem(PISTAS_KEY, JSON.stringify([...vistas])); } catch { /* almacenamiento no disponible */ }
  return vistas;
}
