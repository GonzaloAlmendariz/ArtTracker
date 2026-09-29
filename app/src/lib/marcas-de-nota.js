// Marcas de una nota (U2 del plan de notas): lo que el dueño confirma en
// «Revisar lo acordado» se escribe en la línea con la forma que el resto de la
// app ya lee. El texto de la línea no cambia; solo se le antepone (o agrega)
// la marca, y el número de líneas se conserva.
//   compromiso → «- [ ] …»                         (Seguimiento, calendario, alertas)
//   esperando  → «- [ ] … @[esperando](estado:…)»   (grupo Esperando respuesta)
//   evento     → «**Reunión acordada:** …»          (ofrece agendarla)
//   tema       → «**Tema para reunión:** …»         (aparece al preparar esa reunión)
import { referenciaComoTexto } from './bitacora-format.js';
import { clasificarLineasDeNota } from './lineas-de-nota.js';

export const DESTINOS_DE_LINEA = [
  { id: 'compromiso', etiqueta: 'Compromiso' },
  { id: 'esperando', etiqueta: 'Esperando respuesta' },
  { id: 'evento', etiqueta: 'Evento para agendar' },
  { id: 'tema', etiqueta: 'Tema para otra reunión' },
  { id: 'plan', etiqueta: 'Actividad del plan' },
  { id: 'nada', etiqueta: 'Dejar como está' },
];

const DESTINO_POR_TIPO = { compromiso: 'compromiso', rol: 'compromiso', esperando: 'esperando', evento: 'evento', tema: 'tema' };

// Las líneas de la reunión que conviene marcar, con su destino propuesto. Lo
// que ya es un hecho pasado, un detalle de otra línea o no dice nada no se
// ofrece. Una línea que cita una macro o micro va, por defecto, al plan.
export function lineasParaSeguir(notas = [], { acciones } = {}) {
  return notas.flatMap((nota) => {
    const crudas = String(nota.texto ?? '').replace(/\r\n?/g, '\n').split('\n');
    return clasificarLineasDeNota(nota.texto, { acciones })
    .filter((linea) => DESTINO_POR_TIPO[linea.tipo])
    .map((linea) => ({
      ...linea,
      linea: crudas[linea.indice] ?? '',
      id: `${nota.proyectoId}:${linea.indice}`,
      proyectoId: nota.proyectoId,
      // Citar el plan sin verbo es hablar del plan (moverlo, agregarle algo);
      // con verbo es un compromiso sobre eso (empezarlo, revisarlo, cerrarlo).
      destino: !linea.accion && linea.citas.some((cita) => cita.clase === 'macro' || cita.clase === 'micro') ? 'plan' : DESTINO_POR_TIPO[linea.tipo],
    }));
  });
}

const sinVineta = (linea) => linea.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '');

export function marcarLinea(linea, destino, { hoy } = {}) {
  const texto = sinVineta(linea).trimEnd();
  if (destino === 'compromiso') return `- [ ] ${texto}`;
  if (destino === 'esperando') return `- [ ] ${texto} ${referenciaComoTexto('estado', `esperando@${hoy}`, 'esperando')}`;
  if (destino === 'evento') return `**Reunión acordada:** ${texto}`;
  if (destino === 'tema') return `**Tema para reunión:** ${texto}`;
  return linea;
}

// `destinos`: indice de línea → destino. Solo cambian esas líneas.
export function aplicarMarcas(texto = '', destinos = new Map(), { hoy } = {}) {
  if (!destinos.size) return texto;
  return String(texto).replace(/\r\n?/g, '\n').split('\n')
    .map((linea, indice) => (destinos.has(indice) ? marcarLinea(linea, destinos.get(indice), { hoy }) : linea))
    .join('\n');
}

// Las notas de la reunión con sus marcas aplicadas. `elegidos`: id de fila →
// destino (solo los que el dueño dejó marcados).
export function notasConMarcas(notas = [], elegidos = new Map(), { hoy } = {}) {
  return notas.map((nota) => {
    const destinos = new Map();
    for (const [id, destino] of elegidos) {
      const [proyectoId, indice] = id.split(':');
      if (proyectoId === nota.proyectoId && destino !== 'plan' && destino !== 'nada') destinos.set(Number(indice), destino);
    }
    return destinos.size ? { ...nota, texto: aplicarMarcas(nota.texto, destinos, { hoy }) } : nota;
  });
}
