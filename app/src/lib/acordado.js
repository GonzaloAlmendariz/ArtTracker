// «Revisar lo acordado»: las propuestas de toda la reunión, listas para
// mostrarse, y lo que se crea en el plan con las que el dueño marque.
import { addDays, feriadosSet, rangoMicro } from './domain.js';
import * as mut from './mutators.js';
import { nombreComparable, propuestasDeAcuerdos } from './reuniones.js';
import { fechaParaNuevaMicro } from './sugerencias-plan.js';

// Sin fecha dicha, la propuesta se fija desde hoy: una micro de un día o una
// macro de una semana. Queda escrito en la fila para que no pase inadvertido.
const DIAS_MACRO_SIN_FECHA = 6;

// La fase que cubre la fecha; si ninguna, la siguiente que empieza; si la
// fecha es posterior a todas, la más reciente (no la última de la lista, que
// no siempre está en orden).
export function faseDeLaFecha(proyecto, fecha) {
  const etapas = [...(proyecto?.etapas ?? [])].filter((etapa) => etapa.inicio && etapa.fin)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  return etapas.find((etapa) => etapa.inicio <= fecha && fecha <= etapa.fin)
    ?? etapas.find((etapa) => fecha < etapa.inicio)
    ?? etapas[etapas.length - 1]
    ?? null;
}

// Lo que se acuerda en una reunión suele ser un paso dentro del trabajo que ya
// está en marcha: si una macro sin terminar cubre ese día, la propuesta va como
// micro dentro de ella. Si ninguna la cubre, es trabajo nuevo y va como macro.
function macroEnCurso(data, proyectoId, dia) {
  return (data.macros ?? []).find((macro) => macro.proyectoId === proyectoId
    && macro.estado !== 'hecha' && macro.inicio && macro.fin
    && macro.inicio <= dia && dia <= macro.fin) ?? null;
}

