// Entrar sin Cloudflare Access (que pide tarjeta): enlaces personales.
//
// Cada persona abre un enlace secreto (https://<dominio>/entrar#<token>). La
// página manda el token a POST /api/entrar y, si vale, el Worker deja una
// cookie de sesión firmada (HttpOnly, 30 días). El token viaja en el
// fragmento (#) para que no quede en registros ni en el historial del servidor.
//
//   ENLACE_DUENO_HASH  secreto: SHA-256 (hex) del token del dueño (edita
//                      siempre). El token mismo no se guarda en ningún lado.
//   SESION_FIRMA       secreto aleatorio que firma las cookies; cambiarlo
//                      cierra todas las sesiones.
//   EDITORES           el primer correo nombra al dueño en /api/yo (opcional).
//
// Intentos fallidos: como mucho 10 por hora por IP (accesos/intentos/<hora>.json;
// el almacén los poda). Sin tope global, para que nadie pueda bloquear la
// entrada del dueño desde otra IP; el token de 32 bytes no se adivina.
//
// Cortar sesiones (p. ej., si se pierde el teléfono): la del dueño es una
// cookie firmada que no se consulta contra ninguna lista, así que solo cae
// rotando SESION_FIRMA (bash servicios/web/publicar.sh y responder que sí a «crear un
// enlace nuevo»: cambia el enlace y la firma). Eso cierra todas las sesiones,
// también las del equipo, cuyos enlaces siguen sirviendo para volver a entrar.
//
// Los enlaces del equipo los crea un editor (POST /api/enlaces); se guardan
// solo como hash en el almacén (accesos/enlaces.json) y se pueden revocar: la
// sesión de un enlace revocado deja de servir en la siguiente petición.
// Un enlace puede ir atado a una persona del equipo (personaId); el Worker
// une la sesión con la persona leyendo los datos en cada petición (ver
// app/src/lib/identidad.js), así que aquí solo se guarda el id.
export const CLAVE_ENLACES = 'accesos/enlaces.json';
export const COOKIE = 'at_sesion';
const DURACION = 30 * 86400;

