// Una duración de los tokens, en milésimas. La compilación convierte `300ms` en
// `.3s`: leída con parseFloat a secas, la animación duraba 0,3 milésimas.
export function enMilesimas(texto) {
  const valor = parseFloat(texto);
  if (!Number.isFinite(valor)) return 0;
  return /ms\s*$/i.test(texto) ? valor : /s\s*$/i.test(texto) ? valor * 1000 : valor;
}

export const duracionCss = (token, elemento = document.documentElement) => enMilesimas(getComputedStyle(elemento).getPropertyValue(token).trim());