// `fecha`: el día de la reunión; ancla «esta semana» a su viernes.
export function propuestasDeLaReunion(data, notas, hoy, fecha = hoy) {
  const vistos = new Set();
  // Si la misma actividad se mueve en varias líneas, vale la última que se
  // escribió (lo último que se dijo en la reunión).
  const ultimaMovida = new Map();
  for (const nota of notas) {
    for (const propuesta of propuestasDeAcuerdos(nota.texto, data, hoy, { fechaNota: nota.fecha ?? fecha ?? hoy })) {
      if (propuesta.tipo === 'mover') ultimaMovida.set(`${propuesta.kind}:${propuesta.actividadId}`, `${nota.proyectoId}:${propuesta.linea}`);
    }
  }
  return notas.flatMap((nota) => {
    const proyecto = (data.proyectos ?? []).find((item) => item.id === nota.proyectoId);
    // Lo que ya está en el plan del proyecto (por ejemplo, un pendiente que se
    // arrastró de la reunión anterior y ya se agregó entonces) no se repite.
    const enElPlan = new Set([...(data.macros ?? []), ...(data.micros ?? [])]
      .filter((item) => item.proyectoId === nota.proyectoId)
      .map((item) => nombreComparable(item.nombre)));
    return propuestasDeAcuerdos(nota.texto, data, hoy, { fechaNota: nota.fecha ?? fecha ?? hoy }).flatMap((propuesta) => {
      // Lo que la nota da por terminado: se propone marcarlo hecho.
      if (propuesta.tipo === 'hecha') {
        return [{
          ...propuesta,
          id: `${nota.proyectoId}:${propuesta.linea}`,
          textoLinea: String(nota.texto).replace(/\r\n?/g, '\n').split('\n')[propuesta.linea] ?? '',
          proyectoId: nota.proyectoId,
          proyectoNombre: proyecto?.nombre ?? '',
          sinFecha: false,
        }];
      }
      // Nueva fecha para algo que ya está en el plan: se propone moverla.
      if (propuesta.tipo === 'mover') {
        const igual = propuesta.antes?.inicio === propuesta.inicio && propuesta.antes?.fin === propuesta.fin;
        const esLaUltima = ultimaMovida.get(`${propuesta.kind}:${propuesta.actividadId}`) === `${nota.proyectoId}:${propuesta.linea}`;
        if (igual || !esLaUltima) return [];
        return [{
          ...propuesta,
          id: `${nota.proyectoId}:${propuesta.linea}`,
          textoLinea: String(nota.texto).replace(/\r\n?/g, '\n').split('\n')[propuesta.linea] ?? '',
          proyectoId: nota.proyectoId,
          proyectoNombre: proyecto?.nombre ?? '',
          sinFecha: false,
        }];
      }
      const clave = `${nota.proyectoId}:${nombreComparable(propuesta.nombre)}`;
      if (enElPlan.has(nombreComparable(propuesta.nombre)) || vistos.has(clave)) return [];
      vistos.add(clave);
      const sinFecha = !propuesta.fin;
      const enCurso = propuesta.tipo === 'macro'
        ? macroEnCurso(data, nota.proyectoId, propuesta.fin ?? hoy)
        : null;
      const base = {
        ...propuesta,
        id: `${nota.proyectoId}:${propuesta.linea}`,
        // La línea tal como se escribió, para mostrarla junto a la propuesta.
        textoLinea: String(nota.texto).replace(/\r\n?/g, '\n').split('\n')[propuesta.linea] ?? '',
        proyectoId: nota.proyectoId,
        proyectoNombre: proyecto?.nombre ?? '',
        sinFecha,
      };
      if (enCurso || propuesta.tipo === 'micro') {
        const destino = enCurso ?? (data.macros ?? []).find((item) => item.id === propuesta.macroId);
        // Sin fecha dicha, el mismo día que propondría «+ Micro» en esa macro.
        const dia = propuesta.fin
          ?? fechaParaNuevaMicro(destino, (data.micros ?? []).filter((item) => item.macroId === destino?.id), hoy, feriadosSet(data))
          ?? hoy;
        return [{
          ...base,
          tipo: 'micro',
          macroId: destino?.id ?? propuesta.macroId,
          etapaId: destino?.etapaId ?? propuesta.etapaId ?? null,
          inicio: dia,
          fin: dia,
          dias: 1,
          faltan: propuesta.faltan.filter((falta) => falta !== 'fase'),
        }];
      }
      const fin = propuesta.fin ?? addDays(hoy, DIAS_MACRO_SIN_FECHA);
      // Con una fecha que ya pasó, no empieza después de terminar.
      const inicio = propuesta.inicio ?? (fin < hoy ? fin : hoy);
      return [{
        ...base,
        inicio,
        fin,
        etapaId: propuesta.etapaId ?? faseDeLaFecha(proyecto, fin)?.id ?? null,
      }];
    });
  });
}

// Lo que se crea en el plan, en el mismo cambio que registra la reunión.
// `entradas`: la nota recién registrada de cada proyecto (proyectoId → entrada);
// con ella, cada actividad guarda de qué reunión y de qué línea salió.
// La actividad creada para una propuesta: la última con ese nombre en su
// proyecto (se acaba de crear).
const creadaPara = (d, propuesta) => {
  const coleccion = propuesta.tipo === 'micro' ? d.micros : d.macros;
  const hallada = [...(coleccion ?? [])].reverse()
    .find((item) => item.proyectoId === propuesta.proyectoId && item.nombre === propuesta.nombre);
  return hallada ? `${propuesta.tipo === 'micro' ? 'micro' : 'macro'}:${hallada.id}` : null;
};

