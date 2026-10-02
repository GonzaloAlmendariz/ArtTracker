// El paso «Revisar lo acordado», compartido por la reunión de estatus y la
// particular: propuestas desde las notas, lo que el dueño marca y ajusta, y
// el registro que agrega al plan en el mismo cambio y se puede deshacer.
//
// Desde el plan de notas (29 sep) tiene dos partes:
// · «Para seguir»: cada línea en prosa que compromete a alguien llega con un
//   destino propuesto (compromiso, esperando respuesta, evento, tema). Al
//   registrar se le agrega la marca que la app ya lee; el texto no cambia.
// · «Al plan»: las propuestas de actividad de siempre, solo para las líneas
//   que citan el plan (#) o que el dueño manda al plan, y las fechas movidas.
import { useMemo, useState } from 'react';
import { crearLoAcordado, propuestasDeLaReunion, registrarConLoAcordado } from '../../lib/acordado.js';
import * as mut from '../../lib/mutators.js';
import { accionesDeNota } from '../../lib/bitacora-format.js';
import { cambioDeshacible } from '../../lib/deshacer.js';
import { lineasParaSeguir, notasConMarcas } from '../../lib/marcas-de-nota.js';
import { clasificarLineasDeNota } from '../../lib/lineas-de-nota.js';
import { efectosAlRegistrar } from '../../lib/efectos-de-verbo.js';

