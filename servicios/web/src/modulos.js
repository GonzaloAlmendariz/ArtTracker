// Montaje de los módulos del frente C (app/src/lib/operaciones): la API
// abierta (/api/v1/*) y el MCP (/mcp). Ambos son manejadores
// fetch(Request) → Response que necesitan un almacén y un autenticador; aquí
// se les da uno sobre R2.
//
// Estas rutas NO pasan por el login de Access (los agentes no pueden): cada
// petición se autentica con una clave personal revocable («at_…»), creada por
// un editor desde /api/claves. Solo se guarda el hash.
//
// Almacén (contrato de operaciones/servicio.js):
//   leer()     → { datos (ya migrados), version }        version = etag sin comillas
//   escribir({ datos, versionAnterior, registros })      → { version }
//              si otro guardó antes, lanza { codigo: 'conflicto_version' }
//   Los registros (bitácora de operaciones) se guardan en
//   operaciones/<AAAA-MM-DD>/<instante>-<aleatorio>.json, hasta la fase del
//   Durable Object.
import { crearManejadorApi } from '../../../app/src/lib/operaciones/http.js';
import { crearManejadorMcp } from '../../../app/src/lib/operaciones/mcp.js';
import { autenticadorPorClaves, generarClave } from '../../../app/src/lib/operaciones/servicio.js';
import { migrarDatos } from '../../../app/src/lib/domain.js';
import { seedData } from '../../../app/src/lib/seed.js';
import { escribir, horaLima, leer } from './datos.js';
import { bucketDe } from './almacen-do.js';

export const CLAVE_CLAVES = 'claves/api.json';
export const PREFIJO_OPERACIONES = 'operaciones/';
// «proponer»: además de leer, solo propuestas.crear (la persona las acepta).
const ALCANCES = [['leer'], ['leer', 'proponer'], ['leer', 'escribir']];

const sinComillas = (etag) => String(etag ?? '').replace(/^W\//, '').replace(/"/g, '') || null;

export function almacenR2(bucket) {
  return {
    async leer() {
      const leido = await leer(bucket);
      if (!leido) return { datos: migrarDatos(seedData()), version: null };
      return { datos: migrarDatos(JSON.parse(leido.texto)), version: sinComillas(leido.etag) };
    },
    async escribir({ datos, versionAnterior, registros = [] }) {
      // Un agente no crea la cartera: si el dueño todavía no subió sus datos,
      // escribir crearía un documento vacío y su primera subida chocaría.
      if (!versionAnterior) {
        const error = new Error('Todavía no hay datos en la nube: sube tus datos desde la app antes de escribir por la API.');
        error.codigo = 'conflicto';
        throw error;
      }
      const condicion = { etag: `"${versionAnterior}"` };
      const resultado = await escribir(bucket, JSON.stringify(datos), condicion);
      if (!resultado.ok) {
        const error = new Error(resultado.error);
        error.codigo = resultado.estado === 412 ? 'conflicto_version' : 'invalida';
        throw error;
      }
      if (registros.length) {
        const ahora = Date.now();
        const aleatorio = crypto.randomUUID().slice(0, 8);
        await bucket.put(
          `${PREFIJO_OPERACIONES}${horaLima(ahora).slice(0, 10)}/${new Date(ahora).toISOString()}-${aleatorio}.json`,
          JSON.stringify(registros),
          { httpMetadata: { contentType: 'application/json' } },
        );
      }
      return { version: sinComillas(resultado.etag) };
    },
  };
}

// ── Claves de API ──────────────────────────────────────────────────────────
export async function leerClaves(bucket) {
  const objeto = await bucket.get(CLAVE_CLAVES);
  if (!objeto) return [];
  try {
    const lista = JSON.parse(await objeto.text());
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

const publica = ({ hash: _hash, ...clave }) => clave;

export async function listarClaves(bucket) {
  return (await leerClaves(bucket)).map(publica);
}

export async function crearClave(bucket, { nombre, alcance, creadaPor }) {
  const limpio = String(nombre ?? '').trim().slice(0, 80);
  if (!limpio) return { ok: false, estado: 400, error: 'Ponle un nombre a la clave (p. ej. «Claude en el iPhone»).' };
  const permisos = ALCANCES.find((a) => JSON.stringify(a) === JSON.stringify(alcance)) ?? ['leer'];
  const { clave, hash } = await generarClave();
  const nueva = {
    id: `k-${crypto.randomUUID().slice(0, 12)}`, nombre: limpio, alcance: permisos, hash,
    creadaEn: new Date().toISOString(), creadaPor: creadaPor ?? null, revocada: false,
  };
  const lista = [...(await leerClaves(bucket)), nueva];
  await bucket.put(CLAVE_CLAVES, JSON.stringify(lista), { httpMetadata: { contentType: 'application/json' } });
  return { ok: true, clave, datos: publica(nueva) };
}

export async function revocarClave(bucket, id) {
  const lista = await leerClaves(bucket);
  const hallada = lista.find((c) => c.id === id);
  if (!hallada) return { ok: false, estado: 404, error: 'Esa clave no existe.' };
  hallada.revocada = true;
  hallada.revocadaEn = new Date().toISOString();
  await bucket.put(CLAVE_CLAVES, JSON.stringify(lista), { httpMetadata: { contentType: 'application/json' } });
  return { ok: true, datos: publica(hallada) };
}

// Manejadores por petición: el almacén (R2 o Durable Object) viene en env, que solo existe en fetch.
export const modulos = {
  apiV1: (request, { env }) => crearManejadorApi({
    almacen: almacenR2(bucketDe(env)),
    autenticar: autenticadorPorClaves(() => leerClaves(bucketDe(env))),
  })(request),
  mcp: (request, { env }) => crearManejadorMcp({
    almacen: almacenR2(bucketDe(env)),
    autenticar: autenticadorPorClaves(() => leerClaves(bucketDe(env))),
  })(request),
};
