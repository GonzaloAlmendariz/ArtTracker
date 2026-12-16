// Servicio común a la API HTTP y al MCP: lee el documento, responde consultas
// y ejecuta operaciones contra un almacén que pone el anfitrión (Durable
// Object, R2 con etag, archivo local en pruebas). No depende de Cloudflare ni
// de ningún agente.
//
// Almacén:
//   leer()  → Promise<{ datos, version }>   (datos ya pasados por migrarDatos)
//   escribir({ datos, versionAnterior, registros }) → Promise<{ version }>
//     Debe rechazar si la versión cambió, lanzando un error con
//     `codigo = 'conflicto_version'`; el servicio reintenta sobre los datos
//     nuevos (por eso se guardan operaciones y no documentos).
import { aplicarLote, listarOperaciones, previsualizarLote } from './index.js';
import { contextoCompleto } from './reloj.js';
import * as consultas from './consultas.js';
import { listarVencidos } from './vencidos.js';
import { campoEnCurso } from './campo.js';
import { propuestasPendientes } from './propuestas.js';

const REINTENTOS = 3;
export const MAXIMO_LOTE = 50;

export class ErrorServicio extends Error {
  constructor(mensaje, codigo, extra = {}) {
    super(mensaje);
    this.codigo = codigo;
    Object.assign(this, extra);
  }
}

export function crearServicio({ almacen, reloj = () => new Date() } = {}) {
  if (!almacen?.leer || !almacen?.escribir) throw new Error('crearServicio necesita un almacén con leer() y escribir()');
  const contexto = (extra) => contextoCompleto({ ahora: reloj().toISOString(), ...extra });

  async function consultar(nombre, params = {}) {
    const { datos, version } = await almacen.leer();
    const { hoy } = contexto();
    const resultado = (() => {
      switch (nombre) {
        case 'proyectos': return consultas.listarProyectos(datos, { hoy, incluirCerrados: params.incluirCerrados === true });
        case 'proyecto': return consultas.verProyecto(datos, params.id, { hoy });
        case 'manana': return consultas.resumenManana(datos, { hoy });
        case 'hoy': return consultas.resumenHoy(datos, { hoy, dias: Math.min(31, Math.max(1, Number(params.dias) || 7)) });
        case 'agenda': {
          const desde = params.desde ?? hoy;
          return consultas.agenda(datos, { desde, hasta: params.hasta ?? desde });
        }
        case 'notas': return consultas.notas(datos, { proyectoId: params.proyectoId ?? null, desde: params.desde ?? null, limite: Number(params.limite) || 30 });
        case 'buscar': return consultas.buscar(datos, params.q ?? '');
        case 'equipo': return consultas.equipo(datos);
        case 'propuestas': return propuestasPendientes(datos, { proyectoId: params.proyectoId ?? null });
        case 'conformidad': return consultas.esperandoConformidad(datos, { hoy, proyectoId: params.proyectoId ?? null });
        case 'campo': return campoEnCurso(datos, { hoy, proyectoId: params.proyectoId ?? null });
        case 'vencidos': return listarVencidos(datos, { hoy, proyectoId: params.proyectoId ?? null });
        case 'operaciones': return listarOperaciones();
        default: throw new ErrorServicio(`Consulta desconocida: ${nombre}`, 'desconocida');
      }
    })();
    if (resultado === null) throw new ErrorServicio('No encontrado', 'no_encontrado');
    return { resultado, version };
  }

  // pedidos: [{ op, args, motivo }]. vistaPrevia: no guarda.
  // versionEsperada (If-Match): si no coincide, no se reintenta.
  // autor: nombre para el registro; autorId: la persona del equipo que firma
  // (en el servidor, la única fuente de autoría: «Mi perfil» no vale).
  // autorizar(datos): opcional; se llama con los datos de CADA intento (también
  // tras un conflicto) y devuelve null o el motivo para negar (rol equipo).
  async function ejecutar(pedidos, { vistaPrevia = false, autor = null, autorId = null, canal = 'api', versionEsperada = null, autorizar = null } = {}) {
    // Todo o nada: un lote demasiado grande se rechaza entero, nunca se recorta.
    if (!Array.isArray(pedidos) || !pedidos.length || pedidos.length > MAXIMO_LOTE) {
      throw new ErrorServicio(`operaciones: entre 1 y ${MAXIMO_LOTE}`, 'invalida');
    }
    for (let intento = 0; intento < REINTENTOS; intento += 1) {
      const { datos, version } = await almacen.leer();
      if (versionEsperada != null && String(versionEsperada) !== String(version)) {
        throw new ErrorServicio('Los datos cambiaron desde tu última lectura', 'version_distinta', { version });
      }
      const negado = autorizar ? autorizar(datos) : null;
      if (negado) throw new ErrorServicio(negado, 'no_permitida');
      const ctx = contexto({ canal, autor, ...(autorId ? { autorId } : {}) });
      if (vistaPrevia) return { ...previsualizarLote(datos, pedidos, ctx), version };
      const r = aplicarLote(datos, pedidos, ctx);
      if (!r.ok) return { ...r, version };
      try {
        const escrito = await almacen.escribir({ datos: r.datos, versionAnterior: version, registros: r.registros });
        const { datos: _d, ...sinDatos } = r;
        return { ...sinDatos, version: escrito?.version ?? null };
      } catch (error) {
        if (error?.codigo !== 'conflicto_version' || versionEsperada != null) throw error;
      }
    }
    throw new ErrorServicio('Demasiadas escrituras simultáneas; vuelve a intentarlo', 'conflicto');
  }

  return { consultar, ejecutar };
}

// ── Claves personales revocables ───────────────────────────────────────────
// La clave se muestra una vez («at_…»); se guarda solo su hash SHA-256.
const aHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function hashDeClave(clave) {
  return aHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(clave))));
}

export async function generarClave() {
  const clave = `at_${base64url(crypto.getRandomValues(new Uint8Array(32)))}`;
  return { clave, hash: await hashDeClave(clave) };
}

const igualSeguro = (a, b) => {
  if (a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i += 1) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
};

// claves: [{ id, nombre, hash, alcance: ['leer'] | ['leer','proponer'] | ['leer','escribir'], revocada? }]
// o una función async que las devuelve (para leerlas del almacén).
export function autenticadorPorClaves(claves) {
  return async (request) => {
    const cabecera = request.headers.get('authorization') ?? '';
    const [, clave] = cabecera.match(/^Bearer\s+(at_[A-Za-z0-9_-]{20,})$/) ?? [];
    if (!clave) return null;
    const hash = await hashDeClave(clave);
    const lista = typeof claves === 'function' ? await claves() : claves;
    const hallada = (lista ?? []).find((c) => !c.revocada && typeof c.hash === 'string' && igualSeguro(c.hash, hash));
    return hallada ? { id: hallada.id, nombre: hallada.nombre, alcance: hallada.alcance ?? ['leer'] } : null;
  };
}

// Operaciones que una clave con alcance «proponer» puede ejecutar: solo dejar
// propuestas en la bandeja, que después acepta o descarta la persona.
export const OPERACIONES_PROPONER = ['propuestas.crear'];

// ¿El alcance permite ejecutar (no en vista previa) estas operaciones?
export function alcancePermite(alcance = [], operaciones = []) {
  if (alcance.includes('escribir')) return true;
  return alcance.includes('proponer') && operaciones.length > 0
    && operaciones.every((op) => OPERACIONES_PROPONER.includes(op));
}
