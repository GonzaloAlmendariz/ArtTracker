// Avisos del trabajo en el canal de cada proyecto (pedido del dueño, 16 dic):
// cuando alguien agrega algo a la bitácora de un proyecto o mueve un producto,
// el canal del proyecto lo dice en una línea con enlace («Ulises agregó una
// observación a la bitácora: …»). Lógica pura: el servidor compara los datos
// antes y después de cada guardado y publica estas líneas en el chat
// (servicios/web/src/chat-avisos.js). Sin React.
import { normalizarAdjuntos } from './adjuntos.js';
import { ETAPA_ESTUDIO_LABEL, entregableCerrado, entregableEntregado, entregableNoAplica, fmtCorto } from './domain.js';
import { rangoLlano } from './novedades.js';
import { cicloDe } from './revision.js';
import { piezaComoTexto } from './chat-piezas.js';

// Un guardado grande (importar un cronograma) deja una sola línea por proyecto.
export const MAX_AVISOS_POR_PROYECTO = 6;
export const MAX_ETIQUETA_NOTA = 70;

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const plano = (v) => (typeof v === 'string' ? v.replace(/[*_#>`]/g, '').replace(/\s+/g, ' ').trim() : '');

// Qué se agregó a la bitácora, dicho en llano.
const QUE_NOTA = {
  avance: 'un avance', dificultad: 'una dificultad', observacion: 'una observación', decision: 'una decisión',
};

// Lo que se escribe en la reunión y en el reporte del día es de coordinación: en
// el canal, que lee todo el equipo, solo sale lo que cambió para ellos.
const RESERVADAS = new Set(['reunion', 'reporte']);
const claveDeCambio = (c) => [c.que, c.id ?? c.nombre, c.a, c.de].join('|');
function lineaDeCambio(c) {
  if (c.arrastre || !c.nombre) return null;
  const conFecha = ISO.test(c.a ?? '');
  if (c.que === 'fecha' && conFecha && c.de !== c.a) return `${c.nombre}: ${ISO.test(c.de ?? '') ? `pasó ${rangoLlano(c.de, c.a)}` : `termina el ${fmtCorto(c.a)}`}`;
  if (c.que === 'inicio' && conFecha && c.de !== c.a) return `${c.nombre}: empieza el ${fmtCorto(c.a)}`;
  if (c.que === 'responsable' && c.a) return `${c.nombre}: a cargo de ${c.a}`;
  if (c.que === 'pendiente' && c.de) return `${c.nombre}: a cargo de ${c.de}${conFecha ? `, hasta el ${fmtCorto(c.a)}` : ''}`;
  return null;
}
function cambiosDeReservada(antes, nota) {
  const dichos = new Set(lista(antes?.plan).map(claveDeCambio));
  const lineas = lista(nota.plan).filter((c) => c && !dichos.has(claveDeCambio(c))).map(lineaDeCambio).filter(Boolean);
  const sobran = lineas.length - MAX_AVISOS_POR_PROYECTO;
  return sobran > 1 ? [...lineas.slice(0, MAX_AVISOS_POR_PROYECTO), `y ${sobran} cambios más`] : lineas;
}

// Primeras palabras de una nota, sin el encabezado en negrita («**Decisión:**»).
export function etiquetaDeNota(texto) {
  const limpio = plano(String(texto ?? '').replace(/^\s*\*\*[^*\n]{1,40}:\*\*\s*/, ''));
  if (!limpio) return 'nota';
  return limpio.length > MAX_ETIQUETA_NOTA ? `${limpio.slice(0, MAX_ETIQUETA_NOTA - 1).trimEnd()}…` : limpio;
}

const nombreDe = (datos, id) => lista(datos?.responsables).find((r) => r?.id === id)?.nombre ?? null;
const porId = (v) => new Map(lista(v).filter((x) => x?.id).map((x) => [x.id, x]));

// Avisos de un guardado: [{ canal: 'p:<id>', texto, entrega? }]. `autor`: quien guardó
// ({ nombre }); las notas con autorId nombran a su autor.
export function avisosDelCambio(antes, despues, { autor = {} } = {}) {
  if (!antes || !despues || antes === despues) return [];
  const quien = autor?.nombre || 'Alguien';
  const proyectos = new Map(lista(despues.proyectos).filter((p) => p?.id).map((p) => [p.id, p]));
  const porProyecto = new Map();
  const generales = [];
  // `entrega`: qué paso dio qué entrega, para reunirlos en una línea (chat-entregas.js).
  const sumar = (proyectoId, texto, entrega = null) => {
    if (!proyectos.has(proyectoId)) return;
    if (!porProyecto.has(proyectoId)) porProyecto.set(proyectoId, []);
    porProyecto.get(proyectoId).push({ texto, ...(entrega ? { entrega } : {}) });
  };

  // Bitácora: cada nota nueva de un proyecto.
  const notasAntes = porId(antes.bitacora);
  for (const e of lista(despues.bitacora)) {
    if (!e?.id || !e.proyectoId) continue;
    const de = (e.autorId && nombreDe(despues, e.autorId)) || quien;
    if (RESERVADAS.has(e.tipo)) {
      const lineas = cambiosDeReservada(notasAntes.get(e.id), e);
      if (lineas.length) sumar(e.proyectoId, `${de} actualizó el plan:\n${lineas.join('\n')}`);
      continue;
    }
    if (notasAntes.has(e.id)) continue;
    const que = QUE_NOTA[e.tipo] ?? 'una nota';
    sumar(e.proyectoId, `${de} agregó ${que} a la bitácora: ${piezaComoTexto('nota', `${e.proyectoId}/${e.id}`, etiquetaDeNota(e.texto))}`);
  }

  // Proyecto: cambio de etapa.
  const proyectosAntes = porId(antes.proyectos);
  for (const p of proyectos.values()) {
    const a = proyectosAntes.get(p.id);
    if (a && p.etapaEstudio && a.etapaEstudio !== p.etapaEstudio) {
      sumar(p.id, `${quien} pasó el proyecto a la etapa "${ETAPA_ESTUDIO_LABEL[p.etapaEstudio] ?? p.etapaEstudio}"`);
    }
  }

  // Productos (entregables).
  for (const p of proyectos.values()) {
    const previos = porId(proyectosAntes.get(p.id)?.entregables);
    if (!proyectosAntes.has(p.id)) continue;
    for (const e of lista(p.entregables)) {
      if (!e?.id) continue;
      const pieza = piezaComoTexto('entregable', `${p.id}/${e.id}`, e.nombre || e.titulo || 'producto');
      const paso = (cual, extra = {}) => ({ id: `${p.id}/${e.id}`, nombre: e.nombre || e.titulo || 'producto', paso: cual, version: lista(e.rondas).length || null, ...extra });
      const enElGeneral = (entrega) => ({ ...entrega, proyecto: p.nombre || 'proyecto' });
      const a = previos.get(e.id);
      if (!a) { sumar(p.id, `${quien} agregó el producto ${pieza}`); continue; }
      // Deshacer un "ya no aplica" no es volver a mandarlo ni a devolverlo.
      const cicloAntes = cicloDe({ ...a, noAplica: null });
      const ciclo = cicloDe(e);
      const rondas = lista(e.rondas).length;
      const rondasAntes = lista(a.rondas).length;
      if (ciclo.fase === 'listo' && (cicloAntes.fase !== 'listo' || rondas !== rondasAntes)) {
        // Los archivos que subió con la versión van en el mismo aviso: el
        // equipo del proyecto los ve y descarga desde el chat (21 dic).
        const archivos = normalizarAdjuntos(lista(e.rondas).at(-1)?.adjuntos);
        const conArchivos = archivos.length
          ? ` con ${archivos.length === 1 ? '1 archivo' : `${archivos.length} archivos`}: ${archivos.map((x) => piezaComoTexto('archivo', x.id, x.nombre)).join(' ')}`
          : '';
        // Y lo que escribió de su entrega, en una línea aparte.
        const descripcion = String(lista(e.rondas).at(-1)?.cambios ?? '').trim().replace(/([.,;:!?])?\s*\n\s*/g, (_, signo) => (signo ? `${signo} ` : ', ')).slice(0, 280);
        const resto = `para revisar${rondas > 1 ? ` (versión ${rondas})` : ''}${conArchivos}${descripcion ? `\n${descripcion}` : ''}`;
        const enviada = paso('enviada', { detalle: `${archivos.map((x) => piezaComoTexto('archivo', x.id, x.nombre)).join(' ')}${descripcion ? `\n${descripcion}` : ''}`.trim() });
        sumar(p.id, `${quien} mandó ${pieza} ${resto}`, enviada);
        // También en el canal general, para que todo el equipo vea la entrega
        // (dueño, 21 dic: «que avise que envió los archivos por el chat general»).
        generales.push({ texto: `${quien} mandó ${pieza} de ${piezaComoTexto('proyecto', p.id, p.nombre || 'proyecto')} ${resto}`, entrega: enElGeneral(enviada) });
      }
      // El camino de la revisión se avisa en el proyecto y en el general
      // (dueño, 21 dic: «debería salir que ya lo estoy revisando»).
      const enAmbos = (texto, enGeneral, entrega) => { sumar(p.id, texto, entrega); generales.push({ texto: enGeneral, entrega: enElGeneral(entrega) }); };
      const deProyecto = piezaComoTexto('proyecto', p.id, p.nombre || 'proyecto');
      if (ciclo.fase === 'revision' && cicloAntes.fase === 'listo') {
        enAmbos(`${quien} está revisando ${pieza}`, `${quien} está revisando ${pieza} de ${deProyecto}`, paso('revision'));
      }
      if (ciclo.fase === 'comentarios' && (cicloAntes.fase !== 'comentarios' || rondas !== rondasAntes)) {
        // Con su nueva fecha: puede ser el mismo día (dueño, 21 dic).
        const volvio = `volvió con observaciones${ciclo.plazo ? `, por corregir hasta el ${fmtCorto(ciclo.plazo)}` : ''}`;
        enAmbos(`${pieza} ${volvio}`, `${pieza} de ${deProyecto} ${volvio}`, paso('observaciones', { plazo: ciclo.plazo ?? null }));
      }
      if (ciclo.fase === 'visto_bueno' && cicloAntes.fase !== 'visto_bueno') {
        enAmbos(`${pieza} tiene visto bueno`, `${pieza} de ${deProyecto} tiene visto bueno`, paso('visto_bueno'));
      }
      if (entregableEntregado(e) && !entregableEntregado(a) && ciclo.fase !== 'visto_bueno') sumar(p.id, `${pieza} quedó entregado`, paso('entregada'));
      if (entregableNoAplica(e) && !entregableNoAplica(a)) sumar(p.id, `${pieza} quedó como "ya no aplica"`);
      if (a.porDefinir && !e.porDefinir && ISO.test(e.fecha ?? '') && !entregableCerrado(e)) {
        sumar(p.id, `${pieza} ya tiene fecha: ${fmtCorto(e.fecha)}`);
      } else if (!e.porDefinir && ISO.test(a.fecha ?? '') && ISO.test(e.fecha ?? '') && a.fecha !== e.fecha && !entregableCerrado(e)) {
        sumar(p.id, `Cambió el plazo de ${pieza}: pasó ${rangoLlano(a.fecha, e.fecha)}`);
      }
    }
  }

  const salida = [];
  for (const [proyectoId, textos] of porProyecto) {
    const canal = `p:${proyectoId}`;
    if (textos.length > MAX_AVISOS_POR_PROYECTO) {
      salida.push({ canal, texto: `${quien} hizo ${textos.length} cambios en el proyecto` });
    } else {
      for (const aviso of textos) salida.push({ canal, ...aviso });
    }
  }
  for (const aviso of generales) salida.push({ canal: 'general', ...aviso });
  return salida;
}

// Adónde lleva la pieza de una nota de la bitácora.
export const rutaDeNota = (valor) => {
  const [proyectoId, entradaId] = String(valor ?? '').split('/');
  if (!proyectoId || !entradaId) return null;
  return `/gestion-area/bitacora?modo=diario&proyecto=${encodeURIComponent(proyectoId)}&entrada=${encodeURIComponent(entradaId)}`;
};
