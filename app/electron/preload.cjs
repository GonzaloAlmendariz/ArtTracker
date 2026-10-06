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
  publicarSnapshot: (snapshot) => ipcRenderer.invoke('arttracker:publish-web-snapshot', snapshot),
  onOpenCalendar: (callback) => {
    const handler = (_event, destino) => callback(['cierre-dia', 'revisiones'].includes(destino) ? destino : 'calendario');
    ipcRenderer.on('arttracker:open-calendar', handler);
    return () => ipcRenderer.removeListener('arttracker:open-calendar', handler);
  },
  import: () => ipcRenderer.invoke('arttracker:import'),
  // Anotador en su propia ventana y datos compartidos entre ventanas.
  abrirAnotador: (tipo, eventoId = null) => ipcRenderer.invoke('arttracker:abrir-anotador', tipo, eventoId),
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