export function crearLoAcordado(propuestas, entradas = new Map()) {
  return propuestas.map((propuesta) => {
    // Lo que sigue a otra línea («De tal forma que el martes se envíe…»)
    // depende de lo que se creó para ella, si también va al plan (U7).
    const anterior = propuesta.despuesDeLinea == null ? null
      : propuestas.find((otra) => otra !== propuesta && otra.proyectoId === propuesta.proyectoId
        && otra.linea === propuesta.despuesDeLinea && otra.tipo !== 'mover');
    if (anterior) {
      const { despuesDeLinea: _ya, ...sinCadena } = propuesta;
      return (d) => {
        const predecesoraClave = creadaPara(d, anterior);
        return crearLoAcordado([{ ...sinCadena, ...(predecesoraClave ? { predecesoraClave } : {}) }], entradas)[0](d);
      };
    }
    // El esfuerzo elegido (1 a 10) va a quien la hará; sin responsable, a la
    // actividad. Sin elegir, la actividad pesa 5 como siempre.
    const esfuerzo = propuesta.esfuerzo ?? null;
    const conEsfuerzo = esfuerzo === null ? {}
      : propuesta.responsableId
        ? { esfuerzoPorResponsable: { [propuesta.responsableId]: esfuerzo } }
        : { esfuerzo };
    // La hora límite y la espera de la línea (U6 del loop de ingreso).
    const conPlazoYEspera = {
      ...(propuesta.momento ? { momento: propuesta.momento } : {}),
      ...(propuesta.espera ? { espera: propuesta.espera } : {}),
    };
    const entrada = entradas.get(propuesta.proyectoId);
    const origen = entrada
      ? { origen: { reunionId: entrada.reunionId ?? null, entradaId: entrada.id, linea: propuesta.linea } }
      : {};
    // Marcar hecho lo que la nota da por terminado, por el equipo (Pulso);
    // sin responsables en la actividad, a nombre de quien registra.
    if (propuesta.tipo === 'hecha') {
      return (d) => {
        const quien = propuesta.responsableIds?.length ? propuesta.responsableIds
          : [d.ajustes?.miResponsableId].filter(Boolean);
        return mut.confirmarActividadRealizada({
          kind: propuesta.kind, id: propuesta.actividadId, ejecutor: 'pulso', responsableIds: quien,
          confirmadoEn: new Date().toISOString(),
        })(d);
      };
    }
    // Mover la fecha de lo que ya existe: el historial guarda en qué reunión
    // se acordó.
    if (propuesta.tipo === 'mover') {
      return propuesta.kind === 'micro'
        ? mut.updMicro(propuesta.actividadId, { fecha: propuesta.inicio }, origen)
        : mut.updMacro(propuesta.actividadId, { inicio: propuesta.inicio, fin: propuesta.fin }, origen);
    }
    const crear = propuesta.tipo === 'micro'
      ? mut.addMicro({
        proyectoId: propuesta.proyectoId, macroId: propuesta.macroId, nombre: propuesta.nombre,
        fecha: propuesta.fin, dias: 1, responsableId: propuesta.responsableId, ...conEsfuerzo, ...origen, ...conPlazoYEspera,
        ...(propuesta.predecesoraClave ? { predecesoraClave: propuesta.predecesoraClave } : {}),
      })
      : mut.addMacro({
        proyectoId: propuesta.proyectoId, etapaId: propuesta.etapaId, nombre: propuesta.nombre,
        inicio: propuesta.inicio, fin: propuesta.fin, responsableId: propuesta.responsableId, ...conEsfuerzo, ...origen, ...conPlazoYEspera,
        ...(propuesta.predecesoraClave ? { predecesoraClave: propuesta.predecesoraClave } : {}),
      });
    // Lo acordado casi siempre deja un producto para revisar (dueño, 1 oct):
    // salvo que se apague, la macro o micro nace con su entregable interno.
    return propuesta.conEntregable === false ? crear : conSuEntregable(crear, propuesta);
  });
}

// Crea la actividad y, colgado de ella, un entregable interno con el mismo
// nombre y los mismos responsables (su fecha es el fin de la actividad).
function conSuEntregable(crear, propuesta) {
  return (d) => {
    const siguiente = crear(d);
    if (siguiente === d) return d;
    const coleccion = propuesta.tipo === 'micro' ? 'micros' : 'macros';
    const previas = new Set((d[coleccion] ?? []).map((item) => item.id));
    const nueva = (siguiente[coleccion] ?? []).find((item) => !previas.has(item.id));
    if (!nueva) return siguiente;
    return mut.addEntregable(propuesta.proyectoId, {
      nombre: propuesta.nombre,
      ...(propuesta.tipo === 'micro' ? { microId: nueva.id } : { macroId: nueva.id }),
      responsableIds: propuesta.responsableId ? [propuesta.responsableId] : [],
      // Opcional: el entregable formal que este adelanta.
      ...(propuesta.avanceDe ? { avanceDe: propuesta.avanceDe } : {}),
    })(siguiente);
  };
}

