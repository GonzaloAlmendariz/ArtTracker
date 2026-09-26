// Escala de esfuerzo en palabras para el selector del lote (1–10, 5 = normal).
export const ESFUERZO_ESCALA_TEXTO = Array.from({ length: 10 }, (_, i) => {
  const n = i + 1;
  const nota = n === 5 ? ' · normal' : n === 1 ? ' · mínimo' : n === 10 ? ' · máximo' : '';
  return [n, `${n} de 10${nota}`];
});
