export const OPERATIONAL_METRICS_STORAGE_KEY = 'arttracker-operational-metrics-v1';
export const OPERATIONAL_METRICS_LIMIT = 100;
const MAX_DURATION_MS = 10 * 60 * 1000;
const OPERATIONS = new Set(['bitacora.registrar']);

export function iniciarMedicionOperativa(operacion, ahora = Date.now()) {
  if (!OPERATIONS.has(operacion) || !Number.isFinite(ahora)) return null;
  return Object.freeze({ operacion, inicioMs: Math.max(0, Math.round(ahora)) });
}

export function completarMedicionOperativa(buffer, medicion, ahora = Date.now()) {
  if (!medicion || !OPERATIONS.has(medicion.operacion) || !Number.isFinite(ahora)) return Array.isArray(buffer) ? buffer : [];
  const finMs = Math.max(0, Math.round(ahora));
  const duracionMs = Math.min(MAX_DURATION_MS, Math.max(0, finMs - medicion.inicioMs));
  const anteriores = Array.isArray(buffer) ? buffer.filter((item) => item && typeof item === 'object') : [];
  if (anteriores.some((item) => item.operacion === medicion.operacion && item.inicioMs === medicion.inicioMs)) return Array.isArray(buffer) ? buffer : anteriores;
  return [...anteriores, {
    operacion: medicion.operacion,
    inicioMs: medicion.inicioMs,
    duracionMs,
    completadoEn: new Date(finMs).toISOString(),
  }].slice(-OPERATIONAL_METRICS_LIMIT);
}

export function registrarMedicionOperativa(storage, medicion, ahora = Date.now()) {
  if (!storage || !medicion) return false;
  try {
    const actuales = JSON.parse(storage.getItem(OPERATIONAL_METRICS_STORAGE_KEY) ?? '[]');
    const siguientes = completarMedicionOperativa(actuales, medicion, ahora);
    storage.setItem(OPERATIONAL_METRICS_STORAGE_KEY, JSON.stringify(siguientes));
    return siguientes !== actuales;
  } catch {
    return false;
  }
}
