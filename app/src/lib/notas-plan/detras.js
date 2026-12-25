// Lo que hay detrás de la fecha de una actividad: cada vez que cambió, con la
// frase que lo explica. Junta lo que guarda la propia actividad (historial.js:
// arrastres, reuniones, notas) con las notas que la nombraron sin moverla.
import { agruparMovimientosSeguidos } from '../historial-actividad.js';
import { diaDelRegistro } from '../momento-dia.js';
import { notasDeActividad } from '../plan-de-nota.js';

// El día en que se guardó algo. Lo de la madrugada es de la noche anterior.
export const diaLocal = (cuando) => diaDelRegistro(cuando);
const DE_FECHA = ['fin', 'fecha', 'inicio'];
const DE_LA_NOTA = new Set(['fecha', 'inicio']);

// [{ clave, fecha, notaId, reunion, autorId, frase, cambios: [{ que, de, a }] }]
export function detrasDeLaFecha(data, { kind, ref }) {
  const actividad = (kind === 'macro' ? data?.macros : data?.micros)?.find((x) => x.id === ref);
  const notas = new Map((data?.bitacora ?? []).map((n) => [n.id, n]));
  const salida = [];
  const porNota = new Map();
  agruparMovimientosSeguidos(actividad?.historial).forEach((h, i) => {
    const cambio = DE_FECHA.map((campo) => h.cambios.find((c) => c.campo === campo)).find(Boolean);
    if (!cambio) return;
    const notaId = h.origen?.entradaId ?? null;
    const nota = notaId ? notas.get(notaId) : null;
    const item = {
      clave: `h${i}`, fecha: nota?.fecha ?? diaLocal(h.cuando), cuando: h.cuando, notaId: nota ? notaId : null,
      reunion: nota?.tipo === 'reunion' || Boolean(h.origen?.reunionId), autorId: h.autorId ?? null, frase: h.motivo ?? '',
      cambios: [{ que: cambio.campo === 'inicio' ? 'inicio' : 'fecha', de: cambio.de, a: cambio.a }],
    };
    salida.push(item);
    if (item.notaId) porNota.set(item.notaId, item);
  });
  for (const { nota, cambios } of notasDeActividad(data, kind, ref)) {
    const previo = porNota.get(nota.id);
    const otros = cambios.filter((c) => !previo || !DE_LA_NOTA.has(c.que));
    if (previo) { previo.cambios.push(...otros); if (!previo.frase) previo.frase = cambios.find((c) => c.frase)?.frase ?? ''; continue; }
    salida.push({
      clave: `n${nota.id}`, fecha: nota.fecha, cuando: nota.creado ?? nota.fecha, notaId: nota.id, reunion: nota.tipo === 'reunion',
      autorId: nota.autorId ?? null, frase: cambios.find((c) => c.frase)?.frase ?? '', cambios: otros,
    });
  }
  return salida.sort((x, y) => (x.fecha === y.fecha ? String(y.cuando).localeCompare(String(x.cuando)) : x.fecha < y.fecha ? 1 : -1));
}

// Las fechas por las que pasó una actividad, de la primera a la de ahora, o null si
// nunca cambió. `movidas`: cuántas otras arrastró la nota desde la que se mira.
const ES_DIA = /^\d{4}-\d{2}-\d{2}$/;
export function recorridoDeFecha(data, { kind, ref, nota = null }) {
  const pasos = detrasDeLaFecha(data, { kind, ref }).reverse()
    .flatMap((x) => x.cambios.filter((c) => c.que === 'fecha' && ES_DIA.test(c.de ?? '') && ES_DIA.test(c.a ?? '') && c.de !== c.a).map(({ de, a }) => ({ de, a, dia: x.fecha, frase: x.frase })))
    .filter((p, i, todos) => p.a !== todos[i - 1]?.a);
  if (!pasos.length) return null;
  const primera = pasos[0].de;
  const dias = Math.round((Date.parse(pasos.at(-1).a) - Date.parse(primera)) / 86_400_000);
  return { primera, pasos, dias, movidas: new Set((nota?.plan ?? []).filter((c) => c.arrastre).map((c) => `${c.kind}:${c.id}`)).size };
}