const codificar = new TextEncoder();
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64url = (texto) => {
  const normal = texto.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(normal + '='.repeat((4 - (normal.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const correos = (lista) => String(lista ?? '').split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);

export const generarToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
export const hashToken = async (token) => hex(await crypto.subtle.digest('SHA-256', codificar.encode(String(token))));

const igual = (a, b) => {
  if (a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i += 1) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
};

const llaveFirma = (env) => crypto.subtle.importKey(
  'raw', codificar.encode(String(env.SESION_FIRMA)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'],
);

export const enlacesActivos = (env) => /^[0-9a-f]{64}$/.test(String(env.ENLACE_DUENO_HASH ?? '').trim().toLowerCase())
  && String(env.SESION_FIRMA ?? '').length >= 32;

async function leerEnlaces(bucket) {
  const objeto = await bucket.get(CLAVE_ENLACES);
  if (!objeto) return [];
  try {
    const lista = JSON.parse(await objeto.text());
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}
const guardarEnlaces = (bucket, lista) => bucket.put(CLAVE_ENLACES, JSON.stringify(lista), { httpMetadata: { contentType: 'application/json' } });
const publico = ({ hash: _hash, ...resto }) => resto;

export const listarEnlaces = async (bucket) => (await leerEnlaces(bucket)).map(publico);

// personaId: la persona del equipo a la que va el enlace (opcional). Quien
// llama ya comprobó que existe y le pasó su correo si no venía otro.
export async function crearEnlace(bucket, { nombre, correo, editor = false, creadoPor, personaId }) {
  const limpio = String(nombre ?? '').trim().slice(0, 80);
  if (!limpio) return { ok: false, error: 'Ponle un nombre al enlace (a quién es).' };
  const token = generarToken();
  const enlace = {
    id: crypto.randomUUID(),
    nombre: limpio,
    correo: String(correo ?? '').trim().toLowerCase().slice(0, 120) || null,
    editor: editor === true,
    ...(typeof personaId === 'string' && personaId.trim() ? { personaId: personaId.trim().slice(0, 80) } : {}),
    hash: await hashToken(token),
    creadoPor: creadoPor ?? null,
    creado: new Date().toISOString(),
    revocado: null,
  };
  const lista = await leerEnlaces(bucket);
  await guardarEnlaces(bucket, [...lista, enlace]);
  return { ok: true, enlace: publico(enlace), token };
}

export async function revocarEnlace(bucket, id) {
  const lista = await leerEnlaces(bucket);
  const hallado = lista.find((e) => e.id === id);
  if (!hallado) return { ok: false, error: 'No existe ese enlace.' };
  hallado.revocado ??= new Date().toISOString();
  await guardarEnlaces(bucket, lista);
  return { ok: true, enlace: publico(hallado) };
}

// Token → quién es, o null.
async function quienEsToken(token, env, bucket) {
  if (typeof token !== 'string' || token.length < 32 || token.length > 200) return null;
  const hash = await hashToken(token);
  if (igual(hash, String(env.ENLACE_DUENO_HASH).trim().toLowerCase())) return { id: 'dueno', correo: correos(env.EDITORES)[0] ?? 'dueño', editor: true };
  const enlace = (await leerEnlaces(bucket)).find((e) => !e.revocado && igual(e.hash, hash));
  return enlace ? { id: enlace.id, correo: enlace.correo ?? enlace.nombre, editor: enlace.editor } : null;
}

export const PREFIJO_INTENTOS = 'accesos/intentos/';
const MAX_POR_IP = 10;
const MAX_IPS = 5000; // tope del registro de una hora

async function intentos(bucket, ahora) {
  const clave = `${PREFIJO_INTENTOS}${new Date(ahora).toISOString().slice(0, 13)}.json`;
  const objeto = await bucket.get(clave);
  let cuenta = {};
  try { cuenta = objeto ? JSON.parse(await objeto.text()) : {}; } catch { cuenta = {}; }
  return { clave, cuenta };
}

// Devuelve { quien, cookie }, { bloqueado: true } o null (token inválido).
export async function abrirSesion(token, env, bucket, { ahora = Date.now(), ip = 'desconocida' } = {}) {
  const { clave, cuenta } = await intentos(bucket, ahora);
  if ((cuenta[ip] ?? 0) >= MAX_POR_IP) return { bloqueado: true };
  const quien = await quienEsToken(token, env, bucket);
  if (!quien) {
    if (!(ip in cuenta) && Object.keys(cuenta).length >= MAX_IPS) return null;
    cuenta[ip] = (cuenta[ip] ?? 0) + 1;
    await bucket.put(clave, JSON.stringify(cuenta), { httpMetadata: { contentType: 'application/json' } });
    return null;
  }
  const carga = b64url(codificar.encode(JSON.stringify({ ...quien, exp: Math.floor(ahora / 1000) + DURACION })));
  const firma = b64url(await crypto.subtle.sign('HMAC', await llaveFirma(env), codificar.encode(carga)));
  return { quien, cookie: `${COOKIE}=${carga}.${firma}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DURACION}` };
}

export const cerrarSesion = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

const cookieDe = (request) => {
  for (const parte of String(request.headers.get('cookie') ?? '').split(';')) {
    const [nombre, ...valor] = parte.trim().split('=');
    if (nombre === COOKIE) return valor.join('=');
  }
  return null;
};

// Cookie → { correo, editor } (+ id y personaId del enlace del equipo) o
// null. Los enlaces del equipo se revisan contra la lista en cada petición,
// para que revocar sea inmediato.
export async function quienPorSesion(request, env, bucket, { ahora = Date.now() } = {}) {
  if (!enlacesActivos(env)) return null;
  const valor = cookieDe(request);
  if (!valor) return null;
  const [carga, firma] = valor.split('.');
  if (!carga || !firma) return null;
  let valida = false;
  try {
    valida = await crypto.subtle.verify('HMAC', await llaveFirma(env), deB64url(firma), codificar.encode(carga));
  } catch {
    return null;
  }
  if (!valida) return null;
  let datos;
  try {
    datos = JSON.parse(new TextDecoder().decode(deB64url(carga)));
  } catch {
    return null;
  }
  if (typeof datos.exp !== 'number' || datos.exp < Math.floor(ahora / 1000)) return null;
  if (datos.id === 'dueno') return { correo: datos.correo, editor: true };
  const enlace = (await leerEnlaces(bucket)).find((e) => e.id === datos.id);
  if (!enlace || enlace.revocado) return null;
  return {
    id: enlace.id, correo: enlace.correo ?? enlace.nombre, editor: enlace.editor,
    ...(enlace.personaId ? { personaId: enlace.personaId } : {}),
  };
}

// La página /entrar: lee el token del fragmento, lo manda y entra a la app.
export const PAGINA_ENTRAR = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>ArtTracker · Entrar</title>
<style>body{font:16px/1.5 -apple-system,system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f6f5f2;color:#222}
input{width:100%;box-sizing:border-box;font:inherit;padding:.6rem;margin:.75rem 0;border:1px solid #ccc;border-radius:8px}
button{font:inherit;padding:.55rem 1rem;border:0;border-radius:8px;background:#222;color:#fff}
main{max-width:26rem;padding:2rem;background:#fff;border-radius:12px;box-shadow:0 1px 3px #0002}h1{font-size:1.2rem;margin:0 0 .5rem}p{margin:.25rem 0;color:#555}</style>
</head><body><main><h1>ArtTracker</h1><p id="estado">Entrando…</p>
<form id="pegar" hidden><p>En el iPhone o iPad, la app instalada no comparte la sesión con Safari: pega aquí tu enlace personal.</p>
<input id="enlace" type="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…/entrar#…" aria-label="Tu enlace personal">
<button type="submit">Entrar</button></form></main>
<script>
const estado = document.getElementById('estado');
const formulario = document.getElementById('pegar');
const tokenDe = (texto) => { try { return decodeURIComponent(String(texto).trim().split('#').pop() || ''); } catch { return ''; } };
async function entrar(token) {
  estado.textContent = 'Entrando…';
  try {
    const r = await fetch('/api/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }), credentials: 'same-origin' });
    if (r.ok) { location.replace('/'); return; }
    estado.textContent = r.status === 401 ? 'Ese enlace no sirve o fue revocado. Pide uno nuevo.'
      : r.status === 429 ? 'Demasiados intentos. Espera una hora y vuelve a abrir el enlace.'
      : 'No se pudo entrar (' + r.status + ').';
  } catch { estado.textContent = 'Sin conexión. Vuelve a intentar cuando tengas internet.'; }
  formulario.hidden = false;
}
formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  const valor = document.getElementById('enlace').value;
  document.getElementById('enlace').value = '';
  if (tokenDe(valor)) entrar(tokenDe(valor));
});
const delFragmento = () => { const t = tokenDe(location.hash.slice(1)); history.replaceState(null, '', '/entrar'); return t; };
window.addEventListener('hashchange', () => { const t = delFragmento(); if (t) entrar(t); });
const inicial = delFragmento();
if (inicial) entrar(inicial);
else { estado.textContent = 'Para entrar, abre o pega tu enlace personal de ArtTracker.'; formulario.hidden = false; }
</script></body></html>`;
