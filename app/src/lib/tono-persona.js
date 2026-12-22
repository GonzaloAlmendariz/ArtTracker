// Tono por persona según su lugar en el equipo: ocho tonos bien separados,
// así dos personas seguidas nunca comparten color.
const TONOS = [250, 150, 30, 300, 195, 75, 345, 110];
export const tonoDePersona = (indice) => TONOS[Math.max(0, indice) % TONOS.length];
