#!/usr/bin/env node
// Prueba de humo para correr justo después de desplegar ArtTracker en la web.
// Solo lee: no guarda, no crea claves, no cambia nada.
//
//   node servicios/web/scripts/humo.mjs https://arttracker.<cuenta>.workers.dev \
//     [--token <JWT de Access> | --enlace '<url>/entrar#<token>'] [--clave at_…] [--agentes]
//
// Sin --abierto, exige el acceso cerrado (lo normal): sin sesión la API dice
// «Necesitas iniciar sesión» y /entrar muestra «Entrar». --abierto solo para
// una publicación con el acceso abierto pedido a propósito.
//
// Sin Access (enlaces personales), --enlace canjea tu enlace por una sesión
// (POST /api/entrar) y usa esa cookie. Va entre comillas simples por el «#».
//
// El token de Access de tu sesión se obtiene en la Mac con cloudflared:
//   cloudflared access login https://arttracker.<cuenta>.workers.dev
//   cloudflared access token -app=https://arttracker.<cuenta>.workers.dev
// La clave de API (opcional) prueba /api/v1 con permisos reales.
// --agentes (implícito con --clave) exige las políticas Bypass de /api/v1 y
// /mcp; sin él, solo se comprueba que esas rutas no entreguen datos sin clave.
const args = process.argv.slice(2);
const base = String(args.find((a) => !a.startsWith('--')) ?? '').replace(/\/+$/, '');
const valor = (nombre) => { const i = args.indexOf(`--${nombre}`); return i >= 0 ? args[i + 1] : undefined; };
const token = valor('token') ?? process.env.ARTTRACKER_ACCESS_TOKEN;
const enlace = valor('enlace') ?? process.env.ARTTRACKER_ENLACE;
const clave = valor('clave') ?? process.env.ARTTRACKER_CLAVE;
const agentes = Boolean(clave) || args.includes('--agentes');

if (!/^https?:\/\//.test(base)) {
  console.error('Uso: node servicios/web/scripts/humo.mjs <url> [--abierto] [--token <JWT de Access> | --enlace <url#token>] [--clave at_…] [--agentes]');
  process.exit(2);
}

const resultados = [];
const anotar = (ok, texto, detalle = '') => {
  resultados.push(ok);
  console.log(`${ok ? 'PASA ' : 'FALLA'} · ${texto}${detalle ? ` (${detalle})` : ''}`);
};
let sesion = Boolean(token);
const saltar = (texto) => console.log(`  —   · ${texto} (sin ${sesion ? 'clave' : 'sesión'}; se omite)`);

const conAccess = token ? { 'cf-access-token': token } : {};
const pedir = (ruta, { headers = {}, ...resto } = {}) => fetch(`${base}${ruta}`, { redirect: 'manual', ...resto, headers });

