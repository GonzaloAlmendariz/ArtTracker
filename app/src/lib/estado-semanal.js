// Estado semanal (tanda 6 del plan del equipo): una línea por estudio con su
// salud, lo que se entrega, lo que cambió en la semana y lo trabado, armada para el día y la
// hora de la reunión de estatus que se configuran en Ajustes del espacio (los
// de partida: lunes a las 10:00). Se arma sola con lo que ya se registra: la
// salud y lo que pasó vienen de resumen-operativo.js y lo
// trabado, de las esperas (esperas.js). Solo lee.
import { addDays, fmtCorto, hoyISO, ZONA_HORARIA } from './domain.js';
import { proximaReunionDe, reunionAnteriorDe } from './dia-de-reunion.js';
import { fechasClaveDeProyecto } from './fechas-clave.js';
import { conDia, deIso } from './notas-plan/dias.js';
import { diaDeTrabajo, enSuMadrugada } from './momento-dia.js';
import { nombreTipoCliente } from './espacio.js';
import { loQueEsperoDeOtros } from './esperas.js';
import { resumenOperativo } from './resumen-operativo.js';
import { DIAS_LARGOS } from './selector-fecha.js';
import { horaCorta } from './jornada.js';
import { cicloDe } from './revision.js';
import { respuestasParaReunion, textoRespuesta, textoSalida } from './pregunta-semanal.js';

const TOPE = 3;

// Cómo se dice la salud en el Estado semanal: sin rojo y sin alarma; el tono
// lo pone la vista.
export const SALUD_SEMANAL = Object.freeze({
  estable: { texto: 'Va bien', tono: 'bien' },
  vigilado: { texto: 'En observación', tono: 'atento' },
  comprometido: { texto: 'En riesgo', tono: 'riesgo' },
  critico: { texto: 'Necesita ayuda', tono: 'riesgo' },
  pausa: { texto: 'En pausa', tono: 'pausa' },
  'sin-plan': { texto: 'Sin plan', tono: 'pausa' },
});

const formatoHora = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA_HORARIA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const horaLima = (ahora = new Date()) => formatoHora.format(ahora);
const diaDe = (iso) => new Date(`${iso}T12:00:00`).getDay();

export function textoReunion({ fecha, hora }, hoy) {
  const dia = fecha === hoy ? 'de hoy' : fecha === addDays(hoy, 1) ? 'de mañana' : `del ${DIAS_LARGOS[diaDe(fecha)]} ${fmtCorto(fecha)}`;
  return `${fecha < hoy ? 'Reunión' : 'Para la reunión'} ${dia}${hora ? ` a las ${horaCorta(hora)}` : ''}`;
}

const textoEspera = (espera) => {
  const que = espera.que || espera.destraba || 'una respuesta';
  const quien = espera.de ? `de ${espera.de}` : '';
  const desde = espera.dias ? ` hace ${espera.dias} ${espera.dias === 1 ? 'día' : 'días'}` : '';
  return `Espera ${quien ? `${quien}: ` : ''}${que}${desde ? ` (pedido${desde})` : ''}`;
};

// Lo que se entrega hasta la semana que sigue a la reunión, con lo que ya
// venció; si no hay nada tan cerca, la siguiente entrega.
function entregasDe(data, proyecto, hoy, hasta) {
  // Lo ya enviado se dice «En revisión», aunque su fecha haya pasado.
  const enRevision = new Set((proyecto.entregables ?? []).filter((e) => ['listo', 'revision'].includes(cicloDe(e).fase)).map((e) => e.id));
  const abiertas = fechasClaveDeProyecto(data, proyecto, hoy)
    .filter((f) => f.tipo === 'entregable' && f.estado !== 'cumplida')
    .map((f) => ({ id: f.id, nombre: f.titulo, fecha: f.fecha, dia: conDia(deIso(f.fecha)), vencida: f.estado === 'vencida' && !enRevision.has(f.id), enRevision: enRevision.has(f.id), responsableIds: f.responsableIds }));
  const cerca = abiertas.filter((e) => e.fecha <= hasta);
  return cerca.length ? cerca : abiertas.slice(0, 1);
}

