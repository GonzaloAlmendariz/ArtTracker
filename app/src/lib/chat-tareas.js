// Chat que entiende el trabajo (tanda 9b): «/tarea» deja un pendiente
// asignado desde el chat. Ej.: «/tarea Revisar la base @Diana $viernes».
//
// El pendiente es un compromiso en la bitácora del proyecto (una línea con
// casilla, persona y fecha), la misma forma que ya leen Hoy, el calendario y
// el seguimiento. Si lo crea coordinación entra directo; si lo crea alguien
// del equipo llega como propuesta a la bandeja de coordinación (decisión C8
// del dueño, 15 dic 2026), que lo acepta, lo ajusta o lo descarta.
//
// El mensaje del chat lleva al final una pieza que apunta al pendiente
// (@[Pendiente](tarea:<entradaId>) o @[Pendiente](propuesta:<id>)), y así la
// tarjeta muestra su estado al día. Lo usan el servidor y la app. Sin React.
import { partesDeMensaje, piezaComoTexto } from './chat-piezas.js';
import { compromisosDeEntrada } from './compromisos.js';

export const COMANDO_TAREA = /^\s*\/tarea\b\s*/i;
const lista = (v) => (Array.isArray(v) ? v : []);

export const esTarea = (texto) => COMANDO_TAREA.test(String(texto ?? ''));

// Lee un «/tarea …»: título, proyecto, persona, fecha y entregable.
// `canal` da el proyecto si el mensaje no lo nombra con «#».
export function leerTarea(texto, { canal = null, datos = null } = {}) {
  const cuerpo = String(texto ?? '').replace(COMANDO_TAREA, '');
  const partes = partesDeMensaje(cuerpo);
  const pieza = (clase) => partes.find((p) => p.tipo === 'pieza' && p.clase === clase) ?? null;
  const persona = pieza('persona');
  const fecha = pieza('fecha');
  const entregable = pieza('entregable');
  const proyecto = pieza('proyecto');
  const proyectoId = proyecto?.valor
    ?? (entregable ? entregable.valor.split('/')[0] : null)
    ?? (typeof canal === 'string' && canal.startsWith('p:') ? canal.slice(2) : null);
  // El título: el texto con los proyectos y entregables por su nombre; la
  // persona y la fecha van aparte, como en cualquier compromiso.
  const titulo = partes
    .map((p) => (p.tipo === 'texto' ? p.texto
      : p.tipo === 'pieza' && (p.clase === 'persona' || p.clase === 'fecha') ? ' '
        : p.tipo === 'pieza' ? p.texto
          : p.url ?? ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[,.;:—–-]+\s*|\s*[,.;:—–-]+$/g, '');
  if (!titulo) return { error: 'Escribe qué hay que hacer después de /tarea.' };
  if (!proyectoId) return { error: 'Di de qué proyecto es con #, o escríbela en el canal del proyecto.' };
  if (datos && !lista(datos.proyectos).some((p) => p.id === proyectoId)) return { error: 'Ese proyecto ya no existe.' };
  return {
    titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1),
    proyectoId,
    ...(persona ? { personaId: persona.valor, personaNombre: persona.texto } : {}),
    ...(fecha ? { fecha: fecha.valor, fechaEtiqueta: fecha.texto } : {}),
    ...(entregable ? { entregableId: entregable.valor.split('/')[1] ?? null } : {}),
  };
}

// La línea que queda en la bitácora del proyecto.
export function lineaDeCompromiso(tarea) {
  return [
    `- [ ] ${tarea.titulo}`,
    tarea.personaId ? piezaComoTexto('persona', tarea.personaId, tarea.personaNombre ?? 'Persona') : null,
    tarea.fecha ? piezaComoTexto('fecha', tarea.fecha, tarea.fechaEtiqueta ?? tarea.fecha) : null,
  ].filter(Boolean).join(' ');
}

// La pieza que va al final del mensaje y une la tarjeta con el pendiente.
export const piezaDeTarea = ({ entradaId = null, propuestaId = null }) => (entradaId
  ? piezaComoTexto('tarea', entradaId, 'Pendiente')
  : piezaComoTexto('propuesta', propuestaId, 'Pendiente propuesto'));

// Estado al día de la tarjeta, leído de los datos que tiene quien mira.
//   { estado: 'abierta' | 'hecha' | 'por_revisar' | 'aceptada' | 'descartada' | 'desconocido', … }
export function estadoDeTarea(datos, { clase, valor }) {
  if (clase === 'tarea') {
    const entrada = lista(datos?.bitacora).find((e) => e?.id === valor);
    if (!entrada) return { estado: 'desconocido' };
    const [compromiso] = compromisosDeEntrada(entrada);
    if (!compromiso) return { estado: 'desconocido' };
    return {
      estado: compromiso.completada ? 'hecha' : 'abierta',
      entrada,
      indice: compromiso.indice,
      proyectoId: entrada.proyectoId,
    };
  }
  if (clase === 'propuesta') {
    const propuesta = lista(datos?.propuestas).find((p) => p?.id === valor);
    if (!propuesta) return { estado: 'desconocido' };
    const estado = propuesta.estado === 'pendiente' ? 'por_revisar' : propuesta.estado;
    return { estado, propuesta, proyectoId: propuesta.proyectoId ?? null };
  }
  return { estado: 'desconocido' };
}

export const ETIQUETA_ESTADO_TAREA = {
  abierta: 'Pendiente',
  hecha: 'Hecha',
  por_revisar: 'En la bandeja de coordinación',
  aceptada: 'Aceptada por coordinación',
  descartada: 'Descartada por coordinación',
  desconocido: 'Pendiente',
};