// Huellas de secretos que nunca deben salir: tokens del reporte (32 hex),
// dirección privada de Google Calendar, claves de API.
const SECRETOS = [/calendar\.google\.com\/calendar\/ical/i, /"enlaces"\s*:\s*\{\s*"/, /"equipo"\s*:\s*"[a-f0-9]{32}"/, /\bat_[A-Za-z0-9_-]{20,}/, /REPORTE_CLAVE/];
const sinSecretos = (texto) => SECRETOS.every((re) => !re.test(texto));

async function main() {
  // 1. Sin login, nada de datos. (En localhost con ACCESO_LOCAL no hay
  // Access que probar.)
  if (/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${base}/`)) {
    console.log('  —   · sin login (localhost: modo local sin Access; se omite)');
  } else if (args.includes('--abierto')) {
    const yo = await pedir('/api/yo');
    const quien = await yo.json().catch(() => ({}));
    anotar(yo.status === 200 && quien.abierto === true, 'acceso abierto (temporal): /api/yo lo declara', `HTTP ${yo.status}`);
  } else {
    // Acceso cerrado (lo normal desde el 15 dic): sin sesión la API dice que
    // falta iniciar sesión y la app manda a «Entrar». Con Access delante,
    // todo redirige antes a su login, y eso también está cerrado.
    const alAccess = (r) => r.status >= 300 && r.status < 400 && /cloudflareaccess\.com/.test(r.headers.get('location') ?? '');
    const yo = await pedir('/api/yo');
    const quien = await yo.json().catch(() => ({}));
    anotar(quien.abierto !== true, 'el acceso abierto está apagado', quien.abierto ? '/api/yo dice abierto' : `HTTP ${yo.status}`);
    anotar(alAccess(yo) || (yo.status === 401 && /iniciar sesi[oó]n/i.test(quien.error ?? '')), 'sin login, /api/yo responde que falta iniciar sesión', `HTTP ${yo.status}`);
    for (const ruta of ['/api/datos', '/api/consulta', '/api/exportar']) {
      const r = await pedir(ruta);
      anotar(r.status !== 200, `sin login, ${ruta} no entrega datos`, `HTTP ${r.status}`);
    }
    const entrar = await pedir('/entrar');
    if (alAccess(entrar)) anotar(true, 'sin login, Access pide el correo antes de "Entrar"', `HTTP ${entrar.status}`);
    else anotar(entrar.status === 200 && /Entrar/.test(await entrar.text()), 'sin login, /entrar muestra la pantalla "Entrar"', `HTTP ${entrar.status}`);
  }

  // Enlace personal → cookie de sesión.
  if (!token && enlace) {
    // Acepta el enlace completo o solo el token (así llega el secreto ENLACE_DUENO).
    const secreto = decodeURIComponent(String(enlace).split('#').pop() ?? '');
    const r = await pedir('/api/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: secreto }) });
    const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0];
    anotar(r.status === 200 && cookie.startsWith('at_sesion='), 'el enlace personal abre sesión', `HTTP ${r.status}`);
    if (cookie) { conAccess.cookie = cookie; sesion = true; }
  }

  // 2. La app y la PWA. Sin sesión y con Access delante, todo redirige al
  // login de Access: eso también es correcto (la app no se sirve a nadie).
  const sw = await pedir('/sw.js', { headers: conAccess });
  const alLoginDeAccess = (r) => r.status >= 300 && r.status < 400 && /cloudflareaccess\.com/.test(r.headers.get('location') ?? '');
  if (!sesion && alLoginDeAccess(sw)) {
    anotar(true, 'sin sesión, Access pide el login antes de servir la app', `HTTP ${sw.status}`);
  } else if (sw.status === 200) {
    const codigo = await sw.text();
    anotar(codigo.includes("startsWith('/api')") && codigo.includes("startsWith('/mcp')"), 'el service worker excluye /api y /mcp');
    anotar(!/\/api\//.test(codigo.match(/const APP = (\[.*\]);/)?.[1] ?? ''), 'el service worker no guarda rutas de la API');
  } else {
    anotar(false, 'el service worker se sirve', `HTTP ${sw.status}${sesion ? '' : '; sin sesión, Access puede bloquearlo'}`);
  }
  const manifest = await pedir('/manifest.webmanifest', { headers: conAccess });
  if (!sesion && alLoginDeAccess(manifest)) anotar(true, 'sin sesión, el manifest también pasa por Access', `HTTP ${manifest.status}`);
  else anotar(manifest.status === 200, 'el manifest de la app se sirve', `HTTP ${manifest.status}`);

  // 3. Con login de Access.
  if (sesion) {
    const yo = await pedir('/api/yo', { headers: conAccess });
    const quien = await yo.json().catch(() => ({}));
    anotar(yo.status === 200 && quien.ok, '/api/yo reconoce la sesión', quien.correo ?? `HTTP ${yo.status}`);
    anotar(quien.editor === true, 'tu correo está entre los editores');

    const consulta = await pedir('/api/consulta', { headers: conAccess });
    const textoConsulta = await consulta.text();
    anotar(consulta.status === 200, '/api/consulta responde', `HTTP ${consulta.status}`);
    anotar(sinSecretos(textoConsulta) && !textoConsulta.includes('"ajustes"'), '/api/consulta no trae secretos ni ajustes');

    const datos = await pedir('/api/datos', { headers: conAccess });
    if (quien.editor) {
      anotar(datos.status === 200 || datos.status === 404, '/api/datos responde al editor', datos.status === 404 ? 'todavía sin datos subidos' : `etag ${datos.headers.get('etag') ?? 'ausente'}`);
      if (datos.status === 200) anotar(Boolean(datos.headers.get('etag')), '/api/datos trae etag para guardar sin pisar');
    } else {
      anotar(datos.status === 403, '/api/datos rechaza a quien no edita', `HTTP ${datos.status}`);
    }

    const exportar = await pedir('/api/exportar', { headers: conAccess });
    if (exportar.status === 200) anotar(sinSecretos(await exportar.text()), '/api/exportar no trae secretos');
    else anotar(exportar.status === 404 || exportar.status === 403, '/api/exportar responde', `HTTP ${exportar.status}`);

    const reporte = await pedir('/api/reporte/estado', { headers: conAccess });
    const estadoReporte = await reporte.json().catch(() => ({}));
    if (quien.editor) {
      anotar(reporte.status === 200 && sinSecretos(JSON.stringify(estadoReporte)), 'el reporte del equipo responde sin exponer su clave', estadoReporte.configurado ? 'conectado' : (estadoReporte.error || 'sin configurar'));
    }

    // Una escritura desde otro sitio debe rechazarse aunque haya sesión.
    // Tres barreras para no pisar nunca la cartera real aunque el chequeo de
    // origen regresione: cuerpo inválido ('{}'), etag imposible en If-Match
    // (R2 respondería 412) y, recién entonces, el rechazo esperado por origen.
    const ajena = await pedir('/api/datos', {
      method: 'PUT',
      headers: { ...conAccess, 'content-type': 'application/json', origin: 'https://otro-sitio.ejemplo', 'if-match': '"humo-nunca-coincide"' },
      body: '{}',
    });
    const porOrigen = ajena.status === 403 || ajena.status === 401;
    const detalle = porOrigen ? `HTTP ${ajena.status}`
      : [400, 412, 428].includes(ajena.status) ? `HTTP ${ajena.status}: no se escribió nada, pero el chequeo de origen no frenó la petición`
      : `HTTP ${ajena.status}`;
    anotar(porOrigen, 'un guardado desde otro sitio se rechaza por origen', detalle);
  } else {
    saltar('comprobaciones con sesión de Access');
  }

  // 4. API abierta y MCP. Sin --agentes, Access puede tapar estas rutas
  // (302/403) y eso es un despliegue válido: solo se exige que no den datos.
  const sinClave = await pedir('/api/v1/hoy');
  const mcpSinClave = await pedir('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' });
  if (agentes) {
    const openapi = await pedir('/api/v1/openapi.json');
    anotar(openapi.status === 200, 'el contrato /api/v1/openapi.json es público', `HTTP ${openapi.status}${openapi.status === 302 || openapi.status === 403 ? '; falta la política Bypass de Access para /api/v1' : ''}`);
    anotar(sinClave.status === 401, 'sin clave, /api/v1 no entrega datos', `HTTP ${sinClave.status}`);
    anotar(mcpSinClave.status === 401, 'sin clave, /mcp no responde herramientas', `HTTP ${mcpSinClave.status}`);
  } else {
    const tapado = (r) => r.status === 401 || r.status === 403 || (r.status >= 300 && r.status < 400);
    anotar(tapado(sinClave), 'sin clave, /api/v1 no entrega datos', `HTTP ${sinClave.status}`);
    anotar(tapado(mcpSinClave), 'sin clave, /mcp no responde herramientas', `HTTP ${mcpSinClave.status}`);
    console.log('  —   · contrato público y políticas Bypass de agentes (sin --agentes; se omite)');
  }
  if (clave) {
    const hoy = await pedir('/api/v1/hoy', { headers: { authorization: `Bearer ${clave}` } });
    anotar(hoy.status === 200, 'con clave, /api/v1/hoy responde', `HTTP ${hoy.status}`);
    const mcp = await pedir('/mcp', {
      method: 'POST',
      headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}',
    });
    anotar(mcp.status === 200 && (await mcp.text()).includes('"tools"'), 'con clave, el MCP lista herramientas', `HTTP ${mcp.status}`);
  } else {
    saltar('API abierta y MCP con clave');
  }

  const fallas = resultados.filter((ok) => !ok).length;
  console.log(`\n${resultados.length - fallas}/${resultados.length} comprobaciones pasan.`);
  process.exit(fallas ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
