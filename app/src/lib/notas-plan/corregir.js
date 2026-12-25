// Corregir una nota ya guardada corrige también lo que cambió en el plan
// (falla B2, 23 dic). La nota se vuelve a leer con el día en que se escribió y
// con el plan como estaba antes de ella; lo que da distinto se compara con lo
// que la nota cambió entonces. Nada de esto guarda: devuelve los pedidos.
import { aplicarLote } from '../operaciones/index.js';
import { aIso, corta, deIso } from './dias.js';
import { nor } from './palabras.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const CTX = { canal: 'interfaz' };
const COLECCION = { macro: 'macros', micro: 'micros' };
// Lo que se dijo y no cambia el plan.
const SOLO_DICHO = new Set(['nombrada', 'riesgo', 'sin_riesgo', 'quizas', 'decision', 'sin_cambios', 'tema']);
const CAMPOS_DEL_PLAN = new Set(['inicio', 'fin', 'fecha', 'dias', 'responsableIds']);
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const plano = (t) => nor(String(t ?? '').replace(/[*_~`]/g, '')).replace(/\s+/g, ' ').trim();
export const siguesDicha = (texto) => { const todo = plano(texto); return (frase) => { const f = plano(frase); return Boolean(f) && todo.includes(f.replace(/…$/, '')); }; };

// { datos, movidas }: el plan sin lo que hizo la nota. `movidas`: actividades
// que otra nota o alguien cambió después; esas quedan como están. Vale también
// para lo que la nota creó: si ya se terminó, se editó o llegó, no se borra.
export function datosAntesDeNota(data, nota) {
  const movidas = new Set();
  const suyos = lista(nota.plan);
  const de = (que, id) => suyos.some((c) => c.id === id && c.que === que);
  const creadas = new Set(suyos.filter((c) => ['pendiente', 'espera', 'cita'].includes(c.que)).map((c) => c.id).filter(Boolean));
  const volver = (kind) => (item) => {
    if (creadas.has(item.id)) {
      const terminada = item.estado === 'hecha' && !de('hecha', item.id);
      if (terminada || lista(item.historial).some((paso) => paso.origen?.entradaId !== nota.id)) movidas.add(`${kind}:${item.id}`);
      return [];
    }
    let x = item;
    for (const paso of [...lista(item.historial)].reverse()) {
      if (paso.origen?.entradaId !== nota.id) continue;
      for (const c of paso.cambios) {
        if (!CAMPOS_DEL_PLAN.has(c.campo)) continue;
        if (!igual(x[c.campo], c.a)) { movidas.add(`${kind}:${item.id}`); continue; }
        x = { ...x, [c.campo]: c.de, ...(c.campo === 'responsableIds' ? { responsableId: c.de?.[0] ?? null } : {}) };
      }
    }
    if (x.estado === 'hecha' && de('hecha', x.id)) x = { ...x, estado: suyos.find((c) => c.id === x.id && c.que === 'hecha').de === 'en_curso' ? 'en_curso' : 'pendiente', realizacion: null };
    if (x.estado === 'en_curso' && de('empezo', x.id)) x = { ...x, estado: 'pendiente' };
    if (x.espera && (de('en_espera', x.id) || de('abierta', x.id))) x = { ...x, espera: null };
    return [x];
  };
  const datos = {
    ...data,
    bitacora: lista(data.bitacora).filter((n) => n.id !== nota.id),
    macros: lista(data.macros).flatMap(volver('macro')),
    micros: lista(data.micros).flatMap(volver('micro')),
    eventos: lista(data.eventos).filter((e) => !creadas.has(e.id)),
    proyectos: lista(data.proyectos).map((p) => (p.id !== nota.proyectoId ? p : {
      ...p,
      insumos: lista(p.insumos).flatMap((i) => {
        if (creadas.has(i.id)) {
          const espera = suyos.find((c) => c.que === 'espera' && c.id === i.id);
          if (i.estado !== 'pendiente' || (espera?.a && i.esperadoPara !== espera.a)) movidas.add(`insumo:${i.id}`);
          return [];
        }
        const fecha = suyos.find((c) => c.que === 'fecha' && c.id === i.id);
        if (!fecha?.de) return [i];
        if (i.esperadoPara !== fecha.a) { movidas.add(`insumo:${i.id}`); return [i]; }
        return [{ ...i, esperadoPara: fecha.de }];
      }),
    })),
  };
  return { datos, movidas };
}

// Lo que ya decía la nota no se vuelve a preguntar: cuenta como se contestó
// entonces. Con `todo` se lee entera ("Revisar lo acordado").
export function lecturasAlCorregir(nota, { taller, todo = false }) {
  if (todo) return (lectura) => lectura;
  const dicha = siguesDicha(nota.texto);
  const conPlan = lista(nota.plan).length > 0;
  return (lectura) => (!lectura ? lectura : {
    ...lectura,
    lecturas: lectura.lecturas.flatMap((x) => {
      if (!dicha(x.frase)) return [x];
      if (x.op.o !== 'duda') return conPlan || x.op.o === 'sobre' ? [x] : [];
      const base = taller.de(x.pid)?.base;
      // Otra frase pudo cambiar la misma actividad.
      const deEsta = siguesDicha(x.frase);
      const refDe = (id) => base?.t.find((t) => t.id === id)?.ref;
      const fue = lista(x.opciones).find((o) => o.o !== 'cierra' && lista(nota.plan).some((c) => !SOLO_DICHO.has(c.que) && c.id === refDe(o.t) && deEsta(c.frase) && (!Number.isFinite(o.v) || o.o === 'mover' || c.a === aIso(o.v))));
      return fue ? [{ ...x, op: fue }] : [];
    }),
  });
}

const claseDe = (que) => (que === 'inicio' ? 'fecha' : que);
const claveDe = (c) => `${claseDe(c.que)}:${typeof c.id === 'string' ? c.id : plano(c.nombre)}`;
const fechaDicha = (t) => (/^\d{4}-\d{2}-\d{2}$/.test(t ?? '') ? corta(deIso(t)) : t || 'Sin fecha');

const actual = (data, c, pid) => (c.kind === 'insumo'
  ? lista(data.proyectos).find((p) => p.id === pid)?.insumos?.find((i) => i.id === c.id)
  : lista(data[c.kind === 'evento' ? 'eventos' : COLECCION[c.kind]]).find((x) => x.id === c.id));
const fechasDe = (kind, x) => (kind === 'macro' ? { inicio: x.inicio, fin: x.fin } : { fecha: x.fecha, dias: x.dias });

// Lo que deja el plan como si la frase no se hubiera escrito.
function pedidosDeVuelta(c, { data, antes, pid, motivo = 'Se corrigió la nota' }) {
  const ahora = actual(data, c, pid);
  if (!ahora) return [];
  const previo = actual(antes, c, pid);
  if (c.que === 'pendiente') return c.kind === 'micro' ? [{ op: 'actividad.eliminar', args: { tipo: 'micro', id: c.id } }] : [];
  if (c.que === 'espera') return c.kind === 'insumo' ? [{ op: 'insumo.eliminar', args: { proyectoId: pid, insumoId: c.id } }] : [];
  if (c.que === 'cita') return [{ op: 'evento.eliminar', args: { id: c.id } }];
  if (claseDe(c.que) === 'fecha' && previo) {
    return c.kind === 'insumo' ? [{ op: 'insumo.reprogramar', args: { proyectoId: pid, insumoId: c.id, esperadoPara: previo.esperadoPara } }]
      : [{ op: 'actividad.mover', args: { tipo: c.kind, id: c.id, ...fechasDe(c.kind, previo), motivo } }];
  }
  if (c.que === 'responsable' && previo?.responsableIds?.length) return [{ op: 'actividad.asignar', args: { tipo: c.kind, id: c.id, responsableIds: previo.responsableIds } }];
  if (c.que === 'hecha' && ahora.estado === 'hecha') {
    return [
      { op: 'actividad.reabrir', args: { tipo: c.kind, id: c.id } },
      ...(c.de === 'en_curso' ? [{ op: 'actividad.cambiar_estado', args: { tipo: c.kind, id: c.id, estado: 'en_curso' } }] : []),
    ];
  }
  if (c.que === 'empezo' && ahora.estado === 'en_curso') return [{ op: 'actividad.cambiar_estado', args: { tipo: c.kind, id: c.id, estado: 'pendiente' } }];
  if (['en_espera', 'abierta'].includes(c.que) && ahora.espera && !ahora.espera.llegoEn) return [{ op: 'espera.cerrar', args: { tipo: c.kind, id: c.id } }];
  return [];
}
// Un pendiente o una espera que la nota creó: su fecha y quién.
function sobreLoCreado(c, args, { data, pid }) {
  const x = actual(data, c, pid);
  if (c.kind === 'evento') return args.fecha && (args.fecha !== x.fecha || (args.horaInicio ?? '') !== (x.horaInicio ?? '')) ? [{ op: 'evento.reprogramar', args: { id: c.id, fecha: args.fecha, ...(args.horaInicio ? { horaInicio: args.horaInicio, horaFin: args.horaFin } : {}) } }] : [];
  if (c.kind === 'insumo') return args.esperadoPara && args.esperadoPara !== x.esperadoPara ? [{ op: 'insumo.reprogramar', args: { proyectoId: pid, insumoId: c.id, esperadoPara: args.esperadoPara } }] : [];
  return [
    ...(args.fecha && args.fecha !== x.fecha ? [{ op: 'actividad.mover', args: { tipo: 'micro', id: c.id, fecha: args.fecha, origen: {} } }] : []),
    ...(args.responsableIds && !igual(args.responsableIds, x.responsableIds) ? [{ op: 'actividad.asignar', args: { tipo: 'micro', id: c.id, responsableIds: args.responsableIds, origen: {} } }] : []),
  ];
}
const VUELTA = {
  hecha: ['Volver a abrirla', 'Dejarla terminada'], empezo: ['Dejarla sin empezar', 'Dejarla en curso'], pendiente: ['Quitarlo del plan', 'Dejarlo en el plan'],
  espera: ['Dejar de esperarlo', 'Seguir esperándolo'], cita: ['Quitarla del calendario', 'Dejarla en el calendario'],
  en_espera: ['Cerrar la espera', 'Dejarla en espera'], abierta: ['Cerrar la espera', 'Dejarla abierta'],
};
const QUE_ES = { hecha: 'Terminada', empezo: 'En curso', pendiente: 'Pendiente nuevo', espera: 'En espera de otros', llego: 'Recibido', en_espera: 'En espera', cita: 'Reunión agendada', visto_bueno: 'Visto bueno', abierta: 'Sin fecha de cierre', ausencia: 'Horarios' };

// `leida`: lo que da `pedidosDeNota` con el plan de antes y `solo: proyectoId`.
// Devuelve { filas, pedidosCon(elecciones) }. Cada fila es una decisión:
//   { clave, nombre, que, si, no, elegida, mas, cambioDespues }
// `si` y `no` son los dos botones; `elegida` es null cuando hay que contestar.
export function cambiosAlCorregir({ data, antes, nota, texto, leida, movidas = new Set(), todo = false }) {
  const pid = nota.proyectoId;
  const viejos = lista(nota.plan);
  const decia = siguesDicha(nota.texto);
  const dice = siguesDicha(texto);
  const usados = new Set();
  const fijos = []; // Lo que queda anotado sin preguntar.
  const filas = [];
  const arrastres = [];
  let porAtender = false;
  for (const { cambio, pedidos: suyos } of leida.grupos) {
    let [c, pedidos] = [cambio, suyos];
    if (SOLO_DICHO.has(c.que)) { fijos.push({ c }); continue; }
    // Un encargo sin día al que después se le puso uno sigue en el plan.
    const conDiaLuego = c.que === 'pendiente' && !c.a && viejos.find((x) => !usados.has(x) && x.que === 'pendiente' && x.id && x.a && plano(x.nombre) === plano(c.nombre));
    if (conDiaLuego) { usados.add(conDiaLuego); fijos.push({ c: conDiaLuego }); continue; }
    // Lo que la nota ya había creado se cambia; no se crea otra vez.
    const creado = typeof c.id === 'object' && viejos.find((x) => !usados.has(x) && x.id && x.que === c.que && plano(x.nombre) === plano(c.nombre) && actual(data, x, pid));
    if (creado) { pedidos = sobreLoCreado(creado, pedidos[0]?.args ?? {}, { data, pid }); c = { ...c, kind: creado.kind, id: creado.id }; }
    const v = creado || viejos.find((x) => !usados.has(x) && claveDe(x) === claveDe(c));
    if (v) usados.add(v);
    const dondeQueda = c.que === 'responsable' || creado || !pedidos.length ? null : actual(leida.datos, c, pid);
    const listo = v && v.a === c.a && (c.que !== 'pendiente' || v.de === c.de);
    if (listo) { fijos.push({ c: { ...v, ...(c.frase ? { frase: c.frase } : {}), ...(c.hora ? { hora: c.hora } : {}) } }); continue; }
    if (!v && !todo && decia(c.frase)) continue;
    // Un pendiente sin día no cabe en el plan: la nota queda por atender.
    if (!pedidos.length && !v) { fijos.push({ c }); if (c.que === 'pendiente') porAtender = true; continue; }
    const despues = typeof c.id === 'string' && movidas.has(`${c.kind}:${c.id}`);
    const fechado = claseDe(c.que) === 'fecha' || Boolean(creado && v.a !== c.a);
    const aplica = pedidos.map((p) => (p.op === 'actividad.mover' && dondeQueda
      ? { ...p, args: { ...p.args, ...fechasDe(c.kind, dondeQueda) } } : p));
    const hoyEs = v?.a ?? c.de;
    const fila = {
      clave: `cambia:${claveDe(c)}`, nombre: c.nombre, tipo: 'cambia', pedidos: aplica, c, v,
      que: fechado ? (c.que === 'inicio' ? 'Inicio' : 'Fecha') : c.que === 'responsable' ? 'Responsable' : QUE_ES[c.que] ?? '',
      si: fechado || c.que === 'responsable' ? fechaDicha(c.a) : 'Agregar al plan',
      no: fechado || c.que === 'responsable' ? `Dejar ${hoyEs ? fechaDicha(hoyEs) : 'como está'}` : 'Solo en la nota',
      elegida: true, mas: [], ...(despues ? { cambioDespues: ultimoCambio(data, c, nota) } : {}),
    };
    if (c.arrastre) arrastres.push(fila); else filas.push(fila);
  }
  for (const v of viejos) {
    if (usados.has(v) || SOLO_DICHO.has(v.que)) continue;
    if (dice(v.frase)) { fijos.push({ c: v }); continue; }
    const despues = movidas.has(`${v.kind}:${v.id}`);
    const pedidos = despues ? [] : pedidosDeVuelta(v, { data, antes, pid });
    if (!pedidos.length && !despues) continue;
    const previo = actual(antes, v, pid);
    const fechado = claseDe(v.que) === 'fecha';
    const [si, no] = VUELTA[v.que] ?? (fechado ? [`Volver al ${fechaDicha(v.de)}`, `Dejar ${fechaDicha(v.a)}`] : [`Volver a ${v.de || 'como estaba'}`, `Dejar ${v.a}`]);
    const fila = {
      clave: `quita:${claveDe(v)}`, nombre: v.nombre ?? previo?.nombre, tipo: 'quita', pedidos, v, que: 'Ya no está en la nota', si, no, elegida: null, mas: [],
      ...(despues ? { cambioDespues: ultimoCambio(data, v, nota) } : {}),
    };
    if (v.arrastre) arrastres.push(fila); else filas.push(fila);
  }
  // Lo que se corrió con otra se decide con ella.
  for (const f of arrastres) {
    const madre = filas.find((x) => x.tipo === f.tipo && Boolean(x.cambioDespues) === Boolean(f.cambioDespues) && /^Fecha|^Inicio|^Ya no/.test(x.que)) ?? filas.find((x) => x.v && claseDe(x.v.que) === 'fecha');
    if (madre) madre.mas.push(f); else filas.push(f);
  }

  const pedidosCon = (elecciones = {}) => {
    const plan = fijos.map((x) => x.c);
    const pedidos = texto === nota.texto && !viejos.length ? [] : [{ op: 'nota.corregir', args: { entradaId: nota.id, texto } }];
    let faltan = [];
    const anotar = [];
    for (const madre of filas) {
      const quiere = elecciones[madre.clave] ?? madre.elegida;
      for (const f of [madre, ...madre.mas]) {
        const si = quiere && !f.cambioDespues;
        if (si) faltan.push(...f.pedidos.map((p) => ({ p, f })));
        if (f.tipo === 'cambia') {
          if (si) anotar.push(f);
          else if (f.v) plan.push(f.v);
          else plan.push({ ...f.c, que: 'nombrada', ...(typeof f.c.id === 'string' ? {} : { id: undefined }) });
        } else if (!si) plan.push(f.v);
      }
    }
    // El paso cabe cuando su macro ya se alargó: se intenta hasta que no entre más.
    const lugar = new Map();
    let datos = data;
    let prueba = aplicarLote(datos, pedidos, CTX);
    if (!prueba.ok) return { error: prueba.errores?.join('; ') || 'No se pudo guardar la nota.' };
    datos = prueba.datos;
    for (let avanza = true; avanza && faltan.length;) {
      avanza = false;
      const quedan = [];
      for (const x of faltan) {
        const limpio = { op: x.p.op, args: { ...x.p.args, ...(x.p.args.origen ? { origen: { entradaId: nota.id } } : {}) } };
        prueba = aplicarLote(datos, [limpio], CTX);
        if (!prueba.ok) { if (prueba.codigo !== 'sin_efecto') quedan.push({ ...x, motivo: prueba.errores?.join('; ') ?? '' }); continue; }
        if (x.p.indice != null && x.f.c?.id?.$creado === x.p.indice) lugar.set(x.f, pedidos.length);
        pedidos.push(limpio);
        datos = prueba.datos;
        avanza = true;
      }
      faltan = quedan;
    }
    for (const f of anotar) {
      if (typeof f.c.id !== 'object') plan.push({ ...f.c, ...(f.v?.de ? { de: f.v.de } : {}) });
      else plan.push({ ...f.c, id: lugar.has(f) ? { $creado: lugar.get(f) } : undefined });
    }
    // Si ya estaba por atender no hay nada que cambiar, y pedirlo haría fallar todo.
    if (porAtender && nota.seguimientoEstado !== 'requiere_accion') pedidos.push({ op: 'acuerdo.seguimiento', args: { entradaId: nota.id, estado: 'requiere_accion' } });
    if (plan.length) pedidos.push({ op: 'nota.anotar_plan', args: { entradaId: nota.id, plan: plan.map((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined))) } });
    return { pedidos, fuera: faltan.map((x) => ({ nombre: x.f.nombre, motivo: x.motivo })) };
  };
  return { filas, pedidosCon };
}

// Al eliminar una nota: { cambios, conCada, quedan, deshacer }. `cambios`: lo que
// ella hizo en el plan; `conCada`: lo que se corrió con eso; `quedan`: lo que ya
// no vuelve atrás porque cambió después. `deshacer(datos)` lo devuelve como estaba.
export function planAlEliminar(data, nota) {
  const pid = nota.proyectoId;
  const { datos: antes, movidas } = datosAntesDeNota(data, nota);
  const suyos = lista(nota.plan).filter((c) => !SOLO_DICHO.has(c.que));
  const vuelven = [];
  const quedan = [];
  for (const c of suyos) {
    const pedidos = c.id && !movidas.has(`${c.kind}:${c.id}`) ? pedidosDeVuelta(c, { data, antes, pid, motivo: 'Se eliminó la nota' }) : [];
    if (pedidos.length) vuelven.push(...pedidos); else quedan.push(c);
  }
  return {
    cambios: suyos.filter((c) => !c.arrastre),
    conCada: suyos.filter((c) => c.arrastre).length,
    quedan,
    sePuede: vuelven.length > 0,
    // Una macro se acorta cuando sus pasos ya volvieron: se intenta hasta que no
    // entre más.
    deshacer: (d) => {
      let datos = d;
      let faltan = vuelven;
      for (let avanza = true; avanza && faltan.length;) {
        avanza = false;
        faltan = faltan.filter((p) => {
          const r = aplicarLote(datos, [p], CTX);
          if (!r.ok) return r.codigo !== 'sin_efecto';
          datos = r.datos;
          avanza = true;
          return false;
        });
      }
      return datos;
    },
  };
}

// Qué la movió después: { cuando, motivo }.
function ultimoCambio(data, c, nota) {
  const paso = [...lista(actual(data, c, nota.proyectoId)?.historial)].reverse().find((h) => h.origen?.entradaId !== nota.id);
  return { cuando: paso?.cuando ?? null, motivo: paso?.motivo ?? '' };
}
