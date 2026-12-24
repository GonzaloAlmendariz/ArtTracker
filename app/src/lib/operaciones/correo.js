// Correo → propuestas para la bandeja. Lee un correo que la persona pega o
// pasa a mano (la app no se conecta al correo) y sugiere lo que cambiaría en la app, sin aplicar
// nada: cada hallazgo es una propuesta con su evidencia (asunto, fecha,
// remitente, enlace y la frase que lo dice).
//
// Qué busca, con poca ambigüedad:
//   - el proyecto, por su código, nombre o alias en el asunto (o en el cuerpo
//     si lo nombra una sola vez);
//   - una entrega («adjunto el informe final», «les enviamos la base») de un
//     entregable que la app aún no tiene como entregado;
//   - la conformidad del cliente a un entregable;
//   - el parte de campo («Lima Sur: 320 de 400 encuestas»), si el proyecto
//     ya lleva su avance de campo en la app;
//   - un posible proyecto nuevo (TDR, invitación, cotización…) cuando el
//     asunto no nombra ningún proyecto de la app.
import { normalizar, ENVIADO } from '../transcripcion.js';
import { fmtCorto } from '../domain.js';
import { proyectoOperativo } from '../project-lifecycle.js';
import { avanceDeCampo, esConformidad, limpiarCorreo, propuestaDeConformidad } from './anotador.js';
import { propuestaDeAvance } from './campo.js';
import { clavesDeProyectos, entregableNombrado } from './nota-al-guardar.js';
import { contextoCompleto } from './reloj.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const plano = (s) => normalizar(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const ENVIO = /\b(?:adjunto|adjuntamos|adjunta|les? (?:hago|hacemos) llegar|les? (?:envio|enviamos|remito|remitimos|comparto|compartimos)|remito|compartimos)\b/;
const NUEVO = /\b(?:tdr|terminos de referencia|invitacion|cotizacion|solicitud de (?:propuesta|cotizacion)|propuesta (?:tecnica|economica)|convocatoria|nuevo estudio|requerimiento de servicio)\b/;

// El proyecto que el texto nombra (código, nombre o alias como palabras
// enteras). Uno solo; si nombra dos o ninguno, null.
export function proyectoNombradoEn(datos, texto) {
  const t = ` ${plano(texto)} `;
  const claves = clavesDeProyectos(lista(datos.proyectos).filter(proyectoOperativo));
  const hallados = claves.filter(({ claves: cs }) => cs.some((c) => c.length >= 3 && t.includes(` ${c} `)));
  return hallados.length === 1 ? hallados[0].p : null;
}

const frases = (cuerpo) => String(cuerpo).split(/\n+|(?<=[.!?])\s+/).map((f) => f.replace(/^\s*[-*>•]\s*/, '').trim()).filter((f) => f.length > 3);

// correo: { texto, asunto?, fecha?, de?, enlace?, idExterno?, proyectoId?,
// nuevo? }. proyectoId: el proyecto, si quien pega ya lo sabe; nuevo: true
// lo trata como posible proyecto. La app no se conecta al correo: solo lee
// lo que la persona pega o pasa a mano (decisión del dueño, 12 dic 2026). Devuelve argumentos de
// propuestas.crear (origen «correo»), listos para la bandeja.
export function propuestasDeCorreo(datos, correo = {}, ctxEntrada = {}) {
  const ctx = contextoCompleto({ canal: 'anotador', ...ctxEntrada });
  const { asunto: asuntoLeido, cuerpo } = limpiarCorreo(String(correo.texto ?? ''));
  const asunto = String(correo.asunto ?? asuntoLeido ?? '').replace(/^\s*(?:(?:re|rv|fw|fwd)\s*:\s*)+/i, '').trim();
  const fecha = DIA.test(correo.fecha ?? '') ? correo.fecha : ctx.hoy;
  const evidencia = (extracto) => ({
    ...(asunto ? { asunto: asunto.slice(0, 300) } : {}), fecha,
    ...(correo.de ? { de: String(correo.de).slice(0, 200) } : {}),
    ...(correo.enlace ? { enlace: String(correo.enlace).slice(0, 500) } : {}),
    ...(extracto ? { extracto: extracto.slice(0, 1000) } : {}),
    ...(correo.idExterno ? { idExterno: String(correo.idExterno).slice(0, 200) } : {}),
  });
  const deDonde = `Correo del ${fmtCorto(fecha)}${asunto ? `: ${asunto}` : ''}`.slice(0, 300);

  // Proyecto indicado por quien pega: manda sobre lo que diga el asunto. Una pista que no existe o está cerrada no adivina.
  const pista = correo.proyectoId ? lista(datos.proyectos).find((p) => p.id === correo.proyectoId) : null;
  if (correo.proyectoId && !(pista && proyectoOperativo(pista))) return [];
  const proyecto = pista ?? (correo.nuevo ? null : proyectoNombradoEn(datos, asunto) ?? proyectoNombradoEn(datos, cuerpo));
  if (!proyecto) {
    if (correo.nuevo || (asunto && NUEVO.test(normalizar(asunto)))) {
      return [{ origen: 'correo', tipo: 'nuevo_proyecto', resumen: `Posible proyecto nuevo: "${asunto}"`.slice(0, 300), operaciones: [], evidencia: evidencia(frases(cuerpo)[0] ?? '') }];
    }
    return [];
  }

  const salida = [];
  const vistos = new Set();
  const segmentosVistos = new Set();
  for (const f of frases(cuerpo)) {
    const n = normalizar(f);
    // Parte de campo: «Lima Sur: 320 de 400 encuestas».
    const avance = propuestaDeAvance(datos, proyecto.id, avanceDeCampo(f), fecha);
    if (avance && !segmentosVistos.has(avance.args.segmento ?? '')) {
      segmentosVistos.add(avance.args.segmento ?? '');
      salida.push({ origen: 'correo', tipo: 'operaciones', proyectoId: proyecto.id, resumen: `Avance de campo: ${avance.razon}`.slice(0, 300), operaciones: [{ op: avance.op, args: avance.args }], evidencia: evidencia(f) });
      continue;
    }
    const e = entregableNombrado(datos, proyecto.id, f);
    if (!e || vistos.has(e.id) || e.noAplica) continue;
    if (esConformidad(n)) {
      const p = propuestaDeConformidad(e, proyecto.id, fecha, deDonde);
      if (!p) continue;
      vistos.add(e.id);
      const operaciones = [{ op: p.op, args: p.args }, ...lista(p.acompana).map(({ op, args }) => ({ op, args }))];
      salida.push({ origen: 'correo', tipo: 'operaciones', proyectoId: proyecto.id, resumen: `Conformidad del cliente para "${e.nombre}"`, operaciones, evidencia: evidencia(f) });
      continue;
    }
    if ((ENVIO.test(n) || ENVIADO.test(n)) && e.estado !== 'entregado') {
      vistos.add(e.id);
      salida.push({
        origen: 'correo', tipo: 'operaciones', proyectoId: proyecto.id,
        resumen: `"${e.nombre}" se entregó el ${fmtCorto(fecha)}`,
        operaciones: [{ op: 'entregable.cambiar_estado', args: { proyectoId: proyecto.id, entregableId: e.id, estado: 'entregado' } }],
        evidencia: evidencia(f),
      });
    }
  }
  return salida;
}

// Los pedidos para dejarlas en la bandeja (aplicarLote o POST /lote).
export const pedidosParaBandeja = (propuestas) => propuestas.map((args) => ({ op: 'propuestas.crear', args }));
