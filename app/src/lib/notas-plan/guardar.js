// Lo que se guarda al terminar una nota: la nota de cada proyecto tal como se
// escribió, los cambios del plan que se vieron correr al lado (con la frase
// como motivo, dueño, 22 dic: "Basta la frase escrita") y, junto a la nota, qué
// cambió. Devuelve los pedidos para `aplicarLote`; no guarda nada por su cuenta.
import { may, nor } from './palabras.js';
import { macroParaEncargo } from '../encargos-de-nota.js';
import { bloqueoFinalizacionActividad } from '../domain.js';
import { aplicarLote } from '../operaciones/index.js';
import { MAX_CAMBIOS_DE_NOTA } from '../plan-de-nota.js';
import { aIso, diasDeSemana } from './dias.js';
import { textoDeLineas } from './documento.js';
import { lecturasDe } from './nota.js';

export const LARGO_DE_NOTA = 3000;
const CTX = { canal: 'interfaz' };
const enUnaLinea = (t, tope = 200) => {
  const limpio = String(t ?? '').replace(/\s+/g, ' ').replace(/^[-*•]\s+/, '').trim();
  return limpio.length > tope ? `${limpio.slice(0, tope - 1).trimEnd()}…` : limpio;
};

// Las líneas de cada proyecto. Un renglón que solo nombra el proyecto separa y
// no se guarda: la nota ya queda en ese proyecto.
function lineasPorProyecto(documento, nota) {
  const partesDe = documento.lineas.map((linea) => nota.partes.filter((p) => p.i >= linea.i && p.i <= linea.i + linea.l));
  const porProyecto = new Map();
  documento.lineas.forEach((linea, n) => {
    const partes = partesDe[n];
    const pid = partes.at(-1)?.pid ?? nota.partes.at(-1)?.pid;
    if (!pid) return;
    // En el renglón también se habla de otro proyecto: queda escrito en los dos.
    if (partes.some((p) => p.en)) {
      for (const p of partes) if (!p.cab && p.t.trim()) porProyecto.set(p.pid, (porProyecto.get(p.pid) ?? new Set()).add(n));
      return;
    }
    const cab = partes.find((p) => p.cab);
    const resto = cab ? nota.texto.slice(cab.i + cab.t.length, linea.i + linea.l) : '';
    if (!porProyecto.has(pid)) porProyecto.set(pid, new Set());
    if (!cab || resto.trim()) porProyecto.get(pid).add(n);
  });
  return porProyecto;
}

// El tipo con que la nota se ve en los registros de siempre. Quien escribe no
// lo elige: sale de lo que la nota dice.
export function tipoDeNota(lecturas) {
  const hay = (...clases) => lecturas.some((x) => clases.includes(x.op.o));
  if (hay('dec')) return 'decision';
  if (hay('riesgo')) return 'dificultad';
  if (hay('mover', 'fin', 'ini', 'siguen', 'vencidas', 'hecho', 'hechop', 'cierra', 'llego', 'resp', 'cambia', 'sinriesgo', 'pend', 'abierta')) return 'avance';
  return hay('espera', 'enespera', 'quiza', 'sobre', 'sigue') ? 'observacion' : 'avance';
}

// Dónde va un pendiente con fecha: en la macro que se eligió a mano (`op.en`), en
// la actividad que nombra la frase o en la que le corresponde por sus palabras y
// su día (lib/encargos-de-nota.js). La pantalla dice cuál es antes de guardar.
export function macroDePendiente(plan, lecturas, x) {
  const macroDe = (t) => (t?.madre ? plan.t.find((y) => y.id === t.madre) : t);
  const nombrada = macroDe(lecturas.map((y) => y.frase === x.frase && y.op.t && plan.t.find((t) => t.id === y.op.t)).find(Boolean));
  const abiertas = plan.t.filter((t) => t.kind === 'macro' && !t.hecho && !t.conHora);
  const elegida = x.op.en && abiertas.find((t) => t.id === x.op.en);
  if (elegida) return elegida;
  if (nombrada && !nombrada.hecho) return nombrada;
  return macroParaEncargo(x.op.q, abiertas, { dia: x.op.v, quienes: [].concat(x.op.r ?? []).filter(Boolean) });
}

