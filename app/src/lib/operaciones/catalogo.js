// Catálogo de operaciones con nombre: la única puerta para cambiar datos que
// comparten la interfaz, la API, el MCP y el anotador. Cada operación declara
// su esquema de entrada (JSON Schema), si es pública (la pueden pedir la API y
// los agentes) y si es destructiva, y sabe construir el cambio con los
// mutadores de siempre (mutators.js). Funciones puras: no guardan nada.
//
// Lista blanca: solo las operaciones del núcleo (notas, plan, entregables,
// esperas, agenda) son públicas. Lo destructivo y lo de módulos opcionales
// (presupuesto, riesgos, indicadores, carga del equipo) no entra al catálogo
// público; lo destructivo existe aquí solo para la interfaz.
import { bloqueoFinalizacionActividad, DIAS_POR_TERMINAR, diffDays, ESTADO_ENTREGABLE, ESTADO_ENTREGABLE_LABEL, ESTADO_LABEL, ETAPAS_ESTUDIO, fechasDeEvento, feriadosSet, fmtCorto, fmtLargo, rangoMicro, TIPOS_ENTRADA, TIPOS_EVENTO, uid } from '../domain.js';
import * as mut from '../mutators.js';
import { compromisosDeEntrada } from '../compromisos.js';
import { conReemplazo, decisionesPorReemplazar, registroDeDecisiones, sinReemplazo } from '../decisiones.js';
import { leccionNoAplica } from '../lecciones.js';
import { proyectoOperativo } from '../project-lifecycle.js';
import { aplicarLote } from './index.js';
import { comentarEntregable, MAX_TEXTO_MENSAJE } from '../conversacion-entregable.js';
import { actividadesDelProyecto } from '../insumo-que-mueve.js';
import { MAX_ADJUNTOS, normalizarAdjuntos } from '../adjuntos.js';
import { MAX_CAMBIOS, MAX_TEXTO_CAMBIO, normalizarCambios, seguimientoDelCliente } from '../con-el-cliente.js';
import { anotarCambiosDelCliente, fijarPlazoDelCliente, reenviarAlCliente } from '../cambios-del-cliente.js';
import { fijarTipo, nombreTipoEntregable } from '../lo-que-entregamos.js';
import { leerEspacio } from '../espacio.js';
import { MAX_PIEZAS, MAX_TEXTO_PIEZA, normalizarPiezas } from '../piezas-de-entrega.js';
import { devolverYAlargar, moverCorreccion } from '../ronda-con-plazo.js';
import { enviarVersion, envioRetirable, marcarAtendida, observacionDe, retirarEnvio } from '../revision-equipo.js';
import { anotarCambiosDeVersion } from '../historial-versiones.js';
import { CLASES_ENTREGABLE, ESTADOS_OBSERVACION, MAX_RESPUESTA, MAX_TEXTO_CAMBIOS, normalizarRondas } from '../revision.js';
import { agregarPropuesta, erroresDeOperaciones, yaPropuesta, MAXIMO_OPERACIONES_PROPUESTA, ORIGENES_PROPUESTA, propuestaDe, resolverPropuesta, TIPOS_PROPUESTA } from './propuestas.js';
import { nombresAprendidos } from '../notas-plan/nombres-aprendidos.js';
import { MAX_DIAS_AUSENCIA, problemaDeAusencia, semanasDeAusencia, textoAusencia } from '../ausencias.js';
import { enCorreccion, fechaQueVence, operacionDelPedido, pedidoDe } from '../pedidos-de-plazo.js';
import { automaticasEnBitacora, devolverAutomaticas, ETIQUETA_ORIGEN, separarAutomaticas } from './historial-sistema.js';
import { aplicarReimportacion, planReimportacion } from './reimportar.js';
import { faltaParaEnviar, textoFaltaParaEnviar } from '../antes-de-enviar.js';
import { alternarCompromiso, anotarEnCompromiso, cambiarFechaDeCompromiso, casillasDe, referenciaComoTexto } from '../bitacora-format.js';
import { tareaDelEquipo } from '../que-te-toca.js';
import { ACCIONES_VENCIDOS, planResolucion, quitarNoAplica } from './vencidos.js';
import { pideConfirmarInicio, quienAprueba, configAprobacion, llevaAprobacionFinal, requisitoDeActividad } from '../aprobacion-final.js';
import { MAX_PASOS, pasosDesdeTextos, pasosTipoDe } from '../pasos.js';
import { armarReporteEnApp, guardarReporteDia } from '../reporte-equipo.js';
import { guardarRespuestaSemana, MAX_NOTA_SEMANA, preguntaVigente, proyectosDePregunta, RESPUESTAS_SEMANA } from '../pregunta-semanal.js';
import { MAX_CAMBIOS_DE_NOTA, pendientesSinDia, RESPUESTAS_DE_PENDIENTE } from '../plan-de-nota.js';
import { macroParaEncargo, macrosAbiertas, quienesPorNombre, responderPendiente } from '../encargos-de-nota.js';
import { acumuladoHasta, agregarRegistroCampo, definirCampo, quitarRegistroCampo, registrosDeCampo } from './campo.js';

export class ErrorOperacion extends Error {
  constructor(mensaje, codigo = 'invalida') {
    super(mensaje);
    this.codigo = codigo;
  }
}

const falla = (mensaje, codigo) => { throw new ErrorOperacion(mensaje, codigo); };

// ── Piezas de esquema ──────────────────────────────────────────────────────
const ID = { type: 'string', minLength: 1, maxLength: 120 };
const DIA = { type: 'string', format: 'date', description: 'Día en formato AAAA-MM-DD (hora de Lima).' };
const HORA = { type: 'string', format: 'time', description: 'Hora HH:MM, 24 horas.' };
const TEXTO = (max, descripcion) => ({ type: 'string', minLength: 1, maxLength: max, ...(descripcion ? { description: descripcion } : {}) });
const IDS = { type: 'array', items: ID, maxItems: 20, description: 'Ids de personas del equipo (opcional).' };
const TIPO_ACTIVIDAD = { type: 'string', enum: ['macro', 'micro'], description: 'macro: actividad del cronograma; micro: paso de 1 a 4 días dentro de una macro.' };
const MOTIVO = { type: 'string', maxLength: 200, description: 'Por qué cambia (queda en el historial), p. ej. "Acordado por correo con el cliente".' };
const ENLACE = { type: 'string', maxLength: 600, pattern: '^https?://', description: 'Enlace al correo donde se acordó el cambio (lo pide un cambio al cronograma oficial).' };
const CONFIRMAR = { type: 'boolean', description: 'true para empezar igual aunque falte la aprobación que esta actividad espera (queda anotado quién confirmó).' };
const CAMBIOS = { type: 'string', maxLength: MAX_TEXTO_CAMBIOS, description: 'Qué trae esta versión, una idea por línea (queda en su historial de versiones).' };
const notaDeCambio = (a) => ({ ...(a.motivo ? { motivo: a.motivo.trim() } : {}), ...(a.enlace ? { enlace: a.enlace.trim() } : {}) });
// Una actividad que espera la aprobación de un entregable no empieza sin
// confirmarlo (tanda 4): avisa qué falta y cómo seguir.
const exigirAprobacionOConfirmar = (d, tipo, actual, confirmar) => {
  if (!pideConfirmarInicio(d, actual)) return false;
  if (!confirmar) falla(`${requisitoDeActividad(d, actual).aviso}. Para empezar igual, repite con confirmarSinAprobacion: true`, 'conflicto');
  return true;
};
const ORIGEN = {
  type: 'object', additionalProperties: false, required: ['entradaId'],
  properties: { entradaId: ID, linea: { type: 'integer', minimum: 0 } },
  description: 'Nota (y línea) de la que sale el acuerdo; así deja de contarse como acuerdo abierto.',
};
const tipoValido = (d, tipo) => (!tipo ? null : leerEspacio(d).tiposEntregable.some((t) => t.id === tipo) ? tipo : falla('Ese tipo no está en Ajustes', 'invalida'));
const objeto = (properties, required = []) => ({ type: 'object', additionalProperties: false, properties, required });

// ── Búsquedas con error claro ──────────────────────────────────────────────
const proyecto = (d, id, { enCurso = true } = {}) => {
  const hallado = (d.proyectos ?? []).find((p) => p.id === id) ?? falla(`No existe el proyecto ${id}`, 'no_encontrado');
  if (enCurso && !proyectoOperativo(hallado)) falla(`El proyecto "${hallado.nombre}" está cerrado: no admite cambios`, 'conflicto');
  return hallado;
};
const actividad = (d, tipo, id) => (d[tipo === 'macro' ? 'macros' : 'micros'] ?? []).find((a) => a.id === id)
  ?? falla(`No existe la ${tipo} ${id}`, 'no_encontrado');
const entregable = (d, proyectoId, id) => (proyecto(d, proyectoId).entregables ?? []).find((e) => e.id === id)
  ?? falla(`No existe el entregable ${id} en el proyecto ${proyectoId}`, 'no_encontrado');
// La nota de una casilla que sigue abierta.
const compromisoAbierto = (d, { entradaId, indice, nombre }) => {
  const entrada = (d.bitacora ?? []).find((e) => e.id === entradaId) ?? falla(`No existe la nota ${entradaId}`, 'no_encontrado');
  const suyo = compromisosDeEntrada(entrada).find((c) => c.indice === indice);
  if (!suyo || (nombre !== undefined && suyo.titulo !== nombre)) falla('Ese compromiso ya no está en la nota', 'no_encontrado');
  if (suyo.completada || suyo.arrastrado) falla('Ese compromiso ya no está pendiente', 'conflicto');
  return { entrada, suyo };
};
const insumo = (d, proyectoId, id) => (proyecto(d, proyectoId).insumos ?? []).find((e) => e.id === id)
  ?? falla(`No existe el insumo ${id} en el proyecto ${proyectoId}`, 'no_encontrado');
const personasValidas = (d, ids = []) => {
  const activos = new Set((d.responsables ?? []).filter((r) => r.estado !== 'retirado').map((r) => r.id));
  const malos = ids.filter((id) => !activos.has(id));
  if (malos.length) falla(`Personas desconocidas o retiradas: ${malos.join(', ')}`, 'no_encontrado');
  return ids;
};
const origenValido = (d, origen) => {
  if (!origen) return {};
  const nota = (d.bitacora ?? []).find((n) => n.id === origen.entradaId) ?? falla(`No existe la nota ${origen.entradaId}`, 'no_encontrado');
  return { origen: { reunionId: nota.reunionId ?? null, entradaId: nota.id, linea: origen.linea ?? null } };
};
// Quien registra: la persona del contexto (ctx.autorId), solo si está activa
// en el equipo. «Mi perfil» (ajustes.miResponsableId) es un ajuste compartido
// del documento: solo vale en la app local (canales 'interfaz' y 'anotador',
// que es «Pegar y anotar» dentro de la app). En el servidor (sesión web, API,
// MCP) el autor sale solo de ctx.autorId: si no hay, la nota queda sin autor
// en vez de firmarse con el perfil de otra persona. `canalOrigen` conserva el
// canal real cuando una operación interna se ejecuta como 'interfaz'
// (aceptar una propuesta).
const CANALES_CON_PERFIL = new Set(['interfaz', 'anotador']);
const perfilLocalVale = (ctx) => CANALES_CON_PERFIL.has(ctx?.canalOrigen ?? ctx?.canal ?? 'interfaz');
const yo = (d, ctx) => {
  const activos = new Set((d.responsables ?? []).filter((r) => r.estado !== 'retirado').map((r) => r.id));
  const candidatos = perfilLocalVale(ctx) ? [ctx.autorId, d.ajustes?.miResponsableId] : [ctx.autorId];
  return candidatos.find((id) => id && activos.has(id)) ?? null;
};
// De qué es un pedido de más plazo: un producto o una actividad, con su fecha.
const piezaDelPlazo = (d, a) => {
  if (a.entregableId) {
    const e = entregable(d, a.proyectoId, a.entregableId);
    return { tipo: 'entregable', id: e.id, entregable: e, proyectoId: a.proyectoId, nombre: e.nombre, antes: fechaQueVence(e), correccion: enCorreccion(e) };
  }
  if (!a.tipo || !a.id) falla('Falta decir de qué producto o actividad', 'invalida');
  const act = actividad(d, a.tipo, a.id);
  return { tipo: a.tipo, id: act.id, actividad: act, proyectoId: act.proyectoId, nombre: act.nombre, antes: (a.tipo === 'micro' ? rangoMicro(act).fin : act.fin) ?? null };
};
const faseDe = (p, fecha) => {
  const fases = [...(p.etapas ?? [])].filter((e) => e.inicio && e.fin).sort((a, b) => a.inicio.localeCompare(b.inicio));
  return fases.find((e) => e.inicio <= fecha && fecha <= e.fin) ?? fases.find((e) => fecha < e.inicio) ?? fases.at(-1) ?? null;
};
const nombreDe = (x) => x?.nombre ?? x?.titulo ?? x?.id;
const partesDeMacro = (d, id) => {
  const macro = actividad(d, 'macro', id);
  const micros = (d.micros ?? []).filter((mi) => mi.macroId === macro.id);
  const idsMicro = new Set(micros.map((mi) => mi.id));
  const proyecto = (d.proyectos ?? []).find((p) => p.id === macro.proyectoId);
  const entregables = (proyecto?.entregables ?? []).filter((e) => e.macroId === macro.id || (e.microId && idsMicro.has(e.microId)));
  return { macro, micros, entregables };
};

