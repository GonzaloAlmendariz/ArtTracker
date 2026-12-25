// Borradores de lo que se está escribiendo (dueño, 29 sep: «se trabó y perdí
// todo mi progreso»). Se guardan en el equipo mientras se redacta y se
// recuperan al volver a abrir el formulario; se borran al registrar o al
// descartarlos. `almacen` se inyecta para poder probarlo sin navegador.
import { diaEnZona } from './operaciones/reloj.js';

const almacenPorDefecto = () => (typeof window !== 'undefined' ? window.localStorage : null);

// La nota de Escribir; una guardada que se corrige lleva además su id.
export const CLAVE_NOTA = 'arttracker:borrador-nota';

// Hay algo que vale la pena guardar: algún texto escrito en los campos dados.
export function tieneTexto(valor) {
  if (typeof valor === 'string') return Boolean(valor.trim());
  if (Array.isArray(valor)) return valor.some(tieneTexto);
  if (valor && typeof valor === 'object') return Object.values(valor).some(tieneTexto);
  return false;
}

export function leerBorrador(clave, { campos = null, almacen = almacenPorDefecto() } = {}) {
  try {
    const borrador = JSON.parse(almacen?.getItem(clave) ?? 'null');
    if (!borrador || typeof borrador !== 'object') return null;
    const aMirar = campos ? campos.map((campo) => borrador[campo]) : borrador;
    return tieneTexto(aMirar) ? borrador : null;
  } catch { return null; }
}

export function guardarBorrador(clave, borrador, { campos = null, almacen = almacenPorDefecto() } = {}) {
  try {
    const aMirar = campos ? campos.map((campo) => borrador[campo]) : borrador;
    if (tieneTexto(aMirar)) almacen?.setItem(clave, JSON.stringify({ ...borrador, guardado: new Date().toISOString() }));
    else almacen?.removeItem(clave);
  } catch { /* sin almacenamiento: se sigue sin borrador */ }
}

export function borrarBorrador(clave, { almacen = almacenPorDefecto() } = {}) {
  try { almacen?.removeItem(clave); } catch { /* nada */ }
}

// Lo guardado encima de lo inicial. `borrador` lleva solo la hora: es lo que
// muestra AvisoBorrador, y la fecha del formulario no es la del borrador.
// `sirve`: si lo guardado todavía vale. `unir`: cómo se junta con lo inicial.
const encima = (inicial, escrito) => ({ ...inicial, ...escrito });
export function recuperarBorrador(clave, base, { campos, sirve, unir = encima, almacen } = {}) {
  const guardado = clave && leerBorrador(clave, { campos, almacen });
  if (!guardado || (sirve && !sirve(guardado))) return { valor: base, borrador: null };
  const { guardado: hora, ...escrito } = guardado;
  return { valor: unir(base, escrito), borrador: { guardado: hora } };
}

// Del borrador de un evento, sin el proyecto ni las personas que ya no están.
export const soloVigentes = (data, campos) => ({
  ...campos,
  proyectoId: data.proyectos.some((p) => p.id === campos.proyectoId) ? campos.proyectoId : null,
  responsableIds: (campos.responsableIds ?? []).filter((id) => data.responsables.some((r) => r.id === id)),
});

// Al corregir algo que ya existía: solo lo que la persona cambió. Lo demás queda
// como esté ahora, por si alguien lo corrigió mientras tanto. `antes`: cómo estaba.
export const soloLoCambiado = (nuevo, { antes, ...escrito }) => ({
  ...nuevo,
  ...Object.fromEntries(Object.entries(escrito).filter(([campo, valor]) => !antes || valor !== antes[campo])),
});

// Los borradores de una misma clase, por lo que sigue al prefijo: el del reporte
// va por día.
export function borradoresDe(prefijo, { campos = null, almacen = almacenPorDefecto() } = {}) {
  try {
    return Array.from({ length: almacen?.length ?? 0 }, (_, i) => almacen.key(i))
      .filter((clave) => clave?.startsWith(prefijo) && leerBorrador(clave, { campos, almacen }))
      .map((clave) => clave.slice(prefijo.length)).sort();
  } catch { return []; }
}

// El día en que se escribió, en hora de Lima. Hasta las 6:00 a. m. es el anterior.
export function diaDelBorrador(borrador) {
  if (borrador?.fecha) return borrador.fecha;
  return borrador?.guardado ? diaEnZona(new Date(Date.parse(borrador.guardado) - 6 * 3600000)) : null;
}

export const horaDelBorrador = (borrador) => (borrador?.guardado
  ? new Date(borrador.guardado).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
  : '');