// El motivo es la oración completa ("se atrasa cinco días porque falta la
// autorización"); si no cabe, la parte que dice el cambio.
const conHora = (op) => (op?.hora ? { hora: op.hora } : {});
const porqueDe = (x, tope = 200) => may(enUnaLinea((x?.oracion ?? '').length <= tope ? x?.oracion : x?.frase, tope));

// Los pedidos de un proyecto, con la frase de la que sale cada uno.
function cambiosDelProyecto({ data, taller }, pid, lecturas, indiceNota) {
  const { base } = taller.de(pid);
  const ids = new Map(base.personas.map((p) => [p.n, p.id]));
  const plan = taller.conCambios(base, lecturas.map((x) => ({ op: x.op })));
  const origen = { entradaId: { $creado: indiceNota } };
  const pedidos = [];
  const cambios = [];
  const pide = (op, args, nombre) => {
    const pedido = { op, args, nombre };
    pedidos.push(pedido);
    return pedido;
  };
  const fraseDe = (n) => porqueDe(lecturas[n], 300);
  // Cada cambio, con los pedidos que lo hacen.
  const grupos = [];
  let vistos = 0;
  const anota = (que, t, n, mas = {}) => {
    cambios.push(cambioDe(que, t, n, mas));
    grupos.push({ cambio: cambios.at(-1), pedidos: pedidos.slice(vistos) });
    vistos = pedidos.length;
  };
  const cambioDe = (que, t, n, mas) => ({
    que, ...(t?.kind ? { kind: t.kind, id: t.ref } : t?.tipo === 'insumo' ? { kind: 'insumo', id: t.ref } : t?.tipo === 'micro' ? { kind: 'micro', id: t.ref } : {}),
    ...(t?.n ? { nombre: t.n } : {}), ...mas, ...(lecturas[n].dicho && lecturas[n].op.t === t?.id ? { dicho: lecturas[n].dicho } : {}), frase: fraseDe(n),
  });

  for (const t of plan.t) {
    const movida = [...t.h].reverse().find((h) => h.de);
    if (movida && (t.a !== t.a0 || t.b !== t.b0)) {
      const motivo = porqueDe(lecturas[movida.n]);
      const dura = t.kind === 'micro' && lecturas.findLast((x) => x.op.dura && x.op.t === t.id)?.op.dura;
      // Con un feriado en medio, un paso toma un día más para terminar cuando se dijo.
      const largo = diasDeSemana(t.a, t.b);
      const dias = dura || (largo && largo !== diasDeSemana(t.a0, t.b0) ? Math.min(4, largo) : null);
      const donde = t.kind === 'micro' ? { ...(t.a !== t.a0 || !dura ? { fecha: aIso(t.a) } : {}), ...(dias ? { dias } : {}) } : { ...(t.a !== t.a0 ? { inicio: aIso(t.a) } : {}), ...(t.b !== t.b0 ? { fin: aIso(t.b) } : {}) };
      pide('actividad.mover', { tipo: t.kind, id: t.ref, ...donde, ...(motivo ? { motivo } : {}), origen }, t.n);
      const soloInicio = t.b === t.b0;
      anota(soloInicio ? 'inicio' : 'fecha', t, movida.n, {
        de: aIso(soloInicio ? t.a0 : t.b0), a: aIso(soloInicio ? t.a : t.b), ...(movida.por ? { arrastre: true } : conHora(lecturas[movida.n]?.op)),
      });
    }
    const otra = [...t.h].reverse().find((h) => h.r);
    const cambioDeManos = t.r !== t.r0 || t.rs.length !== t.rs0.length || t.rs.some((n) => !t.rs0.includes(n));
    if (otra && cambioDeManos) {
      const responsableIds = t.rs.map((n) => ids.get(n)).filter(Boolean);
      if (responsableIds.length) {
        pide('actividad.asignar', { tipo: t.kind, id: t.ref, responsableIds, motivo: porqueDe(lecturas[otra.n]), origen }, t.n);
        anota('responsable', t, otra.n, { ...(t.rs0.length ? { de: t.rs0.join(', ') } : {}), a: t.rs.join(', ') });
      }
    }
  }

  lecturas.forEach((x, n) => {
    const { op } = x;
    const t = op.t && plan.t.find((y) => y.id === op.t);
    const antes = op.t && base.t.find((y) => y.id === op.t);
    const suelto = op.id && [...base.e, ...base.p].find((y) => y.id === op.id);
    // Con una fecha de cierre, deja de estar abierta.
    if (op.o === 'fin' && !op.prevista && t && antes.abierta && !t.abierta) pide('espera.cerrar', { tipo: t.kind, id: t.ref }, t.n);
    if (op.o === 'ini' && !op.rango && op.v <= taller.hoy && t && !antes.hecho) {
      if (!antes.empezo) pide('actividad.cambiar_estado', { tipo: t.kind, id: t.ref, estado: 'en_curso' }, t.n);
      // Si ya estaba en curso, la nota no la empezó: al eliminarla sigue igual.
      anota(antes.empezo ? 'nombrada' : 'empezo', t, n);
    } else if (op.o === 'hecho' && t && !antes.hecho) {
      // "Se la envié al cliente": con el envío, lo que se enviaba queda entregado.
      if (/^envio\b/.test(nor(t.n))) {
        for (const e of bloqueoFinalizacionActividad(data, t.kind, t.ref).pendientes) pide('entregable.cambiar_estado', { proyectoId: pid, entregableId: e.id, estado: 'entregado' }, e.nombre);
      }
      pide('actividad.marcar_hecha', { tipo: t.kind, id: t.ref }, t.n);
      // Ya iba en curso: al eliminar la nota vuelve a eso y no a "sin empezar".
      anota('hecha', t, n, antes.empezo ? { de: 'en_curso' } : {});
    } else if (op.o === 'hechop' && suelto) {
      pide('actividad.marcar_hecha', { tipo: 'micro', id: suelto.ref }, suelto.n);
      anota('hecha', suelto, n);
    } else if (op.o === 'cierra') {
      const c = base.notas.find((y) => y.id === op.id);
      if (!c) return;
      if (c.tipo === 'nota') pide('acuerdo.seguimiento', { entradaId: c.ref, estado: 'resuelto' }, c.n);
      else pide('compromiso.cumplir', { entradaId: c.ref, indice: c.indice, nombre: c.titulo }, c.n);
      anota('hecha', { n: c.n }, n);
    } else if (op.o === 'ausencia') {
      pide('persona.registrar_ausencia', { responsableId: ids.get(op.r), desde: aIso(op.a), hasta: aIso(op.v) }, op.r);
      anota('ausencia', { n: op.r }, n, { de: aIso(op.a), a: aIso(op.v) });
    } else if (op.o === 'llego' && suelto) {
      if (suelto.tipo === 'insumo') pide('insumo.recibir', { proyectoId: pid, insumoId: suelto.ref }, suelto.n);
      else pide('espera.cerrar', { tipo: suelto.kind, id: suelto.ref }, suelto.n);
      anota('llego', suelto, n);
    } else if (op.o === 'cambia' && suelto && op.v && op.v !== suelto.v) {
      const dia = aIso(op.v);
      if (suelto.tipo === 'insumo') pide('insumo.reprogramar', { proyectoId: pid, insumoId: suelto.ref, esperadoPara: dia }, suelto.n);
      else if (suelto.tipo === 'micro') pide('actividad.mover', { tipo: 'micro', id: suelto.ref, fecha: dia, motivo: porqueDe(x), origen }, suelto.n);
      else pide('espera.registrar', { tipo: suelto.kind, id: suelto.ref, de: suelto.deQuien, que: enUnaLinea(suelto.n, 160), hasta: dia }, suelto.n);
      anota('fecha', suelto, n, { ...(suelto.v ? { de: aIso(suelto.v) } : {}), a: dia, ...conHora(op) });
    } else if (op.o === 'enespera' && t && !antes.hecho) {
      const que = enUnaLinea(op.q, 160);
      pide('espera.registrar', { tipo: t.kind, id: t.ref, de: enUnaLinea(op.de, 80), que, ...(op.v ? { hasta: aIso(op.v) } : {}) }, t.n);
      anota('en_espera', t, n, { a: que, ...(op.de ? { de: enUnaLinea(op.de, 80) } : {}), ...(ids.has(op.de) ? { delEquipo: true } : {}) });
    } else if (['fin', 'ini'].includes(op.o) && op.hora && t && t.a === t.a0 && t.b === t.b0) {
      // Se dijo la hora de algo que ya tenía ese día.
      const dia = aIso(op.o === 'ini' ? t.a : t.b);
      anota(op.o === 'ini' ? 'inicio' : 'fecha', t, n, { de: dia, a: dia, hora: op.hora });
    } else if (op.o === 'espera') {
      const nuevo = pide('insumo.registrar', { proyectoId: pid, nombre: enUnaLinea(op.q), ...(op.de ? { de: op.de.slice(0, 80) } : {}), ...(op.v ? { esperadoPara: aIso(op.v) } : {}) }, op.q);
      anota('espera', { n: op.q }, n, { nuevo, ...(op.de ? { de: op.de } : {}), ...(op.v ? { a: aIso(op.v), ...conHora(op) } : {}) });
    } else if (op.o === 'pend') {
      const quienes = [].concat(op.r).filter(Boolean);
      const responsableIds = quienes.map((q) => ids.get(q)).filter(Boolean);
      const macro = op.v && macroDePendiente(plan, lecturas, x);
      const nuevo = macro && pide('micro.crear', { macroId: macro.ref, nombre: enUnaLinea(op.q), fecha: aIso(op.v), ...(responsableIds.length ? { responsableIds } : {}), origen }, op.q);
      anota('pendiente', { n: op.q }, n, { nuevo, ...(quienes.length ? { de: quienes.join(', ') } : {}), ...(op.v ? { a: aIso(op.v), ...conHora(op) } : {}) });
    } else if (op.o === 'abierta' && t?.abierta && !antes.hecho) {
      const que = enUnaLinea(op.q, 160);
      pide('actividad.dejar_abierta', { tipo: t.kind, id: t.ref, hastaQue: que }, t.n);
      anota('abierta', t, n, { a: que });
    } else if (op.o === 'ent') {
      // Un entregable por su nombre: su fecha o su visto bueno (R35, 25 dic).
      const e = base.ent.find((y) => y.id === op.id);
      if (!e) return;
      const suyo = { proyectoId: pid, entregableId: e.ref };
      if (op.que === 'fecha') {
        pide('entregable.mover_fecha', { ...suyo, fecha: aIso(op.v), motivo: porqueDe(x) }, e.n);
        anota('fecha', { n: e.n }, n, { ...(e.v ? { de: aIso(e.v) } : {}), a: aIso(op.v) });
      } else {
        pide(op.que === 'visto' ? 'entregable.visto_bueno' : 'entregable.registrar_conformidad', { ...suyo, ...(op.que === 'visto' ? {} : { nota: porqueDe(x) }) }, e.n);
        anota('visto_bueno', { n: e.n }, n, op.que === 'visto' ? {} : { de: 'cliente' });
      }
    } else if (op.o === 'cita') {
      const nuevo = pide('evento.crear', { titulo: enUnaLinea(op.q, 160), fecha: aIso(op.v), tipo: 'reunion', proyectoId: pid, ...(op.hora ? { horaInicio: op.hora, horaFin: op.hasta } : {}) }, op.q);
      anota('cita', { n: op.q }, n, { nuevo, a: aIso(op.v), ...conHora(op) });
    } else if (op.o === 'tema') anota('tema', { n: op.q }, n);
    else if (op.o === 'dec') anota('decision', { n: op.q }, n);
    else if (op.o === 'riesgo' && t) anota('riesgo', t, n);
    else if (op.o === 'sinriesgo' && t) anota('sin_riesgo', t, n);
    else if (op.o === 'quiza' && t) anota('quizas', t, n, t.quiza ? { a: aIso(t.quiza) } : {});
    else if (op.o === 'sobre' && (t || op.igual)) anota(op.igual ? 'sin_cambios' : 'nombrada', t, n);
    // Un pedido sin cambio propio ("deja de estar abierta") va con el de su actividad.
    if (pedidos.length > vistos) {
      grupos.find((g) => g.cambio.id && g.cambio.id === pedidos.at(-1).args.id)?.pedidos.push(...pedidos.slice(vistos));
      vistos = pedidos.length;
    }
  });
  // Un pendiente sin día no cabe en el plan: la nota queda por atender.
  const sinDia = lecturas.filter((x) => x.op.o === 'pend' && !x.op.v);
  if (sinDia.length) {
    const quien = sinDia.map((x) => ids.get([].concat(x.op.r)[0])).find(Boolean) ?? null;
    pide('acuerdo.seguimiento', { entradaId: { $creado: indiceNota }, estado: 'requiere_accion', responsableId: quien }, null);
  }
  return { pedidos, cambios, grupos };
}

