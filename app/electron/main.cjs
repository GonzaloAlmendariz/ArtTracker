const { app, BrowserWindow, ipcMain, dialog, shell, session, screen, Notification, Menu, safeStorage } = require('electron');
const { plantillaMenuContextual } = require('./menu-contextual.cjs');
const { readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const {
  listBackupSnapshots,
  readDataFile,
  restoreBackupSnapshot,
  serializeData,
  validateData,
  writeDataAtomic,
} = require('./persistence.cjs');
const { safeCalendarName, validateCalendarExport } = require('./calendar-export.cjs');
const { safeReportName, validatePortfolioReport } = require('./portfolio-report.cjs');
const { createReminderScheduler } = require('./reminders.cjs');
const { safeExternalUrl, leerCalendarioExterno } = require('./security.cjs');
const { registerAppLifecycle } = require('./app-lifecycle.cjs');
const { createReporteRemoto } = require('./reporte-remoto.cjs');
const { createServidor } = require('./servidor.cjs');
const { createCopiaLocal } = require('./copia-local.cjs');

const DEV = process.env.ARTTRACKER_DEV === '1';
// Pruebas: otra carpeta de datos para no tocar nunca los datos reales.
if (process.env.ARTTRACKER_USER_DATA) app.setPath('userData', process.env.ARTTRACKER_USER_DATA);
const DEV_URL = 'http://localhost:5199';
// Un arranque en frío de Vite tarda ~20 s en esta app; el presupuesto de
// reintentos debe cubrirlo con holgura (60 × 1 s = 60 s).
const DEV_MAX_REINTENTOS = 60;
const DEV_REINTENTO_MS = 1000;
const dataDir = () => app.getPath('userData');
const dataPath = () => join(dataDir(), 'arttracker-data.json');
function mostrarAviso(reminder) {
  if (!Notification.isSupported()) return;
  const notification = new Notification({ title: reminder.title, body: reminder.body });
  notification.on('click', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    // El aviso del cierre del día abre su sección; los demás, el Calendario.
    const destino = reminder.id.startsWith('revisiones:') ? 'revisiones' : reminder.id.startsWith('cierre-dia:') ? 'cierre-dia' : 'calendario';
    win.webContents.send('arttracker:open-calendar', destino);
  });
  // Si macOS no deja mostrar el aviso (p. ej. avisos apagados para la app),
  // queda en el registro en lugar de perderse sin rastro.
  notification.on('failed', (_evt, error) => console.warn(`[avisos] macOS no mostró «${reminder.title}»: ${error}`));
  notification.on('show', () => { if (process.env.ARTTRACKER_AVISO_PRUEBA === '1') console.log('[avisos] aviso de prueba mostrado'); });
  notification.show();
}
const reminderScheduler = createReminderScheduler({ notify: mostrarAviso });

// Reporte del equipo: la dirección del servicio y la clave del dueño se
// guardan aparte de los datos, con la clave cifrada por el sistema.
const reporteConfigPath = () => join(dataDir(), 'reporte-equipo.json');
const reporteRemoto = createReporteRemoto({
  leer: () => readFile(reporteConfigPath(), 'utf8'),
  escribir: (texto) => writeFile(reporteConfigPath(), texto, { encoding: 'utf8', mode: 0o600 }),
  cifrar: (texto) => cifrarSistema(texto),
  descifrar: (texto) => descifrarSistema(texto),
});
// Servidor de ArtTracker (tanda 0c-2): la sesión del enlace personal vive en
// su propio archivo, cifrada por el sistema; la interfaz solo pide rutas /api/*
// de la lista blanca (servidor.cjs). La copia de lectura y los respaldos
// diarios van en la carpeta de datos de la app (copia-local.cjs).
const servidorConfigPath = () => join(dataDir(), 'servidor.json');
const cifrarSistema = (texto) => (safeStorage.isEncryptionAvailable()
  ? `s:${safeStorage.encryptString(texto).toString('base64')}`
  : `p:${texto}`);
const descifrarSistema = (texto) => (texto.startsWith('s:')
  ? safeStorage.decryptString(Buffer.from(texto.slice(2), 'base64'))
  : texto.slice(2));
