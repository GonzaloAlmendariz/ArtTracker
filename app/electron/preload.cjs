const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rumbo', {
  platform: process.platform,
  load: () => ipcRenderer.invoke('rumbo:load'),
  save: (data) => ipcRenderer.invoke('rumbo:save', data),
  listBackups: () => ipcRenderer.invoke('rumbo:list-backups'),
  restoreBackup: (id) => ipcRenderer.invoke('rumbo:restore-backup', id),
  export: (data) => ipcRenderer.invoke('rumbo:export', data),
  exportCalendar: (content, suggestedName) => ipcRenderer.invoke('rumbo:export-calendar', content, suggestedName),
  exportPortfolio: (content, suggestedName) => ipcRenderer.invoke('rumbo:export-portfolio', content, suggestedName),
  exportCommittee: (content, suggestedName) => ipcRenderer.invoke('rumbo:export-committee', content, suggestedName),
  exportSchedule: (content, suggestedName) => ipcRenderer.invoke('rumbo:export-schedule', content, suggestedName),
  syncReminders: (reminders) => ipcRenderer.invoke('rumbo:sync-reminders', reminders),
  publicarSnapshot: (snapshot) => ipcRenderer.invoke('rumbo:publish-web-snapshot', snapshot),
  onOpenCalendar: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('rumbo:open-calendar', handler);
    return () => ipcRenderer.removeListener('rumbo:open-calendar', handler);
  },
  import: () => ipcRenderer.invoke('rumbo:import'),
  openExternal: (url) => ipcRenderer.invoke('rumbo:open-external', url),
});
