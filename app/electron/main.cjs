const { app, BrowserWindow, ipcMain, dialog, shell, session, Notification, Menu, safeStorage } = require('electron');
const { plantillaMenuContextual } = require('./menu-contextual.cjs');
const { readFile, writeFile, unlink } = require('node:fs/promises');
const { join } = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const os = require('node:os');

const execFileAsync = promisify(execFile);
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
  notification.show();
}
const reminderScheduler = createReminderScheduler({ notify: mostrarAviso });

// Reporte del equipo: la dirección del servicio y la clave del dueño se
// guardan aparte de los datos, con la clave cifrada por el sistema.
const reporteConfigPath = () => join(dataDir(), 'reporte-equipo.json');
const reporteRemoto = createReporteRemoto({
  leer: () => readFile(reporteConfigPath(), 'utf8'),
  escribir: (texto) => writeFile(reporteConfigPath(), texto, { encoding: 'utf8', mode: 0o600 }),
  cifrar: (texto) => (safeStorage.isEncryptionAvailable()
    ? `s:${safeStorage.encryptString(texto).toString('base64')}`
    : `p:${texto}`),
  descifrar: (texto) => (texto.startsWith('s:')
    ? safeStorage.decryptString(Buffer.from(texto.slice(2), 'base64'))
    : texto.slice(2)),
});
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
const TIPOS_ANOTADOR = new Set(['reporte', 'semanal', 'particular']);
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

function createWindow({ ruta = null, anotador = false } = {}) {
  const win = new BrowserWindow({
    width: anotador ? 620 : 1440,
    height: anotador ? 820 : 900,
    minWidth: anotador ? 420 : 1024,
    minHeight: anotador ? 480 : 700,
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

// Publicación web: sube el snapshot redactado al repositorio de GitHub Pages
// ya configurado (userData/web-publish.json) usando la CLI gh (Contents API).
// No maneja tokens: gh autentica con su propio keyring. Solo actualiza datos;
// el sitio se compila y publica una vez desde la terminal.
const GH_PATH_EXTRA = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'];
function ghEnv() {
  return { ...process.env, PATH: `${process.env.PATH ?? ''}:${GH_PATH_EXTRA.join(':')}` };
}

async function leerConfigPublicacion() {
  try {
    const cfg = JSON.parse(await readFile(join(dataDir(), 'web-publish.json'), 'utf8'));
    if (!cfg.owner || !cfg.repo) return null;
    return {
      owner: String(cfg.owner),
      repo: String(cfg.repo),
      branch: String(cfg.branch || 'main'),
      path: String(cfg.path || 'snapshot.json'),
      url: cfg.url ? String(cfg.url) : `https://${String(cfg.owner).toLowerCase()}.github.io/${cfg.repo}/`,
    };
  } catch {
    return null;
  }
}

async function publishWebSnapshot(_evt, snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || !Array.isArray(snapshot.proyectos)) {
    return { ok: false, error: 'Los datos que se iban a publicar no son válidos. Recarga la vista e inténtalo de nuevo.' };
  }
  const cfg = await leerConfigPublicacion();
  if (!cfg) {
    return { ok: false, error: 'Aún no hay un sitio configurado. Publícalo una vez desde la terminal (npm run publicar:web) e inténtalo de nuevo.' };
  }
  const env = ghEnv();
  const contentB64 = Buffer.from(JSON.stringify(snapshot), 'utf8').toString('base64');

  // Sha actual del archivo (si existe) para actualizarlo; sin sha => se crea.
  let sha = null;
  try {
    const { stdout } = await execFileAsync('gh', ['api', `repos/${cfg.owner}/${cfg.repo}/contents/${cfg.path}?ref=${cfg.branch}`, '--jq', '.sha'], { env });
    sha = stdout.trim() || null;
  } catch {
    sha = null;
  }

  const body = {
    message: 'Actualiza el cronograma publicado',
    content: contentB64,
    branch: cfg.branch,
    author: { name: 'Claude', email: 'noreply@anthropic.com' },
    committer: { name: 'Claude', email: 'noreply@anthropic.com' },
    ...(sha ? { sha } : {}),
  };
  const bodyFile = join(os.tmpdir(), `arttracker-publish-${Date.now()}.json`);
  try {
    await writeFile(bodyFile, JSON.stringify(body), { encoding: 'utf8', mode: 0o600 });
    await execFileAsync('gh', ['api', '--method', 'PUT', `repos/${cfg.owner}/${cfg.repo}/contents/${cfg.path}`, '--input', bodyFile], { env });
    return { ok: true, url: cfg.url };
  } catch (error) {
    const msg = error?.code === 'ENOENT'
      ? 'No se encontró GitHub CLI (gh). Instálalo y autentícate (gh auth login) para publicar desde la app.'
      : (error?.stderr || error?.message || String(error));
    return { ok: false, error: String(msg).slice(0, 400) };
  } finally {
    await unlink(bodyFile).catch(() => {});
  }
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
    session.defaultSession.setPermissionCheckHandler(() => false);
    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
    ipcMain.handle('arttracker:load', loadData);
    ipcMain.handle('arttracker:save', saveData);
    ipcMain.handle('arttracker:abrir-anotador', abrirAnotador);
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
    ipcMain.handle('arttracker:publish-web-snapshot', publishWebSnapshot);
    ipcMain.handle('arttracker:import', importData);
    ipcMain.handle('arttracker:read-external-calendar', (_evt, url) => leerCalendarioExterno(url));
    ipcMain.handle('arttracker:reporte-estado', () => reporteRemoto.estado());
    ipcMain.handle('arttracker:reporte-conectar', (_evt, datos) => reporteRemoto.conectar(datos));
    ipcMain.handle('arttracker:reporte-olvidar', () => reporteRemoto.olvidar());
    ipcMain.handle('arttracker:reporte-publicar', (_evt, paquete) => reporteRemoto.publicar(paquete));
    ipcMain.handle('arttracker:reporte-leer', (_evt, desde) => reporteRemoto.leerReportes(desde));
    ipcMain.handle('arttracker:reporte-avisos', (_evt, desde) => reporteRemoto.leerAvisos(desde));
    ipcMain.handle('arttracker:reporte-aviso', avisoDelReporte);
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