const servidor = createServidor({
  leer: () => readFile(servidorConfigPath(), 'utf8'),
  escribir: (texto) => writeFile(servidorConfigPath(), texto, { encoding: 'utf8', mode: 0o600 }),
  cifrar: cifrarSistema,
  descifrar: descifrarSistema,
});
let copiaLocal = null;
const copia = () => {
  copiaLocal ??= createCopiaLocal({ carpeta: dataDir() });
  return copiaLocal;
};
async function guardarCopiaServidor(_evt, datos) {
  validateData(datos);
  const { url } = await servidor.estado();
  const sincronizado = await copia().guardar(datos, url || null);
  await servidor.marcarSincronizado(sincronizado);
  return sincronizado;
}
// «Descargar respaldo»: el documento actual donde el dueño elija.
async function descargarRespaldo(_evt, datos) {
  const win = BrowserWindow.getFocusedWindow();
  const dia = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Descargar respaldo de ArtTracker',
    defaultPath: `arttracker-respaldo-${dia}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled || !filePath) return false;
  await writeFile(filePath, serializeData(datos), { encoding: 'utf8', mode: 0o600 });
  return true;
}

// Aviso de la hora límite: el cuerpo lo arma la interfaz después de traer los
// reportes; al tocarlo se abre el Cierre del día.
function avisoDelReporte(_evt, aviso) {
  const title = typeof aviso?.title === 'string' ? aviso.title.trim().slice(0, 120) : '';
  const body = typeof aviso?.body === 'string' ? aviso.body.trim().slice(0, 280) : '';
  if (!title) return false;
  // Un producto listo abre la bandeja de revisión; el resto, el Cierre del día.
  mostrarAviso({ id: aviso?.destino === 'revisiones' ? 'revisiones:aviso' : 'cierre-dia:reporte', title, body });
  return true;
}

async function loadData() {
  return readDataFile(dataPath());
}

let saveQueue = Promise.resolve();
async function saveData(evt, data) {
  validateData(data);
  saveQueue = saveQueue.catch(() => {}).then(() => writeDataAtomic(dataPath(), data));
  // Con el anotador en su propia ventana hay dos ventanas sobre los mismos
  // datos: lo que una guarda llega a las demás, que lo toman sin volver a
  // guardarlo, y ninguna pisa lo de la otra.
  saveQueue.then(() => {
    for (const otra of BrowserWindow.getAllWindows()) {
      if (!otra.isDestroyed() && otra.webContents.id !== evt?.sender?.id) otra.webContents.send('arttracker:datos-actualizados', data);
    }
  }).catch(() => {});
  return saveQueue;
}

async function listBackups() {
  await saveQueue.catch(() => {});
  return listBackupSnapshots(dataPath());
}

async function restoreBackup(_evt, id) {
  saveQueue = saveQueue.catch(() => {}).then(() => restoreBackupSnapshot(dataPath(), id));
  return saveQueue;
}

async function exportData(_evt, data) {
  const win = BrowserWindow.getFocusedWindow();
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Exportar datos de ArtTracker',
    defaultPath: 'arttracker-export.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled || !filePath) return false;
  await writeFile(filePath, serializeData(data), { encoding: 'utf8', mode: 0o600 });
  return true;
}

// Guardar en disco un archivo entregado con una versión (SubirArchivos.jsx).
const descargarArchivo = async (_evt, id, nombre) => guardarDescarga(await servidor.descargarArchivo(id), nombre);
// Todos los de una versión en un zip.
const descargarZip = async (_evt, ids, nombre) => guardarDescarga(await servidor.descargarZip(ids), nombre);

async function guardarDescarga(r, nombre) {
  if (!r.ok) return { ok: false, error: r.error };
  const win = BrowserWindow.getFocusedWindow();
  const limpio = String(nombre ?? '').split(/[\\/]/).pop().replace(/[\u0000-\u001f]/g, '').slice(0, 160) || 'archivo';
  const { canceled, filePath } = await dialog.showSaveDialog(win, { title: 'Guardar archivo', defaultPath: limpio });
  if (canceled || !filePath) return { ok: false, error: 'cancelado' };
  await writeFile(filePath, r.bytes);
  return { ok: true };
}

async function importData() {
  const win = BrowserWindow.getFocusedWindow();
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Importar datos de ArtTracker',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (canceled || !filePaths[0]) return null;
  return validateData(JSON.parse(await readFile(filePaths[0], 'utf8')));
}

async function exportCalendar(_evt, content, suggestedName) {
  const win = BrowserWindow.getFocusedWindow();
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Exportar agenda de ArtTracker',
    defaultPath: safeCalendarName(suggestedName),
    filters: [{ name: 'Calendario iCalendar', extensions: ['ics'] }],
  });
  if (canceled || !filePath) return false;
  await writeFile(filePath, validateCalendarExport(content), { encoding: 'utf8', mode: 0o600 });
  return true;
}

// M9: un proyecto como Markdown para Notion u Obsidian. Solo texto, con tope
// de tamaño y extensión .md fija.
async function exportMarkdown(_evt, content, suggestedName) {
  if (typeof content !== 'string' || content.length > 2 * 1024 * 1024) throw new Error('Contenido Markdown no válido.');
  const base = String(suggestedName ?? 'proyecto').replace(/\.md$/i, '').replace(/[^a-z0-9._-]+/gi, '-').slice(0, 80) || 'proyecto';
  const win = BrowserWindow.getFocusedWindow();
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Exportar proyecto como Markdown',
    defaultPath: `${base}.md`,
    filters: [{ name: 'Markdown', extensions: ['md'] }],
  });
  if (canceled || !filePath) return false;
  await writeFile(filePath, content, { encoding: 'utf8', mode: 0o600 });
  return true;
}

async function exportPdfReport(content, suggestedName, title, { landscape = false } = {}) {
  const win = BrowserWindow.getFocusedWindow();
  const html = validatePortfolioReport(content);
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title,
    defaultPath: safeReportName(suggestedName),
    filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return false;

  const reportWindow = new BrowserWindow({
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  try {
    await reportWindow.loadURL(`data:text/html;charset=UTF-8,${encodeURIComponent(html)}`);
    const pdf = await reportWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      landscape,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    await writeFile(filePath, pdf, { mode: 0o600 });
    return true;
  } finally {
    if (!reportWindow.isDestroyed()) reportWindow.destroy();
  }
}

async function exportPortfolio(_evt, content, suggestedName) {
  return exportPdfReport(content, suggestedName, 'Exportar informe de cartera de ArtTracker');
}

async function exportCommittee(_evt, content, suggestedName) {
  return exportPdfReport(content, suggestedName, 'Exportar informe de la reunión de estatus de ArtTracker');
}

async function exportSchedule(_evt, content, suggestedName) {
  return exportPdfReport(content, suggestedName, 'Exportar cronograma ejecutivo de ArtTracker', { landscape: true });
}

// Anotador en su propia ventana (reporte del día, reunión de estatus o
// reunión particular): una por tipo; si ya está abierta, se trae al frente.
const TIPOS_ANOTADOR = new Set(['reporte', 'particular']);
const ventanasAnotador = new Map();
function avisarAnotador(tipo, abierta) {
  for (const otra of BrowserWindow.getAllWindows()) {
    if (!otra.isDestroyed()) otra.webContents.send('arttracker:anotador-ventana', { tipo, abierta });
  }
}
function abrirAnotador(_evt, tipo, eventoId = null) {
  if (!TIPOS_ANOTADOR.has(tipo)) return false;
  const abierta = ventanasAnotador.get(tipo);
  if (abierta && !abierta.isDestroyed()) {
    abierta.show();
    abierta.focus();
    return true;
  }
  const destino = `/anotador/${tipo}${eventoId ? `?evento=${encodeURIComponent(String(eventoId))}` : ''}`;
  const win = createWindow({ ruta: destino, anotador: true });
  ventanasAnotador.set(tipo, win);
  win.on('closed', () => {
    ventanasAnotador.delete(tipo);
    avisarAnotador(tipo, false);
  });
  avisarAnotador(tipo, true);
  return true;
}
function anotadorEncima(evt, encima) {
  const win = BrowserWindow.fromWebContents(evt.sender);
  if (!win || ![...ventanasAnotador.values()].includes(win)) return false;
  win.setAlwaysOnTop(Boolean(encima), 'floating');
  return win.isAlwaysOnTop();
}

// El cronograma en su propia ventana, para verlo mientras se lleva la reunión:
// una sola, en la mitad derecha de la pantalla (lib/entre-ventanas.js). Si ya
// está abierta se trae al frente: ella sigue al proyecto de la reunión.
let ventanaCronograma = null;
function abrirCronograma(evt, proyectoId) {
  if (typeof proyectoId !== 'string' || !proyectoId) return false;
  if (ventanaCronograma && !ventanaCronograma.isDestroyed()) {
    ventanaCronograma.show();
    ventanaCronograma.focus();
    return true;
  }
  const desde = BrowserWindow.fromWebContents(evt.sender);
  const { x, y, width, height } = screen.getDisplayMatching(desde.getBounds()).workArea;
  const ancho = Math.min(width, Math.max(780, Math.round(width * 0.56)));
  ventanaCronograma = createWindow({
    ruta: `/proyectos/${encodeURIComponent(proyectoId)}/cronograma?ventana=cronograma`,
    lugar: { x: x + width - ancho, y, width: ancho, height },
  });
  ventanaCronograma.on('closed', () => { ventanaCronograma = null; });
  return true;
}

function createWindow({ ruta = null, anotador = false, lugar = null } = {}) {
  const win = new BrowserWindow({
    width: anotador ? 620 : 1440,
    height: anotador ? 820 : 900,
    minWidth: anotador ? 420 : lugar ? 780 : 1024,
    minHeight: anotador ? 480 : lugar ? 480 : 700,
    ...lugar,
    titleBarStyle: 'hiddenInset',
    // Centrado en la franja de título de 40px que cruza la ventana
    // (--window-titlebar-height, .app-titlebar): (40 - 12) / 2 = 14.
    // Mantener sincronizado si cambia esa altura.
    trafficLightPosition: { x: 16, y: 14 },
    backgroundColor: '#F1F6F5',
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  // Clic derecho con las correcciones ortográficas y la edición de siempre.
  win.webContents.on('context-menu', (_evt, params) => {
    const plantilla = plantillaMenuContextual(params, {
      reemplazar: (sugerencia) => win.webContents.replaceMisspelling(sugerencia),
      agregarAlDiccionario: (palabra) => win.webContents.session.addWordToSpellCheckerDictionary(palabra),
    });
    if (plantilla.length) Menu.buildFromTemplate(plantilla).popup({ window: win });
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    const safeUrl = safeExternalUrl(url);
    if (safeUrl) void shell.openExternal(safeUrl);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    event.preventDefault();
    const safeUrl = safeExternalUrl(url);
    if (safeUrl) void shell.openExternal(safeUrl);
  });
  if (DEV) {
    // El dev server puede rechazar la carga si aún está arrancando o si Vite
    // está reoptimizando dependencias. Sin reintento la ventana se queda en
    // blanco para siempre; con él se recupera sola en cuanto Vite responde.
    let intentos = 0;
    const cargarDev = () => win.loadURL(ruta ? `${DEV_URL}/#${ruta}` : DEV_URL).catch(() => {});
    win.webContents.on('did-fail-load', (_evt, code, desc, url, esPrincipal) => {
      if (!esPrincipal || win.isDestroyed()) return;
      if (code === -3) return; // ERR_ABORTED: navegación reemplazada, no es fallo.
      intentos += 1;
      console.error(`[arttracker] no se pudo cargar ${url || DEV_URL} (${desc}). Reintento ${intentos}/${DEV_MAX_REINTENTOS}…`);
      if (intentos > DEV_MAX_REINTENTOS) {
        console.error('[arttracker] el dev server no responde. Revisa que Vite esté corriendo en :5199.');
        return;
      }
      setTimeout(cargarDev, DEV_REINTENTO_MS);
    });
    cargarDev();
  } else {
    win.loadFile(join(__dirname, '..', 'dist', 'index.html'), ruta ? { hash: ruta } : undefined);
  }
  return win;
}

