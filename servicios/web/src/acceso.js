// Quién llama. Delante del Worker va Cloudflare Access (login por correo): cada
// petición que llega trae el JWT firmado en `Cf-Access-Jwt-Assertion`. Aquí se
// verifica la firma (RS256 con las llaves públicas del equipo de Access), la
// audiencia y la vigencia, y se decide si el correo edita o solo consulta.
//
// Variables (wrangler.toml / secretos):
//   ACCESS_EQUIPO   nombre del equipo de Access (<equipo>.cloudflareaccess.com)
//   ACCESS_AUD      «Application Audience (AUD) Tag» de la aplicación de Access
//   EDITORES        correos que pueden cambiar datos, separados por comas
//   ACCESO_LOCAL    «solo-localhost»: sin Access, y solo para http://localhost

const texto = new TextDecoder();
const base64url = (segmento) => {
  const normal = segmento.replace(/-/g, '+').replace(/_/g, '/');
  const relleno = normal + '='.repeat((4 - (normal.length % 4)) % 4);
  return Uint8Array.from(atob(relleno), (c) => c.charCodeAt(0));
};
const jsonDe = (segmento) => JSON.parse(texto.decode(base64url(segmento)));

const correos = (lista) => String(lista ?? '').split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);

// Llaves públicas por dirección (Access y Google), una hora en memoria.
let cacheLlaves = new Map();

async function llavesDe(url, fetchImpl) {
  const guardadas = cacheLlaves.get(url);
  if (guardadas && guardadas.hasta > Date.now()) return guardadas.llaves;
  const respuesta = await fetchImpl(url);
  if (!respuesta.ok) throw new Error(`No se pudieron leer las llaves públicas (${respuesta.status}).`);
  const { keys = [] } = await respuesta.json();
  const llaves = new Map();
  for (const jwk of keys) {
    if (jwk.kty !== 'RSA' || !jwk.kid) continue;
    llaves.set(jwk.kid, await crypto.subtle.importKey(
      'jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'],
    ));
  }
  cacheLlaves.set(url, { hasta: Date.now() + 60 * 60 * 1000, llaves });
  return llaves;
}

export function _olvidarLlaves() {
  cacheLlaves = new Map();
}

// Un JWT RS256 firmado con alguna de las llaves publicadas en `url`.
// Devuelve su carga o null (formato roto, otro algoritmo, llave desconocida o
// firma inválida). Quien llama revisa emisor, audiencia y vigencia.
export async function cargaFirmada(token, url, fetchImpl = fetch) {
  const partes = String(token ?? '').split('.');
  if (partes.length !== 3) return null;
  let cabecera;
  let carga;
  try {
    cabecera = jsonDe(partes[0]);
    carga = jsonDe(partes[1]);
  } catch {
    return null;
  }
  if (cabecera?.alg !== 'RS256' || !carga || typeof carga !== 'object') return null;
  const llave = (await llavesDe(url, fetchImpl)).get(cabecera.kid);
  if (!llave) return null;
  let firmaValida = false;
  try {
    firmaValida = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5', llave, base64url(partes[2]), new TextEncoder().encode(`${partes[0]}.${partes[1]}`),
    );
  } catch {
    return null;
  }
  return firmaValida ? carga : null;
}

export async function verificarJwt(token, { equipo, aud, ahora = Date.now(), fetchImpl = fetch }) {
  const emisor = `https://${equipo}.cloudflareaccess.com`;
  const carga = await cargaFirmada(token, `${emisor}/cdn-cgi/access/certs`, fetchImpl);
  if (!carga) return null;
  const audiencias = Array.isArray(carga.aud) ? carga.aud : [carga.aud];
  const segundos = Math.floor(ahora / 1000);
  if (!audiencias.includes(aud)) return null;
  if (carga.iss !== emisor) return null;
  if (typeof carga.exp !== 'number' || carga.exp < segundos) return null;
  if (typeof carga.nbf === 'number' && carga.nbf > segundos + 60) return null;
  if (typeof carga.email !== 'string' || !carga.email) return null;
  return carga;
}

export const accesoAbierto = (env) => String(env.ACCESO_ABIERTO ?? '').trim().toLowerCase() === 'si';

// Devuelve { correo, editor } o null si la petición no viene autenticada.
export async function quienLlama(request, env, { fetchImpl = fetch, ahora = Date.now() } = {}) {
  const url = new URL(request.url);
  if (env.ACCESO_LOCAL === 'solo-localhost') {
    const local = ['localhost', '127.0.0.1'].includes(url.hostname) && url.protocol === 'http:';
    if (!local) return null;
    const correo = correos(env.EDITORES)[0] ?? 'local@localhost';
    return { correo, editor: true };
  }
  // Acceso abierto (temporal): cualquiera que abra la dirección edita. Se
  // enciende solo con la variable ACCESO_ABIERTO=si que pasa el flujo de
  // publicación (variable del repositorio); al publicar sin ella, se apaga.
  if (accesoAbierto(env)) return { correo: correos(env.EDITORES)[0] ?? 'acceso abierto', editor: true, abierto: true };
  if (!env.ACCESS_EQUIPO || !env.ACCESS_AUD) return null;
  const carga = await verificarJwt(request.headers.get('cf-access-jwt-assertion'), {
    equipo: env.ACCESS_EQUIPO, aud: env.ACCESS_AUD, fetchImpl, ahora,
  });
  if (!carga) return null;
  const correo = carga.email.toLowerCase();
  return { correo, editor: correos(env.EDITORES).includes(correo) };
}
