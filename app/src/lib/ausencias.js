// Las ausencias que avisa cada persona (24 dic 2026): quedan como una propuesta
// para coordinación (lib/operaciones/propuestas.js) con un campo `ausencia`, y
// al confirmarse pasan a Horarios. El motivo solo lo lee coordinación.
//
//   ausencia: { desde, hasta }
//
// En los datos completos se leen de `propuestas`; en la vista del equipo llegan
// solo las de quien la abre, en `ausencias`.
import { diasDeSemana, diasSinVenir, horasPorDia, leerDisponibilidadSemanal, nombreDia } from './availability.js';
import { addDays, diasLaborables, diffDays, feriadosSet, fmtCorto, lunesDe } from './domain.js';

const lista = (v) => (Array.isArray(v) ? v : []);
export const MAX_DIAS_AUSENCIA = 60;
const DIAS_DE_RESPUESTA = 3;

export function ausenciasAvisadas(data) {
  if (Array.isArray(data?.ausencias)) return data.ausencias;
  return lista(data?.propuestas).filter((p) => p?.ausencia?.desde && p.autorId && !p.retirada).map((p) => ({
    ...p.ausencia, pedidoId: p.id, autorId: p.autorId, estado: p.estado ?? 'pendiente',
    ...(p.resueltaEn ? { resueltaEn: p.resueltaEn } : {}), ...(p.estado === 'descartada' && p.motivo ? { respuesta: p.motivo } : {}),
  }));
}

// Lo que la persona ve de las suyas: las que vienen y, unos días, las que no se
// confirmaron.
export const ausenciasALaVista = (data, personaId, hoy) => ausenciasAvisadas(data)
  .filter((a) => a.autorId === personaId && a.hasta >= hoy
    && (a.estado !== 'descartada' || (a.resueltaEn && diffDays(a.resueltaEn.slice(0, 10), hoy) <= DIAS_DE_RESPUESTA)))
  .sort((a, b) => a.desde.localeCompare(b.desde));

export const textoAusencia = ({ desde, hasta }) => (desde === hasta ? `${nombreDia(desde)} ${fmtCorto(desde)}`.trim() : `${fmtCorto(desde)} al ${fmtCorto(hasta)}`);

// null si se puede avisar; si no, por qué.
export function problemaDeAusencia(data, personaId, { desde, hasta }, hoy) {
  if (desde < hoy) return 'La ausencia no puede empezar en el pasado';
  if (hasta < desde) return 'El último día va después del primero';
  if (diffDays(desde, hasta) >= MAX_DIAS_AUSENCIA) return `Hasta ${MAX_DIAS_AUSENCIA} días por aviso`;
  if (!diasLaborables(desde, hasta, feriadosSet(data)).length) return 'En esas fechas no se trabaja';
  const cruza = ausenciasAvisadas(data).find((a) => a.autorId === personaId && a.estado !== 'descartada' && a.desde <= hasta && a.hasta >= desde);
  return cruza ? `Ya está avisado: ${textoAusencia(cruza)}` : null;
}

// Una semana distinta por cada una que toca, sobre lo que ya decía Horarios.
export function semanasDeAusencia(data, { responsableId, desde, hasta, motivo = '' }) {
  const feriados = feriadosSet(data);
  const semanas = [];
  for (let lunes = lunesDe(desde); lunes <= hasta; lunes = addDays(lunes, 7)) semanas.push(lunes);
  return semanas.flatMap((semana) => {
    const jornada = horasPorDia(data, responsableId, semana, feriados);
    const fuera = diasDeSemana(semana).filter((d) => d >= desde && d <= hasta && jornada.get(d) > 0);
    if (!fuera.length) return [];
    const { responsableId: _r, semana: _s, dias: _d, ...previo } = leerDisponibilidadSemanal(data.disponibilidades, responsableId, semana) ?? {};
    const horas = Math.round([...jornada].reduce((n, [d, h]) => n + (fuera.includes(d) ? 0 : h), 0) * 100) / 100;
    const dias = diasDeSemana(semana).filter((d) => fuera.includes(d) || diasSinVenir(data, responsableId, semana).has(d));
    return [{ ...previo, responsableId, semana, horasDisponibles: horas, motivo: motivo.trim() || previo.motivo || '', ...(horas > 0 ? { dias } : {}) }];
  });
}
