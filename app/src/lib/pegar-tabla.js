// Lo copiado de una hoja de cálculo trae las celdas separadas por tabulador, y
// como tabla HTML se pega sin nada entre ellas ("Trabajo de campo27/01/2027").
export const esTablaPegada = (html, plano) => /<table[\s>]/i.test(html ?? '') && /\t/.test(plano ?? '');

// Una línea por fila, con las celdas separadas por comas. El tabulador que
// sigue a un número de lista ("1.	Revisar") es solo un espacio.
export const celdasALineas = (plano) => String(plano ?? '').replace(/\r\n?/g, '\n').split('\n')
  .map((linea) => linea.replace(/^(\s*\d+[.)])\t+/, '$1 ').split('\t').map((celda) => celda.trim()).filter(Boolean).join(', '))
  .join('\n').trim();
