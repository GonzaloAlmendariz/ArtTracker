import test from 'node:test';
import assert from 'node:assert/strict';
import { activarAvisos, estadoDeAvisos, ponerAlDiaAvisos, renovarAvisos } from './avisos-telefono.js';

const CLAVE = 'BAEC';
function dispositivo({ permiso = 'default', alPedir = 'granted', agente = 'Android', conPush = true, suscrito = false } = {}) {
  const caja = { sub: null, bajas: 0, cerrados: [], cuenta: null };
  const nuevaSub = () => ({ endpoint: 'https://fcm.googleapis.com/x', options: { applicationServerKey: Uint8Array.from([4, 1, 2]).buffer }, unsubscribe: async () => { caja.sub = null; caja.bajas += 1; } });
  if (suscrito) caja.sub = nuevaSub();
  const reg = {
    ...(conPush ? { pushManager: { getSubscription: async () => caja.sub, subscribe: async () => { caja.sub = nuevaSub(); return caja.sub; } } } : {}),
    getNotifications: async () => ['a', 'b'].map((tag) => ({ tag, close: () => caja.cerrados.push(tag) })),
  };
  const Notification = { permission: permiso, requestPermission: async () => { Notification.permission = alPedir; return alPedir; } };
  const g = { navigator: { userAgent: agente, serviceWorker: { getRegistration: async () => reg }, setAppBadge: async (n) => { caja.cuenta = n; }, clearAppBadge: async () => { caja.cuenta = 0; } }, ...(conPush ? { PushManager: class {}, Notification } : {}) };
  return { g, caja };
}
const chat = (guarda = true) => ({ claveDeAvisos: async () => ({ ok: true, clave: CLAVE }), recibirAvisos: async () => (guarda ? { ok: true } : { ok: false, error: 'Sin conexión con el servidor.' }) });

test('en iPhone, fuera de la pantalla de inicio, se pide instalar; en otro navegador sin avisos no se ofrece', async () => {
  assert.equal(await estadoDeAvisos(dispositivo({ conPush: false, agente: 'iPhone' }).g), 'instalar');
  assert.equal(await estadoDeAvisos(dispositivo({ conPush: false, agente: 'Linux' }).g), 'no-disponible');
  assert.equal(await estadoDeAvisos({ navigator: {} }), 'no-disponible');
});

test('activar, y no aceptar el permiso', async () => {
  const bien = dispositivo();
  assert.deepEqual(await activarAvisos(chat(), bien.g), { estado: 'encendido' });
  assert.equal(await estadoDeAvisos(bien.g), 'encendido');
  assert.deepEqual(await activarAvisos(chat(), dispositivo({ alPedir: 'denied' }).g), { estado: 'bloqueado' });
});

test('si el servidor no lo guarda, queda apagado; un corte al renovar no apaga lo activado', async () => {
  const nuevo = dispositivo();
  assert.equal((await activarAvisos(chat(false), nuevo.g)).estado, 'apagado');
  assert.equal(nuevo.caja.bajas, 1);
  const viejo = dispositivo({ permiso: 'granted', suscrito: true });
  await renovarAvisos(chat(false), viejo.g);
  assert.equal(viejo.caja.bajas, 0);
});

test('al leer se retira el aviso y baja la cuenta del icono', async () => {
  const { g, caja } = dispositivo({ permiso: 'granted', suscrito: true });
  await ponerAlDiaAvisos([{ id: 'a', paraMi: 1 }, { id: 'b' }], 1, g);
  assert.deepEqual([caja.cerrados, caja.cuenta], [['b'], 1]);
});