// ── Catálogo ───────────────────────────────────────────────────────────────
// construir(args, datos, ctx) → producer (datos) => datos. `resumen` dice en
// una línea qué se va a hacer, para la vista previa.
const definiciones = [
  // Notas y reuniones
  {
    nombre: 'nota.registrar',
    grupo: 'notas',
    titulo: 'Registrar una nota',
    descripcion: 'Agrega una nota a la bitácora de un proyecto (avance, dificultad, observación, decisión, reunión o reporte).',
    esquema: objeto({
      proyectoId: ID,
      texto: TEXTO(3000, 'Texto de la nota. Admite Markdown simple y viñetas.'),
      tipo: { type: 'string', enum: TIPOS_ENTRADA, default: 'avance' },
      fecha: DIA,
      autorId: ID,
      reunionId: { ...ID, description: 'Reunión de estatus en la que se escribió; solo con tipo "reunion".' },
      titulo: { type: 'string', maxLength: 160, description: 'Título de la reunión, si trató un tema concreto; solo con "reunionId".' },
    }, ['proyectoId', 'texto']),
    construir: ({ proyectoId, texto, tipo, fecha, autorId, reunionId, titulo }, d, ctx) => {
      proyecto(d, proyectoId);
      if (autorId) personasValidas(d, [autorId]);
      // Desde una sesión web, el autor es siempre la persona de la sesión: el
      // argumento no puede firmar a nombre de otra persona.
      const autor = (ctx.canalOrigen ?? ctx.canal) === 'sesion' ? yo(d, ctx) : (autorId ?? yo(d, ctx));
      return mut.addEntrada({ proyectoId, tipo, texto, fecha: fecha ?? ctx.hoy, autorId: autor, reunionId, titulo });
    },
    resumen: (a, d) => `Nota de ${a.tipo} en "${nombreDe(proyecto(d, a.proyectoId))}"`,
  },
  // Lo que una nota dijo del plan (dueño, 22 dic: "notas que mueven el plan"):
  // qué actividades nombra y qué cambió en cada una. Solo lo escribe la app al
  // guardar la nota; no cambia el plan.
  {
    nombre: 'nota.corregir',
    grupo: 'notas',
    publica: false,
    titulo: 'Corregir una nota',
    descripcion: 'Cambia el texto de una nota ya guardada. Lo que cambió en el plan se anota de nuevo con nota.anotar_plan.',
    esquema: objeto({ entradaId: ID, texto: TEXTO(3000) }, ['entradaId', 'texto']),
    construir: ({ entradaId, texto }, d) => {
      const nota = (d.bitacora ?? []).find((e) => e.id === entradaId) ?? falla(`No existe la nota ${entradaId}`, 'no_encontrado');
      const corregir = mut.updEntrada(entradaId, { texto });
      if (nota.texto !== texto && corregir(d) === d) falla('Esta nota no se puede corregir', 'conflicto');
      return (datos) => {
        const r = corregir(datos);
        return { ...r, bitacora: r.bitacora.map((e) => { if (e.id !== entradaId) return e; const { plan: _antes, ...resto } = e; return resto; }) };
      };
    },
    resumen: (a) => `Corregir la nota ${a.entradaId}`,
  },
  {
    nombre: 'nota.anotar_plan',
    grupo: 'notas',
    publica: false,
    titulo: 'Anotar qué cambió una nota',
    descripcion: 'Guarda junto a la nota las actividades que nombra y lo que cambió en cada una.',
    esquema: objeto({ entradaId: ID, plan: { type: 'array', maxItems: MAX_CAMBIOS_DE_NOTA, items: { type: 'object' } } }, ['entradaId', 'plan']),
    construir: ({ entradaId, plan }, d) => {
      if (!(d.bitacora ?? []).some((e) => e.id === entradaId)) falla(`No existe la nota ${entradaId}`, 'no_encontrado');
      return mut.anotarPlanDeEntrada(entradaId, plan);
    },
    resumen: (a) => `Lo que cambió la nota ${a.entradaId}`,
  },
  {
    nombre: 'nota.olvidar_nombre',
    grupo: 'notas',
    publica: false,
    titulo: 'Olvidar cómo se le dice a una actividad',
    descripcion: 'Las notas dejan de proponer primero esa actividad al escribir esas palabras.',
    esquema: objeto({ proyectoId: ID, dicho: TEXTO(60) }, ['proyectoId', 'dicho']),
    construir: ({ proyectoId, dicho }, d) => {
      if (!nombresAprendidos(d, proyectoId).some((x) => x.dicho === dicho)) falla('Ese nombre ya no está en la lista', 'sin_efecto');
      return mut.olvidarNombreDeActividad(proyectoId, dicho);
    },
    resumen: (a) => `Olvidar "${a.dicho}"`,
  },
  {
    nombre: 'leccion.no_aplica',
    grupo: 'notas',
    publica: false,
    titulo: 'Una lección no aplica a un proyecto',
    descripcion: 'Deja de proponer esa lección en ese proyecto. La lección no cambia.',
    esquema: objeto({ proyectoId: ID, leccionId: ID }, ['proyectoId', 'leccionId']),
    construir: ({ proyectoId, leccionId }, d) => {
      proyecto(d, proyectoId);
      if (!(d.lecciones ?? []).some((l) => l.id === leccionId)) falla('Esa lección ya no está', 'no_encontrado');
      return leccionNoAplica(proyectoId, leccionId);
    },
    resumen: (a, d) => `La lección no aplica a "${nombreDe(proyecto(d, a.proyectoId))}"`,
  },
  {
    nombre: 'reunion.registrar',
    grupo: 'notas',
    titulo: 'Registrar una reunión',
    descripcion: 'Registra una reunión con una nota por proyecto. Con "titulo" es una reunión particular (con el cliente, con campo); sin título, la reunión de estatus del área.',
    esquema: objeto({
      fecha: DIA,
      titulo: { type: 'string', maxLength: 160 },
      notas: {
        type: 'array', minItems: 1, maxItems: 30,
        items: objeto({ proyectoId: ID, texto: TEXTO(3000) }, ['proyectoId', 'texto']),
      },
      fuente: { type: 'string', maxLength: 60000, description: 'Texto pegado del que salió (transcripción, correo, resumen).' },
    }, ['notas']),
    construir: ({ fecha, titulo, notas, fuente }, d, ctx) => {
      notas.forEach((n) => proyecto(d, n.proyectoId));
      return mut.addEntradasReunion({ fecha: fecha ?? ctx.hoy, autorId: yo(d, ctx), notas, titulo: titulo ?? '', fuente: fuente ?? '' });
    },
    resumen: (a) => `${a.titulo ? `Reunión "${a.titulo}"` : 'Reunión de estatus'} con ${a.notas.length} ${a.notas.length === 1 ? 'nota' : 'notas'}`,
  },
  {
    nombre: 'acuerdo.seguimiento',
    grupo: 'notas',
    titulo: 'Seguir un acuerdo',
    descripcion: 'Cambia el seguimiento de una nota (acuerdo o decisión): estado, quién lo lleva y cuándo se revisa. No toca su texto.',
    esquema: objeto({
      entradaId: ID,
      estado: { type: 'string', enum: ['requiere_accion', 'en_seguimiento', 'resuelto', 'registrado'] },
      responsableId: { type: ['string', 'null'], maxLength: 120 },
      fecha: { type: ['string', 'null'], format: 'date' },
    }, ['entradaId']),
    construir: ({ entradaId, estado, responsableId, fecha }, d) => {
      if (!(d.bitacora ?? []).some((e) => e.id === entradaId)) falla(`No existe la nota ${entradaId}`, 'no_encontrado');
      const patch = {
        ...(estado !== undefined ? { seguimientoEstado: estado } : {}),
        ...(responsableId !== undefined ? { seguimientoResponsableId: responsableId } : {}),
        ...(fecha !== undefined ? { seguimientoFecha: fecha } : {}),
      };
      if (!Object.keys(patch).length) falla('Indica estado, responsableId o fecha');
      return mut.updEntrada(entradaId, patch);
    },
    resumen: (a) => `Seguimiento del acuerdo ${a.entradaId}${a.estado ? ` → ${a.estado}` : ''}`,
  },

  {
    nombre: 'compromiso.cumplir',
    grupo: 'notas',
    titulo: 'Marcar cumplido un compromiso',
    descripcion: 'Marca como cumplida una casilla de una nota. `indice` es su lugar entre las casillas de la nota, desde 0. Con `nombre` se comprueba que sea esa. Si ya estaba marcada, no cambia nada.',
    esquema: objeto({ entradaId: ID, indice: { type: 'integer', minimum: 0, maximum: 500 }, nombre: TEXTO(1000) }, ['entradaId', 'indice']),
    construir: ({ entradaId, indice, nombre }, d) => {
      const entrada = (d.bitacora ?? []).find((e) => e.id === entradaId) ?? falla(`No existe la nota ${entradaId}`, 'no_encontrado');
      const casilla = casillasDe(entrada.texto)[indice] ?? falla('Ese compromiso ya no está en la nota', 'no_encontrado');
      if (nombre !== undefined && compromisosDeEntrada(entrada).find((c) => c.indice === indice)?.titulo !== nombre) falla('Ese compromiso ya no está en la nota', 'no_encontrado');
      return casilla.hecha ? (x) => x : mut.updEntrada(entradaId, { texto: alternarCompromiso(entrada.texto, indice) });
    },
    resumen: (a, d) => `Compromiso cumplido: "${casillasDe((d.bitacora ?? []).find((e) => e.id === a.entradaId)?.texto)[a.indice]?.texto ?? ''}"`,
  },
  {
    nombre: 'compromiso.cambiar_fecha',
    grupo: 'notas',
    titulo: 'Cambiar la fecha de un compromiso',
    descripcion: 'Pone otra fecha a una casilla abierta de una nota. `indice` es su lugar entre las casillas de la nota, desde 0. Con `nombre` se comprueba que sea esa.',
    esquema: objeto({ entradaId: ID, indice: { type: 'integer', minimum: 0, maximum: 500 }, nombre: TEXTO(1000), fecha: DIA }, ['entradaId', 'indice', 'fecha']),
    construir: ({ fecha, ...cual }, d) => {
      const { entrada, suyo } = compromisoAbierto(d, cual);
      return mut.updEntrada(entrada.id, { texto: cambiarFechaDeCompromiso(entrada.texto, cual.indice, referenciaComoTexto('fecha', fecha, fmtLargo(fecha)), suyo.fechaEscrita) });
    },
    resumen: (a) => `Compromiso con otra fecha: ${a.fecha}`,
  },
  {
    nombre: 'compromiso.descartar',
    grupo: 'notas',
    titulo: 'Descartar un compromiso',
    descripcion: 'Anota en una casilla abierta de una nota que ya no va: deja de estar pendiente sin contarse como cumplida. `indice` es su lugar entre las casillas de la nota, desde 0. Con `nombre` se comprueba que sea esa.',
    esquema: objeto({ entradaId: ID, indice: { type: 'integer', minimum: 0, maximum: 500 }, nombre: TEXTO(1000) }, ['entradaId', 'indice']),
    construir: (cual, d, ctx) => {
      const { entrada } = compromisoAbierto(d, cual);
      return mut.updEntrada(entrada.id, { texto: anotarEnCompromiso(entrada.texto, cual.indice, referenciaComoTexto('estado', `descartado@${ctx.hoy}`, `Ya no va, ${fmtCorto(ctx.hoy)}`)) });
    },
    resumen: () => 'Compromiso descartado',
  },
  {
    nombre: 'encargo.responder',
    grupo: 'notas',
    titulo: 'Responder un encargo sin fecha',
    descripcion: 'Un encargo que una nota dejó sin día: se da por terminado, se descarta o, con `fecha`, pasa al plan con ese día. `nombre` es el del encargo. Respondidos todos, la nota queda resuelta.',
    esquema: objeto({
      entradaId: ID, nombre: TEXTO(200), respuesta: { type: 'string', enum: [...RESPUESTAS_DE_PENDIENTE] }, fecha: DIA,
      macroId: ID,
    }, ['entradaId', 'nombre']),
    construir: ({ entradaId, nombre, respuesta, fecha, macroId }, d) => {
      const nota = (d.bitacora ?? []).find((e) => e.id === entradaId) ?? falla(`No existe la nota ${entradaId}`, 'no_encontrado');
      const suyo = pendientesSinDia(nota).find((c) => c.nombre === nombre) ?? falla('Ese encargo ya no está pendiente', 'conflicto');
      proyecto(d, nota.proyectoId);
      if (Boolean(respuesta) === Boolean(fecha)) falla('Indica una respuesta o una fecha');
      if (!fecha) return responderPendiente(entradaId, nombre, { respuesta });
      const responsableIds = quienesPorNombre(d, suyo.de);
      const macros = macrosAbiertas(d, nota.proyectoId);
      const macro = (macroId ? macros.find((m) => m.id === macroId) : macroParaEncargo(nombre, macros, { dia: fecha, quienes: responsableIds }))
        ?? falla('No hay una actividad abierta donde ponerlo', 'conflicto');
      return (x) => {
        const con = mut.addMicro({ proyectoId: nota.proyectoId, macroId: macro.id, nombre, fecha, dias: 1, responsableIds, origen: { entradaId } })(x);
        if (con === x) return x;
        return responderPendiente(entradaId, nombre, { pasa: { kind: 'micro', id: con.micros.at(-1).id, a: fecha } })(con);
      };
    },
    resumen: (a) => `Encargo "${a.nombre}": ${a.fecha ? `para el ${a.fecha}` : a.respuesta === 'terminado' ? 'terminado' : 'ya no va'}`,
  },

  // Decisiones que dejan sin efecto a otra. Las dos quedan en su día.
  {
    nombre: 'decision.reemplazar',
    grupo: 'notas',
    publica: false,
    titulo: 'Reemplazar una decisión anterior',
    descripcion: 'Une una decisión de una nota con la anterior que deja sin efecto.',
    esquema: objeto({ entradaId: ID, decision: TEXTO(3000), anteriorId: TEXTO(300) }, ['entradaId', 'decision', 'anteriorId']),
    construir: ({ entradaId, decision, anteriorId }, d) => {
      const nota = (d.bitacora ?? []).find((e) => e.id === entradaId) ?? falla(`No existe la nota ${entradaId}`, 'no_encontrado');
      const anterior = decisionesPorReemplazar(d, { proyectoId: nota.proyectoId, fecha: nota.fecha, entradaId }).find((x) => x.id === anteriorId);
      if (!anterior) falla('Esa decisión ya no está o ya fue reemplazada', 'conflicto');
      return conReemplazo(entradaId, decision, anterior);
    },
    resumen: (a) => `"${a.decision}" reemplaza a una decisión anterior`,
  },
  {
    nombre: 'decision.separar',
    grupo: 'notas',
    publica: false,
    titulo: 'Separar una decisión de la anterior',
    descripcion: 'Quita la unión entre una decisión y la que reemplazaba. Las dos vuelven a estar vigentes.',
    esquema: objeto({ entradaId: ID, decision: TEXTO(3000) }, ['entradaId', 'decision']),
    construir: ({ entradaId, decision }, d) => {
      if (!registroDeDecisiones(d).some((x) => x.entradaId === entradaId && x.antes?.decision === decision)) falla('Esa decisión ya no está unida a otra', 'sin_efecto');
      return sinReemplazo(entradaId, decision);
    },
    resumen: (a) => `Separar "${a.decision}" de la anterior`,
  },

  // Plan
  {
    nombre: 'macro.crear',
    grupo: 'plan',
    titulo: 'Crear una macro',
    descripcion: 'Crea una actividad del cronograma (macro) en un proyecto. Si no se indica fase, va a la fase que cubre su fin.',
    esquema: objeto({
      proyectoId: ID,
      nombre: TEXTO(200),
      inicio: DIA,
      fin: DIA,
      etapaId: ID,
      responsableIds: IDS,
      evento: { type: 'boolean', description: 'Hito o reunión de un solo día (inicio = fin).' },
      horaInicio: HORA,
      horaFin: HORA,
      origen: ORIGEN,
    }, ['proyectoId', 'nombre', 'inicio', 'fin']),
    construir: (a, d) => {
      const p = proyecto(d, a.proyectoId);
      if (a.inicio > a.fin) falla('El inicio no puede ser posterior al fin');
      const etapaId = a.etapaId ?? faseDe(p, a.fin)?.id ?? null;
      if (a.etapaId && !(p.etapas ?? []).some((e) => e.id === a.etapaId)) falla(`No existe la fase ${a.etapaId}`, 'no_encontrado');
      return mut.addMacro({
        proyectoId: a.proyectoId, etapaId, nombre: a.nombre.trim(), inicio: a.inicio, fin: a.fin,
        responsableIds: personasValidas(d, a.responsableIds ?? []),
        evento: a.evento, horaInicio: a.horaInicio, horaFin: a.horaFin,
        ...origenValido(d, a.origen),
      });
    },
    resumen: (a) => `Macro "${a.nombre}" del ${a.inicio} al ${a.fin}`,
  },
  // Fases (20 dic): ordenar un proyecto por etapas seguidas sin pisarse. Una
  // fase se crea o se corrige con «fase.definir»; las macros pasan de fase con
  // «macro.cambiar_fase»; una fase vacía se quita con «fase.quitar». Las fases
  // quedan ordenadas por su inicio.
  {
    nombre: 'fase.definir',
    grupo: 'plan',
    titulo: 'Crear o corregir una fase',
    descripcion: 'Crea una fase del proyecto o, con "faseId", cambia su nombre y fechas. Las fases quedan ordenadas por su inicio.',
    esquema: objeto({ proyectoId: ID, faseId: ID, nombre: TEXTO(120), inicio: DIA, fin: DIA }, ['proyectoId', 'nombre', 'inicio', 'fin']),
    construir: (a, d) => {
      const p = proyecto(d, a.proyectoId);
      if (a.inicio > a.fin) falla('El inicio no puede ser posterior al fin');
      if (a.faseId && !(p.etapas ?? []).some((e) => e.id === a.faseId)) falla(`No existe la fase ${a.faseId}`, 'no_encontrado');
      const datos = { nombre: a.nombre.trim(), inicio: a.inicio, fin: a.fin };
      return (actual) => {
        const r = a.faseId ? mut.updSub(a.proyectoId, 'etapas', a.faseId, datos)(actual) : mut.addEtapa(a.proyectoId, datos)(actual);
        const etapas = (r.proyectos.find((x) => x.id === a.proyectoId)?.etapas ?? []);
        const orden = [...etapas].sort((x, y) => String(x.inicio ?? '').localeCompare(String(y.inicio ?? ''))).map((e) => e.id);
        return mut.reordenarEtapas(a.proyectoId, orden)(r);
      };
    },
    resumen: (a) => `${a.faseId ? 'Corregir' : 'Crear'} la fase "${a.nombre}" del ${a.inicio} al ${a.fin}`,
  },
  {
    nombre: 'fase.quitar',
    grupo: 'plan',
    titulo: 'Quitar una fase vacía',
    retira: ['etapas'],
    descripcion: 'Quita una fase que ya no tiene macros. Pide su nombre exacto como confirmación.',
    esquema: objeto({ proyectoId: ID, faseId: ID, nombre: TEXTO(120, 'Nombre exacto de la fase, como confirmación') }, ['proyectoId', 'faseId', 'nombre']),
    construir: (a, d) => {
      const p = proyecto(d, a.proyectoId);
      const fase = (p.etapas ?? []).find((e) => e.id === a.faseId) ?? falla(`No existe la fase ${a.faseId}`, 'no_encontrado');
      if (fase.nombre.trim() !== a.nombre.trim()) falla(`El nombre no coincide: la fase se llama "${fase.nombre}"`, 'conflicto');
      const macros = (d.macros ?? []).filter((m) => m.proyectoId === a.proyectoId && m.etapaId === a.faseId);
      if (macros.length) falla(`La fase todavía tiene ${macros.length} ${macros.length === 1 ? 'macro' : 'macros'}: pásalas a otra fase primero`, 'conflicto');
      return mut.delSub(a.proyectoId, 'etapas', a.faseId);
    },
    resumen: (a) => `Quitar la fase "${a.nombre}"`,
  },
  {
    nombre: 'macro.cambiar_fase',
    grupo: 'plan',
    titulo: 'Pasar una macro a otra fase',
    descripcion: 'Cambia la fase de una macro, sin tocar sus fechas ni sus micros.',
    esquema: objeto({ id: ID, etapaId: ID }, ['id', 'etapaId']),
    construir: (a, d) => {
      const macro = actividad(d, 'macro', a.id);
      const p = proyecto(d, macro.proyectoId);
      if (!(p.etapas ?? []).some((e) => e.id === a.etapaId)) falla(`No existe la fase ${a.etapaId}`, 'no_encontrado');
      if (macro.etapaId === a.etapaId) falla('La macro ya está en esa fase', 'sin_efecto');
      return mut.updMacro(macro.id, { etapaId: a.etapaId });
    },
    resumen: (a, d) => `Pasar "${nombreDe(actividad(d, 'macro', a.id))}" a la fase "${(proyecto(d, actividad(d, 'macro', a.id).proyectoId).etapas ?? []).find((e) => e.id === a.etapaId)?.nombre ?? a.etapaId}"`,
  },
  {
    nombre: 'micro.crear',
    grupo: 'plan',
    titulo: 'Crear una micro',
    descripcion: 'Crea un paso de 1 a 4 días dentro de una macro.',
    esquema: objeto({
      macroId: ID,
      nombre: TEXTO(200),
      fecha: DIA,
      dias: { type: 'integer', enum: [1, 2, 3, 4], default: 1 },
      responsableIds: IDS,
      esperaDe: TEXTO(80, 'Si el paso es una respuesta de alguien de fuera (cliente, proveedor), de quién.'),
      esperaHasta: DIA,
      origen: ORIGEN,
    }, ['macroId', 'nombre', 'fecha']),
    construir: (a, d, ctx) => {
      const macro = actividad(d, 'macro', a.macroId);
      const responsableIds = personasValidas(d, a.responsableIds ?? []);
      // El esfuerzo que la macro tenía por persona pasa a su primera micro.
      const esfuerzos = Object.entries(macro.esfuerzoPorResponsable ?? {}).filter(([id]) => responsableIds.includes(id));
      return mut.addMicro({
        proyectoId: macro.proyectoId, macroId: macro.id, nombre: a.nombre.trim(), fecha: a.fecha, dias: a.dias, responsableIds,
        ...(esfuerzos.length ? { esfuerzoPorResponsable: Object.fromEntries(esfuerzos) } : {}),
        ...(a.esperaDe ? { espera: { de: a.esperaDe, que: a.nombre.trim(), desde: ctx.hoy, ...(a.esperaHasta ? { hasta: a.esperaHasta } : {}) } } : {}),
        ...origenValido(d, a.origen),
      });
    },
    resumen: (a, d) => `Micro "${a.nombre}" el ${a.fecha} en "${nombreDe(actividad(d, 'macro', a.macroId))}"`,
  },
  {
    nombre: 'actividad.mover',
    grupo: 'plan',
    titulo: 'Mover fechas de una actividad',
    descripcion: 'Cambia las fechas de una macro (inicio y/o fin) o de una micro (fecha de inicio y/o cuántos días dura, de 1 a 4). Los entregables colgados siguen el nuevo fin. Usar para fechas renegociadas.',
    esquema: objeto({
      tipo: TIPO_ACTIVIDAD,
      id: ID,
      inicio: DIA,
      fin: DIA,
      fecha: DIA,
      dias: { type: 'integer', enum: [1, 2, 3, 4], description: 'Solo micros: cuántos días dura.' },
      motivo: MOTIVO,
      enlace: ENLACE,
      origen: ORIGEN,
    }, ['tipo', 'id']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      const nota = { ...notaDeCambio(a), ...origenValido(d, a.origen) };
      if (a.tipo === 'micro') {
        if (!a.fecha && !a.dias) falla('Una micro se mueve con "fecha" o con "dias"');
        return mut.updMicro(actual.id, { ...(a.fecha ? { fecha: a.fecha } : {}), ...(a.dias ? { dias: a.dias } : {}) }, nota);
      }
      if (!a.inicio && !a.fin) falla('Una macro se mueve con "inicio" y/o "fin"');
      const inicio = a.inicio ?? actual.inicio;
      const fin = a.fin ?? actual.fin;
      if (inicio > fin) falla('El inicio no puede ser posterior al fin');
      return mut.updMacro(actual.id, { inicio, fin }, nota);
    },
    resumen: (a, d) => `Mover "${nombreDe(actividad(d, a.tipo, a.id))}"${a.motivo ? ` (${a.motivo})` : ''}`,
  },
  {
    nombre: 'actividad.renombrar',
    grupo: 'plan',
    titulo: 'Cambiar el nombre de una actividad',
    descripcion: 'Cambia el nombre de una macro o micro, por ejemplo para que diga qué se entrega. No toca fechas, responsables ni avance.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, nombre: TEXTO(200, 'Nombre nuevo') }, ['tipo', 'id', 'nombre']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      const nombre = a.nombre.trim();
      if (!nombre) falla('El nombre no puede quedar vacío', 'invalida');
      if (nombre === actual.nombre) falla('La actividad ya se llama así', 'sin_efecto');
      return (a.tipo === 'macro' ? mut.updMacro : mut.updMicro)(actual.id, { nombre });
    },
    resumen: (a, d) => `Renombrar "${nombreDe(actividad(d, a.tipo, a.id))}" como "${a.nombre.trim()}"`,
  },
  {
    nombre: 'actividad.anotar',
    grupo: 'plan',
    titulo: 'Escribir las instrucciones de una actividad',
    descripcion: 'Guarda la nota de una macro o micro: qué se espera, formato, criterio de listo y dónde se entrega. Una micro sin nota muestra la de su macro. Texto vacío la quita.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, nota: { type: 'string', maxLength: 2000, description: 'Texto de la nota; vacío la quita' } }, ['tipo', 'id', 'nota']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      const nota = a.nota.trim();
      if (nota === (actual.nota ?? '').trim()) falla('La actividad ya tiene esa nota', 'sin_efecto');
      return (a.tipo === 'macro' ? mut.updMacro : mut.updMicro)(actual.id, { nota });
    },
    resumen: (a, d) => `${a.nota.trim() ? 'Instrucciones en' : 'Quitar instrucciones de'} "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },
  {
    nombre: 'actividad.asignar',
    grupo: 'plan',
    titulo: 'Cambiar quién hace una actividad',
    descripcion: 'Reemplaza los responsables de una macro o micro por las personas indicadas (ids del equipo activo). No toca fechas ni avance.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, responsableIds: IDS, motivo: MOTIVO, origen: ORIGEN }, ['tipo', 'id', 'responsableIds']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      const ids = personasValidas(d, a.responsableIds);
      if (!ids.length) falla('Indica al menos una persona activa del equipo', 'invalida');
      const antes = [...(actual.responsableIds ?? [])].sort().join(',');
      if (antes === [...ids].sort().join(',')) falla('La actividad ya tiene esos responsables', 'sin_efecto');
      return (a.tipo === 'macro' ? mut.updMacro : mut.updMicro)(actual.id, { responsableIds: ids, responsableId: ids[0] }, { ...notaDeCambio(a), ...origenValido(d, a.origen) });
    },
    resumen: (a, d) => `Cambiar quién hace "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },
  // Dependencias (20 dic): una actividad espera a otra del mismo proyecto (fin
  // a inicio). La predecesora tiene que terminar a más tardar el día en que
  // empieza la sucesora, y no se aceptan ciclos. Sin «predecesoraId» se quita.
  {
    nombre: 'actividad.depender',
    grupo: 'plan',
    titulo: 'Definir de qué depende una actividad',
    descripcion: 'Hace que una macro o micro espere a otra del mismo proyecto (fin a inicio). La predecesora debe terminar a más tardar el día en que empieza esta. Sin "predecesoraId", quita la dependencia.',
    esquema: objeto({
      tipo: TIPO_ACTIVIDAD,
      id: ID,
      predecesoraTipo: TIPO_ACTIVIDAD,
      predecesoraId: ID,
    }, ['tipo', 'id']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      const actualizar = a.tipo === 'macro' ? mut.updMacro : mut.updMicro;
      if (!a.predecesoraId) {
        if (!actual.predecesoraClave) falla('La actividad no depende de nada', 'sin_efecto');
        return actualizar(actual.id, { predecesoraClave: null });
      }
      if (!a.predecesoraTipo) falla('Indica "predecesoraTipo" (macro o micro)', 'invalida');
      const previa = actividad(d, a.predecesoraTipo, a.predecesoraId);
      if (previa.proyectoId !== actual.proyectoId) falla('La predecesora tiene que ser del mismo proyecto', 'invalida');
      const clave = `${a.predecesoraTipo}:${previa.id}`;
      const propia = `${a.tipo}:${actual.id}`;
      if (clave === propia) falla('Una actividad no puede depender de sí misma', 'invalida');
      if (actual.predecesoraClave === clave) falla('La actividad ya depende de esa', 'sin_efecto');
      const finPrevia = a.predecesoraTipo === 'micro' ? rangoMicro(previa).fin : previa.fin;
      const inicioActual = a.tipo === 'micro' ? actual.fecha : actual.inicio;
      if (finPrevia > inicioActual) falla(`"${nombreDe(previa)}" termina el ${fmtCorto(finPrevia)}, después de que empiece "${nombreDe(actual)}" (${fmtCorto(inicioActual)})`, 'conflicto');
      const porClave = new Map([
        ...(d.macros ?? []).map((m) => [`macro:${m.id}`, m.predecesoraClave ?? null]),
        ...(d.micros ?? []).map((m) => [`micro:${m.id}`, m.predecesoraClave ?? null]),
      ]);
      const vistas = new Set();
      for (let cursor = clave; cursor; cursor = porClave.get(cursor) ?? null) {
        if (cursor === propia || vistas.has(cursor)) falla('Esa dependencia cerraría un ciclo', 'conflicto');
        vistas.add(cursor);
      }
      return actualizar(actual.id, { predecesoraClave: clave });
    },
    resumen: (a, d) => (a.predecesoraId
      ? `"${nombreDe(actividad(d, a.tipo, a.id))}" espera a "${nombreDe(actividad(d, a.predecesoraTipo ?? 'macro', a.predecesoraId))}"`
      : `"${nombreDe(actividad(d, a.tipo, a.id))}" ya no depende de otra`),
  },
  {
    nombre: 'proyecto.ajustar',
    grupo: 'plan',
    titulo: 'Cambiar la fecha de cierre o la etapa de un proyecto',
    descripcion: 'Cambia la fecha de cierre (deadline) y/o la etapa del estudio de un proyecto en curso. No toca nada más del proyecto.',
    camposProyecto: ['deadline', 'etapaEstudio', 'etapaEstudioRevisionPendiente', 'etapaEstudioOrigen', 'historialEtapasEstudio'],
    esquema: objeto({ proyectoId: ID, deadline: DIA, etapaEstudio: { type: 'string', enum: [...ETAPAS_ESTUDIO], description: 'Etapa del estudio' } }, ['proyectoId']),
    construir: (a, d, ctx) => {
      const p = proyecto(d, a.proyectoId);
      if (!a.deadline && !a.etapaEstudio) falla('Indica "deadline" o "etapaEstudio"', 'invalida');
      const pasos = [];
      if (a.deadline && a.deadline !== p.deadline) pasos.push(mut.updProyecto(p.id, { deadline: a.deadline }));
      if (a.etapaEstudio && a.etapaEstudio !== p.etapaEstudio) pasos.push(mut.cambiarEtapaEstudio({ proyectoId: p.id, etapaEstudio: a.etapaEstudio, fecha: ctx.hoy }));
      if (!pasos.length) falla('El proyecto ya tiene esos valores', 'sin_efecto');
      return (datos) => pasos.reduce((r, paso) => paso(r), datos);
    },
    resumen: (a, d) => `Ajustar "${nombreDe(proyecto(d, a.proyectoId))}"${a.deadline ? ` (cierre ${a.deadline})` : ''}${a.etapaEstudio ? ` (etapa ${a.etapaEstudio})` : ''}`,
  },
  {
    nombre: 'actividad.cambiar_estado',
    grupo: 'plan',
    titulo: 'Empezar o pausar una actividad',
    descripcion: 'Pasa una macro o micro abierta a "en_curso" o la devuelve a "pendiente". Para terminarla, usar actividad.marcar_hecha.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, estado: { type: 'string', enum: ['pendiente', 'en_curso'] }, confirmarSinAprobacion: CONFIRMAR }, ['tipo', 'id', 'estado']),
    construir: (a, d, ctx) => {
      const actual = actividad(d, a.tipo, a.id);
      if (actual.estado === 'hecha') falla('La actividad ya está hecha: reábrela primero', 'conflicto');
      if (a.estado === 'en_curso' && exigirAprobacionOConfirmar(d, a.tipo, actual, a.confirmarSinAprobacion)) {
        return mut.empezarSinAprobacion({ kind: a.tipo, id: a.id, cuando: ctx.ahora, autorId: yo(d, ctx) ?? null });
      }
      return mut.cambiarEstadoActividadAbierta({ kind: a.tipo, id: a.id, estado: a.estado });
    },
    resumen: (a, d) => `"${nombreDe(actividad(d, a.tipo, a.id))}" pasa a "${ESTADO_LABEL[a.estado] ?? a.estado}"`,
  },
  {
    nombre: 'actividad.marcar_hecha',
    grupo: 'plan',
    titulo: 'Marcar una actividad como hecha',
    descripcion: 'Confirma que una macro o micro se realizó. ejecutor "pulso" (el equipo, con quiénes la hicieron) o "cliente".',
    esquema: objeto({
      tipo: TIPO_ACTIVIDAD,
      id: ID,
      ejecutor: { type: 'string', enum: ['pulso', 'cliente'], default: 'pulso' },
      responsableIds: IDS,
      confirmarSinAprobacion: CONFIRMAR,
    }, ['tipo', 'id']),
    construir: (a, d, ctx) => {
      const actual = actividad(d, a.tipo, a.id);
      if (actual.estado === 'hecha') falla('La actividad ya está hecha', 'conflicto');
      // Lo que impide cerrarla se dice antes de tocar nada (ni siquiera empezarla).
      const bloqueo = bloqueoFinalizacionActividad(d, a.tipo, a.id);
      if (bloqueo.bloqueada) falla(`No se puede cerrar: ${bloqueo.pendientes.map((e) => `"${e.nombre}"`).join(', ')} sigue sin entregar`, 'conflicto');
      const sinAprobacion = exigirAprobacionOConfirmar(d, a.tipo, actual, a.confirmarSinAprobacion);
      // Quien la tenía y ya no está en el equipo no impide cerrarla.
      const activos = new Set((d.responsables ?? []).filter((r) => r.estado !== 'retirado').map((r) => r.id));
      const suyos = (actual.responsableIds ?? []).filter((id) => activos.has(id));
      const quienes = a.ejecutor === 'cliente' ? [] : personasValidas(d, a.responsableIds?.length ? a.responsableIds
        : suyos.length ? suyos : [yo(d, ctx)].filter(Boolean));
      if (a.ejecutor === 'pulso' && !quienes.length) falla('Indica quién la hizo (responsableIds)');
      const hecha = mut.confirmarActividadRealizada({ kind: a.tipo, id: a.id, ejecutor: a.ejecutor, responsableIds: quienes, confirmadoEn: ctx.ahora });
      if (!sinAprobacion) return hecha;
      const empezar = mut.empezarSinAprobacion({ kind: a.tipo, id: a.id, cuando: ctx.ahora, autorId: yo(d, ctx) ?? null });
      return (datos) => hecha(empezar(datos));
    },
    resumen: (a, d) => `Marcar "${nombreDe(actividad(d, a.tipo, a.id))}" como hecha`,
  },
  {
    nombre: 'actividad.reabrir',
    grupo: 'plan',
    titulo: 'Reabrir una actividad hecha',
    descripcion: 'Devuelve a pendiente una macro o micro marcada como hecha (o cerrada como "ya no aplica").',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID }, ['tipo', 'id']),
    construir: (a, d) => {
      if (actividad(d, a.tipo, a.id).estado !== 'hecha') falla('La actividad no está hecha', 'conflicto');
      const reabrir = mut.reabrirActividadRealizada({ kind: a.tipo, id: a.id });
      const sinMarca = quitarNoAplica(a.tipo, a.id);
      return (datos) => sinMarca(reabrir(datos));
    },
    resumen: (a, d) => `Reabrir "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },

  {
    nombre: 'vencidos.resolver',
    grupo: 'plan',
    titulo: 'Poner al día lo vencido',
    descripcion: 'Resuelve de una vez macros y micros vencidas sin cerrar (ver la consulta "vencidos"). Por cada una: "hecha" (se hizo), "mover" (se corre "dias" días o empieza en "desde", con la misma duración; una macro arrastra sus micros abiertas) o "no_aplica" (ya no se hará: queda cerrada con esa marca, no se borra). Si alguna no se puede, no se aplica ninguna. cerrarEntregables: con "hecha" da por entregados sus entregables pendientes; con "no_aplica" les pone la misma marca (no cuentan como pendientes ni como entregados).',
    esquema: objeto({
      items: {
        type: 'array', minItems: 1, maxItems: 300,
        items: objeto({
          tipo: TIPO_ACTIVIDAD,
          id: ID,
          accion: { type: 'string', enum: ACCIONES_VENCIDOS },
          dias: { type: 'integer', minimum: -365, maximum: 365, description: 'Para "mover": días a correr (positivo = más tarde).' },
          desde: { ...DIA, description: 'Para "mover", en vez de "dias": nuevo día de inicio (AAAA-MM-DD).' },
          motivo: MOTIVO,
          responsableIds: IDS,
        }, ['tipo', 'id', 'accion']),
      },
      cerrarEntregables: { type: 'boolean', default: false },
    }, ['items']),
    construir: (a, d, ctx) => {
      const { producir, problemas } = planResolucion(d, a, ctx);
      if (problemas.length) falla(`No se puede poner al día: ${problemas.join('; ')}`, 'conflicto');
      return producir;
    },
    resumen: (a, d, ctx) => {
      const { lineas } = planResolucion(d, a, ctx);
      return lineas.length === 1 ? lineas[0] : `Poner al día ${lineas.length} actividades vencidas`;
    },
    // Una línea por actividad, para la vista previa.
    detalle: (a, d, ctx) => planResolucion(d, a, ctx).lineas,
  },

  // Esperas: lo que se espera de alguien de fuera
  {
    nombre: 'espera.registrar',
    grupo: 'esperas',
    titulo: 'Registrar una espera',
    descripcion: 'Marca que una macro o micro espera algo de alguien de fuera del equipo (cliente, campo, proveedor). Mientras espera no cuenta como atraso.',
    esquema: objeto({
      tipo: TIPO_ACTIVIDAD,
      id: ID,
      de: TEXTO(80, 'De quién se espera.'),
      que: TEXTO(160, 'Qué se espera.'),
      hasta: DIA,
    }, ['tipo', 'id', 'de', 'que']),
    construir: (a, d, ctx) => {
      actividad(d, a.tipo, a.id);
      const espera = { de: a.de, que: a.que, desde: ctx.hoy, ...(a.hasta ? { hasta: a.hasta } : {}) };
      return a.tipo === 'macro' ? mut.updMacro(a.id, { espera }) : mut.updMicro(a.id, { espera });
    },
    resumen: (a, d) => `"${nombreDe(actividad(d, a.tipo, a.id))}" espera ${a.que} de ${a.de}`,
  },
  {
    nombre: 'actividad.cuanto_falta',
    grupo: 'esperas',
    titulo: 'Decir cuánto falta de algo vencido',
    descripcion: 'Días de trabajo que faltan de una macro o micro vencida: 0.5, 1, 2 o 5. Suman a la carga desde hoy; su fecha en el plan no cambia. Pasado ese plazo, la app vuelve a preguntar.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, dias: { type: 'number', enum: [...DIAS_POR_TERMINAR] } }, ['tipo', 'id', 'dias']),
    construir: (a, d, ctx) => {
      const actual = actividad(d, a.tipo, a.id);
      if (actual.estado === 'hecha') falla('La actividad ya está terminada', 'conflicto');
      const fin = a.tipo === 'macro' ? actual.fin : rangoMicro(actual).fin;
      if (fin >= ctx.hoy) falla('La actividad todavía no vence', 'conflicto');
      return mut.decirCuantoFalta({ kind: a.tipo, id: a.id, dias: a.dias, hoy: ctx.hoy });
    },
    resumen: (a, d) => `${a.dias === 1 ? 'Falta 1 día' : `Faltan ${a.dias} días`} de "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },
  {
    nombre: 'actividad.dejar_abierta',
    grupo: 'esperas',
    titulo: 'Dejar una actividad sin fecha firme de cierre',
    descripcion: 'La macro o micro sigue hasta que se cumpla una condición ("completar las cuotas"). Su fecha de fin queda como lo previsto y no cuenta como atraso. Se cierra con espera.cerrar o al marcarla hecha.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, hastaQue: TEXTO(160, 'Hasta qué sigue, en infinitivo: "completar las cuotas".') }, ['tipo', 'id', 'hastaQue']),
    construir: (a, d, ctx) => {
      const actual = actividad(d, a.tipo, a.id);
      if (actual.estado === 'hecha') falla('La actividad ya está terminada', 'conflicto');
      const espera = { de: '', que: a.hastaQue, desde: ctx.hoy, abierta: true };
      return a.tipo === 'macro' ? mut.updMacro(a.id, { espera }) : mut.updMicro(a.id, { espera });
    },
    resumen: (a, d) => `"${nombreDe(actividad(d, a.tipo, a.id))}" sigue hasta ${a.hastaQue}`,
  },
  {
    nombre: 'actividad.dejar_aviso',
    grupo: 'plan',
    titulo: 'Dejar como está un aviso del cronograma',
    descripcion: 'Oculta en una macro o micro el aviso de fecha probable ("fecha") o de un vínculo que choca ("vinculo") hasta que cambie su causa. No mueve ninguna fecha. Con "dejar" en false, el aviso vuelve.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, aviso: { type: 'string', enum: ['fecha', 'vinculo'] }, dejar: { type: 'boolean' } }, ['tipo', 'id', 'aviso']),
    construir: (a, d, ctx) => {
      actividad(d, a.tipo, a.id);
      return mut.dejarAvisoDelCronograma({ kind: a.tipo, id: a.id, aviso: a.aviso, dejar: a.dejar ?? true, hoy: ctx.hoy });
    },
    resumen: (a, d) => `${a.dejar === false ? 'Mostrar' : 'Dejar como está'} el aviso ${a.aviso === 'fecha' ? 'de fecha probable' : 'del vínculo'} de "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },
  {
    nombre: 'espera.reprogramar',
    grupo: 'esperas',
    titulo: 'Cambiar para cuándo se espera la respuesta',
    descripcion: 'Pone o cambia el día en que debería llegar lo que espera una macro o micro. Desde cuándo se espera no cambia.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, hasta: DIA }, ['tipo', 'id', 'hasta']),
    construir: (a, d) => {
      const { espera } = actividad(d, a.tipo, a.id);
      if (!espera || espera.llegoEn) falla('La actividad no tiene una espera abierta', 'conflicto');
      const patch = { espera: { ...espera, hasta: a.hasta } };
      return a.tipo === 'macro' ? mut.updMacro(a.id, patch) : mut.updMicro(a.id, patch);
    },
    resumen: (a, d) => `Lo que espera "${nombreDe(actividad(d, a.tipo, a.id))}" llega el ${a.hasta}`,
  },
  {
    nombre: 'espera.cerrar',
    grupo: 'esperas',
    titulo: 'Llegó la respuesta',
    descripcion: 'Cierra la espera de una actividad con el día en que llegó lo esperado.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, fecha: DIA }, ['tipo', 'id']),
    construir: (a, d, ctx) => {
      const actual = actividad(d, a.tipo, a.id);
      if (!actual.espera || actual.espera.llegoEn) falla('La actividad no tiene una espera abierta', 'conflicto');
      return mut.llegoLaRespuesta({ kind: a.tipo, id: a.id, fecha: a.fecha ?? ctx.hoy });
    },
    resumen: (a, d) => `Llegó lo que esperaba "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },
  {
    nombre: 'insumo.registrar',
    grupo: 'esperas',
    titulo: 'Registrar un insumo esperado',
    descripcion: 'Anota algo que el proyecto necesita recibir (base de datos, aprobación, cuestionario del cliente) y de quién.',
    esquema: objeto({ proyectoId: ID, nombre: TEXTO(200), de: { type: 'string', maxLength: 80 }, esperadoPara: DIA }, ['proyectoId', 'nombre']),
    construir: (a, d) => {
      proyecto(d, a.proyectoId);
      return mut.addInsumo(a.proyectoId, a.nombre.trim(), { de: a.de ?? '', esperadoPara: a.esperadoPara ?? null });
    },
    resumen: (a) => `Insumo "${a.nombre}"${a.de ? ` de ${a.de}` : ''}`,
  },
  {
    nombre: 'insumo.reprogramar',
    grupo: 'esperas',
    titulo: 'Cambiar para cuándo se espera',
    descripcion: 'Cambia el día en que se espera recibir un insumo que todavía no llega.',
    esquema: objeto({ proyectoId: ID, insumoId: ID, esperadoPara: DIA }, ['proyectoId', 'insumoId', 'esperadoPara']),
    construir: (a, d) => {
      if (insumo(d, a.proyectoId, a.insumoId).estado === 'recibido') falla('El insumo ya está recibido', 'conflicto');
      return mut.updSub(a.proyectoId, 'insumos', a.insumoId, { esperadoPara: a.esperadoPara });
    },
    resumen: (a, d) => `"${nombreDe(insumo(d, a.proyectoId, a.insumoId))}" se espera para el ${a.esperadoPara}`,
  },
  {
    nombre: 'insumo.vincular_actividad',
    grupo: 'esperas',
    titulo: 'Decir qué actividad espera un insumo',
    descripcion: 'Une un insumo con la macro o micro que lo necesita para empezar. Sin "tipo" ni "id", quita la unión. "seMantiene": aunque no llegue a tiempo, la actividad sigue con ese día de inicio. No mueve fechas.',
    esquema: objeto({ proyectoId: ID, insumoId: ID, tipo: TIPO_ACTIVIDAD, id: ID, seMantiene: DIA }, ['proyectoId', 'insumoId']),
    construir: (a, d) => {
      insumo(d, a.proyectoId, a.insumoId);
      if (Boolean(a.tipo) !== Boolean(a.id)) falla('Faltan el tipo o el id de la actividad');
      if (a.id && !actividadesDelProyecto(d, a.proyectoId).some((x) => x.clave === `${a.tipo}:${a.id}`)) falla('Esa actividad no es de este proyecto o tiene micros', 'invalida');
      return mut.updSub(a.proyectoId, 'insumos', a.insumoId, { actividadClave: a.id ? `${a.tipo}:${a.id}` : null, seMantiene: a.seMantiene ?? null });
    },
    resumen: (a, d) => (a.id ? `"${nombreDe(insumo(d, a.proyectoId, a.insumoId))}" hace falta para "${nombreDe(actividad(d, a.tipo, a.id))}"` : `"${nombreDe(insumo(d, a.proyectoId, a.insumoId))}" sin actividad`),
  },
  {
    nombre: 'insumo.recibir',
    grupo: 'esperas',
    titulo: 'Insumo recibido',
    descripcion: 'Marca un insumo como recibido en una fecha.',
    esquema: objeto({ proyectoId: ID, insumoId: ID, fecha: DIA }, ['proyectoId', 'insumoId']),
    construir: (a, d, ctx) => {
      if (insumo(d, a.proyectoId, a.insumoId).estado === 'recibido') falla('El insumo ya está recibido', 'conflicto');
      return mut.updSub(a.proyectoId, 'insumos', a.insumoId, { estado: 'recibido', llegoEn: a.fecha ?? ctx.hoy });
    },
    resumen: (a, d) => `Recibido "${nombreDe(insumo(d, a.proyectoId, a.insumoId))}"`,
  },

  // Entregables
  {
    nombre: 'entregable.crear',
    grupo: 'entregables',
    titulo: 'Crear un entregable',
    descripcion: 'Crea un entregable. Si cuelga de una macro (sin micros) o de una micro, su fecha es el fin de esa actividad.',
    esquema: objeto({
      proyectoId: ID, nombre: TEXTO(200), fecha: DIA, macroId: ID, microId: ID, responsableIds: IDS,
      clase: { type: 'string', enum: [...CLASES_ENTREGABLE], description: 'Para quién es' },
      tipo: { type: 'string', maxLength: 80, description: 'Id de un tipo de Ajustes' },
    }, ['proyectoId', 'nombre']),
    construir: (a, d) => {
      proyecto(d, a.proyectoId);
      if (!a.macroId && !a.microId && !a.fecha) falla('Indica una fecha o la actividad de la que cuelga');
      return mut.addEntregable(a.proyectoId, {
        nombre: a.nombre.trim(), fecha: a.fecha, macroId: a.macroId ?? null, microId: a.microId ?? null,
        responsableIds: personasValidas(d, a.responsableIds ?? []),
        clase: a.clase ?? null, tipo: tipoValido(d, a.tipo),
      });
    },
    resumen: (a) => `Entregable "${a.nombre}"`,
  },
  {
    nombre: 'entregable.renombrar',
    grupo: 'entregables',
    titulo: 'Cambiar el nombre de un entregable',
    descripcion: 'Cambia el nombre de un entregable, por ejemplo para que coincida con la actividad de la que cuelga. No toca fecha, estado ni revisiones.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, nombre: TEXTO(200, 'Nombre nuevo') }, ['proyectoId', 'entregableId', 'nombre']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      const nombre = a.nombre.trim();
      if (!nombre) falla('El nombre no puede quedar vacío', 'invalida');
      if (nombre === e.nombre) falla('El entregable ya se llama así', 'sin_efecto');
      return mut.updSub(a.proyectoId, 'entregables', a.entregableId, { nombre });
    },
    resumen: (a, d) => `Renombrar "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" como "${a.nombre.trim()}"`,
  },
  {
    nombre: 'entregable.fijar_tipo',
    grupo: 'entregables',
    titulo: 'Fijar el tipo de un entregable',
    descripcion: 'Pone el mismo tipo a uno o varios entregables de un proyecto. El tipo es el id de uno de los tipos de Ajustes y decide la pauta de revisión. Vacío lo quita.',
    esquema: objeto({ proyectoId: ID, entregableIds: { ...IDS, minItems: 1, maxItems: 100 }, tipo: { type: 'string', maxLength: 80, description: 'Id del tipo; vacío lo quita' } }, ['proyectoId', 'entregableIds', 'tipo']),
    construir: (a, d) => {
      a.entregableIds.forEach((id) => entregable(d, a.proyectoId, id));
      return fijarTipo({ proyectoId: a.proyectoId, entregableIds: a.entregableIds, tipo: tipoValido(d, a.tipo) });
    },
    resumen: (a, d) => `${a.entregableIds.length === 1 ? `"${nombreDe(entregable(d, a.proyectoId, a.entregableIds[0]))}"` : `${a.entregableIds.length} entregables`}: ${nombreTipoEntregable(d, a.tipo) || 'sin tipo'}`,
  },
  {
    nombre: 'entregable.fijar_contenido',
    grupo: 'entregables',
    titulo: 'Fijar qué incluye un entregable',
    descripcion: 'Dice qué archivos incluye la entrega, por ejemplo "Base", "Libro de códigos" y "Script". Al enviar una versión sin alguno, la app pregunta y deja enviar. Reemplaza la lista entera; vacía, no se pregunta por ninguno.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, incluye: { type: 'array', maxItems: MAX_PIEZAS, items: TEXTO(MAX_TEXTO_PIEZA, 'Nombre de la parte') } }, ['proyectoId', 'entregableId', 'incluye']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      const incluye = normalizarPiezas(a.incluye);
      if (Array.isArray(e.incluye) && JSON.stringify(e.incluye) === JSON.stringify(incluye)) falla('El entregable ya incluye eso', 'sin_efecto');
      return mut.updSub(a.proyectoId, 'entregables', a.entregableId, { incluye });
    },
    resumen: (a, d) => `"${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" incluye: ${normalizarPiezas(a.incluye).join(', ') || 'nada en particular'}`,
  },
  {
    nombre: 'entregable.cambiar_estado',
    grupo: 'entregables',
    titulo: 'Cambiar el estado de un entregable',
    descripcion: 'pendiente → en_curso → en_revision → aprobado → entregado. Uno interno termina en "aprobado": no se envía. "entregado" = enviado al cliente: si el producto lleva borrador o revisión, primero tiene que estar el borrador y el visto bueno (estado aprobado).',
    esquema: objeto({ proyectoId: ID, entregableId: ID, estado: { type: 'string', enum: ESTADO_ENTREGABLE } }, ['proyectoId', 'entregableId', 'estado']),
    construir: (a, d, ctx) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (e.estado === a.estado) falla(`Ya está en "${ESTADO_ENTREGABLE_LABEL[a.estado] ?? a.estado}"`, 'conflicto');
      const falta = a.estado === 'entregado' ? faltaParaEnviar(d, a.proyectoId, e) : [];
      if (falta.length) falla(`${textoFaltaParaEnviar(falta)} de "${e.nombre}"`, 'conflicto');
      // Si deja de estar entregado, la conformidad y el plazo del cliente ya no valen.
      const sinConformidad = a.estado !== 'entregado' ? { ...(e.conformidad ? { conformidad: null } : {}), ...(e.conCliente ? { conCliente: null } : {}) } : {};
      return mut.pasarEntregableA({ proyectoId: a.proyectoId, entregableId: a.entregableId, estado: a.estado, fecha: ctx.ahora, extra: sinConformidad });
    },
    resumen: (a, d) => `"${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" pasa a "${ESTADO_ENTREGABLE_LABEL[a.estado] ?? a.estado}"`,
  },
  {
    nombre: 'entregable.marcar_al_cliente',
    grupo: 'entregables',
    titulo: 'Marcar qué entregas van al cliente',
    descripcion: 'Marca, de una vez por proyecto, qué entregables van al cliente: los de `entregableIds` quedan "al cliente" y los demás que siguen abiertos, internos. Lo ya entregado no cambia. Una lista vacía dice que ninguno va al cliente.',
    esquema: objeto({ proyectoId: ID, entregableIds: { type: 'array', items: ID, maxItems: 200 } }, ['proyectoId', 'entregableIds']),
    construir: (a, d) => {
      a.entregableIds.forEach((id) => entregable(d, a.proyectoId, id));
      return mut.marcarEntregasAlCliente({ proyectoId: a.proyectoId, ids: a.entregableIds });
    },
    resumen: (a, d) => (a.entregableIds.length
      ? `Van al cliente: ${a.entregableIds.map((id) => `"${nombreDe(entregable(d, a.proyectoId, id))}"`).join(', ')}`
      : 'Ninguna entrega va al cliente'),
  },
  {
    nombre: 'entregable.registrar_conformidad',
    grupo: 'entregables',
    titulo: 'Registrar la conformidad del cliente',
    descripcion: 'Anota que el cliente dio su conformidad a un entregable ya entregado: el día (por omisión, hoy en Lima) y, si se quiere, de dónde salió (p. ej. "Correo del 3 dic"). Se deshace con entregable.quitar_conformidad.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, fecha: DIA, nota: { type: 'string', maxLength: 300 } }, ['proyectoId', 'entregableId']),
    construir: (a, d, ctx) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (e.noAplica) falla('El entregable ya no aplica', 'conflicto');
      if (e.estado !== 'entregado') falla('Primero márcalo como entregado: la conformidad llega después de la entrega', 'conflicto');
      if (e.conformidad?.en) falla(`Ya tiene conformidad del ${fmtCorto(e.conformidad.en)}`, 'conflicto');
      const nota = a.nota?.trim();
      return mut.updSub(a.proyectoId, 'entregables', e.id, { conformidad: { en: a.fecha ?? ctx.hoy, ...(nota ? { nota } : {}) } });
    },
    resumen: (a, d, ctx) => `Conformidad del cliente para "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" (${a.fecha ?? ctx.hoy})`,
  },
  {
    nombre: 'entregable.fijar_plazo_cliente',
    grupo: 'entregables',
    titulo: 'Fijar hasta cuándo comenta el cliente',
    descripcion: 'Para un entregable ya enviado al cliente que espera su visto bueno: el día hasta el que puede comentar. Sin "hasta", queda anotado que no hay plazo. No mueve ninguna fecha del plan.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, hasta: DIA }, ['proyectoId', 'entregableId']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (seguimientoDelCliente(e)?.clave !== 'cliente') falla('Ese entregable no está con el cliente', 'conflicto');
      return fijarPlazoDelCliente({ proyectoId: a.proyectoId, entregableId: e.id, hasta: a.hasta ?? null });
    },
    resumen: (a, d) => `"${nombreDe(entregable(d, a.proyectoId, a.entregableId))}": el cliente comenta ${a.hasta ? `hasta el ${a.hasta}` : 'sin plazo'}`,
  },
  {
    nombre: 'entregable.anotar_cambios_cliente',
    grupo: 'entregables',
    titulo: 'Anotar los cambios que pidió el cliente',
    descripcion: 'Para un entregable ya enviado: anota lo que pidió el cliente, uno por elemento, y crea dos actividades, "Corregir" y "Volver a enviar", con su día y su responsable. No reabre la entrega.',
    esquema: objeto({
      proyectoId: ID, entregableId: ID,
      cambios: { type: 'array', minItems: 1, maxItems: MAX_CAMBIOS, items: TEXTO(MAX_TEXTO_CAMBIO, 'Un cambio pedido') },
      corregirEl: DIA, corrigen: IDS, reenviarEl: DIA, reenvian: IDS,
    }, ['proyectoId', 'entregableId', 'cambios', 'corregirEl', 'reenviarEl']),
    construir: (a, d, ctx) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (seguimientoDelCliente(e)?.clave !== 'cliente') falla('Ese entregable no está con el cliente', 'conflicto');
      if (!normalizarCambios(a.cambios).length) falla('Falta anotar qué pidió el cliente', 'invalida');
      if (a.reenviarEl < a.corregirEl) falla('Se vuelve a enviar después de corregir', 'invalida');
      return anotarCambiosDelCliente({
        proyectoId: a.proyectoId, entregableId: e.id, cambios: a.cambios, fecha: ctx.hoy,
        corregir: { fecha: a.corregirEl, responsableIds: personasValidas(d, a.corrigen ?? []) },
        reenviar: { fecha: a.reenviarEl, responsableIds: personasValidas(d, a.reenvian ?? []) },
      });
    },
    resumen: (a, d) => `Cambios del cliente en "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" (${a.cambios.length})`,
  },
  {
    nombre: 'entregable.reenviar_cliente',
    grupo: 'entregables',
    titulo: 'Volver a enviar al cliente',
    descripcion: 'Marca que el entregable salió otra vez al cliente con sus cambios. Cierra las actividades "Corregir" y "Volver a enviar".',
    esquema: objeto({ proyectoId: ID, entregableId: ID, fecha: DIA }, ['proyectoId', 'entregableId']),
    construir: (a, d, ctx) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (seguimientoDelCliente(e)?.clave !== 'cambios') falla('No hay cambios del cliente por enviar', 'conflicto');
      return reenviarAlCliente({ proyectoId: a.proyectoId, entregableId: e.id, fecha: a.fecha ?? ctx.hoy });
    },
    resumen: (a, d) => `"${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" volvió al cliente`,
  },
  {
    nombre: 'entregable.quitar_conformidad',
    grupo: 'entregables',
    titulo: 'Quitar la conformidad del cliente',
    descripcion: 'Deshace una conformidad registrada por error: el entregable vuelve a "entregado, esperando conformidad".',
    esquema: objeto({ proyectoId: ID, entregableId: ID }, ['proyectoId', 'entregableId']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (!e.conformidad?.en) falla('El entregable no tiene conformidad registrada', 'conflicto');
      return mut.updSub(a.proyectoId, 'entregables', e.id, { conformidad: null });
    },
    resumen: (a, d) => `Quitar la conformidad de "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },
  {
    nombre: 'entregable.comentar',
    grupo: 'entregables',
    titulo: 'Escribir en la conversación de un entregable',
    descripcion: 'Deja un mensaje en la conversación de un entregable, junto a sus versiones (p. ej. una duda sobre la versión enviada). Queda con la versión que corre y con quien escribe.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, texto: TEXTO(MAX_TEXTO_MENSAJE, 'Texto del mensaje.'), observacionId: { ...ID, description: 'La observación sobre la que se pregunta o se responde.' } }, ['proyectoId', 'entregableId', 'texto']),
    construir: (a, d, ctx) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (!String(a.texto ?? '').trim()) falla('El mensaje está vacío', 'invalida');
      if (a.observacionId && !(e.rondas ?? []).some((r) => (r.observaciones ?? []).some((o) => o.id === a.observacionId))) falla('Esa observación ya no está en el entregable', 'no_encontrado');
      return comentarEntregable({ proyectoId: a.proyectoId, entregableId: e.id, texto: a.texto, observacionId: a.observacionId ?? null, autorId: yo(d, ctx), fecha: ctx.ahora ?? new Date().toISOString() });
    },
    resumen: (a, d) => `Mensaje en "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },
  {
    nombre: 'entregable.mover_fecha',
    grupo: 'entregables',
    titulo: 'Mover la fecha de un entregable',
    descripcion: 'Cambia la fecha de un entregable. Si cuelga de una actividad, mueve el fin de esa actividad. Usar para fechas renegociadas con el cliente.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, fecha: DIA, motivo: MOTIVO, enlace: ENLACE }, ['proyectoId', 'entregableId', 'fecha']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (e.fecha === a.fecha && !e.porDefinir) falla('El entregable ya tiene esa fecha', 'conflicto');
      // El enlace viaja con el motivo; sin motivo, con el mismo texto que pone
      // la actividad por omisión, para que no se pierda.
      const base = a.motivo?.trim() || (a.enlace ? `Fecha del entregable "${e.nombre}"` : '');
      const motivo = base && a.enlace ? `${base}\n${a.enlace.trim()}` : base;
      return e.macroId || e.microId
        ? mut.moverFinDeActividadDeEntregable(a.proyectoId, a.entregableId, a.fecha, motivo)
        : mut.updSub(a.proyectoId, 'entregables', a.entregableId, { fecha: a.fecha, ...(e.porDefinir ? { porDefinir: false } : {}) }, notaDeCambio(a));
    },
    resumen: (a, d) => `"${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" al ${a.fecha}${a.motivo ? ` (${a.motivo})` : ''}`,
  },
  {
    nombre: 'entregable.fijar_fecha_acordada',
    grupo: 'entregables',
    titulo: 'Anotar la fecha acordada con el cliente',
    descripcion: 'Guarda la fecha que se acordó con el cliente para un entregable. No mueve la fecha de trabajo.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, fecha: DIA }, ['proyectoId', 'entregableId', 'fecha']),
    construir: (a, d) => {
      if (entregable(d, a.proyectoId, a.entregableId).clase !== 'cliente') falla('Solo lo que va al cliente tiene fecha acordada', 'invalida');
      return mut.updSub(a.proyectoId, 'entregables', a.entregableId, { fechaComprometida: a.fecha });
    },
    resumen: (a, d) => `"${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" se acordó para el ${a.fecha}`,
  },
  {
    nombre: 'entregable.mover_correccion',
    grupo: 'entregables',
    titulo: 'Mover el plazo de una corrección',
    descripcion: 'Cambia hasta cuándo se corrige un producto devuelto con observaciones. La fecha de entrega cambia solo si quedaría antes de la corrección; la que va al cliente no se mueve.',
    esquema: objeto({
      proyectoId: ID, entregableId: ID, fecha: DIA, motivo: MOTIVO,
      ronda: { type: 'integer', minimum: 1, description: 'Número de la versión devuelta (opcional). Si ya hay otra, el cambio se rechaza.' },
    }, ['proyectoId', 'entregableId', 'fecha']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (!enCorreccion(e) || (a.ronda && a.ronda !== e.rondas.length)) falla('Esa corrección ya terminó', 'conflicto');
      if (fechaQueVence(e) === a.fecha) falla('La corrección ya tiene esa fecha', 'conflicto');
      return moverCorreccion({ proyectoId: a.proyectoId, entregableId: e.id, fecha: a.fecha, motivo: a.motivo?.trim() ?? '' });
    },
    resumen: (a, d) => `Corrección de "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" al ${a.fecha}${a.motivo ? ` (${a.motivo})` : ''}`,
  },
  {
    nombre: 'entregable.recibir',
    grupo: 'entregables',
    titulo: 'Recibir para revisión',
    descripcion: 'Registra que el equipo entregó el producto para revisión (por correo o en persona) y empieza la revisión.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, llegoEl: DIA, llegoA: HORA, cambios: CAMBIOS }, ['proyectoId', 'entregableId']),
    construir: (a, d, ctx) => {
      entregable(d, a.proyectoId, a.entregableId);
      return mut.recibirParaRevision({
        proyectoId: a.proyectoId, entregableId: a.entregableId, fecha: ctx.ahora, llegoEl: a.llegoEl ?? null, llegoA: a.llegoA ?? null, cambios: a.cambios ?? '',
      });
    },
    resumen: (a, d) => `Recibir "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" para revisión`,
  },
  {
    nombre: 'entregable.anotar_cambios',
    grupo: 'entregables',
    titulo: 'Anotar qué cambió en una versión',
    descripcion: 'Escribe o corrige qué trae una versión enviada de un entregable (una idea por línea). Un texto vacío lo quita. Queda en su historial de versiones.',
    esquema: objeto({
      proyectoId: ID, entregableId: ID,
      version: { type: 'integer', minimum: 1, maximum: 200, description: 'Número de la versión (1 es la primera enviada).' },
      cambios: { type: 'string', maxLength: MAX_TEXTO_CAMBIOS, description: 'Qué cambió; vacío para quitarlo.' },
    }, ['proyectoId', 'entregableId', 'version', 'cambios']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (!normalizarRondas(e.rondas).some((r) => r.n === a.version)) falla(`"${e.nombre}" no tiene la versión ${a.version}`, 'no_encontrado');
      return anotarCambiosDeVersion({ proyectoId: a.proyectoId, entregableId: e.id, n: a.version, cambios: a.cambios });
    },
    resumen: (a, d) => `Qué cambió en la versión ${a.version} de "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },
  {
    nombre: 'entregable.visto_bueno',
    grupo: 'entregables',
    titulo: 'Dar visto bueno',
    descripcion: 'Cierra la ronda de revisión abierta con visto bueno: el entregable queda aprobado y, si es interno, terminado.',
    esquema: objeto({ proyectoId: ID, entregableId: ID }, ['proyectoId', 'entregableId']),
    construir: (a, d, ctx) => {
      entregable(d, a.proyectoId, a.entregableId);
      return mut.darVistoBueno({ proyectoId: a.proyectoId, entregableId: a.entregableId, fecha: ctx.ahora });
    },
    resumen: (a, d) => `Visto bueno a "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },
  {
    nombre: 'entregable.devolver',
    grupo: 'entregables',
    titulo: 'Devolver con observaciones',
    descripcion: 'Cierra la ronda de revisión con observaciones (una por punto) y un plazo de corrección. En cada observación, la primera línea es el enunciado y las siguientes, su detalle (opcional). El saludo o comentario general va en mensaje, no en la lista. Si el plan tiene un paso de revisión, le agrega la subsanación y la revisión siguiente.',
    esquema: objeto({
      proyectoId: ID, entregableId: ID,
      mensaje: TEXTO(4000, 'Saludo o comentario general que acompaña la lista (opcional).'),
      observaciones: { type: 'array', minItems: 1, maxItems: 40, items: TEXTO(4500) },
      plazo: DIA,
    }, ['proyectoId', 'entregableId', 'observaciones']),
    construir: (a, d, ctx) => {
      entregable(d, a.proyectoId, a.entregableId);
      return devolverYAlargar({ proyectoId: a.proyectoId, entregableId: a.entregableId, mensaje: a.mensaje ?? '', observaciones: a.observaciones, plazo: a.plazo ?? null, fecha: ctx.ahora });
    },
    resumen: (a, d) => `Devolver "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" con ${a.observaciones.length} ${a.observaciones.length === 1 ? 'observación' : 'observaciones'}`,
  },

  {
    nombre: 'entregable.verificar_observacion',
    grupo: 'entregables',
    titulo: 'Verificar una observación',
    descripcion: 'Coordinación dice si una observación devuelta quedó resuelta. Si se resolvió solo en parte, sigue pendiente y "falta" dice qué queda: pasa a la ronda siguiente.',
    esquema: objeto({
      proyectoId: ID, entregableId: ID, observacionId: ID,
      ronda: { type: 'integer', minimum: 1, description: 'Número de la versión devuelta.' },
      estado: { type: 'string', enum: [...ESTADOS_OBSERVACION] },
      falta: { type: 'string', maxLength: MAX_RESPUESTA, description: 'Lo que falta. Vacío lo quita.' },
    }, ['proyectoId', 'entregableId', 'observacionId', 'ronda', 'estado']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (!observacionDe(e, a.observacionId, a.ronda)) falla('No existe esa observación en una versión devuelta', 'no_encontrado');
      return mut.marcarObservacion({ proyectoId: a.proyectoId, entregableId: e.id, ronda: a.ronda, observacionId: a.observacionId, estado: a.estado, falta: a.falta ?? null });
    },
    resumen: (a, d) => `${a.estado === 'resuelta' ? 'Resuelta' : a.falta ? 'Resuelta en parte' : 'Pendiente'}: una observación de "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },

  // Pasos marcables y pasos que esperan una aprobación (tanda 4)
  {
    nombre: 'actividad.agregar_pasos',
    grupo: 'plan',
    titulo: 'Agregar pasos a una tarea',
    descripcion: 'Suma instrucciones paso a paso, que se marcan al hacerlas, a una macro o micro: una lista de textos o los de un paso tipo guardado (pasoTipoId).',
    esquema: objeto({
      tipo: TIPO_ACTIVIDAD,
      id: ID,
      pasos: { type: 'array', items: TEXTO(200), maxItems: 40, description: 'Textos de los pasos, en orden.' },
      pasoTipoId: ID,
    }, ['tipo', 'id']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      if (actual.estado === 'hecha') falla('La actividad ya está hecha: reábrela primero', 'conflicto');
      const caben = (cuantos) => {
        const hay = actual.pasos?.length ?? 0;
        if (hay + cuantos > MAX_PASOS) falla(`Una tarea lleva hasta ${MAX_PASOS} pasos: tiene ${hay} y quieres sumar ${cuantos}`, 'conflicto');
      };
      if (a.pasoTipoId) {
        const tipo = pasosTipoDe(d).find((item) => item.id === a.pasoTipoId) ?? falla(`No existe el paso tipo ${a.pasoTipoId}`, 'no_encontrado');
        caben(tipo.pasos.length);
        return mut.aplicarPasoTipo({ kind: a.tipo, id: a.id, pasoTipoId: a.pasoTipoId });
      }
      if (!a.pasos?.length) falla('Indica los pasos o un paso tipo');
      caben(pasosDesdeTextos(a.pasos).length);
      return mut.agregarPasos({ kind: a.tipo, id: a.id, textos: a.pasos });
    },
    resumen: (a, d) => `Pasos en "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },
  {
    nombre: 'actividad.editar_paso',
    grupo: 'plan',
    titulo: 'Reescribir un paso de una tarea',
    descripcion: 'Cambia el texto de un paso de una macro o micro. Si estaba marcado, sigue marcado.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, pasoId: ID, texto: TEXTO(200, 'Texto nuevo del paso.') }, ['tipo', 'id', 'pasoId', 'texto']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      if (actual.estado === 'hecha') falla('La actividad ya está hecha: reábrela primero', 'conflicto');
      const paso = (actual.pasos ?? []).find((item) => item.id === a.pasoId) ?? falla(`No existe el paso ${a.pasoId}`, 'no_encontrado');
      const texto = a.texto.trim();
      if (!texto) falla('El paso no puede quedar vacío', 'invalida');
      if (texto === paso.texto) falla('El paso ya dice eso', 'sin_efecto');
      return mut.editarPaso({ kind: a.tipo, id: a.id, pasoId: a.pasoId, texto });
    },
    resumen: (a, d) => {
      const paso = (actividad(d, a.tipo, a.id).pasos ?? []).find((item) => item.id === a.pasoId);
      return `Reescribir "${paso?.texto ?? a.pasoId}"`;
    },
  },
  {
    nombre: 'actividad.quitar_paso',
    grupo: 'plan',
    titulo: 'Quitar un paso de una tarea',
    descripcion: 'Quita un paso de una macro o micro.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, pasoId: ID }, ['tipo', 'id', 'pasoId']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      if (actual.estado === 'hecha') falla('La actividad ya está hecha: reábrela primero', 'conflicto');
      if (!(actual.pasos ?? []).some((item) => item.id === a.pasoId)) falla(`No existe el paso ${a.pasoId}`, 'no_encontrado');
      return mut.quitarPaso({ kind: a.tipo, id: a.id, pasoId: a.pasoId });
    },
    resumen: (a, d) => {
      const paso = (actividad(d, a.tipo, a.id).pasos ?? []).find((item) => item.id === a.pasoId);
      return `Quitar "${paso?.texto ?? a.pasoId}"`;
    },
  },
  {
    nombre: 'actividad.marcar_paso',
    grupo: 'plan',
    titulo: 'Marcar un paso de una tarea',
    descripcion: 'Marca (o desmarca con hecho: false) un paso de una macro o micro. Queda quién lo marcó y cuándo.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, pasoId: ID, hecho: { type: 'boolean', default: true } }, ['tipo', 'id', 'pasoId']),
    construir: (a, d, ctx) => {
      const actual = actividad(d, a.tipo, a.id);
      if (actual.estado === 'hecha') falla('La actividad ya está hecha: reábrela primero', 'conflicto');
      const paso = (actual.pasos ?? []).find((item) => item.id === a.pasoId) ?? falla(`No existe el paso ${a.pasoId}`, 'no_encontrado');
      const hecho = a.hecho !== false;
      if (paso.hecho === hecho) falla(hecho ? 'El paso ya está marcado' : 'El paso no está marcado', 'conflicto');
      return mut.marcarPaso({ kind: a.tipo, id: a.id, pasoId: a.pasoId, hecho, cuando: ctx.ahora, autorId: yo(d, ctx) ?? null });
    },
    resumen: (a, d) => {
      const paso = (actividad(d, a.tipo, a.id).pasos ?? []).find((item) => item.id === a.pasoId);
      return `${a.hecho === false ? 'Desmarcar' : 'Marcar'} "${paso?.texto ?? a.pasoId}"`;
    },
  },
  {
    nombre: 'actividad.esperar_aprobacion',
    grupo: 'plan',
    titulo: 'Esperar la aprobación de un entregable',
    descripcion: 'Una macro o micro no empieza hasta que un entregable del mismo proyecto esté aprobado (p. ej., campo espera al instrumento). Sin entregableId, deja de esperar.',
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, entregableId: ID }, ['tipo', 'id']),
    construir: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      if (a.entregableId) entregable(d, actual.proyectoId, a.entregableId);
      else if (!actual.esperaAprobacion) falla('La actividad no espera ninguna aprobación', 'conflicto');
      return mut.fijarEsperaAprobacion({ kind: a.tipo, id: a.id, entregableId: a.entregableId ?? null });
    },
    resumen: (a, d) => {
      const actual = actividad(d, a.tipo, a.id);
      return a.entregableId
        ? `"${nombreDe(actual)}" espera que se apruebe "${nombreDe(entregable(d, actual.proyectoId, a.entregableId))}"`
        : `"${nombreDe(actual)}" ya no espera una aprobación`;
    },
  },
  {
    nombre: 'entregable.registrar_aprobacion_final',
    grupo: 'entregables',
    titulo: 'Registrar la aprobación final',
    descripcion: 'Anota la aprobación final de un entregable que la lleva: el día (por omisión, hoy en Lima) y, si se quiere, de dónde salió. Quien aprueba es el que eligió el proyecto.',
    esquema: objeto({ proyectoId: ID, entregableId: ID, fecha: DIA, nota: { type: 'string', maxLength: 300 } }, ['proyectoId', 'entregableId']),
    construir: (a, d, ctx) => {
      const p = proyecto(d, a.proyectoId);
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (!llevaAprobacionFinal(p, e)) falla('Este entregable no lleva aprobación final', 'conflicto');
      if (e.aprobacionFinal?.en) falla(`Ya tiene aprobación final del ${fmtCorto(e.aprobacionFinal.en)}`, 'conflicto');
      const config = configAprobacion(p);
      return mut.registrarAprobacionFinal(a.proyectoId, e.id, {
        en: a.fecha ?? ctx.hoy,
        porId: config.aprobadorId ?? null,
        porNombre: config.aprobadorNombre ?? '',
        nota: a.nota?.trim() ?? '',
        anotadaPor: yo(d, ctx) ?? null,
      });
    },
    resumen: (a, d, ctx) => `Aprobación final de "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"${quienAprueba(d, proyecto(d, a.proyectoId)) ? ` por ${quienAprueba(d, proyecto(d, a.proyectoId)).nombre}` : ''} (${a.fecha ?? ctx?.hoy ?? 'hoy'})`,
  },
  {
    nombre: 'entregable.quitar_aprobacion_final',
    grupo: 'entregables',
    titulo: 'Quitar la aprobación final',
    descripcion: 'Deshace una aprobación final registrada por error.',
    esquema: objeto({ proyectoId: ID, entregableId: ID }, ['proyectoId', 'entregableId']),
    construir: (a, d) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      if (!e.aprobacionFinal?.en) falla('El entregable no tiene aprobación final registrada', 'conflicto');
      return mut.quitarAprobacionFinal(a.proyectoId, e.id);
    },
    resumen: (a, d) => `Quitar la aprobación final de "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },

  // Agenda
  {
    nombre: 'evento.crear',
    grupo: 'agenda',
    titulo: 'Agendar un evento',
    descripcion: 'Crea una reunión, recordatorio, hito o bloque de trabajo en el calendario.',
    esquema: objeto({
      titulo: TEXTO(160),
      fecha: DIA,
      horaInicio: HORA,
      horaFin: HORA,
      tipo: { type: 'string', enum: TIPOS_EVENTO, default: 'reunion' },
      proyectoId: ID,
      responsableIds: IDS,
      descripcion: { type: 'string', maxLength: 2000 },
      ubicacion: { type: 'string', maxLength: 200 },
      enlace: { type: 'string', format: 'uri', maxLength: 500 },
    }, ['titulo', 'fecha']),
    construir: (a, d) => {
      if (a.proyectoId) proyecto(d, a.proyectoId);
      if (Boolean(a.horaInicio) !== Boolean(a.horaFin)) falla('Indica hora de inicio y de fin, o ninguna');
      if (a.horaInicio && a.horaInicio >= a.horaFin) falla('La hora de fin debe ser posterior a la de inicio');
      return mut.addEvento({
        titulo: a.titulo.trim(), fecha: a.fecha, tipo: a.tipo, horaInicio: a.horaInicio ?? '', horaFin: a.horaFin ?? '',
        proyectoId: a.proyectoId ?? null, responsableIds: personasValidas(d, a.responsableIds ?? []),
        descripcion: a.descripcion ?? '', ubicacion: a.ubicacion ?? '', enlace: a.enlace ?? '',
      });
    },
    resumen: (a) => `Evento "${a.titulo}" el ${a.fecha}${a.horaInicio ? ` a las ${a.horaInicio}` : ''}`,
  },
  {
    nombre: 'evento.reprogramar',
    grupo: 'agenda',
    titulo: 'Reprogramar un evento',
    descripcion: 'Cambia la fecha y, si se indica, la hora de un evento del calendario.',
    esquema: objeto({ id: ID, fecha: DIA, horaInicio: HORA, horaFin: HORA }, ['id', 'fecha']),
    construir: (a, d) => {
      const evento = (d.eventos ?? []).find((e) => e.id === a.id) ?? falla(`No existe el evento ${a.id}`, 'no_encontrado');
      if (evento.origenComite?.tipo === 'cartera') falla('El comité de cartera se reprograma desde la app', 'no_permitida');
      if (Boolean(a.horaInicio) !== Boolean(a.horaFin)) falla('Indica hora de inicio y de fin, o ninguna');
      return mut.updEvento(a.id, { fecha: a.fecha, ...(a.horaInicio ? { horaInicio: a.horaInicio, horaFin: a.horaFin } : {}) });
    },
    resumen: (a, d) => `Reprogramar "${nombreDe((d.eventos ?? []).find((e) => e.id === a.id))}" al ${a.fecha}`,
  },

  {
    nombre: 'evento.pasar_fecha',
    grupo: 'agenda',
    titulo: 'Pasar a otro día una fecha de un evento que se repite',
    descripcion: 'Mueve una sola fecha de un evento que se repite, o esa y las siguientes. Las anteriores quedan igual.',
    esquema: objeto({ id: ID, de: { ...DIA, description: 'Fecha de la serie que se mueve' }, fecha: DIA, horaInicio: HORA, horaFin: HORA, alcance: { type: 'string', enum: ['esta', 'siguientes'], default: 'esta' } }, ['id', 'de', 'fecha']),
    construir: (a, d) => {
      const evento = (d.eventos ?? []).find((e) => e.id === a.id) ?? falla(`No existe el evento ${a.id}`, 'no_encontrado');
      if (evento.origenComite?.tipo === 'cartera') falla('El comité de cartera se reprograma desde la app', 'no_permitida');
      if (!fechasDeEvento(evento).includes(a.de)) falla(`El evento no tiene la fecha ${a.de}`, 'no_encontrado');
      if (Boolean(a.horaInicio) !== Boolean(a.horaFin)) falla('Indica hora de inicio y de fin, o ninguna');
      return mut.pasarFechaDeEvento(a.id, a.de, { fecha: a.fecha, horaInicio: a.horaInicio, horaFin: a.horaFin, alcance: a.alcance });
    },
    resumen: (a, d) => `Pasar "${nombreDe((d.eventos ?? []).find((e) => e.id === a.id))}" del ${a.de} al ${a.fecha}${a.alcance === 'siguientes' ? ', con las siguientes' : ''}`,
  },
  {
    nombre: 'evento.anotar',
    grupo: 'agenda',
    titulo: 'Escribir el detalle de un evento',
    descripcion: 'Reemplaza el detalle (descripción) de un evento del calendario: qué se verá, acuerdos o enlaces. Texto vacío lo quita.',
    esquema: objeto({ id: ID, descripcion: { type: 'string', maxLength: 2000, description: 'Detalle del evento; vacío lo quita' } }, ['id', 'descripcion']),
    construir: (a, d) => {
      const evento = (d.eventos ?? []).find((e) => e.id === a.id) ?? falla(`No existe el evento ${a.id}`, 'no_encontrado');
      if (evento.origenComite?.tipo === 'cartera') falla('El comité de cartera se edita desde la app', 'no_permitida');
      const descripcion = a.descripcion.trim();
      if (descripcion === (evento.descripcion ?? '').trim()) falla('El evento ya tiene ese detalle', 'sin_efecto');
      return mut.updEvento(a.id, { descripcion });
    },
    resumen: (a, d) => `Detalle de "${nombreDe((d.eventos ?? []).find((e) => e.id === a.id))}"`,
  },

  // ── Bandeja de propuestas ────────────────────────────────────────────────
  {
    nombre: 'propuestas.crear',
    grupo: 'propuestas',
    titulo: 'Dejar una propuesta en la bandeja',
    descripcion: 'Deja en la bandeja de propuestas cambios que la persona revisará: un resumen, las operaciones del catálogo que se harían (no se aplican ahora) y de dónde salen (asunto, fecha y enlace del correo, por ejemplo). Para lo que se lee en correos o lo que un agente sugiere. tipo "nuevo_proyecto" avisa de un proyecto que aún no existe (sin operaciones).',
    esquema: objeto({
      origen: { type: 'string', enum: ORIGENES_PROPUESTA, default: 'agente' },
      tipo: { type: 'string', enum: TIPOS_PROPUESTA, default: 'operaciones' },
      resumen: TEXTO(300, 'Qué se propone, en una línea.'),
      proyectoId: ID,
      operaciones: {
        type: 'array', maxItems: MAXIMO_OPERACIONES_PROPUESTA,
        items: { type: 'object', required: ['op'], properties: { op: { type: 'string' }, args: { type: 'object' } } },
        description: 'Operaciones públicas del catálogo, como en /lote. Se aplican solo si la persona acepta.',
      },
      evidencia: objeto({
        asunto: { type: 'string', maxLength: 300 },
        fecha: DIA,
        de: { type: 'string', maxLength: 200 },
        enlace: { type: 'string', maxLength: 500 },
        extracto: { type: 'string', maxLength: 1000 },
        idExterno: { type: 'string', maxLength: 200, description: 'Id del mensaje de origen (opcional). Con él, la misma propuesta del mismo correo no entra dos veces (aunque ya se haya aceptado o descartado).' },
      }),
    }, ['resumen']),
    construir: (a, d, ctx) => {
      if (a.proyectoId) proyecto(d, a.proyectoId, { enCurso: false });
      const operaciones = a.operaciones ?? [];
      if (a.tipo === 'operaciones' && !operaciones.length) falla('Una propuesta de cambios necesita al menos una operación');
      const errores = erroresDeOperaciones(operaciones);
      if (errores.length) falla(errores.join('; '));
      if (yaPropuesta(d, a)) falla('Esa propuesta de ese correo ya está en la bandeja (o ya se resolvió)', 'sin_efecto');
      return agregarPropuesta({
        id: uid('prop'), origen: a.origen, tipo: a.tipo, creadaEn: ctx.ahora, resumen: a.resumen.trim(),
        ...(a.proyectoId ? { proyectoId: a.proyectoId } : {}),
        operaciones: operaciones.map(({ op, args }) => ({ op, args: args ?? {} })),
        evidencia: a.evidencia ?? {}, estado: 'pendiente', autor: ctx.autor ?? null, canal: ctx.canal,
      });
    },
    resumen: (a) => `Propuesta en la bandeja: ${a.resumen}`,
  },
  {
    nombre: 'propuestas.aceptar',
    grupo: 'propuestas',
    titulo: 'Aceptar una propuesta',
    descripcion: 'Aplica las operaciones de una propuesta de la bandeja (todas o las elegidas, por su posición), todo o nada, y la deja como aceptada. Solo desde la app.',
    publica: false,
    esquema: objeto({ id: ID, elegidas: { type: 'array', items: { type: 'integer', minimum: 0 }, maxItems: MAXIMO_OPERACIONES_PROPUESTA } }, ['id']),
    construir: (a, d, ctx) => {
      const p = propuestaDe(d, a.id) ?? falla(`No existe la propuesta ${a.id}`, 'no_encontrado');
      if (p.estado !== 'pendiente') falla(`La propuesta ya está ${p.estado}`, 'conflicto');
      const elegidas = a.elegidas ? new Set(a.elegidas) : null;
      const operaciones = p.operaciones.filter((_, i) => !elegidas || elegidas.has(i));
      if (elegidas && operaciones.length !== elegidas.size) falla('Alguna operación elegida no existe en la propuesta');
      let siguiente = d;
      if (operaciones.length) {
        const r = aplicarLote(d, operaciones, { ...ctx, canal: 'interfaz', canalOrigen: ctx.canalOrigen ?? ctx.canal });
        if (!r.ok) falla(`No se puede aplicar (operación ${r.indice + 1}, ${r.op}): ${[].concat(r.errores).join('; ')}`, r.codigo === 'invalida' ? 'invalida' : 'conflicto');
        siguiente = r.datos;
      }
      const cierre = resolverPropuesta(p.id, { estado: 'aceptada', resueltaEn: ctx.ahora, ...(elegidas ? { aplicadas: [...elegidas].sort((x, y) => x - y) } : {}) });
      return () => cierre(siguiente);
    },
    resumen: (a, d) => `Aceptar: ${propuestaDe(d, a.id)?.resumen ?? a.id}`,
    detalle: (a, d) => (propuestaDe(d, a.id)?.operaciones ?? [])
      .filter((_, i) => !a.elegidas || a.elegidas.includes(i))
      .map((o) => resumenDePedido(o, d)),
  },
  {
    nombre: 'propuestas.descartar',
    grupo: 'propuestas',
    titulo: 'Descartar una propuesta',
    descripcion: 'Deja una propuesta de la bandeja como descartada, sin aplicar nada (se conserva, con el motivo). Solo desde la app.',
    publica: false,
    esquema: objeto({ id: ID, motivo: MOTIVO }, ['id']),
    construir: (a, d, ctx) => {
      const p = propuestaDe(d, a.id) ?? falla(`No existe la propuesta ${a.id}`, 'no_encontrado');
      if (p.estado !== 'pendiente') falla(`La propuesta ya está ${p.estado}`, 'conflicto');
      return resolverPropuesta(p.id, { estado: 'descartada', resueltaEn: ctx.ahora, ...(a.motivo?.trim() ? { motivo: a.motivo.trim() } : {}) });
    },
    resumen: (a, d) => `Descartar: ${propuestaDe(d, a.id)?.resumen ?? a.id}`,
  },

  // ── Solo interfaz: reimportar un cronograma ─────────────────────────────
  {
    nombre: 'cronograma.reimportar',
    grupo: 'plan',
    titulo: 'Reimportar el cronograma',
    descripcion: 'Aplica una versión nueva del cronograma (ya leída del Excel) sobre un proyecto que ya lo tiene, sin duplicar: actualiza fechas de lo que ya existe, agrega lo nuevo y, si se pide, cierra como "ya no aplica" lo importado antes que ya no aparece (salvo lo que tiene entregables sin entregar, que queda abierto). Solo desde la app.',
    publica: false,
    esquema: objeto({
      proyectoId: ID,
      plan: { type: 'object', description: 'El plan que devuelve analizarLibroCronograma (con activities).' },
      elecciones: { type: 'object', description: 'Donde ArtTracker y el Excel difieren: { "<clave>:<nombre|fechas|responsable>": "app" | "excel" }. Sin elegir, queda lo de ArtTracker.' },
      desaparecidas: { type: 'string', enum: ['conservar', 'no_aplica'], default: 'conservar' },
      updateDeadline: { type: 'boolean', default: true },
      createDeliverables: { type: 'boolean', default: true },
      feriados: { type: 'array', maxItems: 400 },
    }, ['proyectoId', 'plan']),
    construir: (a, d, ctx) => {
      proyecto(d, a.proyectoId);
      let r;
      try {
        r = aplicarReimportacion(d, { ...a, hoy: ctx.hoy, ahora: ctx.ahora });
      } catch (error) {
        if (error instanceof TypeError) falla(error.message, 'invalida');
        throw error;
      }
      // Lo que tiene entregables sin entregar queda abierto; la vista previa
      // lo dice en su línea.
      return () => r.datos;
    },
    resumen: (a, d, ctx) => {
      const { totales: t } = planReimportacion(d, a.proyectoId, a.plan, { hoy: ctx.hoy, elecciones: a.elecciones });
      return `Reimportar el cronograma: ${t.nuevas} nuevas, ${t.cambian} cambian, ${t.iguales} iguales, ${t.desaparecidas} ya no están`;
    },
    detalle: (a, d, ctx) => planReimportacion(d, a.proyectoId, a.plan, { hoy: ctx.hoy, elecciones: a.elecciones }).lineas,
  },

  // ── Avance de campo ──────────────────────────────────────────────────────
  {
    nombre: 'campo.registrar_avance',
    grupo: 'campo',
    titulo: 'Registrar avance de campo',
    descripcion: 'Anota las efectivas (encuestas, entrevistas, casos) de un día. Da "efectivas" (lo hecho ese día) o "acumulado" (el total a la fecha; la app resta lo ya registrado). "segmento" es opcional (zona, estrato, cuota). Por omisión, el día es hoy en Lima. Se ve el ritmo con la consulta "campo".',
    esquema: objeto({
      proyectoId: ID,
      fecha: DIA,
      efectivas: { type: 'integer', minimum: 0, maximum: 100000, description: 'Lo hecho ese día.' },
      acumulado: { type: 'integer', minimum: 0, maximum: 1000000, description: 'Total a la fecha (del segmento, si se indica). Usar en vez de "efectivas".' },
      segmento: { type: 'string', maxLength: 80, description: 'Zona, estrato o cuota (opcional), p. ej. "Lima Sur".' },
      nota: { type: 'string', maxLength: 300 },
    }, ['proyectoId']),
    construir: (a, d, ctx) => {
      const p = proyecto(d, a.proyectoId);
      if ((a.efectivas == null) === (a.acumulado == null)) falla('Indica "efectivas" o "acumulado", uno de los dos');
      const fecha = a.fecha ?? ctx.hoy;
      if (fecha > ctx.hoy) falla('El avance de campo no puede ser de un día futuro');
      const segmento = a.segmento?.trim() || null;
      let efectivas = a.efectivas;
      if (a.acumulado != null) {
        const previo = acumuladoHasta(p, fecha, segmento);
        efectivas = a.acumulado - previo;
        if (efectivas < 0) falla(`Ya hay ${previo} registradas a esa fecha${segmento ? ` en ${segmento}` : ''}: el acumulado no puede bajar`, 'conflicto');
        if (efectivas === 0) falla(`El acumulado ya era ${previo}: no hay avance nuevo`, 'sin_efecto');
      }
      const nota = a.nota?.trim();
      return agregarRegistroCampo(p.id, { fecha, efectivas, ...(segmento ? { segmento } : {}), ...(nota ? { nota } : {}), registradoEn: ctx.ahora });
    },
    resumen: (a, d, ctx) => {
      const p = (d.proyectos ?? []).find((x) => x.id === a.proyectoId);
      const fecha = a.fecha ?? ctx.hoy;
      const n = a.acumulado != null ? a.acumulado - acumuladoHasta(p, fecha, a.segmento?.trim() || null) : a.efectivas;
      return `Campo de "${nombreDe(p)}": ${n} ${p?.campo?.unidad || 'efectivas'} el ${fecha}${a.segmento ? ` (${a.segmento.trim()})` : ''}`;
    },
  },
  {
    nombre: 'campo.definir_meta',
    grupo: 'campo',
    titulo: 'Definir la meta de campo',
    descripcion: 'Fija cuántas efectivas se esperan en el campo y, si se quiere, la unidad y las fechas (por omisión, las de la actividad de campo del plan). meta 0 quita la meta. Solo desde la app.',
    publica: false,
    esquema: objeto({
      proyectoId: ID,
      meta: { type: 'integer', minimum: 0, maximum: 1000000 },
      unidad: { type: 'string', maxLength: 40 },
      inicio: DIA,
      fin: DIA,
    }, ['proyectoId', 'meta']),
    construir: (a, d) => {
      const p = proyecto(d, a.proyectoId);
      if (a.inicio && a.fin && a.fin < a.inicio) falla('El fin del campo es anterior a su inicio');
      if (!a.meta) {
        if (!p.campo) falla('El proyecto no tiene meta de campo', 'conflicto');
        return definirCampo(p.id, null);
      }
      const unidad = a.unidad?.trim();
      return definirCampo(p.id, { meta: a.meta, ...(unidad ? { unidad } : {}), ...(a.inicio ? { inicio: a.inicio } : {}), ...(a.fin ? { fin: a.fin } : {}) });
    },
    resumen: (a, d) => (a.meta
      ? `Meta de campo de "${nombreDe(proyecto(d, a.proyectoId))}": ${a.meta} ${a.unidad?.trim() || 'efectivas'}`
      : `Quitar la meta de campo de "${nombreDe(proyecto(d, a.proyectoId))}"`),
  },
  {
    nombre: 'campo.quitar_registro',
    grupo: 'campo',
    titulo: 'Quitar un registro de campo',
    descripcion: 'Quita un registro de avance anotado por error. Solo desde la app.',
    publica: false,
    destructiva: true,
    esquema: objeto({ proyectoId: ID, registroId: ID }, ['proyectoId', 'registroId']),
    construir: (a, d) => {
      const p = proyecto(d, a.proyectoId);
      if (!registrosDeCampo(p).some((r) => r.id === a.registroId)) falla(`No existe el registro ${a.registroId}`, 'no_encontrado');
      return quitarRegistroCampo(p.id, a.registroId);
    },
    resumen: (a, d) => {
      const r = registrosDeCampo(proyecto(d, a.proyectoId)).find((x) => x.id === a.registroId);
      return `Quitar ${r?.efectivas ?? ''} efectivas del ${r?.fecha ?? ''}`.replace(/\s+/g, ' ');
    },
  },

  // ── Solo interfaz: bitácora sin lo automático ────────────────────────────
  {
    nombre: 'bitacora.separar_automaticas',
    grupo: 'notas',
    titulo: 'Pasar lo automático a un historial aparte',
    descripcion: 'Saca de la bitácora las entradas que la app escribió sola (importación del cronograma, funciones del equipo) y las guarda en un historial aparte, sin borrarlas. Con "devolver" vuelven a la bitácora. Solo desde la app.',
    publica: false,
    esquema: objeto({ proyectoId: ID, devolver: { type: 'boolean', default: false } }),
    construir: (a, d, ctx) => {
      if (a.proyectoId) proyecto(d, a.proyectoId, { enCurso: false });
      if (a.devolver) {
        if (!(d.historialSistema ?? []).some((e) => !a.proyectoId || e.proyectoId === a.proyectoId)) falla('No hay nada en el historial aparte', 'conflicto');
        return devolverAutomaticas({ proyectoId: a.proyectoId ?? null });
      }
      if (!automaticasEnBitacora(d, { proyectoId: a.proyectoId ?? null }).total) falla('La bitácora no tiene entradas automáticas', 'conflicto');
      return separarAutomaticas({ proyectoId: a.proyectoId ?? null, ahora: ctx.ahora });
    },
    resumen: (a, d) => {
      if (a.devolver) return `Devolver ${(d.historialSistema ?? []).filter((e) => !a.proyectoId || e.proyectoId === a.proyectoId).length} entradas automáticas a la bitácora`;
      return `Pasar ${automaticasEnBitacora(d, { proyectoId: a.proyectoId ?? null }).total} entradas automáticas a un historial aparte`;
    },
    detalle: (a, d) => (a.devolver ? [] : Object.entries(automaticasEnBitacora(d, { proyectoId: a.proyectoId ?? null }).porOrigen)
      .map(([origen, n]) => `${n} de ${ETIQUETA_ORIGEN[origen] ?? origen}`)),
  },

  // ── Solo interfaz: destructivas ──────────────────────────────────────────
  {
    nombre: 'insumo.eliminar',
    grupo: 'esperas',
    titulo: 'Dejar de esperar un insumo',
    descripcion: 'Quita un insumo que todavía no llega. Solo desde la interfaz.',
    publica: false,
    destructiva: true,
    esquema: objeto({ proyectoId: ID, insumoId: ID }, ['proyectoId', 'insumoId']),
    construir: (a, d) => {
      if (insumo(d, a.proyectoId, a.insumoId).estado !== 'pendiente') falla('El insumo ya está recibido', 'conflicto');
      return mut.delSub(a.proyectoId, 'insumos', a.insumoId);
    },
    resumen: (a, d) => `Dejar de esperar "${nombreDe(insumo(d, a.proyectoId, a.insumoId))}"`,
  },
  {
    nombre: 'actividad.eliminar',
    grupo: 'plan',
    titulo: 'Eliminar una actividad',
    descripcion: 'Elimina una macro o una micro. Con "conMicros", las micros de la macro se van con ella; sin él, quedan sin macro. Solo desde la interfaz.',
    publica: false,
    destructiva: true,
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, conMicros: { type: 'boolean' } }, ['tipo', 'id']),
    construir: (a, d) => { actividad(d, a.tipo, a.id); return a.tipo === 'macro' ? mut.delMacro(a.id, { conMicros: a.conMicros === true }) : mut.delMicro(a.id); },
    resumen: (a, d) => `Eliminar "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },
  // Única baja que un agente puede pedir: una macro sin avance, confirmada con
  // su nombre exacto. Con «conMicros» se lleva también sus micros y los
  // entregables que cuelgan de ella, siempre que nada haya empezado: micros
  // pendientes sin pasos hechos y entregables pendientes sin envíos. Lo que se
  // pierde queda descrito en el registro de actividad.
  {
    nombre: 'macro.retirar',
    grupo: 'plan',
    titulo: 'Quitar una macro sin avance',
    descripcion: 'Quita del plan una macro que no empezó. Sin "conMicros" solo quita macros vacías; con "conMicros: true" se lleva sus micros y entregables si ninguno empezó. Pide su nombre exacto como confirmación.',
    publica: true,
    retira: ['macros', 'micros', 'entregables'],
    esquema: objeto({
      id: ID,
      nombre: TEXTO(200, 'Nombre exacto de la macro, como confirmación'),
      conMicros: { type: 'boolean', description: 'Quitar también sus micros y entregables, si ninguno empezó' },
    }, ['id', 'nombre']),
    construir: (a, d) => {
      const { macro, micros, entregables } = partesDeMacro(d, a.id);
      if (macro.nombre.trim() !== a.nombre.trim()) falla(`El nombre no coincide: la macro se llama "${macro.nombre}"`, 'conflicto');
      if (!a.conMicros && micros.length) falla('La macro tiene micros: pide "conMicros" o quítala desde la app', 'conflicto');
      if (!a.conMicros && entregables.length) falla('La macro tiene entregables: pide "conMicros" o quítala desde la app', 'conflicto');
      const empezada = (x) => (x.estado ?? 'pendiente') !== 'pendiente' || (x.pasos ?? []).some((paso) => paso.hecho);
      if (empezada(macro)) falla('La macro ya tiene avance: quítala desde la app', 'conflicto');
      const micro = micros.find(empezada);
      if (micro) falla(`La micro "${micro.nombre}" ya tiene avance: quítala desde la app`, 'conflicto');
      const entregable = entregables.find((e) => (e.estado ?? 'pendiente') !== 'pendiente' || (e.rondas ?? []).length || (e.versiones ?? []).length);
      if (entregable) falla(`El entregable "${entregable.nombre}" ya tiene avance: quítalo desde la app`, 'conflicto');
      return (datos) => {
        let r = datos;
        for (const e of entregables) r = mut.delSub(macro.proyectoId, 'entregables', e.id)(r);
        for (const mi of micros) r = mut.delMicro(mi.id)(r);
        return mut.delMacro(macro.id)(r);
      };
    },
    resumen: (a, d) => `Quitar la macro "${nombreDe(actividad(d, 'macro', a.id))}"`,
    detalle: (a, d) => {
      const { macro: m, micros, entregables } = partesDeMacro(d, a.id);
      return [
        `Tenía: del ${m.inicio} al ${m.fin}, responsables ${(m.responsableIds ?? []).join(', ') || 'ninguno'}`,
        ...micros.map((mi) => `Micro "${mi.nombre}" del ${mi.fecha}`),
        ...entregables.map((e) => `Entregable "${e.nombre}"`),
      ];
    },
  },
  {
    nombre: 'nota.eliminar',
    grupo: 'notas',
    titulo: 'Eliminar una nota',
    descripcion: 'Elimina una nota manual de la bitácora. Solo desde la interfaz.',
    publica: false,
    destructiva: true,
    esquema: objeto({ entradaId: ID }, ['entradaId']),
    construir: (a, d) => {
      if (!(d.bitacora ?? []).some((e) => e.id === a.entradaId)) falla(`No existe la nota ${a.entradaId}`, 'no_encontrado');
      return mut.delEntrada(a.entradaId);
    },
    resumen: (a) => `Eliminar la nota ${a.entradaId}`,
  },
  {
    nombre: 'evento.eliminar',
    grupo: 'agenda',
    titulo: 'Eliminar un evento',
    descripcion: 'Elimina un evento del calendario. Solo desde la interfaz.',
    publica: false,
    destructiva: true,
    esquema: objeto({ id: ID }, ['id']),
    construir: (a, d) => {
      if (!(d.eventos ?? []).some((e) => e.id === a.id)) falla(`No existe el evento ${a.id}`, 'no_encontrado');
      return mut.delEvento(a.id);
    },
    resumen: (a, d) => `Eliminar "${nombreDe((d.eventos ?? []).find((e) => e.id === a.id))}"`,
  },
  {
    nombre: 'evento.omitir_fecha',
    grupo: 'agenda',
    titulo: 'Eliminar una fecha de un evento que se repite',
    descripcion: 'Quita una sola fecha de un evento que se repite; las demás quedan igual. Solo desde la interfaz.',
    publica: false,
    destructiva: true,
    esquema: objeto({ id: ID, fecha: DIA }, ['id', 'fecha']),
    construir: (a, d) => {
      const evento = (d.eventos ?? []).find((e) => e.id === a.id) ?? falla(`No existe el evento ${a.id}`, 'no_encontrado');
      if (!fechasDeEvento(evento).includes(a.fecha)) falla(`El evento no tiene la fecha ${a.fecha}`, 'no_encontrado');
      return mut.omitirFechaDeEvento(a.id, a.fecha);
    },
    resumen: (a, d) => `Eliminar "${nombreDe((d.eventos ?? []).find((e) => e.id === a.id))}" del ${a.fecha}`,
  },
  {
    nombre: 'entregable.eliminar',
    grupo: 'entregables',
    titulo: 'Eliminar un entregable',
    descripcion: 'Elimina un entregable. Solo desde la interfaz.',
    publica: false,
    destructiva: true,
    esquema: objeto({ proyectoId: ID, entregableId: ID }, ['proyectoId', 'entregableId']),
    construir: (a, d) => { entregable(d, a.proyectoId, a.entregableId); return mut.delSub(a.proyectoId, 'entregables', a.entregableId); },
    resumen: (a, d) => `Eliminar "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },
  // ── Lo que hace el equipo (tanda 7; lista en operaciones/equipo.js) ──────
  // No públicas: solo la sesión de la app. Firman con la persona de la sesión.
  {
    nombre: 'equipo.enviar_version',
    grupo: 'entregables',
    titulo: 'Enviar una versión para revisión',
    descripcion: 'Quien tiene a cargo el producto lo envía para revisión, con los archivos que subió por la app, el de Drive si lo elige y una nota. Abre una ronda nueva.',
    publica: false,
    esquema: objeto({
      proyectoId: ID, entregableId: ID,
      archivo: { type: 'object', description: 'Archivo de Drive que se envía (id, nombre, carpeta, modificado, enlace).' },
      pauta: { type: 'array', maxItems: 40, items: { type: 'object' }, description: 'Puntos de la pauta de revisión repasados.' },
      adjuntos: { type: 'array', maxItems: MAX_ADJUNTOS, items: { type: 'object' }, description: 'Archivos subidos por la app (POST /api/archivos): id, nombre, tipo, bytes.' },
      noVa: { type: 'array', maxItems: MAX_PIEZAS, items: { type: 'string', maxLength: MAX_TEXTO_PIEZA }, description: 'Lo que el entregable incluye y no viene en esta versión.' },
      cambios: { type: 'string', maxLength: 1000, description: 'Nota para coordinación: qué se envía o qué cambió.' },
    }, ['proyectoId', 'entregableId']),
    construir: (a, d, ctx) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      const personaId = yo(d, ctx) ?? falla('Falta saber quién envía', 'no_permitida');
      if (Array.isArray(a.adjuntos) && normalizarAdjuntos(a.adjuntos).length !== a.adjuntos.length) falla('Algún archivo no se reconoce; vuelve a subirlo', 'invalida');
      if (e.estado === 'entregado' || e.estado === 'aprobado') falla('Ese producto ya está cerrado', 'conflicto');
      if (e.rondas?.length && !e.rondas.at(-1).resultado) falla('Ya hay una versión esperando revisión', 'conflicto');
      return enviarVersion({ proyectoId: a.proyectoId, entregableId: e.id, personaId, fecha: ctx.ahora, archivo: a.archivo ?? null, pauta: a.pauta ?? null, adjuntos: a.adjuntos ?? null, cambios: a.cambios ?? '', noVa: a.noVa ?? null });
    },
    resumen: (a, d) => `Enviar "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}" para revisión`,
  },
  {
    nombre: 'equipo.retirar_envio',
    grupo: 'entregables',
    titulo: 'Retirar un envío',
    descripcion: 'Quien envió una versión la retira mientras nadie empezó a revisarla (p. ej. si mandó el archivo equivocado).',
    publica: false,
    esquema: objeto({ proyectoId: ID, entregableId: ID }, ['proyectoId', 'entregableId']),
    construir: (a, d, ctx) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      const personaId = yo(d, ctx);
      if (!envioRetirable(e, personaId)) falla('Solo se retira tu último envío mientras nadie lo empezó a revisar', 'conflicto');
      return retirarEnvio({ proyectoId: a.proyectoId, entregableId: e.id, personaId });
    },
    resumen: (a, d) => `Retirar el envío de "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },
  {
    nombre: 'equipo.marcar_atendida',
    grupo: 'entregables',
    titulo: 'Marcar una observación como atendida',
    descripcion: 'Quien tiene a cargo el producto marca (o desmarca) una observación como atendida y, si quiere, dice qué cambió. Coordinación la confirma después.',
    publica: false,
    esquema: objeto({
      proyectoId: ID, entregableId: ID, observacionId: ID,
      ronda: { type: 'integer', minimum: 1, description: 'Número de la versión devuelta (opcional; por omisión, la más reciente con esa observación).' },
      atendida: { type: 'boolean', default: true },
      respuesta: { type: 'string', maxLength: MAX_RESPUESTA, description: 'Qué cambió (opcional). Vacío la quita.' },
    }, ['proyectoId', 'entregableId', 'observacionId']),
    construir: (a, d, ctx) => {
      const e = entregable(d, a.proyectoId, a.entregableId);
      const personaId = yo(d, ctx) ?? falla('Falta saber quién marca', 'no_permitida');
      const o = observacionDe(e, a.observacionId, a.ronda ?? null) ?? falla('No existe esa observación en una versión devuelta', 'no_encontrado');
      if (o.estado === 'resuelta') falla('Esa observación ya está confirmada', 'sin_efecto');
      const respondeAlgo = a.atendida !== false && a.respuesta !== undefined && a.respuesta.trim() !== (o.respuesta ?? '');
      if (Boolean(o.atendidaEn) === (a.atendida !== false) && !respondeAlgo) falla(a.atendida !== false ? 'Ya estaba marcada como atendida' : 'No estaba marcada como atendida', 'sin_efecto');
      return marcarAtendida({ proyectoId: a.proyectoId, entregableId: e.id, observacionId: a.observacionId, ronda: a.ronda ?? null, personaId, atendida: a.atendida !== false, respuesta: a.respuesta ?? null, fecha: ctx.ahora });
    },
    resumen: (a, d) => `${a.atendida === false ? 'Desmarcar' : 'Marcar atendida'} una observación de "${nombreDe(entregable(d, a.proyectoId, a.entregableId))}"`,
  },
  {
    nombre: 'equipo.pedir_plazo',
    grupo: 'propuestas',
    titulo: 'Pedir más plazo',
    descripcion: 'Pide mover la fecha de un producto o de una actividad propia. Llega a la bandeja de propuestas de coordinación, que la acepta o la descarta; la fecha no cambia hasta entonces.',
    publica: false,
    esquema: objeto({
      proyectoId: ID, entregableId: ID, tipo: TIPO_ACTIVIDAD, id: ID, fecha: DIA,
      motivo: { type: 'string', maxLength: 200, description: 'Por qué hace falta más plazo (opcional).' },
    }, ['fecha']),
    construir: (a, d, ctx) => {
      const pieza = piezaDelPlazo(d, a);
      if (pieza.antes === a.fecha) falla('Ya tiene esa fecha', 'sin_efecto');
      if (a.fecha < ctx.hoy) falla('La fecha nueva no puede estar en el pasado', 'invalida');
      const autorId = yo(d, ctx);
      // Un pedido a la vez: repetirlo dejaba dos propuestas iguales.
      const previo = autorId ? pedidoDe(d, autorId, pieza.tipo, pieza.id) : null;
      if (previo?.estado === 'pendiente') falla(`Ya pediste el ${fmtCorto(previo.fecha)}. Para elegir otra fecha, retira ese pedido`, 'conflicto');
      const quien = ctx.autor ?? 'Alguien del equipo';
      const motivo = a.motivo?.trim() ?? '';
      return agregarPropuesta({
        id: uid('prop'), origen: 'nota', tipo: 'operaciones', creadaEn: ctx.ahora,
        resumen: `${quien} pide mover ${pieza.correccion ? 'la corrección de ' : ''}"${pieza.nombre}" al ${a.fecha}${motivo ? `: ${motivo}` : ''}`,
        proyectoId: pieza.proyectoId,
        operaciones: [operacionDelPedido({ ...pieza, fecha: a.fecha, feriados: feriadosSet(d), motivo: motivo || `Más plazo para ${quien}`.slice(0, 200) })],
        plazo: { tipo: pieza.tipo, id: pieza.id, proyectoId: pieza.proyectoId, fecha: a.fecha, antes: pieza.antes, ...(pieza.correccion ? { correccion: true } : {}) },
        evidencia: {}, estado: 'pendiente', autor: ctx.autor ?? null, canal: ctx.canal,
        ...(autorId ? { autorId } : {}),
      });
    },
    resumen: (a, d) => `Pedir mover "${piezaDelPlazo(d, a).nombre}" al ${a.fecha}`,
  },
  {
    nombre: 'equipo.retirar_pedido',
    grupo: 'propuestas',
    titulo: 'Retirar un pedido',
    descripcion: 'Quien pidió más plazo o avisó una ausencia lo retira mientras nadie lo haya respondido. Todo queda como estaba.',
    publica: false,
    esquema: objeto({ pedidoId: ID }, ['pedidoId']),
    construir: (a, d, ctx) => {
      const p = propuestaDe(d, a.pedidoId) ?? falla('No existe ese pedido', 'no_encontrado');
      if (p.estado !== 'pendiente') falla('Ese pedido ya tiene respuesta', 'conflicto');
      return resolverPropuesta(p.id, { estado: 'descartada', retirada: true, resueltaEn: ctx.ahora });
    },
    resumen: () => 'Retirar el pedido',
  },
  {
    nombre: 'equipo.avisar_ausencia',
    grupo: 'propuestas',
    titulo: 'Avisar una ausencia',
    descripcion: 'La persona avisa qué días no estará. Llega a la bandeja de coordinación; su horario cambia cuando se confirma. El motivo solo lo lee coordinación.',
    publica: false,
    esquema: objeto({ desde: DIA, hasta: DIA, motivo: { type: 'string', maxLength: 120, description: 'Por qué (opcional).' } }, ['desde', 'hasta']),
    construir: (a, d, ctx) => {
      const autorId = yo(d, ctx) ?? falla('Falta saber quién avisa', 'no_permitida');
      const problema = problemaDeAusencia(d, autorId, a, ctx.hoy);
      if (problema) falla(problema, 'invalida');
      const motivo = a.motivo?.trim() ?? '';
      const quien = d.responsables.find((p) => p.id === autorId).nombre;
      return agregarPropuesta({
        id: uid('prop'), origen: 'nota', tipo: 'operaciones', creadaEn: ctx.ahora,
        resumen: `${quien} no estará ${a.desde === a.hasta ? `el ${a.desde}` : `del ${a.desde} al ${a.hasta}`}${motivo ? `: ${motivo}` : ''}`,
        operaciones: [{ op: 'persona.registrar_ausencia', args: { responsableId: autorId, desde: a.desde, hasta: a.hasta, ...(motivo ? { motivo } : {}) } }],
        ausencia: { desde: a.desde, hasta: a.hasta },
        evidencia: {}, estado: 'pendiente', autor: quien, canal: ctx.canal, autorId,
      });
    },
    resumen: (a) => `Avisar una ausencia: ${textoAusencia(a)}`,
  },
  {
    nombre: 'persona.registrar_ausencia',
    grupo: 'equipo',
    titulo: 'Registrar una ausencia',
    descripcion: 'Marca en Horarios los días que una persona no trabaja. El resto de su semana queda igual.',
    publica: false,
    esquema: objeto({ responsableId: ID, desde: DIA, hasta: DIA, motivo: { type: 'string', maxLength: 120 } }, ['responsableId', 'desde', 'hasta']),
    construir: (a, d) => {
      const persona = (d.responsables ?? []).find((p) => p.id === a.responsableId && p.estado !== 'retirado') ?? falla('Esa persona no está en el equipo', 'no_encontrado');
      if (a.hasta < a.desde || diffDays(a.desde, a.hasta) >= MAX_DIAS_AUSENCIA) falla('Las fechas de la ausencia no son válidas', 'invalida');
      const semanas = semanasDeAusencia(d, { ...a, responsableId: persona.id });
      if (!semanas.length) falla('Horarios ya dice que no trabaja esos días', 'sin_efecto');
      return (x) => semanasDeAusencia(x, { ...a, responsableId: persona.id }).reduce((previo, r) => mut.setDisponibilidadSemanal(r)(previo), x);
    },
    resumen: (a, d) => `${(d.responsables ?? []).find((p) => p.id === a.responsableId)?.nombre ?? 'La persona'} no trabaja: ${textoAusencia(a)}`,
  },
  // Mi día (23 dic): la persona marca sus pasos y avisa que terminó. Cerrar la
  // actividad es de coordinación.
  {
    nombre: 'equipo.marcar_paso',
    grupo: 'plan',
    titulo: 'Marcar un paso de tu actividad',
    descripcion: 'Quien tiene a cargo la actividad marca o desmarca uno de sus pasos.',
    publica: false,
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, pasoId: ID, hecho: { type: 'boolean', default: true } }, ['tipo', 'id', 'pasoId']),
    construir: (a, d, ctx) => CATALOGO['actividad.marcar_paso'].construir(a, d, ctx),
    resumen: (a, d) => CATALOGO['actividad.marcar_paso'].resumen(a, d),
  },
  {
    nombre: 'equipo.en_ello',
    grupo: 'plan',
    titulo: 'Empezar una actividad',
    descripcion: '"Ando en ello": quien tiene a cargo la actividad dice que ya la empezó. Queda en curso, igual que el producto que se entrega con ella.',
    publica: false,
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID }, ['tipo', 'id']),
    construir: (a, d, ctx) => {
      const personaId = yo(d, ctx) ?? falla('Falta saber quién la empezó', 'no_permitida');
      const { producto = null } = tareaDelEquipo(d, personaId, `${a.tipo}:${a.id}`, ctx.hoy) ?? {};
      if (pideConfirmarInicio(d, actividad(d, a.tipo, a.id))) falla('Primero coordinación confirma el inicio de este paso', 'conflicto');
      return mut.marcarEnEllo({ kind: a.tipo, id: a.id, por: personaId, en: ctx.ahora, producto });
    },
    resumen: (a, d) => `"${nombreDe(actividad(d, a.tipo, a.id))}" queda en curso`,
  },
  {
    nombre: 'equipo.anotar_apoyo',
    grupo: 'plan',
    titulo: 'Anotar que se pidió apoyo',
    descripcion: 'Deja en la actividad quién pidió apoyo y cuándo. El mensaje va por el chat; esto no cambia el plan.',
    publica: false,
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID }, ['tipo', 'id']),
    construir: (a, d, ctx) => mut.anotarApoyo({ kind: a.tipo, id: a.id, por: yo(d, ctx) ?? falla('Falta saber quién lo pidió', 'no_permitida'), en: ctx.ahora }),
    resumen: (a, d) => `Apoyo pedido en "${nombreDe(actividad(d, a.tipo, a.id))}"`,
  },
  {
    nombre: 'equipo.avisar_terminada',
    grupo: 'plan',
    titulo: 'Avisar que terminaste una actividad',
    descripcion: 'Quien tiene a cargo la actividad avisa que la terminó. No la cierra: coordinación recibe la novedad y la da por hecha.',
    publica: false,
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID }, ['tipo', 'id']),
    construir: (a, d, ctx) => {
      const personaId = yo(d, ctx) ?? falla('Falta saber quién la terminó', 'no_permitida');
      if (actividad(d, a.tipo, a.id).estado === 'hecha') falla('La actividad ya está hecha', 'conflicto');
      return mut.avisarActividadLista({ kind: a.tipo, id: a.id, aviso: { por: personaId, en: ctx.ahora } });
    },
    resumen: (a, d) => `Avisar que "${nombreDe(actividad(d, a.tipo, a.id))}" está terminada`,
  },
  {
    nombre: 'equipo.retirar_aviso',
    grupo: 'plan',
    titulo: 'Retirar el aviso de actividad terminada',
    descripcion: 'La actividad vuelve a estar en manos de quien la hace.',
    publica: false,
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID }, ['tipo', 'id']),
    construir: (a, d) => {
      if (!actividad(d, a.tipo, a.id).avisoListo) falla('No hay un aviso que retirar', 'conflicto');
      return mut.avisarActividadLista({ kind: a.tipo, id: a.id, aviso: null });
    },
    resumen: (a, d) => `Volver a abrir "${nombreDe(actividad(d, a.tipo, a.id))}" para quien la hace`,
  },
  {
    nombre: 'actividad.todavia_falta',
    grupo: 'plan',
    titulo: 'Devolver una actividad avisada como terminada',
    descripcion: 'Coordinación responde a "Terminé" con lo que todavía falta (opcional). La actividad vuelve a quien la hace, que lo lee en su fila.',
    publica: false,
    esquema: objeto({ tipo: TIPO_ACTIVIDAD, id: ID, falta: { type: 'string', maxLength: 300, description: 'Qué falta (opcional).' } }, ['tipo', 'id']),
    construir: (a, d, ctx) => {
      if (!actividad(d, a.tipo, a.id).avisoListo) falla('No hay un aviso que responder', 'conflicto');
      return mut.devolverActividadAvisada({ kind: a.tipo, id: a.id, por: yo(d, ctx), texto: a.falta ?? '', en: ctx.ahora });
    },
    resumen: (a, d) => `"${nombreDe(actividad(d, a.tipo, a.id))}" todavía no está terminada${a.falta?.trim() ? `: ${a.falta.trim()}` : ''}`,
  },
  // ── Versión 2, tanda 12: pregunta semanal y reporte diario en la app ─────
  {
    nombre: 'equipo.responder_semana',
    grupo: 'equipo',
    titulo: 'Responder la pregunta semanal',
    descripcion: 'Cuenta cómo va tu parte en un proyecto esta semana: bien, con dudas o trabada, con una línea opcional. La respuesta llega al Estado semanal.',
    publica: false,
    esquema: objeto({
      proyectoId: ID,
      estado: { type: 'string', enum: [...RESPUESTAS_SEMANA], description: 'bien, dudas o trabada.' },
      nota: { type: 'string', maxLength: MAX_NOTA_SEMANA, description: 'Una línea (opcional).' },
    }, ['proyectoId', 'estado']),
    construir: (a, d, ctx) => {
      const personaId = yo(d, ctx) ?? falla('Falta saber quién responde', 'no_permitida');
      const vigente = preguntaVigente(d, new Date(ctx.ahora)) ?? falla('La pregunta de esta semana todavía no sale', 'conflicto');
      if (!proyectosDePregunta(d, personaId).some((p) => p.id === a.proyectoId)) falla('Solo respondes por un proyecto en marcha en que participas', 'no_permitida');
      if (a.estado === 'trabada' && !String(a.nota ?? '').trim()) falla('Cuenta en una línea qué la tiene trabada', 'invalida');
      return guardarRespuestaSemana({ semana: vigente.semana, proyectoId: a.proyectoId, personaId, estado: a.estado, nota: a.nota ?? '', en: ctx.ahora });
    },
    resumen: (a, d) => `Responder cómo va "${nombreDe((d.proyectos ?? []).find((p) => p.id === a.proyectoId))}" esta semana`,
  },
  {
    nombre: 'equipo.enviar_reporte',
    grupo: 'equipo',
    titulo: 'Enviar el reporte del día',
    descripcion: 'Quien está en el reporte diario cuenta cómo le fue en cada tarea del día, lo que hizo fuera de la lista y una nota general. Enviarlo de nuevo el mismo día lo reemplaza.',
    publica: false,
    esquema: objeto({
      proyectos: { type: 'array', maxItems: 60, items: ID, description: 'Proyectos en que trabajó hoy.' },
      tareas: {
        type: 'array', maxItems: 80, description: 'Estado de cada tarea de su hoja.',
        items: objeto({ clave: ID, avance: { type: 'string', enum: ['avance', 'terminada', 'trabada', 'nada', 'reprogramada'] }, nota: { type: 'string', maxLength: 1000 }, nuevaFecha: { ...DIA, description: 'Solo con reprogramada: el día al que pasa.' } }, ['clave', 'avance']),
      },
      extras: {
        type: 'array', maxItems: 40, description: 'Otro trabajo del día, por proyecto (o sin proyecto).',
        items: objeto({ proyectoId: { type: ['string', 'null'], maxLength: 120 }, nota: { type: 'string', maxLength: 1500 } }, ['nota']),
      },
      general: { type: 'string', maxLength: 2000, description: 'Nota general (opcional).' },
    }),
    construir: (a, d, ctx) => {
      const personaId = yo(d, ctx) ?? falla('Falta saber quién envía', 'no_permitida');
      const { reporte, error } = armarReporteEnApp(d, personaId, a, new Date(ctx.ahora));
      if (error) falla(error, 'invalida');
      return guardarReporteDia(reporte);
    },
    resumen: () => 'Enviar el reporte del día',
  },
];

// Una línea por operación propuesta, para la vista previa de «aceptar».
function resumenDePedido(pedido, d) {
  const def = CATALOGO[pedido.op];
  try {
    return def?.resumen?.(pedido.args ?? {}, d, {}) ?? def?.titulo ?? pedido.op;
  } catch {
    return def?.titulo ?? pedido.op;
  }
}

export const CATALOGO = Object.freeze(Object.fromEntries(definiciones.map((def) => [def.nombre, Object.freeze({
  publica: true,
  destructiva: false,
  // Módulo opcional al que pertenece (null = núcleo). Las de módulos
  // opcionales no se publican aunque se agreguen aquí.
  modulo: null,
  ...def,
})])));

export const esPublica = (def) => Boolean(def?.publica && !def.destructiva && !def.modulo);
