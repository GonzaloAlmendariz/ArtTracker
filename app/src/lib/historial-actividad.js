// Historial de cambios por actividad (U31, decisión del dueño 2026-09-26: A,
// completo). Cada cambio de nombre, fechas, responsable, esfuerzo o estado de
// una macro o micro queda en su propio `historial`: qué cambió, de qué a qué,
// cuándo y quién (Mi perfil). Se anota dentro del mutador para que Deshacer lo
// retire junto con el cambio.
const CAMPOS = ['nombre', 'inicio', 'fin', 'fecha', 'dias', 'responsableIds', 'esfuerzo', 'estado'];
export const TOPE_HISTORIAL = 40;

const valorDe = (actividad, campo) => {
  if (campo === 'responsableIds') {
    const ids = Array.isArray(actividad?.responsableIds) && actividad.responsableIds.length
      ? actividad.responsableIds
      : (actividad?.responsableId ? [actividad.responsableId] : []);
    return [...ids];
  }
  return actividad?.[campo] ?? null;
};
const igual = (a, b) => (Array.isArray(a) || Array.isArray(b)
  ? JSON.stringify(a ?? []) === JSON.stringify(b ?? [])
  : a === b);

export function cambiosEntre(antes, despues) {
  return CAMPOS
    .map((campo) => ({ campo, de: valorDe(antes, campo), a: valorDe(despues, campo) }))
    .filter(({ de, a }) => !igual(de, a));
}

export function conCambioRegistrado(antes, despues, { autorId = null, cuando = new Date().toISOString() } = {}) {
  if (!antes || !despues || antes === despues) return despues;
  const cambios = cambiosEntre(antes, despues);
  if (!cambios.length) return despues;
  const previo = Array.isArray(antes.historial) ? antes.historial : [];
  return { ...despues, historial: [...previo, { cuando, autorId: autorId || null, cambios }].slice(-TOPE_HISTORIAL) };
}

// Aplica el registro a la actividad `id` de `coleccion` comparando dos estados.
export function registrarEnColeccion(dAntes, dDespues, coleccion, id, meta) {
  if (dAntes === dDespues) return dDespues;
  const antes = (dAntes[coleccion] ?? []).find((item) => item.id === id);
  return {
    ...dDespues,
    [coleccion]: (dDespues[coleccion] ?? []).map((item) => (item.id === id ? conCambioRegistrado(antes, item, meta) : item)),
  };
}

// Lectura para el detalle: «Fechas: 20 jul → 14 ago pasó a 23 jul → 17 ago».
export function lineasDeHistorial(actividad, { nombrePersona = (id) => id, fmtFecha = (iso) => iso, estadoLabel = (e) => e } = {}) {
  const lista = Array.isArray(actividad?.historial) ? actividad.historial : [];
  return [...lista].reverse().map((entrada) => {
    const porCampo = new Map(entrada.cambios.map((c) => [c.campo, c]));
    const partes = [];
    const fechas = ['inicio', 'fin', 'fecha', 'dias'].filter((c) => porCampo.has(c));
    if (fechas.length) {
      const de = (campo) => porCampo.get(campo)?.de;
      const a = (campo) => porCampo.get(campo)?.a;
      if (porCampo.has('inicio') || porCampo.has('fin')) {
        partes.push(`Fechas: ${[de('inicio'), de('fin')].filter(Boolean).map(fmtFecha).join(' → ') || '—'} → ${[a('inicio'), a('fin')].filter(Boolean).map(fmtFecha).join(' → ') || '—'}`);
      }
      if (porCampo.has('fecha')) partes.push(`Fecha: ${fmtFecha(de('fecha')) ?? '—'} → ${fmtFecha(a('fecha')) ?? '—'}`);
      if (porCampo.has('dias')) partes.push(`Duración: ${de('dias') ?? '—'} → ${a('dias') ?? '—'} días`);
    }
    if (porCampo.has('responsableIds')) {
      const nombres = (ids) => (ids?.length ? ids.map(nombrePersona).join(', ') : 'sin responsable');
      partes.push(`Responsable: ${nombres(porCampo.get('responsableIds').de)} → ${nombres(porCampo.get('responsableIds').a)}`);
    }
    if (porCampo.has('esfuerzo')) partes.push(`Esfuerzo: ${porCampo.get('esfuerzo').de ?? '—'} → ${porCampo.get('esfuerzo').a ?? '—'}`);
    if (porCampo.has('estado')) partes.push(`Estado: ${estadoLabel(porCampo.get('estado').de)} → ${estadoLabel(porCampo.get('estado').a)}`);
    if (porCampo.has('nombre')) partes.push(`Nombre: «${porCampo.get('nombre').de}» → «${porCampo.get('nombre').a}»`);
    return { cuando: entrada.cuando, autor: entrada.autorId ? nombrePersona(entrada.autorId) : null, texto: partes.join(' · ') };
  });
}
