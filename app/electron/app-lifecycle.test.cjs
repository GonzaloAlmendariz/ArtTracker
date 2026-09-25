const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const test = require('node:test');
const { registerAppLifecycle } = require('./app-lifecycle.cjs');

function createApp({ hasLock = true } = {}) {
  const app = new EventEmitter();
  app.quitCalls = 0;
  app.requestSingleInstanceLock = () => hasLock;
  app.quit = () => { app.quitCalls += 1; };
  return app;
}

test('la instancia secundaria termina sin registrar el ciclo principal', () => {
  const app = createApp({ hasLock: false });
  const registered = registerAppLifecycle({
    app,
    BrowserWindow: { getAllWindows: () => [] },
    createWindow: () => assert.fail('no debe crear una ventana'),
    onBeforeQuit: () => assert.fail('no debe registrar limpieza'),
  });

  assert.equal(registered, false);
  assert.equal(app.quitCalls, 1);
  assert.equal(app.listenerCount('second-instance'), 0);
});

test('un segundo lanzamiento restaura y enfoca la ventana existente', () => {
  const calls = [];
  const win = {
    isMinimized: () => true,
    restore: () => calls.push('restore'),
    show: () => calls.push('show'),
    focus: () => calls.push('focus'),
  };
  const app = createApp();
  const registered = registerAppLifecycle({
    app,
    BrowserWindow: { getAllWindows: () => [win] },
    createWindow: () => assert.fail('debe reutilizar la ventana existente'),
    onBeforeQuit: () => {},
  });

  app.emit('second-instance');

  assert.equal(registered, true);
  assert.deepEqual(calls, ['restore', 'show', 'focus']);
});

test('un segundo lanzamiento recrea la ventana si todavía no existe', () => {
  const app = createApp();
  let createCalls = 0;
  registerAppLifecycle({
    app,
    BrowserWindow: { getAllWindows: () => [] },
    createWindow: () => { createCalls += 1; },
    onBeforeQuit: () => {},
  });

  app.emit('second-instance');

  assert.equal(createCalls, 1);
});

test('cerrar la última ventana termina ArtTracker y ejecuta la limpieza', () => {
  const app = createApp();
  let cleanupCalls = 0;
  registerAppLifecycle({
    app,
    BrowserWindow: { getAllWindows: () => [] },
    createWindow: () => {},
    onBeforeQuit: () => { cleanupCalls += 1; },
  });

  app.emit('window-all-closed');
  app.emit('before-quit');

  assert.equal(app.quitCalls, 1);
  assert.equal(cleanupCalls, 1);
});
