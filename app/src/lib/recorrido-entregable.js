// Recorrido de un entregable por su ciclo de revisión (dueño, 3 oct 2026:
// «eso debe verse bien en el cronograma, ese proceso»). Lo interno se pacta
// para una fecha, la persona lo entrega, tú lo revisas, lo devuelves con
// observaciones y una nueva fecha, lo corrige y vuelve a ti, hasta el visto
// bueno; recién al mandarlo al cliente queda entregado.
//
// Dos lecturas del mismo ciclo (`entregable.rondas`, lib/revision.js):
// - tramosDeRevision: los días en tus manos y en corrección, para dibujarlos
//   en la fila del entregable del cronograma.
// - recorridoDeEntregable: los hechos en orden, para su detalle de lectura.
import { fechaDeEntrega, fmtCorto, fmtFechaHora, internoTerminado } from './domain.js';
import { leerDevolucion } from './devolucion.js';
import { cicloDe, lecturaPlazo, normalizarRondas } from './revision.js';
import { TEXTO_FUERA_DE_HORARIO, diaDeTrabajo, fueraDeHorario } from './momento-dia.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const lista = (valor) => (Array.isArray(valor) ? valor : []);

// El día al que pertenece un instante guardado: lo de la madrugada es de la
// noche anterior, como el "hoy" con el que se compara.
export const diaDe = (instante) => (instante ? diaDeTrabajo(instante) : null);
// La llegada anotada sin hora guarda un mediodía de relleno: vale el día escrito.
export const diaDeLlegada = (ronda) => (ronda?.llegoSinHora ? ronda.enviadoEn.slice(0, 10) : diaDe(ronda?.enviadoEn));

// Contra qué fecha se entregó cada ronda: la primera, contra la fecha
// pactada; las siguientes, contra la nueva fecha de la devolución anterior.
function plazoDeRonda(entregable, rondas, indice) {
  if (indice === 0) return ISO.test(entregable?.fecha ?? '') ? entregable.fecha : null;
  return rondas[indice - 1]?.plazoCorreccion ?? null;
}

// Si cada envío llegó a tiempo: `dias` es cuántos días después del plazo
// (0 si llegó a tiempo, null si no hay plazo con qué medirlo).
export function puntualidadDeRonda(entregable, indice) {
  const rondas = normalizarRondas(entregable?.rondas);
  const ronda = rondas[indice];
  const plazo = ronda ? plazoDeRonda(entregable, rondas, indice) : null;
  const enviado = diaDeLlegada(ronda);
  if (!plazo || !enviado) return { plazo, dias: null };
  const dias = Math.round((new Date(`${enviado}T12:00:00`) - new Date(`${plazo}T12:00:00`)) / 86400000);
  return { plazo, dias: Math.max(0, dias) };
}

// Si las rondas llegaron a tiempo, en pocas palabras (fichas del detalle).
export function resumenPuntualidad(entregable) {
  const rondas = normalizarRondas(entregable?.rondas);
  const medidas = rondas.map((_, i) => puntualidadDeRonda(entregable, i)).filter((p) => p.dias != null);
  if (!medidas.length) return 'Sin fecha con qué medirlas';
  const tarde = medidas.filter((p) => p.dias > 0).length;
  if (!tarde) return medidas.length === 1 ? 'Llegó a tiempo' : 'Todas llegaron a tiempo';
  return tarde === 1 ? '1 llegó tarde' : `${tarde} llegaron tarde`;
}

export const textoPuntualidad = ({ dias }) => (dias == null ? null
  : dias === 0 ? 'A tiempo' : `${dias} ${dias === 1 ? 'día' : 'días'} tarde`);

