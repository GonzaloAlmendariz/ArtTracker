// Menú del clic derecho (dueño, 29 sep: «me salen errores ortográficos pero no
// me da las sugerencias para corregirlos»). Electron subraya las palabras mal
// escritas, pero no trae menú: sin él no hay cómo elegir la corrección.
// Función pura: recibe los `params` del evento `context-menu` y devuelve la
// plantilla; main.cjs la convierte en Menu y la muestra.

function plantillaMenuContextual(params, acciones) {
  const plantilla = [];
  const palabra = params?.misspelledWord ?? '';
  if (palabra) {
    const sugerencias = (params.dictionarySuggestions ?? []).slice(0, 6);
    if (sugerencias.length) {
      for (const sugerencia of sugerencias) {
        plantilla.push({ label: sugerencia, click: () => acciones.reemplazar(sugerencia) });
      }
    } else {
      plantilla.push({ label: 'Sin sugerencias', enabled: false });
    }
    plantilla.push({ label: `Agregar "${palabra}" al diccionario`, click: () => acciones.agregarAlDiccionario(palabra) });
    plantilla.push({ type: 'separator' });
  }
  const edicion = params?.editFlags ?? {};
  if (params?.isEditable) {
    plantilla.push(
      { label: 'Cortar', role: 'cut', enabled: Boolean(edicion.canCut) },
      { label: 'Copiar', role: 'copy', enabled: Boolean(edicion.canCopy) },
      { label: 'Pegar', role: 'paste', enabled: Boolean(edicion.canPaste) },
      { type: 'separator' },
      { label: 'Seleccionar todo', role: 'selectAll' },
    );
  } else if (params?.selectionText?.trim()) {
    plantilla.push({ label: 'Copiar', role: 'copy' });
  }
  while (plantilla.at(-1)?.type === 'separator') plantilla.pop();
  return plantilla;
}

module.exports = { plantillaMenuContextual };
