// Drive y el mapa de carpetas (tanda 5), con respuestas de Drive falsas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { generarToken, hashToken } from '../src/enlaces.js';
import { _olvidarToken, ALCANCE, URL_ARCHIVOS, URL_TOKEN } from '../src/drive.js';
import { r2Falso } from './r2-falso.mjs';
import { carteraFicticia } from '../../../app/src/lib/fixtures/cartera-ficticia.js';
import { migrarDatos } from '../../../app/src/lib/domain.js';

const CARPETA = 'application/vnd.google-apps.folder';
const TOKEN_DUENO = generarToken();
const BASE = 'https://arttracker.ejemplo.com';
const RAIZ = 'raizProyecto001';

// Llave de una cuenta de servicio falsa.
const { privateKey, publicKey } = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
);
const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', privateKey)).toString('base64').replace(/.{64}/g, '$&\n')}\n-----END PRIVATE KEY-----\n`;
const CUENTA = JSON.stringify({ client_email: 'lector@proyecto-falso.iam.gserviceaccount.com', private_key: pem });

// Un Drive falso: árbol por carpeta padre.
function driveFalso(arbol, { sinRed = null, paginasSinFin = false } = {}) {
  const llamadas = { token: 0, archivos: 0, cuerpos: [] };
  const fetchImpl = async (url, opciones = {}) => {
    if (sinRed?.activo && url.startsWith(URL_ARCHIVOS)) throw new TypeError('fetch failed');
    if (url === URL_TOKEN) {
      llamadas.token += 1;
      const cuerpo = new URLSearchParams(opciones.body);
      llamadas.cuerpos.push(Object.fromEntries(cuerpo));
      if (cuerpo.get('grant_type') === 'refresh_token') {
        return cuerpo.get('refresh_token') === 'refresco-bueno'
          ? Response.json({ access_token: 'tok-dueno', expires_in: 3600 })
          : Response.json({ error: 'invalid_grant' }, { status: 400 });
      }
      const [cab, carga, firma] = cuerpo.get('assertion').split('.');
      const valida = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, Buffer.from(firma, 'base64url'), new TextEncoder().encode(`${cab}.${carga}`));
      const datos = JSON.parse(Buffer.from(carga, 'base64url').toString());
      if (!valida || datos.scope !== ALCANCE || datos.aud !== URL_TOKEN) return Response.json({ error: 'invalid_grant' }, { status: 400 });
      return Response.json({ access_token: 'tok-sa', expires_in: 3600 });
    }
    if (url.startsWith(URL_ARCHIVOS)) {
      llamadas.archivos += 1;
      if (!String(opciones.headers?.authorization).startsWith('Bearer tok-')) return new Response('', { status: 401 });
      const direccion = new URL(url);
      const unico = direccion.pathname.match(/\/files\/([^/]+)$/);
      if (unico) {
        const id = decodeURIComponent(unico[1]);
        return id in arbol ? Response.json({ id, mimeType: CARPETA }) : new Response('', { status: 404 });
      }
      const padres = [...direccion.searchParams.get('q').matchAll(/'([^']+)' in parents/g)].map((m) => m[1]);
      if (paginasSinFin) {
        const n = Number(direccion.searchParams.get('pageToken') ?? 0);
        return Response.json({ files: Array.from({ length: 1000 }, (_, i) => ({ ...a(`p${n}-${i}`, `Archivo ${n}-${i}.pdf`), parents: [padres[0]] })), nextPageToken: String(n + 1) });
      }
      return Response.json({ files: padres.flatMap((p) => (arbol[p] ?? []).map((x) => ({ ...x, parents: [p] }))) });
    }
    throw new Error(`URL inesperada: ${url}`);
  };
  return { fetchImpl, llamadas };
}

