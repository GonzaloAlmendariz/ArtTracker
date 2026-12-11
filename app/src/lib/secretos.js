// Secretos que viven dentro de los datos de ArtTracker y que nunca deben salir
// de la máquina del dueño en una exportación, un snapshot ni una respuesta de
// la API: los enlaces del reporte del equipo (cada token abre el formulario de
// una persona) y la dirección iCal privada de Google Calendar (quien la tenga
// lee la agenda completa).
//
// Lógica pura. Exportar quita los secretos; importar conserva los actuales si
// el archivo no trae los suyos, para que restaurar un respaldo exportado no
// apague el reporte del equipo ni el calendario.

const objeto = (valor) => (valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : null);

export function quitarSecretos(data) {
  const ajustes = objeto(data?.ajustes);
  if (!ajustes) return data;
  const { calendarioExternoUrl: _calendario, ...resto } = ajustes;
  const reporte = objeto(ajustes.reporteEquipo);
  if (reporte) {
    const { enlaces: _enlaces, equipo: _equipo, ...reporteSinTokens } = reporte;
    resto.reporteEquipo = reporteSinTokens;
  }
  return { ...data, ajustes: resto };
}

export function tieneSecretos(data) {
  const ajustes = objeto(data?.ajustes);
  if (!ajustes) return false;
  const reporte = objeto(ajustes.reporteEquipo);
  return Boolean(ajustes.calendarioExternoUrl
    || (reporte && (reporte.equipo || Object.keys(objeto(reporte.enlaces) ?? {}).length)));
}

export function conservarSecretos(importados, actuales) {
  const previos = objeto(actuales?.ajustes);
  if (!previos) return importados;
  const ajustes = { ...(objeto(importados?.ajustes) ?? {}) };
  if (!ajustes.calendarioExternoUrl && previos.calendarioExternoUrl) {
    ajustes.calendarioExternoUrl = previos.calendarioExternoUrl;
  }
  const reportePrevio = objeto(previos.reporteEquipo);
  if (reportePrevio) {
    const reporte = { ...(objeto(ajustes.reporteEquipo) ?? {}) };
    if (!objeto(reporte.enlaces) || !Object.keys(reporte.enlaces).length) {
      if (objeto(reportePrevio.enlaces)) reporte.enlaces = reportePrevio.enlaces;
    }
    if (!reporte.equipo && reportePrevio.equipo) reporte.equipo = reportePrevio.equipo;
    ajustes.reporteEquipo = reporte;
  }
  return { ...importados, ajustes };
}