export function estadoSemanal(data, { ahora = new Date(), hoy = diaDeTrabajo(ahora), horaActual = horaLima(ahora), tipoCliente = null, anterior = false } = {}) {
  // La reunión de hoy se queda todo el día, que es cuando se usa (S1, 23 dic).
  // `anterior`: la última que ya pasó, con los cambios de su semana.
  const pasada = anterior ? reunionAnteriorDe(data, hoy) : null;
  const reunion = pasada ?? proximaReunionDe(data, hoy);
  // La semana que se cuenta: desde la reunión anterior hasta hoy.
  const previa = reunionAnteriorDe(data, reunion.fecha)?.fecha ?? addDays(reunion.fecha, -7);
  const desde = previa > hoy ? hoy : previa;
  const resumen = resumenOperativo(data, { hoy: pasada ? reunion.fecha : hoy, desde });
  const esperas = loQueEsperoDeOtros(data, hoy);
  const proyectos = new Map((data?.proyectos ?? []).map((p) => [p.id, p]));
  // Lo que respondió el equipo a la pregunta semanal (tanda 12).
  const pregunta = respuestasParaReunion(data, reunion, { dia: enSuMadrugada(hoy, ahora) ? hoyISO(ahora) : hoy, hora: horaActual });
  const filas = resumen.proyectos.map((p) => {
    const proyecto = proyectos.get(p.proyectoId) ?? {};
    const cambios = p.paso.items.map((h) => h.texto);
    // Dos esperas iguales se dicen una vez.
    const trabado = [...new Set([
      ...esperas.filter((e) => e.proyectoId === p.proyectoId).map(textoEspera),
      // Lo que se espera de otros ya está arriba, con a quién se le pidió.
      ...p.necesita.items.filter((n) => n.prioridad === 'critica' && n.tipo !== 'espera' && !n.texto.startsWith('Sin respuesta')).map((n) => n.texto),
    ])];
    const entregas = proyecto.id ? entregasDe(data, proyecto, hoy, addDays(reunion.fecha, 7)) : [];
    return {
      proyectoId: p.proyectoId,
      nombre: p.nombre,
      codigo: p.codigo,
      color: p.color,
      icono: p.icono,
      tipoCliente: proyecto.tipoProyecto ?? null,
      tipoClienteNombre: nombreTipoCliente(data, proyecto.tipoProyecto),
      salud: { nivel: p.salud.nivel, ...(SALUD_SEMANAL[p.salud.nivel] ?? SALUD_SEMANAL.vigilado) },
      entregas: entregas.slice(0, TOPE),
      entregasMas: Math.max(0, entregas.length - TOPE),
      cambios: cambios.slice(0, TOPE),
      cambiosMas: Math.max(0, cambios.length - TOPE) + p.paso.mas,
      trabado: trabado.slice(0, TOPE),
      trabadoMas: Math.max(0, trabado.length - TOPE),
      equipo: pregunta?.salio ? pregunta.porProyecto.get(p.proyectoId) ?? null : null,
    };
  });
  const visibles = tipoCliente ? filas.filter((f) => f.tipoCliente === tipoCliente) : filas;
  const tipos = [...new Map(filas.filter((f) => f.tipoCliente).map((f) => [f.tipoCliente, f.tipoClienteNombre])).entries()]
    .map(([id, nombre]) => ({ id, nombre }));
  return {
    reunion,
    anterior: Boolean(pasada),
    hayAnterior: Boolean(reunionAnteriorDe(data, hoy)),
    titulo: textoReunion(reunion, hoy),
    desde,
    periodo: pasada ? `Semana: del ${fmtCorto(desde)} al ${fmtCorto(reunion.fecha)}` : `Semana: del ${fmtCorto(desde)} a hoy`,
    filas: visibles,
    tipos,
    trabados: visibles.filter((f) => f.trabado.length).length,
    // Si la pregunta de esta reunión aún no sale, cuándo sale.
    pregunta: pregunta ? { salio: pregunta.salio, sale: pregunta.sale, texto: pregunta.salio ? '' : `La pregunta al equipo sale ${textoSalida(pregunta.sale)}` } : null,
  };
}

// El Estado semanal como texto, para pegarlo en el acta o en un correo: cada
// parte con su título, sin signos que haya que descifrar.
export function estadoSemanalEnTexto(estado) {
  const lineas = [estado.titulo, estado.periodo, ''];
  const parte = (titulo, items) => { if (items.length) lineas.push(`${titulo}:`, ...items.map((t) => `  ${t}`)); };
  const mas = (n, uno, varios) => (n ? [`y ${n} ${n === 1 ? uno : varios}`] : []);
  for (const fila of estado.filas) {
    // La salud es la de ahora: de una semana pasada no se guarda.
    lineas.push(estado.anterior ? fila.nombre : `${fila.nombre}: ${fila.salud.texto}`);
    if (!estado.anterior) {
      parte('Se entrega', [
        ...fila.entregas.map((e) => `${e.dia}: ${e.nombre}${e.enRevision ? ' (en revisión)' : e.vencida ? ' (atrasado)' : ''}`),
        ...mas(fila.entregasMas, 'entrega más', 'entregas más'),
      ]);
    }
    parte('Cambió', [...(fila.cambios.length ? fila.cambios : ['Sin cambios en la semana']), ...mas(fila.cambiosMas, 'cambio más', 'cambios más')]);
    if (!estado.anterior) parte('En espera', [...fila.trabado, ...mas(fila.trabadoMas, 'más', 'más')]);
    parte('Equipo', [
      ...(fila.equipo?.respuestas ?? []).map(textoRespuesta),
      ...(fila.equipo?.faltan?.length ? [`Sin responder: ${fila.equipo.faltan.join(', ')}`] : []),
    ]);
    lineas.push('');
  }
  return lineas.join('\n').trim();
}