const isPrimaryInstance = registerAppLifecycle({
  app,
  BrowserWindow,
  createWindow,
  onBeforeQuit: () => reminderScheduler.clear(),
});

if (isPrimaryInstance) {
  app.whenReady().then(() => {
    // ArtTracker no necesita cámara, micrófono, geolocalización ni captura de
    // pantalla. La política deny-by-default evita permisos accidentales desde
    // contenido renderizado o dependencias futuras.
    // Sin empaquetar, el Dock mostraría el ícono de Electron; el lanzador de
    // desarrollo es el de uso diario.
    if (DEV && process.platform === 'darwin') app.dock?.setIcon(join(__dirname, '..', 'build', 'icon.png'));
    // Prueba de avisos del paquete: ARTTRACKER_AVISO_PRUEBA=1 muestra uno al abrir.
    if (process.env.ARTTRACKER_AVISO_PRUEBA === '1') {
      setTimeout(() => mostrarAviso({ id: 'prueba', title: 'ArtTracker', body: 'Aviso de prueba' }), 3000);
    }
    session.defaultSession.setPermissionCheckHandler(() => false);
    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
    ipcMain.handle('arttracker:load', loadData);
    ipcMain.handle('arttracker:save', saveData);
    ipcMain.handle('arttracker:abrir-anotador', abrirAnotador);
    ipcMain.handle('arttracker:abrir-cronograma', abrirCronograma);
    ipcMain.handle('arttracker:anotador-encima', anotadorEncima);
    ipcMain.handle('arttracker:anotadores-abiertos', () => [...ventanasAnotador.keys()]);
    ipcMain.handle('arttracker:list-backups', listBackups);
    ipcMain.handle('arttracker:restore-backup', restoreBackup);
    ipcMain.handle('arttracker:export', exportData);
    ipcMain.handle('arttracker:export-calendar', exportCalendar);
    ipcMain.handle('arttracker:export-markdown', exportMarkdown);
    ipcMain.handle('arttracker:export-portfolio', exportPortfolio);
    ipcMain.handle('arttracker:export-committee', exportCommittee);
    ipcMain.handle('arttracker:export-schedule', exportSchedule);
    ipcMain.handle('arttracker:sync-reminders', (_evt, reminders) => reminderScheduler.sync(reminders));
    ipcMain.handle('arttracker:import', importData);
    ipcMain.handle('arttracker:read-external-calendar', (_evt, url) => leerCalendarioExterno(url));
    ipcMain.handle('arttracker:reporte-estado', () => reporteRemoto.estado());
    ipcMain.handle('arttracker:reporte-conectar', (_evt, datos) => reporteRemoto.conectar(datos));
    ipcMain.handle('arttracker:reporte-olvidar', () => reporteRemoto.olvidar());
    ipcMain.handle('arttracker:reporte-publicar', (_evt, paquete) => reporteRemoto.publicar(paquete));
    ipcMain.handle('arttracker:reporte-leer', (_evt, desde) => reporteRemoto.leerReportes(desde));
    ipcMain.handle('arttracker:reporte-avisos', (_evt, desde) => reporteRemoto.leerAvisos(desde));
    ipcMain.handle('arttracker:reporte-aviso', avisoDelReporte);
    ipcMain.handle('arttracker:servidor-estado', () => servidor.estado());
    ipcMain.handle('arttracker:servidor-conectar', (_evt, enlace) => servidor.conectar(enlace));
    ipcMain.handle('arttracker:servidor-usar', (_evt, valor) => servidor.usar(valor === true));
    ipcMain.handle('arttracker:servidor-olvidar', () => servidor.olvidar());
    ipcMain.handle('arttracker:servidor-pedir', (_evt, ruta, opciones) => servidor.pedir(ruta, opciones));
    ipcMain.handle('arttracker:servidor-descargar', descargarArchivo);
    ipcMain.handle('arttracker:servidor-descargar-zip', descargarZip);
    ipcMain.handle('arttracker:servidor-guardar-copia', guardarCopiaServidor);
    ipcMain.handle('arttracker:servidor-leer-copia', async () => copia().leer((await servidor.estado()).url || null));
    ipcMain.handle('arttracker:descargar-respaldo', descargarRespaldo);
    ipcMain.handle('arttracker:open-external', (_evt, url) => {
      const safeUrl = safeExternalUrl(url);
      if (safeUrl) return shell.openExternal(safeUrl);
      return false;
    });
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}
