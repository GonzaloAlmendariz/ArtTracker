// El paso «Revisar lo acordado», compartido por la reunión de estatus y la
// particular: propuestas desde las notas, lo que el dueño marca y ajusta, y
// el registro que agrega al plan en el mismo cambio y se puede deshacer.
import { useMemo, useState } from 'react';
import { propuestasDeLaReunion, registrarConLoAcordado } from '../../lib/acordado.js';
import { cambioDeshacible } from '../../lib/deshacer.js';

// `fecha`: el día de la reunión, que ancla «esta semana» a su viernes.
export function useRevisarAcordado(data, notas, hoy, fecha = hoy) {
  // Ninguna viene marcada; volver a la nota conserva lo marcado mientras la
  // línea exista.
  const [paso, setPaso] = useState('nota');
  const [marcadas, setMarcadas] = useState(() => new Set());
  // Lo que el dueño corrige en cada fila (nombre, fase, responsable, fechas).
  const [ajustes, setAjustes] = useState({});
  const propuestas = useMemo(
    () => propuestasDeLaReunion(data, notas, hoy, fecha)
      .map((propuesta) => ({ ...propuesta, ...ajustes[propuesta.id] })),
    [data, notas, hoy, fecha, ajustes],
  );
  const aCrear = propuestas
    .filter((propuesta) => marcadas.has(propuesta.id) && propuesta.nombre.trim())
    .map((propuesta) => ({ ...propuesta, nombre: propuesta.nombre.trim() }));
  const alternar = (id) => setMarcadas((actual) => {
    const siguiente = new Set(actual);
    if (siguiente.has(id)) siguiente.delete(id);
    else siguiente.add(id);
    return siguiente;
  });
  const ajustar = (id, cambio) => setAjustes((actual) => ({ ...actual, [id]: { ...actual[id], ...cambio } }));
  // Un solo cambio: la reunión y lo que se agrega al plan van juntos, y
  // «Deshacer» los retira juntos.
  const cambioConPlan = (registro) => cambioDeshacible(registrarConLoAcordado(registro, aCrear));
  const nuevas = aCrear.filter((propuesta) => propuesta.tipo !== 'mover').length;
  const movidas = aCrear.length - nuevas;
  const alPlan = [
    nuevas === 1 ? '1 actividad nueva en el plan' : nuevas > 1 ? `${nuevas} actividades nuevas en el plan` : '',
    movidas === 1 ? '1 fecha movida' : movidas > 1 ? `${movidas} fechas movidas` : '',
  ].filter(Boolean).map((parte) => `; ${parte}`).join('');
  return {
    propuestas, marcadas, aCrear, alternar, ajustar, cambioConPlan, alPlan,
    enRevision: paso === 'revisar' && propuestas.length > 0,
    irARevisar: () => setPaso('revisar'),
    volverALaNota: () => setPaso('nota'),
  };
}
