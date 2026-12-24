// Avisos con la app cerrada en este dispositivo (24 dic 2026, chat-ch17). Se
// activan una vez en cada teléfono o computadora. El servidor está en
// servicios/web/src/avisos-telefono.js; el que los muestra, en app/pwa/plugin.js.
const paso = async (fn, sinEl = null) => { try { return await fn(); } catch { return sinEl; } };

// iPhone y iPad (que se presenta como Mac, con pantalla táctil).
export const esIPhoneOiPad = (nav) => /iPhone|iPad|iPod/.test(nav?.userAgent ?? '')
  || (/Macintosh/.test(nav?.userAgent ?? '') && (nav?.maxTouchPoints ?? 0) > 1);

export function enBytes(clave) {
  const crudo = atob(clave.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(crudo, (c) => c.charCodeAt(0));
}

const registro = (g) => paso(async () => (await g.navigator.serviceWorker.getRegistration()) ?? null);
const mismaClave = (a, b) => {
  const x = a ? new Uint8Array(a) : null;
  return Boolean(x) && x.length === b.length && x.every((v, i) => v === b[i]);
};

// 'no-disponible' | 'instalar' (iPhone y iPad: solo desde la pantalla de
// inicio) | 'bloqueado' | 'apagado' | 'encendido'
export async function estadoDeAvisos(g = globalThis) {
  if (!g.navigator?.serviceWorker) return 'no-disponible';
  const reg = await registro(g);
  if (!reg) return 'no-disponible';
  if (!g.PushManager || !g.Notification || !reg.pushManager) return esIPhoneOiPad(g.navigator) ? 'instalar' : 'no-disponible';
  if (g.Notification.permission === 'denied') return 'bloqueado';
  if (g.Notification.permission !== 'granted') return 'apagado';
  return (await paso(() => reg.pushManager.getSubscription())) ? 'encendido' : 'apagado';
}

// Se llama desde un toque: el permiso se pide antes de esperar nada más, o
// Safari lo rechaza. → { estado, error? }
export async function activarAvisos(chat, g = globalThis) {
  const permiso = await paso(() => g.Notification.requestPermission(), 'default');
  if (permiso !== 'granted') return { estado: permiso === 'denied' ? 'bloqueado' : 'apagado' };
  const reg = await registro(g);
  const r = await chat.claveDeAvisos();
  if (!reg || !r.ok) return { estado: 'apagado', error: r.error ?? 'No se pudieron activar los avisos.' };
  const clave = enBytes(r.clave);
  let nueva = false;
  const suscripcion = await paso(async () => {
    const previa = await reg.pushManager.getSubscription();
    if (previa && mismaClave(previa.options?.applicationServerKey, clave)) return previa;
    if (previa) await previa.unsubscribe();
    nueva = true;
    return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave });
  });
  if (!suscripcion) return { estado: 'apagado', error: 'Este navegador no pudo activar los avisos.' };
  const guardado = await chat.recibirAvisos(suscripcion.endpoint);
  if (guardado.ok) return { estado: 'encendido' };
  // Un corte al renovar no apaga lo que ya estaba activado.
  if (!nueva) return { estado: 'encendido' };
  await paso(() => suscripcion.unsubscribe());
  return { estado: 'apagado', error: guardado.error };
}

export async function desactivarAvisos(chat, g = globalThis) {
  const reg = await registro(g);
  const suscripcion = await paso(() => reg.pushManager.getSubscription());
  if (!suscripcion) return { estado: 'apagado' };
  // Sin conexión también se apaga: el servidor lo borra al primer aviso que rebote.
  await chat.dejarAvisos(suscripcion.endpoint);
  await paso(() => suscripcion.unsubscribe());
  return { estado: await estadoDeAvisos(g) };
}

// Al abrir la app: los avisos de este dispositivo quedan a nombre de quien entró.
export async function renovarAvisos(chat, g = globalThis) {
  if (await estadoDeAvisos(g) === 'encendido') await activarAvisos(chat, g);
}

// El número en el icono de la app, y se retiran los avisos de lo que ya se leyó.
export async function ponerAlDiaAvisos(canales, cuenta, g = globalThis) {
  await paso(() => (cuenta ? g.navigator.setAppBadge?.(cuenta) : g.navigator.clearAppBadge?.()));
  const reg = g.navigator?.serviceWorker ? await registro(g) : null;
  const conAlgo = new Set((canales ?? []).filter((c) => c.paraMi > 0).map((c) => c.id));
  for (const n of (await paso(() => reg?.getNotifications?.(), [])) ?? []) {
    if (!conAlgo.has(n.tag)) n.close();
  }
}