const f = (id, name) => ({ id, name, mimeType: CARPETA, modifiedTime: '2026-12-10T10:00:00Z' });
const a = (id, name) => ({ id, name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', modifiedTime: '2026-12-14T15:30:00Z', webViewLink: `https://drive.google.com/file/d/${id}` });
const arbolReal = () => ({
  [RAIZ]: [f('c1', '1. Propuesta'), f('c4', '4. Sistematización'), f('c5', '5. Informes'), f('cv', 'Varios'), a('suelto', 'Acta suelta.docx')],
  c1: [a('p1', 'Propuesta técnica.pdf')],
  c4: [f('c4b', 'Bases'), a('s1', 'Codificación.xlsx')],
  c4b: [a('s2', 'Base final.xlsx')],
  c5: [a('i1', 'Informe preliminar.docx')],
  cv: [a('v1', 'Foto.jpg')],
});

const cartera = () => {
  const d = migrarDatos(carteraFicticia());
  d.proyectos[0].driveUrl = `https://drive.google.com/drive/folders/${RAIZ}?usp=sharing`;
  d.ajustes = { ...d.ajustes, drive: { mapa: [{ numero: 1, nombre: 'Propuesta' }, { numero: 4 }, { numero: 5 }, { numero: 2, nombre: 'Instrumento' }] } };
  return d;
};

async function preparar(extra, arbol = arbolReal(), opcionesDrive = {}) {
  _olvidarToken();
  const drive = driveFalso(arbol, opcionesDrive);
  const worker = crearWorker({ fetchImpl: drive.fetchImpl });
  const env = {
    ENLACE_DUENO_HASH: await hashToken(TOKEN_DUENO), SESION_FIRMA: 'f'.repeat(48), EDITORES: 'dueno@ejemplo.com',
    DATOS: r2Falso(), ASSETS: { fetch: async () => new Response('app') }, ...extra,
  };
  const pedir = (ruta, { metodo = 'GET', cuerpo, cookie, cabeceras = {} } = {}) => {
    const headers = new Headers({ 'sec-fetch-site': 'same-origin', 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
    if (cookie) headers.set('cookie', cookie);
    if (cuerpo !== undefined) headers.set('content-type', 'application/json');
    return worker.fetch(new Request(`${BASE}${ruta}`, { method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }), env);
  };
  const entrada = await pedir('/api/entrar', { metodo: 'POST', cuerpo: { token: TOKEN_DUENO } });
  const cookie = entrada.headers.get('set-cookie').split(';')[0];
  const datos = cartera();
  assert.equal((await pedir('/api/datos', { metodo: 'PUT', cookie, cuerpo: datos, cabeceras: { 'if-none-match': '*' } })).status, 200);
  return { env, pedir, cookie, drive, proyectoId: datos.proyectos[0].id, arbol };
}

const SA = { DRIVE_MODO: 'cuenta_servicio', DRIVE_CUENTA_SERVICIO: CUENTA };

test('sin conexión configurada, Drive dice que no está conectado', async () => {
  const { pedir, cookie, proyectoId } = await preparar({});
  assert.deepEqual(await (await pedir('/api/drive', { cookie })).json(), { ok: true, conectado: false, modo: null, puedeConectar: false });
  const r = await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).codigo, 'sin_configurar');
  const aMedias = await preparar({ DRIVE_MODO: 'cuenta_servicio', DRIVE_CUENTA_SERVICIO: '{no es json' });
  assert.equal((await (await aMedias.pedir('/api/drive', { cookie: aMedias.cookie })).json()).conectado, false);
});

test('con cuenta de servicio: arma el mapa por número, con etiquetas, faltantes y archivos fuera del mapa', async () => {
  const { pedir, cookie, proyectoId, drive } = await preparar(SA);
  const estado = await (await pedir('/api/drive', { cookie })).json();
  assert.deepEqual(estado, { ok: true, conectado: true, modo: 'cuenta_servicio', correo: 'lector@proyecto-falso.iam.gserviceaccount.com', puedeConectar: false });

  const r = await (await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie })).json();
  assert.equal(r.ok, true);
  assert.equal(r.desdeCopia, false);
  const { lectura } = r;
  assert.equal(lectura.raizId, RAIZ);
  assert.deepEqual(lectura.carpetas.map((c) => [c.numero, c.nombre, c.etiqueta]), [
    [1, '1. Propuesta', 'Propuesta'], [4, '4. Sistematización', '4. Sistematización'], [5, '5. Informes', '5. Informes'],
  ]);
  assert.deepEqual(lectura.faltantes, [2], 'la 2 está en el mapa pero no en Drive');
  const sist = lectura.carpetas.find((c) => c.numero === 4);
  assert.deepEqual(sist.archivos.map((x) => [x.nombre, x.ruta]), [['Codificación.xlsx', []], ['Base final.xlsx', ['Bases']]]);
  assert.equal(sist.archivos[0].modificado, '2026-12-14T15:30:00Z');
  assert.deepEqual(lectura.fueraDelMapa.map((x) => [x.nombre, x.ruta]), [['Foto.jpg', ['Varios']], ['Acta suelta.docx', []]]);
  assert.equal(drive.llamadas.token, 1);
  assert.equal(drive.llamadas.cuerpos[0].grant_type, 'urn:ietf:params:oauth:grant-type:jwt-bearer');
});

