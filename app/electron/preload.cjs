const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('arttracker', {
  platform: process.platform,
  load: () => ipcRenderer.invoke('arttracker:load'),
  save: (data) => ipcRenderer.invoke('arttracker:save', data),
  listBackups: () => ipcRenderer.invoke('arttracker:list-backups'),
  restoreBackup: (id) => ipcRenderer.invoke('arttracker:restore-backup', id),
  export: (data) => ipcRenderer.invoke('arttracker:export', data),
  exportCalendar: (content, suggestedName) => ipcRenderer.invoke('arttracker:export-calendar', content, suggestedName),
  exportMarkdown: (content, suggestedName) => ipcRenderer.invoke('arttracker:export-markdown', content, suggestedName),
  exportPortfolio: (content, suggestedName) => ipcRenderer.invoke('arttracker:export-portfolio', content, suggestedName),
  exportCommittee: (content, suggestedName) => ipcRenderer.invoke('arttracker:export-committee', content, suggestedName),
  exportSchedule: (content, suggestedName) => ipcRenderer.invoke('arttracker:export-schedule', content, suggestedName),
  syncReminders: (reminders) => ipcRenderer.invoke('arttracker:sync-reminders', reminders),
  onOpenCalendar: (callback) => {
    const handler = (_event, destino) => callback(['cierre-dia', 'revisiones'].includes(destino) ? destino : 'calendario');
    ipcRenderer.on('arttracker:open-calendar', handler);
    return () => ipcRenderer.removeListener('arttracker:open-calendar', handler);
  },
  import: () => ipcRenderer.invoke('arttracker:import'),
  // Anotador en su propia ventana y datos compartidos entre ventanas.
  abrirAnotador: (tipo, eventoId = null) => ipcRenderer.invoke('arttracker:abrir-anotador', tipo, eventoId),
  abrirCronograma: (proyectoId) => ipcRenderer.invoke('arttracker:abrir-cronograma', proyectoId),
  anotadorEncima: (encima) => ipcRenderer.invoke('arttracker:anotador-encima', encima),
  anotadoresAbiertos: () => ipcRenderer.invoke('arttracker:anotadores-abiertos'),
  onAnotadorVentana: (callback) => {
    const handler = (_event, estado) => callback(estado);
    ipcRenderer.on('arttracker:anotador-ventana', handler);
    return () => ipcRenderer.removeListener('arttracker:anotador-ventana', handler);
  },
  onDatosActualizados: (callback) => {
    const handler = (_event, datos) => callback(datos);
    ipcRenderer.on('arttracker:datos-actualizados', handler);
    return () => ipcRenderer.removeListener('arttracker:datos-actualizados', handler);
  },
  openExternal: (url) => ipcRenderer.invoke('arttracker:open-external', url),
  leerCalendarioExterno: (url) => ipcRenderer.invoke('arttracker:read-external-calendar', url),
  // Servidor de ArtTracker: la interfaz nunca ve la sesión; pide rutas /api/*.
  servidor: {
    estado: () => ipcRenderer.invoke('arttracker:servidor-estado'),
    conectar: (enlace) => ipcRenderer.invoke('arttracker:servidor-conectar', enlace),
    usar: (valor) => ipcRenderer.invoke('arttracker:servidor-usar', valor),
    olvidar: () => ipcRenderer.invoke('arttracker:servidor-olvidar'),
    pedir: (ruta, opciones) => ipcRenderer.invoke('arttracker:servidor-pedir', ruta, opciones),
    descargarArchivo: (id, nombre) => ipcRenderer.invoke('arttracker:servidor-descargar', id, nombre),
    descargarZip: (ids, nombre) => ipcRenderer.invoke('arttracker:servidor-descargar-zip', ids, nombre),
    guardarCopia: (datos) => ipcRenderer.invoke('arttracker:servidor-guardar-copia', datos),
    leerCopia: () => ipcRenderer.invoke('arttracker:servidor-leer-copia'),
  },
  descargarRespaldo: (datos) => ipcRenderer.invoke('arttracker:descargar-respaldo', datos),
  reporteEquipo: {
    estado: () => ipcRenderer.invoke('arttracker:reporte-estado'),
    conectar: (datos) => ipcRenderer.invoke('arttracker:reporte-conectar', datos),
    olvidar: () => ipcRenderer.invoke('arttracker:reporte-olvidar'),
    publicar: (paquete) => ipcRenderer.invoke('arttracker:reporte-publicar', paquete),
    leer: (desde) => ipcRenderer.invoke('arttracker:reporte-leer', desde),
    avisos: (desde) => ipcRenderer.invoke('arttracker:reporte-avisos', desde),
    avisar: (aviso) => ipcRenderer.invoke('arttracker:reporte-aviso', aviso),
  },
});