// `fecha`: el día de la reunión, que ancla «esta semana» a su viernes.
export function useRevisarAcordado(data, notas, hoy, fecha = hoy) {
  const [paso, setPaso] = useState('nota');
  // Propuestas al plan: ninguna viene marcada; volver a la nota conserva lo
  // marcado mientras la línea exista.
  const [marcadasManual, setMarcadas] = useState(() => new Set());
  // Lo que el dueño corrige en cada fila (nombre, fase, responsable, fechas).
  const [ajustes, setAjustes] = useState({});
  // Destino elegido a mano para cada línea para seguir (id → destino).
  const [destinosElegidos, setDestinos] = useState({});

  // Efectos del verbo que el dueño desmarcó (id de efecto).
  const [efectosQuitados, setEfectosQuitados] = useState(() => new Set());
  const lineas = useMemo(
    () => lineasParaSeguir(notas, { acciones: accionesDeNota(data) })
      .map((linea) => {
        const destino = destinosElegidos[linea.id] ?? linea.destino;
        // Lo que el verbo propone en el plan al registrar (En curso, En
        // revisión, a cargo), solo si la línea queda como compromiso.
        const efectos = ['compromiso', 'esperando'].includes(destino)
          ? efectosAlRegistrar(linea, data).map((efecto) => ({ ...efecto, marcado: !efectosQuitados.has(efecto.id) }))
          : [];
        return { ...linea, destino, efectos };
      }),
    [data, notas, destinosElegidos, efectosQuitados],
  );
  const alternarEfecto = (id) => setEfectosQuitados((actual) => {
    const siguiente = new Set(actual);
    if (siguiente.has(id)) siguiente.delete(id);
    else siguiente.add(id);
    return siguiente;
  });
  const efectosElegidos = lineas.flatMap((linea) => linea.efectos.filter((efecto) => efecto.marcado));
  const destinoDe = useMemo(() => new Map(lineas.map((linea) => [linea.id, linea.destino])), [lineas]);
  // Todas las líneas en prosa (también los hechos pasados y los detalles):
  // ninguna llega al plan por su cuenta.
  const enProsa = useMemo(() => new Set(notas.flatMap((nota) => clasificarLineasDeNota(nota.texto, { acciones: accionesDeNota(data) })
    .map((linea) => `${nota.proyectoId}:${linea.indice}`))), [data, notas]);

  const todas = useMemo(
    () => propuestasDeLaReunion(data, notas, hoy, fecha)
      .map((propuesta) => ({ ...propuesta, ...ajustes[propuesta.id] })),
    [data, notas, hoy, fecha, ajustes],
  );
  // Una línea en prosa solo llega al plan si el dueño la manda ahí (o si cita
  // el plan). Las fechas movidas y las casillas de siempre siguen igual.
  const propuestas = todas.filter((propuesta) => !enProsa.has(propuesta.id) || destinoDe.get(propuesta.id) === 'plan');
  // Mandar una línea al plan ya es elegirla: queda marcada.
  const marcadas = useMemo(() => {
    const salida = new Set(marcadasManual);
    for (const [id, destino] of destinoDe) if (destino === 'plan') salida.add(id);
    return salida;
  }, [marcadasManual, destinoDe]);
  const aCrear = propuestas
    .filter((propuesta) => marcadas.has(propuesta.id) && propuesta.nombre.trim())
    .map((propuesta) => ({ ...propuesta, nombre: propuesta.nombre.trim() }));
  const alternar = (id) => setMarcadas((actual) => {
    const siguiente = new Set(actual);
    if (siguiente.has(id)) siguiente.delete(id);
    else siguiente.add(id);
    return siguiente;
  });
  // Marcar o quitar todas las propuestas de una vez (U14 del loop de ingreso).
  const conNombre = propuestas.filter((propuesta) => propuesta.nombre.trim()).map((propuesta) => propuesta.id);
  const todasMarcadas = conNombre.length > 0 && conNombre.every((id) => marcadas.has(id));
  const alternarTodas = () => setMarcadas((actual) => {
    if (todasMarcadas) return new Set([...actual].filter((id) => !conNombre.includes(id)));
    return new Set([...actual, ...conNombre]);
  });
  const ajustar = (id, cambio) => setAjustes((actual) => ({ ...actual, [id]: { ...actual[id], ...cambio } }));
  const cambiarDestino = (id, destino) => setDestinos((actual) => ({ ...actual, [id]: destino }));

  // Lo elegido para seguir se escribe en las notas antes de registrarlas.
  const elegidos = new Map(lineas.filter((linea) => !['plan', 'nada'].includes(linea.destino)).map((linea) => [linea.id, linea.destino]));
  const marcar = (notasARegistrar) => notasConMarcas(notasARegistrar, elegidos, { hoy });

  // Un solo cambio: la reunión y lo que se agrega al plan van juntos, y
  // «Deshacer» los retira juntos.
  const cambioConPlan = (registro) => cambioDeshacible(
    (d) => efectosElegidos.reduce((acc, efecto) => efecto.aplicar(acc), registrarConLoAcordado(registro, aCrear)(d)),
    { colecciones: ['bitacora', 'macros', 'micros', 'proyectos', 'eventos', 'lecciones'] },
  );
  // Revisar una entrada ya guardada (U11b del loop de ingreso): sus marcas se
  // escriben en ella y lo acordado nace con esa entrada como origen.
  const cambioSobreEntrada = (entrada, texto) => cambioDeshacible(
    (d) => {
      const conMarcas = mut.updEntrada(entrada.id, { texto })(d);
      const conPlan = crearLoAcordado(aCrear, new Map([[entrada.proyectoId, entrada]])).reduce((acc, crear) => crear(acc), conMarcas);
      return efectosElegidos.reduce((acc, efecto) => efecto.aplicar(acc), conPlan);
    },
    { colecciones: ['bitacora', 'macros', 'micros', 'proyectos', 'eventos', 'lecciones'] },
  );
  const hechas = aCrear.filter((propuesta) => propuesta.tipo === 'hecha').length;
  const nuevas = aCrear.filter((propuesta) => propuesta.tipo !== 'mover' && propuesta.tipo !== 'hecha').length;
  const movidas = aCrear.length - nuevas - hechas;
  const cuenta = (destino) => [...elegidos.values()].filter((valor) => valor === destino).length;
  const seguimiento = cuenta('compromiso') + cuenta('esperando');
  const alPlan = [
    seguimiento === 1 ? '1 compromiso para seguir' : seguimiento > 1 ? `${seguimiento} compromisos para seguir` : '',
    nuevas === 1 ? '1 actividad nueva en el plan' : nuevas > 1 ? `${nuevas} actividades nuevas en el plan` : '',
    movidas === 1 ? '1 fecha movida' : movidas > 1 ? `${movidas} fechas movidas` : '',
    hechas === 1 ? '1 actividad hecha' : hechas > 1 ? `${hechas} actividades hechas` : '',
    efectosElegidos.length === 1 ? '1 cambio en el plan' : efectosElegidos.length > 1 ? `${efectosElegidos.length} cambios en el plan` : '',
  ].filter(Boolean).map((parte) => `; ${parte}`).join('');
  const porRevisar = propuestas.length + lineas.length;
  return {
    propuestas, marcadas, aCrear, alternar, ajustar, cambioConPlan, cambioSobreEntrada, alPlan, todasMarcadas, alternarTodas,
    lineas, cambiarDestino, marcar, porRevisar, alternarEfecto,
    enRevision: paso === 'revisar' && porRevisar > 0,
    irARevisar: () => setPaso('revisar'),
    volverALaNota: () => setPaso('nota'),
  };
}
