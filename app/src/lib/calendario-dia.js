// Qué tiene un día del calendario. Una macro de tres semanas aparece en cada
// uno de sus días y tapaba lo que de verdad cae ese día: aquí se separa lo que
// es de ese día (citas, plazos y lo que termina) de lo que solo sigue en curso.
// Contrato puro, sin React.

const DEL_PLAN = ['etapa', 'macro', 'micro'];
export const duraVariosDias = (evento) => evento.fechaInicio !== evento.fechaFin;

// ¿Solo pasa por ese día? Lo que termina ese día ya es un plazo.
export const sigueEnCurso = (evento, fecha) => DEL_PLAN.includes(evento.sourceKind)
  && duraVariosDias(evento) && evento.fechaInicio <= fecha && fecha < evento.fechaFin;

// Primero lo que tiene hora, luego los plazos (primero lo que se entrega) y al
// final lo demás; mismo orden de siempre dentro de cada grupo.
const pesoDelDia = (evento) => {
  if (evento.horaInicio) return 0;
  if (evento.sourceKind === 'deadline') return 1;
  return 2;
};
const compararDelDia = (a, b) => pesoDelDia(a) - pesoDelDia(b)
  || String(a.horaInicio ?? '').localeCompare(String(b.horaInicio ?? ''));

export function separarDia(eventos = [], fecha) {
  const delDia = [];
  const enCurso = [];
  for (const evento of eventos) {
    if (evento.fechaInicio > fecha || evento.fechaFin < fecha) continue;
    (sigueEnCurso(evento, fecha) ? enCurso : delDia).push(evento);
  }
  return {
    delDia: delDia.sort(compararDelDia),
    // Lo que termina antes, primero.
    enCurso: enCurso.sort((a, b) => a.fechaFin.localeCompare(b.fechaFin)),
  };
}

// La agenda desde un día: cada día con lo suyo. Una actividad de varios días
// sale el día que empieza («Empieza») y el día que termina («Termina»); lo que
// ya venía de antes va aparte, en `enCurso`, una sola vez.
export function diasDeAgenda(eventos = [], desde, hasta) {
  const dias = new Map();
  const enCurso = [];
  const sumar = (fecha, evento, momento) => {
    if (fecha < desde || fecha > hasta) return;
    if (!dias.has(fecha)) dias.set(fecha, []);
    dias.get(fecha).push({ evento, momento });
  };
  for (const evento of eventos) {
    if (evento.fechaFin < desde || evento.fechaInicio > hasta) continue;
    if (!duraVariosDias(evento) || !DEL_PLAN.includes(evento.sourceKind)) {
      sumar(evento.fechaInicio < desde ? desde : evento.fechaInicio, evento, null);
      continue;
    }
    if (evento.fechaInicio < desde && evento.fechaFin > desde) enCurso.push(evento);
    if (evento.fechaInicio >= desde) sumar(evento.fechaInicio, evento, 'empieza');
    sumar(evento.fechaFin, evento, 'termina');
  }
  const pesoMomento = (item) => (item.momento === 'empieza' ? 1 : 0);
  return {
    enCurso: enCurso.sort((a, b) => a.fechaFin.localeCompare(b.fechaFin)),
    dias: [...dias.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, items]) => ({
        fecha,
        items: items.sort((a, b) => pesoMomento(a) - pesoMomento(b) || compararDelDia(a.evento, b.evento)),
      })),
  };
}
