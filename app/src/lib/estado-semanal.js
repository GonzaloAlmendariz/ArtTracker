// Estado semanal (tanda 6 del plan del equipo): una línea por estudio con su
// salud, lo que se entrega, lo que cambió en la semana y lo trabado, armada para el día y la
// hora de la reunión de estatus que se configuran en Ajustes del espacio (los
// de partida: lunes a las 10:00). Se arma sola con lo que ya se registra: la
// salud y lo que pasó vienen de «Cómo van» (resumen-operativo.js) y lo
// trabado, de las esperas (esperas.js). Solo lee.
import { addDays, fmtCorto, hoyISO, ZONA_HORARIA } from './domain.js';
import { fechasClaveDeProyecto } from './fechas-clave.js';
import { conDia, deIso } from './notas-plan/dias.js';
import { leerEspacio, nombreTipoCliente } from './espacio.js';
import { loQueEsperoDeOtros } from './esperas.js';
import { resumenOperativo } from './resumen-operativo.js';
import { DIAS_LARGOS } from './selector-fecha.js';
import { horaCorta } from './jornada.js';
import { respuestasParaReunion, textoRespuesta, textoSalida } from './pregunta-semanal.js';

const TOPE = 3;

// Cómo se dice la salud en el Estado semanal: sin rojo y sin alarma; el tono
// lo pone la vista.
export const SALUD_SEMANAL = Object.freeze({
  estable: { texto: 'Va bien', tono: 'bien' },
  vigilado: { texto: 'Con observaciones', tono: 'atento' },
  comprometido: { texto: 'En riesgo', tono: 'riesgo' },
  critico: { texto: 'Necesita ayuda', tono: 'riesgo' },
  pausa: { texto: 'En pausa', tono: 'pausa' },
});

const formatoHora = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA_HORARIA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const horaLima = (ahora = new Date()) => formatoHora.format(ahora);
const diaDe = (iso) => new Date(`${iso}T12:00:00`).getDay();

// La reunión para la que se arma: la próxima vez que llega el día y la hora
// configurados. El mismo día, antes de la hora, es hoy.
export function proximaReunion({ dia, hora }, hoy, horaActual = '00:00') {
  let fecha = hoy;
  for (let i = 0; i < 8; i += 1) {
    const candidata = addDays(hoy, i);
    if (diaDe(candidata) !== dia) continue;
    if (i === 0 && horaActual >= hora) continue;
    fecha = candidata;
    break;
  }
  return { fecha, hora };
}

export function textoReunion({ fecha, hora }, hoy) {
  const dia = fecha === hoy ? 'de hoy' : fecha === addDays(hoy, 1) ? 'de mañana' : `del ${DIAS_LARGOS[diaDe(fecha)]} ${fmtCorto(fecha)}`;
  return `Para la reunión ${dia} a las ${horaCorta(hora)}`;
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
  const abiertas = fechasClaveDeProyecto(data, proyecto, hoy)
    .filter((f) => f.tipo === 'entregable' && f.estado !== 'cumplida')
    .map((f) => ({ id: f.id, nombre: f.titulo, fecha: f.fecha, dia: conDia(deIso(f.fecha)), vencida: f.estado === 'vencida', responsableIds: f.responsableIds }));
  const cerca = abiertas.filter((e) => e.fecha <= hasta);
  return cerca.length ? cerca : abiertas.slice(0, 1);
}

export function estadoSemanal(data, { ahora = new Date(), hoy = hoyISO(ahora), horaActual = horaLima(ahora), tipoCliente = null } = {}) {
  const config = leerEspacio(data).estadoSemanal;
  const reunion = proximaReunion(config, hoy, horaActual);
  // La semana que se cuenta: desde la reunión anterior hasta hoy.
  const desde = addDays(reunion.fecha, -7) > hoy ? hoy : addDays(reunion.fecha, -7);
  const resumen = resumenOperativo(data, { hoy, desde });
  const esperas = loQueEsperoDeOtros(data, hoy);
  const proyectos = new Map((data?.proyectos ?? []).map((p) => [p.id, p]));
  // Lo que respondió el equipo a la pregunta semanal (tanda 12).
  // El día de la reunión, ya pasada su hora, las respuestas siguen siendo las
  // de esa reunión (se discuten en ella), no las de la semana siguiente.
  const reunionDeRespuestas = diaDe(hoy) === config.dia && horaActual >= config.hora ? { fecha: hoy, hora: config.hora } : reunion;
  const pregunta = respuestasParaReunion(data, reunionDeRespuestas, { dia: hoy, hora: horaActual });
  const filas = resumen.proyectos.map((p) => {
    const proyecto = proyectos.get(p.proyectoId) ?? {};
    const cambios = p.paso.items.map((h) => h.texto);
    const trabado = [
      ...esperas.filter((e) => e.proyectoId === p.proyectoId).map(textoEspera),
      ...p.necesita.items.filter((n) => n.prioridad === 'critica').map((n) => n.texto),
    ];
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
    titulo: textoReunion(reunion, hoy),
    desde,
    periodo: `Lo de la semana: del ${fmtCorto(desde)} a hoy`,
    filas: visibles,
    tipos,
    trabados: visibles.filter((f) => f.trabado.length).length,
    // Si la pregunta de esta reunión aún no sale, cuándo sale.
    pregunta: pregunta ? { salio: pregunta.salio, sale: pregunta.sale, texto: pregunta.salio ? '' : `La pregunta al equipo sale ${textoSalida(pregunta.sale)}` } : null,
  };
}

// El Estado semanal como texto, para pegarlo en el acta o en un correo.
export function estadoSemanalEnTexto(estado) {
  const lineas = [estado.titulo, estado.periodo, ''];
  for (const fila of estado.filas) {
    lineas.push(`${fila.nombre}: ${fila.salud.texto}`);
    for (const e of fila.entregas) lineas.push(`  * ${e.vencida ? 'Se debía entregar' : 'Se entrega'} ${e.dia}: ${e.nombre}`);
    if (fila.entregasMas) lineas.push(`  * y ${fila.entregasMas} ${fila.entregasMas === 1 ? 'entrega más' : 'entregas más'}`);
    for (const cambio of fila.cambios) lineas.push(`  - ${cambio}`);
    if (fila.cambiosMas) lineas.push(`  - y ${fila.cambiosMas} ${fila.cambiosMas === 1 ? 'cambio más' : 'cambios más'}`);
    if (!fila.cambios.length) lineas.push('  - Sin cambios en la semana');
    for (const t of fila.trabado) lineas.push(`  ! ${t}`);
    for (const r of fila.equipo?.respuestas ?? []) lineas.push(`  > ${textoRespuesta(r)}`);
    if (fila.equipo?.faltan?.length) lineas.push(`  > Sin responder: ${fila.equipo.faltan.join(', ')}`);
    lineas.push('');
  }
  return lineas.join('\n').trim();
}