// Tramos para la fila del entregable en el cronograma. `revision`: en tus
// manos, desde que llegó hasta que lo cerraste (o hasta hoy). `correccion`:
// en manos del equipo, desde que lo devolviste hasta que lo reenvió (o hasta
// su nueva fecha, si aún no vuelve). Marcas: cada envío, la nueva fecha de
// cada devolución y el visto bueno.
export function tramosDeRevision(entregable, hoy, { delEquipo = false } = {}) {
  const rondas = normalizarRondas(entregable?.rondas);
  const tramos = [];
  const marcas = [];
  if (!rondas.length) return { tramos, marcas };
  const cerrado = entregable?.estado === 'entregado';
  rondas.forEach((ronda, i) => {
    const llego = diaDeLlegada(ronda);
    const cierre = diaDe(ronda.cerradaEn);
    const siguiente = rondas[i + 1] ?? null;
    const puntualidad = puntualidadDeRonda(entregable, i);
    marcas.push({
      tipo: 'envio', fecha: llego, ronda: ronda.n, tarde: Boolean(puntualidad.dias),
      titulo: `Versión ${ronda.n}: llegó el ${fmtCorto(llego)}${puntualidad.dias == null ? '' : `, ${textoPuntualidad(puntualidad).toLocaleLowerCase('es')}`}`,
    });
    const abierta = !ronda.resultado;
    const hastaRevision = cierre ?? (cerrado ? llego : hoy);
    tramos.push({
      tipo: 'revision', ronda: ronda.n, desde: llego, hasta: hastaRevision < llego ? llego : hastaRevision, abierto: abierta && !cerrado,
      titulo: abierta
        ? `Versión ${ronda.n} ${ronda.revisionDesde ? (delEquipo ? 'en revisión de coordinación' : 'en tu revisión') : (delEquipo ? 'espera la revisión de coordinación' : 'espera tu revisión')} desde el ${fmtCorto(llego)}`
        : `Versión ${ronda.n} en ${delEquipo ? 'revisión de coordinación' : 'tu revisión'} del ${fmtCorto(llego)} al ${fmtCorto(cierre)}`,
    });
    if (ronda.resultado === 'visto_bueno') {
      marcas.push({ tipo: 'visto_bueno', fecha: cierre, ronda: ronda.n, titulo: `Visto bueno el ${fmtCorto(cierre)}, versión ${ronda.n}` });
    }
    if (ronda.resultado === 'comentarios') {
      const plazo = ronda.plazoCorreccion;
      const vuelve = diaDeLlegada(siguiente);
      const enCurso = !siguiente && !cerrado;
      const hasta = vuelve ?? (enCurso ? [plazo, hoy].filter(Boolean).sort().at(-1) : cierre);
      const vencido = enCurso && Boolean(plazo) && plazo < hoy;
      tramos.push({
        tipo: 'correccion', ronda: ronda.n, desde: cierre, hasta: hasta < cierre ? cierre : hasta, abierto: enCurso, vencido,
        titulo: vuelve
          ? `Corrección de la versión ${ronda.n} del ${fmtCorto(cierre)} al ${fmtCorto(vuelve)}`
          : `En subsanación desde el ${fmtCorto(cierre)}${plazo ? `, nueva fecha el ${fmtCorto(plazo)}` : ''}`,
      });
      if (plazo) {
        marcas.push({
          tipo: 'plazo', fecha: plazo, ronda: ronda.n, vencido,
          titulo: `Nueva fecha de la versión ${ronda.n + 1}: ${fmtCorto(plazo)}`,
        });
      }
    }
  });
  return { tramos, marcas };
}

const NOMBRE_ESTADO = Object.freeze({
  pendiente: 'pendiente', en_curso: 'en curso', en_revision: 'en revisión', aprobado: 'aprobado', entregado: 'entregado',
});

// Los hechos del entregable en orden, del más antiguo al más reciente. Las
// transiciones que el ciclo ya explica (entrar o salir de «en revisión») no se
// repiten: lo dicen sus rondas. En la vista del equipo quien revisa es
// coordinación, no quien lee: los hechos se cuentan desde su lado, y lo que
// envió la persona de la sesión (`yo`) se dice en segunda persona.
const VOZ = Object.freeze({
  analista: {
    registrado: 'Lo registraste y empezaste a revisarlo', entregaron: 'Te lo entregaron', empezo: 'Empezaste a revisarlo',
    devolvio: 'Lo devolviste', vistoBueno: 'Le diste el visto bueno', entregado: 'Lo marcaste entregado',
    listo: 'Espera tu revisión', revision: 'En tu revisión',
  },
  equipo: {
    registrado: 'Coordinación lo recibió y empezó a revisarlo', entregaron: 'Llegó a coordinación', empezo: 'Coordinación empezó a revisarlo',
    devolvio: 'Coordinación lo devolvió', vistoBueno: 'Coordinación le dio el visto bueno', entregado: 'Se marcó entregado',
    listo: 'Espera la revisión de coordinación', revision: 'En revisión de coordinación',
  },
});