// { pedidos, notas: [{ proyectoId, texto, tipo }], fuera: [{ nombre, motivo }], error }
// `fuera`: lo que las reglas del plan no dejan hacer (una actividad con su
// entregable sin entregar no se da por terminada). La nota se guarda igual.
// `reunion`: { id, fecha, titulo } si la nota se escribe en una reunión; el
// título, si trata un tema concreto;
// `reporte`, si es el reporte del día.
export function pedidosDeNota({ data, taller, doc, documento, nota, hoy, reunion = null, reporte = false, tipo: tipoFijo = null, solo = null }) {
  // `solo`: al corregir una nota guardada, todo el texto es de su proyecto.
  const lineas = solo ? new Map([[solo, new Set(documento.lineas.keys())]]) : lineasPorProyecto(documento, nota);
  const notas = [];
  for (const [pid, numeros] of lineas) {
    const texto = textoDeLineas(doc, documento, (n) => numeros.has(n)).trim();
    if (!texto) continue;
    const lecturas = lecturasDe(nota, pid);
    notas.push({ proyectoId: pid, texto, tipo: reunion ? 'reunion' : reporte ? 'reporte' : tipoFijo ?? tipoDeNota(lecturas), lecturas, ...(nota.soloTexto?.length ? { soloTexto: nota.soloTexto } : {}) });
  }
  const vacio = { pedidos: [], notas: [], fuera: [], grupos: [], datos: data };
  if (!notas.length) return { ...vacio, error: 'La nota está vacía.' };
  const larga = notas.find((n) => n.texto.length > LARGO_DE_NOTA);
  if (larga) return { ...vacio, error: 'La nota es muy larga para un solo proyecto: divídela en dos.' };

  const fecha = reunion?.fecha ?? aIso(hoy);
  const enReunion = reunion ? { reunionId: reunion.id, ...(reunion.titulo ? { titulo: reunion.titulo } : {}) } : {};
  const pedidos = notas.map(({ proyectoId, texto, tipo }) => ({ op: 'nota.registrar', args: { proyectoId, texto, tipo, fecha, ...enReunion } }));
  let ensayo = aplicarLote(data, pedidos, CTX);
  if (!ensayo.ok) return { ...vacio, error: ensayo.errores?.join('; ') || 'No se pudo guardar la nota.' };
  const fuera = [];
  const grupos = [];
  notas.forEach((n, i) => {
    const { pedidos: suyos, cambios, grupos: suGrupo } = cambiosDelProyecto({ data, taller }, n.proyectoId, n.lecturas, i);
    // Unas esperan a otras (el paso cabe cuando su macro ya se alargó): se
    // intentan hasta que ninguna más entra. Las que no, quedan dichas.
    let faltan = suyos;
    for (let avanza = true; avanza && faltan.length;) {
      avanza = false;
      const quedan = [];
      for (const p of faltan) {
        const limpio = { op: p.op, args: p.args };
        const prueba = aplicarLote(ensayo.datos, [{ ...limpio, args: conIds(p.args, ensayo.resultados) }], CTX);
        if (!prueba.ok) { quedan.push({ ...p, codigo: prueba.codigo, motivo: prueba.errores?.join('; ') ?? '' }); continue; }
        p.indice = pedidos.length;
        pedidos.push(limpio);
        ensayo = { ...ensayo, datos: prueba.datos };
        avanza = true;
      }
      faltan = quedan;
    }
    // Entregar el producto ya cerró su paso, y la última micro, su macro: lo que
    // la nota pedía terminar quedó terminado.
    const yaHecha = (p) => p.op === 'actividad.marcar_hecha'
      && ensayo.datos[p.args.tipo === 'macro' ? 'macros' : 'micros']?.find((x) => x.id === p.args.id)?.estado === 'hecha';
    faltan = faltan.filter((p) => !yaHecha(p));
    fuera.push(...faltan.map(({ op, args, nombre, motivo, codigo }) => ({ op, id: args.id ?? null, tipo: args.tipo ?? null, nombre, motivo, codigo })));
    const noEntraron = (c) => faltan.some((f) => f.args.id && f.args.id === c.id && f.args.tipo === c.kind
      && ({ hecha: 'actividad.marcar_hecha', fecha: 'actividad.mover', inicio: 'actividad.mover', responsable: 'actividad.asignar', empezo: 'actividad.cambiar_estado' })[c.que] === f.op);
    // Lo que la nota crea queda unido a ella por su id, que todavía no existe.
    const conSuId = ({ nuevo, ...c }) => (nuevo?.indice == null ? c
      : { ...c, kind: { 'micro.crear': 'micro', 'evento.crear': 'evento' }[nuevo.op] ?? 'insumo', id: { $creado: nuevo.indice } });
    const plan = cambios.map((c) => conSuId(noEntraron(c) ? { ...c, que: 'nombrada' } : c)).slice(0, MAX_CAMBIOS_DE_NOTA);
    grupos.push(...suGrupo.map((g) => ({
      cambio: conSuId(noEntraron(g.cambio) ? { ...g.cambio, que: 'nombrada' } : g.cambio),
      pedidos: g.pedidos.filter((p) => p.indice != null).map(({ op, args, indice }) => ({ op, args, indice })),
    })));
    if (plan.length) pedidos.push({ op: 'nota.anotar_plan', args: { entradaId: { $creado: i }, plan } });
  });
  return { pedidos, notas: notas.map(({ lecturas: _l, ...n }) => n), fuera, grupos, datos: ensayo.datos };
}

// Los ids ya creados en el ensayo, en lugar de { $creado: n }.
function conIds(valor, resultados) {
  if (Array.isArray(valor)) return valor.map((v) => conIds(v, resultados));
  if (!valor || typeof valor !== 'object') return valor;
  if (Number.isInteger(valor.$creado)) return resultados[valor.$creado]?.creados?.[0]?.id;
  return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, conIds(v, resultados)]));
}

