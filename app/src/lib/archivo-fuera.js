// Soltar un archivo un poco fuera del recuadro hacía que el navegador lo abriera
// en lugar de ArtTracker, y lo que se estaba escribiendo se perdía. Fuera de un
// lugar que recibe archivos, soltar no hace nada.
const trae = (evento) => [...(evento.dataTransfer?.types ?? [])].includes('Files');

export function ignorarArchivosFuera(ventana = globalThis.window) {
  const frenar = (evento) => {
    if (evento.defaultPrevented || !trae(evento) || evento.target?.closest?.('input[type="file"]')) return;
    evento.preventDefault();
    evento.dataTransfer.dropEffect = 'none';
  };
  ventana?.addEventListener('dragover', frenar);
  ventana?.addEventListener('drop', frenar);
}
