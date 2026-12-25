// Los acuerdos de reuniones, reportes y notas anteriores que siguen abiertos. Un
// encargo sin fecha dejaba de verse a la segunda reunión sin que nadie lo cerrara
// (propuestas R1 y R38, 25 dic): sigue en "Por conversar" hasta que se responde.
// Lo que ya es una actividad del plan no va aquí: se ve con su fecha.
import { quienesPorNombre } from './encargos-de-nota.js';
import { pendienteDeNotas } from './notas-del-area.js';
import { conDia, deIso } from './notas-plan/dias.js';
import { pendientesSinDia } from './plan-de-nota.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ORIGEN = { reunion: 'Reunión', reporte: 'Reporte' };
const origenDe = (nota) => `${ORIGEN[nota.tipo] ?? 'Nota'} del ${conDia(deIso(nota.fecha))}`;

// Lo que dejó una nota por atender. Sin un encargo con nombre queda lo que dice, si
// alguien pidió seguirla; una dificultad que solo se contó no es un acuerdo.
function deLaNota(data, item, nota) {
  const encargos = pendientesSinDia(nota);
  if (encargos.length) return encargos.map((c) => ({ id: `${item.id}:${c.nombre}`, clase: 'encargo', nombre: c.nombre, texto: c.nombre, quienes: quienesPorNombre(data, c.de), fecha: null, tarde: false }));
  if (!['requiere_accion', 'en_seguimiento'].includes(nota.seguimientoEstado)) return [];
  return [{ id: item.id, clase: 'nota', texto: item.textos.join('. '), quienes: item.quienes, fecha: item.fecha, tarde: item.tarde }];
}

// Map(proyectoId → puntos). `fecha`: la de la reunión; lo que vence después no se
// conversa todavía. `sin`: la reunión que se está llevando.
export function acuerdosAbiertos(data, { hoy, fecha, sin = null }) {
  const notas = new Map(lista(data?.bitacora).map((n) => [n.id, n]));
  const { hacer, resolver } = pendienteDeNotas(data, { hoy });
  const salida = new Map();
  const abiertos = [...hacer.filter((x) => x.clase === 'compromiso'), ...resolver]
    .map((item) => ({ item, nota: notas.get(item.entradaId) }))
    .filter(({ nota }) => nota?.fecha && nota.fecha <= fecha && !(sin && nota.reunionId === sin.id))
    .sort((a, b) => a.nota.fecha.localeCompare(b.nota.fecha));
  for (const { item, nota } of abiertos) {
    const suyos = item.clase !== 'compromiso' ? deLaNota(data, item, nota)
      : [{ id: item.id, clase: 'compromiso', nombre: item.compromiso.titulo, indice: item.compromiso.indice, texto: item.textos[0], quienes: item.quienes, fecha: item.fecha, tarde: item.tarde }];
    const puntos = suyos.filter((x) => !(x.fecha > fecha))
      .map((x) => ({ ...x, que: 'acuerdo', detalle: origenDe(nota), ...(x.tarde ? { estado: 'Atrasado' } : {}), entradaId: nota.id }));
    if (puntos.length) salida.set(item.proyectoId, [...(salida.get(item.proyectoId) ?? []), ...puntos]);
  }
  return salida;
}

// Lo que se responde de un acuerdo abierto: 'terminado', 'fecha' (con `fecha`) o
// 'ya_no_va'. Devuelve { pedido, dice }: la operación y lo que cuenta el aviso.
const COMO = {
  compromiso: {
    terminado: ['compromiso.cumplir'], ya_no_va: ['compromiso.descartar'], fecha: ['compromiso.cambiar_fecha'],
  },
  encargo: {
    terminado: ['encargo.responder', { respuesta: 'terminado' }], ya_no_va: ['encargo.responder', { respuesta: 'descartado' }], fecha: ['encargo.responder'],
  },
  nota: {
    terminado: ['acuerdo.seguimiento', { estado: 'resuelto' }], ya_no_va: ['acuerdo.seguimiento', { estado: 'registrado' }], fecha: ['acuerdo.seguimiento'],
  },
};
export function respuestaDeAcuerdo(punto, como, fecha = null) {
  const [op, mas = {}] = COMO[punto.clase][como];
  const cual = { entradaId: punto.entradaId, ...(punto.nombre ? { nombre: punto.nombre } : {}), ...(punto.indice != null ? { indice: punto.indice } : {}) };
  return {
    pedido: { op, args: { ...cual, ...mas, ...(como === 'fecha' ? { fecha } : {}) } },
    dice: `"${punto.texto}" ${{ terminado: 'quedó terminado', ya_no_va: 'ya no va', fecha: `pasa al ${fecha && conDia(deIso(fecha))}` }[como]}`,
  };
}