test('la lectura dura unos minutos; «Actualizar ahora» vuelve a leer y renombrar no rompe el mapa', async () => {
  const { pedir, cookie, proyectoId, drive, arbol } = await preparar(SA);
  await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie });
  const antes = drive.llamadas.archivos;
  const copia = await (await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie })).json();
  assert.equal(copia.desdeCopia, true);
  assert.equal(drive.llamadas.archivos, antes, 'fresca: no vuelve a Drive');

  // Alguien renombra «4. Sistematización».
  arbol[RAIZ][1] = f('c4', 'Sistematización (final)');
  assert.equal((await pedir(`/api/drive/proyectos/${proyectoId}/actualizar`, { metodo: 'GET', cookie })).status, 405);
  const nueva = await (await pedir(`/api/drive/proyectos/${proyectoId}/actualizar`, { metodo: 'POST', cookie })).json();
  assert.equal(nueva.desdeCopia, false);
  const cuatro = nueva.lectura.carpetas.find((c) => c.numero === 4);
  assert.deepEqual([cuatro.id, cuatro.nombre, cuatro.renombrada], ['c4', 'Sistematización (final)', true]);
  assert.ok(!nueva.lectura.fueraDelMapa.some((x) => x.nombre === 'Codificación.xlsx'), 'sus archivos siguen en la 4');
});

test('si Drive deja de dar permiso, devuelve la última lectura con el error', async () => {
  const { pedir, cookie, proyectoId, arbol } = await preparar(SA);
  await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie });
  delete arbol[RAIZ];
  const r = await (await pedir(`/api/drive/proyectos/${proyectoId}/actualizar`, { metodo: 'POST', cookie })).json();
  assert.equal(r.desdeCopia, true);
  assert.equal(r.error.codigo, 'sin_permiso');
  assert.equal(r.lectura.raizId, RAIZ);
  // Sin lectura anterior, el error sale como tal.
  const otro = await preparar(SA, {});
  const sin = await otro.pedir(`/api/drive/proyectos/${otro.proyectoId}`, { cookie: otro.cookie });
  assert.equal(sin.status, 502);
  assert.equal((await sin.json()).codigo, 'sin_permiso');
});

test('con la cuenta del dueño se usa el token de refresco; uno malo da un error claro', async () => {
  const dueno = { DRIVE_MODO: 'dueno', DRIVE_CLIENT_ID: 'cliente', DRIVE_CLIENT_SECRET: 'secreto', DRIVE_REFRESH_TOKEN: 'refresco-bueno' };
  const { pedir, cookie, proyectoId, drive } = await preparar(dueno);
  assert.deepEqual(await (await pedir('/api/drive', { cookie })).json(), { ok: true, conectado: true, modo: 'dueno', puedeConectar: false });
  const r = await (await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie })).json();
  assert.equal(r.lectura.carpetas.length, 3);
  assert.equal(drive.llamadas.cuerpos[0].grant_type, 'refresh_token');

  const malo = await preparar({ ...dueno, DRIVE_REFRESH_TOKEN: 'vencido' });
  const e = await malo.pedir(`/api/drive/proyectos/${malo.proyectoId}`, { cookie: malo.cookie });
  assert.equal(e.status, 502);
  assert.equal((await e.json()).codigo, 'credencial');
});