export function recorridoDeEntregable(entregable, { hoy, nombreDe = () => null, delEquipo = false, yo = null } = {}) {
  const voz = VOZ[delEquipo ? 'equipo' : 'analista'];
  const rondas = normalizarRondas(entregable?.rondas);
  const hechos = [];
  rondas.forEach((ronda, i) => {
    const quien = ronda.enviadoPor ? (nombreDe(ronda.enviadoPor) ?? 'Alguien que ya no está en el equipo') : null;
    const recibido = !quien && ronda.revisionDesde && ronda.revisionDesde === ronda.enviadoEn;
    const puntualidad = puntualidadDeRonda(entregable, i);
    hechos.push({
      id: `envio-${ronda.n}`, tipo: 'envio', cuando: ronda.enviadoEn, ronda: ronda.n,
      titulo: delEquipo && yo && ronda.enviadoPor === yo ? 'Lo enviaste' : quien ? `${quien} lo envió` : recibido ? voz.registrado : voz.entregaron,
      sinHora: Boolean(ronda.llegoSinHora),
      puntualidad: puntualidad.dias == null ? null : { tarde: puntualidad.dias > 0, texto: textoPuntualidad(puntualidad) },
      // La fecha contra la que llegó solo importa si llegó tarde.
      detalle: [
        puntualidad.plazo && puntualidad.dias > 0 && `${i === 0 ? 'Fecha de entrega' : 'Nueva fecha'}: ${fmtCorto(puntualidad.plazo)}`,
        !ronda.llegoSinHora && fueraDeHorario(ronda.enviadoEn) && TEXTO_FUERA_DE_HORARIO,
      ].filter(Boolean).join(', ') || null,
    });
    // Devolver o aprobar sin haberla tomado antes fija la revisión en ese mismo instante.
    if (ronda.revisionDesde && !recibido && ronda.revisionDesde !== ronda.cerradaEn) {
      hechos.push({
        id: `revision-${ronda.n}`, tipo: 'revision', cuando: ronda.revisionDesde, ronda: ronda.n,
        titulo: quien ? voz.empezo : voz.registrado,
      });
    }
    if (ronda.resultado === 'comentarios') {
      // Se leen como en Por revisar: el saludo y la despedida no son puntos.
      const lectura = ronda.observaciones?.length ? leerDevolucion(ronda) : null;
      const observaciones = lectura?.puntos.map((p) => ({ id: p.ids[0], texto: p.texto, ...(p.detalle ? { detalle: p.detalle } : {}), estado: p.resuelta ? 'resuelta' : 'pendiente' }));
      const n = observaciones?.length;
      hechos.push({
        id: `devuelta-${ronda.n}`, tipo: 'devuelta', cuando: ronda.cerradaEn, ronda: ronda.n,
        titulo: n ? `${voz.devolvio} con ${n === 1 ? '1 observación' : `${n} observaciones`}` : `${voz.devolvio} con comentarios`,
        detalle: ronda.plazoCorreccion ? `Nueva fecha: ${fmtCorto(ronda.plazoCorreccion)}` : null,
        observaciones: observaciones ?? null,
        comentarios: lectura ? [...lectura.apertura, ...lectura.cierre].map((p) => p.texto).join('\n') || null : ronda.comentarios,
      });
    }
    if (ronda.resultado === 'visto_bueno') {
      hechos.push({ id: `visto-${ronda.n}`, tipo: 'visto_bueno', cuando: ronda.cerradaEn, ronda: ronda.n, titulo: voz.vistoBueno });
    }
  });
  lista(entregable?.cambiosFecha).forEach((cambio, i) => {
    if (!cambio?.fecha) return;
    hechos.push({
      id: `fecha-${i}`, tipo: 'fecha', cuando: cambio.fecha,
      titulo: `Fecha movida del ${fmtCorto(cambio.de)} al ${fmtCorto(cambio.a)}`, detalle: cambio.motivo || null,
      ...(cambio.enlace ? { enlace: cambio.enlace } : {}),
    });
  });
  lista(entregable?.transiciones).forEach((paso, i) => {
    if (!paso?.fecha) return;
    if (rondas.length && (paso.de === 'en_revision' || paso.a === 'en_revision')) return;
    hechos.push({
      id: `estado-${i}`, tipo: paso.a === 'entregado' ? 'entregado' : 'estado', cuando: paso.fecha,
      titulo: paso.a === 'entregado' ? voz.entregado
        : `Pasó de ${NOMBRE_ESTADO[paso.de] ?? paso.de} a ${NOMBRE_ESTADO[paso.a] ?? paso.a}`,
    });
  });
  hechos.sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)));
  for (const hecho of hechos) {
    const conAnio = diaDe(hecho.cuando)?.slice(0, 4) !== hoy?.slice(0, 4);
    // Una llegada registrada después sin su hora se dice solo con el día.
    hecho.cuandoTexto = hecho.sinHora
      ? `${fmtCorto(hecho.cuando.slice(0, 10))}${conAnio ? ` ${hecho.cuando.slice(0, 4)}` : ''}`
      : fmtFechaHora(hecho.cuando, { conAnio });
  }

  // Dónde está ahora, como último paso del recorrido.
  const ciclo = cicloDe(entregable);
  const plazo = lecturaPlazo(entregable, hoy);
  // Lo que va al cliente sigue corriendo contra su fecha aunque lo tengas tú.
  const enTusManos = plazo.plazo && plazo.texto
    ? (plazo.vencido ? plazo.texto : `Al cliente el ${fmtCorto(plazo.plazo.fecha)}`)
    : null;
  const ahora = {
    elaboracion: { titulo: 'En elaboración', detalle: plazo.vencido ? plazo.texto : fechaDeEntrega(entregable) ? `Fecha de entrega: ${fmtCorto(entregable.fecha)}` : null },
    listo: { titulo: voz.listo, detalle: enTusManos },
    revision: { titulo: voz.revision, detalle: enTusManos },
    comentarios: { titulo: 'En subsanación', detalle: plazo.vencido ? plazo.texto : ciclo.plazo ? `Nueva fecha: ${fmtCorto(ciclo.plazo)}` : null },
    visto_bueno: internoTerminado(entregable) ? null : { titulo: 'Con visto bueno', detalle: 'Falta enviarlo' },
    entregado: null,
    no_aplica: { titulo: 'Ya no aplica', detalle: null },
  }[ciclo.fase];
  return {
    hechos,
    ahora: ahora ? { ...ahora, fase: ciclo.fase, vencido: plazo.vencido } : null,
  };
}