// Registrar la reunión y crear lo acordado en una sola transición: las notas
// nuevas se leen del resultado del registro, así cada actividad sabe de dónde
// salió.
export function registrarConLoAcordado(registro, propuestas) {
  return (d) => {
    const registrado = registro(d);
    const previas = new Set((d.bitacora ?? []).map((entrada) => entrada.id));
    const entradas = new Map((registrado.bitacora ?? [])
      .filter((entrada) => !previas.has(entrada.id))
      .map((entrada) => [entrada.proyectoId, entrada]));
    return crearLoAcordado(propuestas, entradas).reduce((acc, crear) => crear(acc), registrado);
  };
}

// Dónde vive la fecha de una propuesta, para el selector y la franja: la macro
// existente (con las micros que ya tiene y las otras propuestas que van ahí) y
// su fase, o la fase donde nace la macro nueva. Con la fecha final del
// proyecto. Una micro no sale de su macro; una macro no sale de su fase.
export function contextoDePropuesta(data, propuesta, propuestas = []) {
  const proyecto = (data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId);
  const fechaFinal = proyecto?.deadline ?? null;
  const etapa = (id) => (proyecto?.etapas ?? []).find((item) => item.id === id) ?? null;
  const comoFase = (e) => (e?.inicio && e?.fin ? { nombre: e.nombre, inicio: e.inicio, fin: e.fin } : null);
  if (propuesta.tipo === 'micro') {
    const macro = (data.macros ?? []).find((item) => item.id === propuesta.macroId);
    if (!macro?.inicio || !macro?.fin) return { contexto: null, fechaFinal };
    return {
      fechaFinal,
      contexto: {
        tipo: 'macro', nombre: macro.nombre, inicio: macro.inicio, fin: macro.fin,
        fase: comoFase(etapa(macro.etapaId)),
        micros: (data.micros ?? []).filter((item) => item.macroId === macro.id && item.fecha)
          .map((item) => ({ fecha: rangoMicro(item).inicio ?? item.fecha, nombre: item.nombre })),
        otras: propuestas.filter((otra) => otra.id !== propuesta.id && otra.tipo === 'micro' && otra.macroId === macro.id && otra.fin)
          .map((otra) => ({ fecha: otra.fin, nombre: otra.nombre })),
      },
    };
  }
  const fase = comoFase(etapa(propuesta.etapaId));
  return { fechaFinal, contexto: fase ? { tipo: 'fase', ...fase, micros: [], otras: [] } : null };
}

// Un acuerdo abierto que aún no pasó al plan (compromisos.js: sin `enPlan`):
// la misma propuesta que «Revisar lo acordado» haría para su línea, o null
// si la línea no se lee como una actividad.
export function propuestaParaCompromiso(data, compromiso, hoy) {
  if (!compromiso || compromiso.enPlan || compromiso.linea == null) return null;
  const nota = (data.bitacora ?? []).find((entrada) => entrada.id === compromiso.entradaId);
  if (!nota?.proyectoId) return null;
  return propuestasDeLaReunion(data, [nota], hoy, nota.fecha ?? hoy)
    .find((propuesta) => propuesta.linea === compromiso.linea && propuesta.tipo !== 'mover') ?? null;
}

// Pasa el acuerdo al plan: crea la macro o micro (y su entregable, salvo que se
// apague) con su origen (la nota y la línea), así el acuerdo deja de contarse
// como abierto.
export function pasarCompromisoAlPlan(data, compromiso, propuesta) {
  const nota = (data.bitacora ?? []).find((entrada) => entrada.id === compromiso?.entradaId);
  if (!nota || !propuesta) return (d) => d;
  return crearLoAcordado([propuesta], new Map([[nota.proyectoId, nota]]))[0];
}
