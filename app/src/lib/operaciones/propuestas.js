// Bandeja de propuestas: lo que llega de fuera (un correo leído, un agente,
// el anotador de una nota) y todavía no se aplica. Cada propuesta guarda las
// operaciones del catálogo que haría, por qué (resumen) y de dónde salió
// (evidencia). Nada se aplica solo: la persona la acepta (se aplican sus
// operaciones, con vista previa) o la descarta.
//
// data.propuestas: [{ id, origen: 'correo'|'agente'|'nota', tipo, creadaEn,
//   resumen, proyectoId?, operaciones: [{ op, args }], evidencia: { asunto?,
//   fecha?, de?, enlace?, extracto?, idExterno? }, estado: 'pendiente'|'aceptada'|'descartada',
//   autor?, canal?, resueltaEn?, motivo? }]
import { CATALOGO, esPublica } from './catalogo.js';
import { estadoDelPedido } from '../pedidos-de-plazo.js';
import { conDefectos, validarEsquema } from './esquema.js';

export const ORIGENES_PROPUESTA = ['correo', 'agente', 'nota', 'chat'];
// «operaciones»: cambios al plan. «nuevo_proyecto»: un proyecto que aún no
// existe en la app; aceptarla solo la archiva (el proyecto se crea a mano).
export const TIPOS_PROPUESTA = ['operaciones', 'nuevo_proyecto'];
export const MAXIMO_OPERACIONES_PROPUESTA = 50;

const lista = (v) => (Array.isArray(v) ? v : []);

// Validación sin aplicar: cada operación existe, es pública y sus argumentos
// cumplen su esquema. Las referencias { $creado: n } se aceptan tal cual.
export function erroresDeOperaciones(operaciones) {
  const errores = [];
  lista(operaciones).forEach((pedido, i) => {
    const def = CATALOGO[pedido?.op];
    if (!def) { errores.push(`operaciones[${i}]: no existe "${pedido?.op}"`); return; }
    if (!esPublica(def)) { errores.push(`operaciones[${i}]: "${def.nombre}" solo se puede hacer desde la app`); return; }
    const conReferencias = (v) => v && typeof v === 'object' && Number.isInteger(v.$creado);
    const args = Object.fromEntries(Object.entries(pedido.args ?? {}).map(([k, v]) => [k, conReferencias(v) ? 'referencia' : v]));
    for (const e of validarEsquema(def.esquema, conDefectos(def.esquema, args))) errores.push(`operaciones[${i}] (${def.nombre}): ${e}`);
  });
  return errores;
}

// ¿Ya llegó esta misma propuesta del mismo mensaje? Un correo puede dar
// varias (una entrega y un parte de campo): se distinguen por su tipo y sus
// operaciones. Cuenta también lo aceptado o descartado, para que pegar dos
// veces el mismo correo no vuelva a dejar lo ya resuelto.
const firma = (p) => JSON.stringify([p.tipo ?? 'operaciones', lista(p.operaciones).map(({ op, args }) => [op, args ?? {}])]);
export function yaPropuesta(d, nueva) {
  const id = nueva?.evidencia?.idExterno;
  if (!id) return false;
  const suya = firma(nueva);
  return lista(d.propuestas).some((p) => p.evidencia?.idExterno === id && firma(p) === suya);
}

export const propuestaDe = (d, id) => lista(d.propuestas).find((p) => p.id === id) ?? null;

export function propuestasPendientes(d, { proyectoId = null } = {}) {
  const nombre = new Map(lista(d.proyectos).map((p) => [p.id, p.nombre]));
  return lista(d.propuestas)
    // Un pedido de plazo que ya tiene su fecha no espera respuesta.
    .filter((p) => p.estado === 'pendiente' && estadoDelPedido(d, p).estado === 'pendiente' && (!proyectoId || p.proyectoId === proyectoId))
    .sort((a, b) => String(b.creadaEn).localeCompare(String(a.creadaEn)))
    .map((p) => ({ ...p, ...(p.proyectoId ? { proyecto: nombre.get(p.proyectoId) ?? null } : {}) }));
}

// Mutadores puros.
export const agregarPropuesta = (propuesta) => (d) => ({ ...d, propuestas: [...lista(d.propuestas), propuesta] });
export const resolverPropuesta = (id, cambio) => (d) => ({
  ...d,
  propuestas: lista(d.propuestas).map((p) => (p.id === id ? { ...p, ...cambio } : p)),
});