test('solo coordinación lee Drive; un proyecto sin enlace o inexistente se explica', async () => {
  const { pedir, cookie, env } = await preparar(SA);
  assert.equal((await pedir('/api/drive/proyectos/no-existe', { cookie })).status, 404);
  const d = cartera();
  const sinEnlace = d.proyectos[1].id;
  const r = await pedir(`/api/drive/proyectos/${sinEnlace}`, { cookie });
  assert.equal(r.status, 502);
  assert.equal((await r.json()).codigo, 'sin_carpeta');
  const consulta = await (await pedir('/api/enlaces', { metodo: 'POST', cookie, cuerpo: { nombre: 'Equipo' } })).json();
  const token = consulta.url.split('#')[1];
  const worker = crearWorker();
  const entrada = await worker.fetch(new Request(`${BASE}/api/entrar`, { method: 'POST', headers: { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' }, body: JSON.stringify({ token }) }), env);
  const cookieEquipo = entrada.headers.get('set-cookie').split(';')[0];
  assert.equal((await pedir('/api/drive', { cookie: cookieEquipo })).status, 403);
});

test('un corte de red devuelve la última lectura con el error, no un 500', async () => {
  const sinRed = { activo: false };
  const { pedir, cookie, proyectoId } = await preparar(SA, arbolReal(), { sinRed });
  await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie });
  sinRed.activo = true;
  const r = await pedir(`/api/drive/proyectos/${proyectoId}/actualizar`, { metodo: 'POST', cookie });
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.deepEqual([cuerpo.desdeCopia, cuerpo.error.codigo], [true, 'red']);
  assert.equal(cuerpo.lectura.raizId, RAIZ);
});

test('si Drive tiene más elementos que el tope, la lectura queda marcada como incompleta', async () => {
  const { pedir, cookie, proyectoId } = await preparar(SA, { [RAIZ]: [] }, { paginasSinFin: true });
  const { lectura } = await (await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie })).json();
  assert.equal(lectura.incompleto, true);
  assert.equal(lectura.fueraDelMapa.length, 3000);
});

test('una carpeta más honda que el límite deja la lectura incompleta', async () => {
  const arbol = { [RAIZ]: [f('c4', '4. Sist')], c4: [f('n1', 'a')], n1: [f('n2', 'b')], n2: [f('n3', 'c')], n3: [f('n4', 'd')], n4: [a('hondo', 'Hondo.pdf')] };
  const { pedir, cookie, proyectoId } = await preparar(SA, arbol);
  const { lectura } = await (await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie })).json();
  assert.equal(lectura.incompleto, true);
});

test('si el proyecto cambia de carpeta y la nueva falla, no muestra la lectura de la carpeta vieja', async () => {
  const { pedir, cookie, proyectoId } = await preparar(SA);
  await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie });
  const leido = await (await pedir('/api/datos', { cookie })).json();
  const datos = leido.datos ?? leido;
  datos.proyectos[0].driveUrl = 'https://drive.google.com/drive/folders/otraCarpetaSinPermiso';
  const etag = (await pedir('/api/datos', { cookie })).headers.get('etag');
  assert.equal((await pedir('/api/datos', { metodo: 'PUT', cookie, cuerpo: datos, cabeceras: { 'if-match': etag } })).status, 200);
  const r = await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie });
  assert.equal(r.status, 502);
  assert.equal((await r.json()).codigo, 'sin_permiso');
});

test('muchas subcarpetas se leen por niveles, dentro del presupuesto de peticiones', async () => {
  const sub = Array.from({ length: 60 }, (_, i) => f(`s${i}`, `Sub ${i}`));
  const arbol = { [RAIZ]: [f('c4', '4. Sist')], c4: sub, ...Object.fromEntries(sub.map((x) => [x.id, [a(`a-${x.id}`, `Archivo ${x.id}.pdf`)]])) };
  const { pedir, cookie, proyectoId, drive } = await preparar(SA, arbol);
  const { lectura } = await (await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie })).json();
  assert.equal(lectura.incompleto, false);
  assert.equal(lectura.carpetas[0].archivos.length, 60);
  assert.ok(drive.llamadas.archivos <= 6, `pocas peticiones: ${drive.llamadas.archivos}`);
});

test('si el presupuesto se acaba, la lectura queda incompleta en vez de fallar', async () => {
  // Una cadena de carpetas sueltas, cada una con mucho contenido paginado.
  const { pedir, cookie, proyectoId, drive } = await preparar(SA, { [RAIZ]: [] }, { paginasSinFin: true });
  const { lectura } = await (await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie })).json();
  assert.equal(lectura.incompleto, true);
  assert.ok(drive.llamadas.archivos <= 30);
});
