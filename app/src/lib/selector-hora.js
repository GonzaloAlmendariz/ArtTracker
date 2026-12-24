// Selector de hora de la app (L2, decidido por el dueño el 15 dic 2026: «sí,
// en todas partes y adaptado a las dimensiones de la pantalla»). Reemplaza el
// campo de hora del sistema, que cambia entre Mac, navegador y celular.
// Lógica pura: leer lo que se escribe y armar la lista de horas.

const dos = (n) => String(n).padStart(2, '0');

// Lee una hora escrita a mano: «9», «930», «9:30», «9.30», «9h», «9 am»,
// «2 pm», «14», «14:05». Devuelve «HH:MM» o null.
export function leerHora(texto) {
  const limpio = String(texto ?? '').trim().toLowerCase().replace(/\s+/g, '').replace(/\./g, ':').replace(/h(?=\d|$)/, ':');
  if (!limpio) return null;
  const m = /^(\d{1,2})(?::?(\d{2}))?:?(am|pm|a:m:|p:m:)?$/.exec(limpio);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] === undefined ? 0 : Number(m[2]);
  const sufijo = m[3]?.[0];
  if (sufijo === 'p' && h < 12) h += 12;
  if (sufijo === 'a' && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return `${dos(h)}:${dos(min)}`;
}

// «9:30» en vez de «09:30».
export const horaLegible = (hora) => (hora ? hora.replace(/^0(\d)/, '$1') : '');

// Horas cada `paso` minutos entre `desde` y `hasta` (incluidas), más la
// actual si no cae en la lista.
export function horasDeLista({ desde = '06:00', hasta = '22:00', paso = 30, actual = null } = {}) {
  const aMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  const lista = [];
  for (let m = aMin(desde); m <= aMin(hasta); m += paso) lista.push(`${dos(Math.floor(m / 60))}:${dos(m % 60)}`);
  if (actual && !lista.includes(actual)) lista.push(actual);
  return lista.sort();
}

// Cuánto dura de `inicio` a `fin`, en palabras («1 h 30 min»).
export function duracionEntre(inicio, fin) {
  if (!inicio || !fin || fin <= inicio) return '';
  const aMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  const total = aMin(fin) - aMin(inicio);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ');
}

const enMinutos = (hora) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hora ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
// Cambiar el inicio corre el fin: la reunión sigue durando lo mismo. Sin un fin
// de antes dura `minutos`, o queda sin fin si `minutos` es null.
export function finTrasInicio({ horaInicio, horaFin }, nuevo, minutos = 60) {
  const [antes, fin, va] = [horaInicio, horaFin, nuevo].map(enMinutos);
  if (va == null) return '';
  const dura = antes != null && fin != null && fin > antes ? fin - antes : minutos;
  if (dura == null) return fin != null && fin > va ? horaFin : '';
  const total = Math.min(23 * 60 + 59, va + dura);
  return `${dos(Math.floor(total / 60))}:${dos(total % 60)}`;
}
