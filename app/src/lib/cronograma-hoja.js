// El cronograma de un proyecto en hojas A4 horizontales, para el equipo o para el
// cliente. Devuelve el dibujo (lib/pdf-simple.js): el mismo se ve en la vista
// previa y sale en el PDF.
//
// La del cliente lleva fases, actividades del cronograma oficial, entregas y las
// fechas pactadas. No lleva micros, responsables ni atrasos.
import {
  addDays, diffDays, entregableCerrado, entregableNoAplica, entregablePorDefinir, fmtCorto, hoyISO,
  macrosDe, microsDe, rangoMicro, responsablesDeActividad, responsablesDeEntregable,
} from './domain.js';
import { esOficial, tieneCronogramaOficial } from './cronograma-oficial.js';
import { estaVencida } from './estado-actividad.js';
import { actividadCoincideCronograma } from './gantt-model.js';
import { entregableVencido } from './revision.js';
import { anchoDeTexto, enRenglones, textoDePdf } from './pdf-simple.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const esFecha = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v ?? '');
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const A4 = { ancho: 842, alto: 595 };
const MARGEN = 32;
const DERECHA = A4.ancho - MARGEN;
const PIE = A4.alto - MARGEN;
const COLOR = {
  tinta: '#162320', suave: '#5A6B67', linea: '#DCE7E5', banda: '#F1F6F5', fase: '#134E4A',
  barra: '#BFD0CD', borde: '#8FA9A4', hecha: '#5F857E', atraso: '#991B1B', entrega: '#8A5000',
};

const legible = (iso, conAno) => `${fmtCorto(iso)}${conAno ? ` ${iso.slice(0, 4)}` : ''}`;
const nombres = (data, ids) => ids.map((id) => lista(data?.responsables).find((r) => r.id === id)?.nombre).filter(Boolean).join(', ');

export const nombreDeArchivo = (proyectos, para, hoy = hoyISO()) => {
  const de = proyectos.length === 1 ? proyectos[0].nombre : 'proyectos';
  const limpio = textoDePdf(de).normalize('NFD').replace(/[^\w ]+/g, '').trim().replace(/ +/g, '-').toLowerCase().slice(0, 60) || 'proyecto';
  return `cronograma-${limpio}${para === 'cliente' ? '-cliente' : ''}-${hoy}.pdf`;
};

// Lo que lleva la hoja, en orden: { tipo: 'fase' | 'actividad' | 'micro' | 'entrega', nombre, inicio, fin, … }.
export function filasDeHoja(data, proyecto, { para = 'equipo', hoy = hoyISO(), incluirHechas = true, responsableId = 'todos', soloFueraDeFecha = false } = {}) {
  const cliente = para === 'cliente';
  const conOficial = cliente && tieneCronogramaOficial(data, proyecto.id);
  const oficial = (item, kind) => !conOficial || esOficial(item, { proyecto, kind });
  const pasa = (item, fin) => cliente || ((incluirHechas || item.estado !== 'hecha')
    && actividadCoincideCronograma({ ...item, finReal: fin }, { responsableId, soloFueraDeFecha, hoy }));
  const estado = (item, fin) => (cliente ? null : item.estado === 'hecha' ? 'terminada' : estaVencida(item, fin, hoy) ? 'atrasada' : null);

  const entregas = lista(proyecto.entregables).filter((e) => !entregableNoAplica(e) && !entregablePorDefinir(e)
    && (cliente ? e.clase === 'cliente' : pasaEntrega(e)));
  function pasaEntrega(e) {
    const cerrado = entregableCerrado(e);
    return (incluirHechas || !cerrado) && (responsableId === 'todos' || responsablesDeEntregable(e).includes(responsableId))
      && (!soloFueraDeFecha || entregableVencido(e, hoy));
  }
  const filaDeEntrega = (e) => {
    const fecha = cliente && esFecha(e.fechaComprometida) ? e.fechaComprometida : e.fecha;
    const cerrado = entregableCerrado(e);
    return {
      tipo: 'entrega', nombre: e.nombre, inicio: fecha, fin: fecha,
      estado: cliente ? null : cerrado ? 'entregada' : entregableVencido(e, hoy) ? 'atrasada' : null,
      responsable: cliente ? '' : nombres(data, responsablesDeEntregable(e)),
    };
  };
  // Lo que ya no aplica no es parte del cronograma que se entrega.
  const micros = microsDe(data, proyecto.id).filter((m) => !m.noAplica);
  const macros = macrosDe(data, proyecto.id).filter((m) => !m.noAplica && esFecha(m.inicio) && esFecha(m.fin))
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin));
  const puestas = new Set();
  const conFecha = (filas) => filas.filter((f) => esFecha(f.inicio)).sort((a, b) => a.inicio.localeCompare(b.inicio));

  const filasDeMicros = (suyas) => suyas.map((m) => ({ m, ...rangoMicro(m) })).filter(({ m, fin }) => pasa(m, fin))
    .map(({ m, inicio, fin }) => ({ tipo: 'micro', nombre: m.nombre, inicio, fin, estado: estado(m, fin), responsable: nombres(data, responsablesDeActividad(m)) }));

  const deMacro = (macro) => {
    const propias = micros.filter((m) => m.macroId === macro.id && esFecha(m.fecha));
    const susEntregas = entregas.filter((e) => e.macroId === macro.id || propias.some((m) => m.id === e.microId));
    for (const e of susEntregas) puestas.add(e.id);
    const filasMicro = cliente ? [] : filasDeMicros(propias);
    const filasEntrega = susEntregas.map(filaDeEntrega);
    // La micro de un día que se llama igual que su entrega no se repite.
    const repetida = (f) => filasEntrega.some((x) => x.nombre === f.nombre && x.inicio === f.inicio && x.fin === f.fin);
    const debajo = conFecha([...filasMicro.filter((f) => !repetida(f)), ...filasEntrega]);
    // Una macro sin coincidencia propia se queda si algo suyo sí coincide.
    if (!(oficial(macro, 'macro') && (pasa(macro, macro.fin) || debajo.length))) return debajo;
    return [{
      tipo: 'actividad', nombre: macro.nombre, inicio: macro.inicio, fin: macro.fin, estado: estado(macro, macro.fin),
      responsable: cliente ? '' : nombres(data, responsablesDeActividad(macro)),
    }, ...debajo];
  };

  const fases = lista(proyecto.etapas);
  const filas = [];
  for (const fase of fases) {
    const suyas = macros.filter((m) => m.etapaId === fase.id).flatMap(deMacro);
    if (suyas.length) filas.push({ tipo: 'fase', nombre: fase.nombre }, ...suyas);
    else if (cliente && esFecha(fase.inicio) && esFecha(fase.fin)) filas.push({ tipo: 'fase', nombre: fase.nombre, inicio: fase.inicio, fin: fase.fin });
  }
  const sinFase = macros.filter((m) => !fases.some((f) => f.id === m.etapaId)).flatMap(deMacro);
  // Micros que se quedaron sin macro.
  if (!cliente) sinFase.push(...conFecha(filasDeMicros(micros.filter((m) => esFecha(m.fecha) && !macros.some((x) => x.id === m.macroId)))));
  const sueltas = conFecha(entregas.filter((e) => !puestas.has(e.id)).map(filaDeEntrega));
  if (sinFase.length) filas.push(...(filas.length ? [{ tipo: 'fase', nombre: 'Otras actividades' }] : []), ...sinFase);
  if (sueltas.length) filas.push({ tipo: 'fase', nombre: 'Entregas' }, ...sueltas);
  return filas;
}

const lunesDe = (iso) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

function escala(filas, x0) {
  const fechas = filas.flatMap((f) => [f.inicio, f.fin]).filter(esFecha).sort();
  const desde = lunesDe(fechas[0]);
  // Hasta el domingo de la última semana: el último día no queda en el borde.
  const hasta = addDays(lunesDe(fechas.at(-1)), 6);
  const dias = diffDays(desde, hasta) + 1;
  const porDia = (DERECHA - x0) / dias;
  const x = (iso) => x0 + diffDays(desde, iso) * porDia;
  const saltoSemanas = [1, 2, 4].find((n) => n * 7 * porDia >= 20) ?? null;
  const semanas = [];
  if (saltoSemanas) for (let d = desde, i = 0; d <= hasta; d = addDays(d, 7), i += 1) if (i % saltoSemanas === 0) semanas.push(d);
  const meses = [desde];
  for (let d = `${desde.slice(0, 7)}-01`; ;) {
    const [a, m] = d.split('-').map(Number);
    d = m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`;
    if (d > hasta) break;
    meses.push(d);
  }
  return { x, porDia, semanas, meses, variosAnos: desde.slice(0, 4) !== hasta.slice(0, 4) };
}

const TAMANO = { fase: 9, actividad: 9, micro: 8.5, entrega: 8.5 };
const SANGRIA = { fase: 4, actividad: 12, micro: 24, entrega: 24 };

export function hojasDeCronograma(data, proyecto, opciones = {}) {
  const { para = 'equipo', hoy = hoyISO() } = opciones;
  const filas = filasDeHoja(data, proyecto, opciones);
  if (!filas.some((f) => esFecha(f.inicio))) return [];
  const conResponsable = filas.some((f) => f.responsable);
  const xResponsable = MARGEN + 228;
  const x0 = conResponsable ? xResponsable + 92 : MARGEN + 250;
  const anchoNombre = (conResponsable ? xResponsable : x0) - MARGEN - 10;
  const { x, porDia, semanas, meses, variosAnos } = escala(filas, x0);

  const medidas = filas.map((f) => {
    const nombre = enRenglones(f.nombre, anchoNombre - SANGRIA[f.tipo], TAMANO[f.tipo], f.tipo === 'fase');
    const responsable = conResponsable ? enRenglones(f.responsable, 84, 8) : [];
    return { ...f, renglones: nombre.length ? nombre : ['Sin nombre'], quienes: responsable, alto: Math.max(nombre.length, responsable.length, 1) * 11 + 7 };
  });

  const hojas = [];
  let e; let y; let arriba;
  const abrir = () => {
    e = [];
    const titulo = enRenglones(proyecto.nombre, DERECHA - MARGEN - 90, 16, true);
    y = MARGEN + 14;
    titulo.forEach((texto, i) => { if (i) y += 19; e.push({ tipo: 'texto', x: MARGEN, y, texto, tamano: 16, negrita: true, color: COLOR.tinta }); });
    e.push({ tipo: 'texto', x: DERECHA, y: MARGEN + 14, texto: legible(hoy, true), tamano: 9, color: COLOR.suave, alinea: 'fin' });
    y += 15;
    e.push({ tipo: 'texto', x: MARGEN, y, texto: 'Cronograma', tamano: 10, color: COLOR.suave });
    y += 14;
    arriba = y;
    e.push({ tipo: 'linea', x1: MARGEN, y1: y, x2: DERECHA, y2: y, color: COLOR.linea });
    let libre = 0;
    meses.forEach((d, i) => {
      const nombre = `${MESES[Number(d.slice(5, 7)) - 1]}${variosAnos && (i === 0 || d.slice(5, 7) === '01') ? ` ${d.slice(0, 4)}` : ''}`;
      const corto = nombre.replace(/^([A-Z][a-z]{2})[a-z]*/, '$1');
      const fin = meses[i + 1] ? x(meses[i + 1]) : DERECHA;
      const desde = Math.max(x(d), libre);
      const texto = [nombre, corto].find((t) => desde + anchoDeTexto(t, 9, true) + 4 <= fin);
      if (!texto) return;
      e.push({ tipo: 'texto', x: desde + 1, y: y + 13, texto, tamano: 9, negrita: true, color: COLOR.tinta });
      libre = desde + anchoDeTexto(texto, 9, true) + 4;
    });
    for (const d of semanas) e.push({ tipo: 'texto', x: x(d) + 1, y: y + 25, texto: String(Number(d.slice(8))), tamano: 8, color: COLOR.suave });
    if (conResponsable) e.push({ tipo: 'texto', x: xResponsable, y: y + 25, texto: 'Responsable', tamano: 8, color: COLOR.suave });
    y += semanas.length || conResponsable ? 31 : 19;
    e.push({ tipo: 'linea', x1: MARGEN, y1: y, x2: DERECHA, y2: y, color: COLOR.linea });
    hojas.push({ ...A4, elementos: e, desde: y });
  };
  const cerrar = () => {
    // Las guías van debajo de las barras y los textos.
    const guias = (semanas.length ? semanas : meses.slice(1)).map((d) => ({ tipo: 'linea', x1: x(d), y1: arriba, x2: x(d), y2: y, color: COLOR.linea }));
    const bandas = e.filter((it) => it.banda);
    hojas.at(-1).elementos = [...bandas, ...guias, ...e.filter((it) => !it.banda)];
  };

  abrir();
  medidas.forEach((f, i) => {
    // Una fase no se queda sola al final de la hoja.
    const necesita = f.alto + (f.tipo === 'fase' ? medidas[i + 1]?.alto ?? 0 : 0);
    if (y + necesita > PIE - 14 && y > hojas.at(-1).desde) { cerrar(); abrir(); }
    const esFase = f.tipo === 'fase';
    if (esFase) e.push({ tipo: 'rect', banda: true, x: MARGEN, y, ancho: DERECHA - MARGEN, alto: f.alto, relleno: COLOR.banda });
    f.renglones.forEach((texto, n) => e.push({
      tipo: 'texto', x: MARGEN + SANGRIA[f.tipo], y: y + 12 + n * 11, texto, tamano: TAMANO[f.tipo], negrita: esFase,
      color: esFase ? COLOR.fase : f.tipo === 'actividad' ? COLOR.tinta : COLOR.suave,
    }));
    f.quienes.forEach((texto, n) => e.push({ tipo: 'texto', x: xResponsable, y: y + 12 + n * 11, texto, tamano: 8, color: COLOR.suave }));
    if (esFecha(f.inicio)) dibujar(f);
    y += f.alto;
    e.push({ tipo: 'linea', x1: MARGEN, y1: y, x2: DERECHA, y2: y, color: COLOR.linea });
  });
  cerrar();

  function dibujar(f) {
    const centro = y + 9;
    const atrasada = f.estado === 'atrasada';
    let izquierda; let derecha;
    if (f.tipo === 'entrega') {
      const medio = x(f.inicio) + porDia / 2;
      e.push({ tipo: 'rombo', x: medio, y: centro, lado: 9, relleno: atrasada ? COLOR.atraso : COLOR.entrega });
      izquierda = medio - 5; derecha = medio + 5;
    } else {
      izquierda = x(f.inicio);
      derecha = Math.max(x(f.fin) + porDia, izquierda + 2);
      const alto = f.tipo === 'micro' ? 6 : 9;
      e.push({ tipo: 'rect', x: izquierda, y: centro - alto / 2, ancho: derecha - izquierda, alto, relleno: f.estado === 'terminada' ? COLOR.hecha : COLOR.barra, borde: f.estado === 'terminada' ? COLOR.hecha : COLOR.borde });
    }
    const fechas = f.inicio === f.fin ? fmtCorto(f.inicio) : `${fmtCorto(f.inicio)} a ${fmtCorto(f.fin)}`;
    const texto = f.estado ? `${fechas}, ${f.estado}` : fechas;
    const ancho = anchoDeTexto(texto, 8);
    const color = atrasada ? COLOR.atraso : COLOR.suave;
    if (derecha + 5 + ancho <= DERECHA) e.push({ tipo: 'texto', x: derecha + 5, y: centro + 3, texto, tamano: 8, color });
    else if (izquierda - 5 - ancho >= x0) e.push({ tipo: 'texto', x: izquierda - 5, y: centro + 3, texto, tamano: 8, color, alinea: 'fin' });
    else {
      // La barra ocupa casi todo el ancho: la fecha va encima, sobre su propio fondo.
      const xt = izquierda + 6;
      e.push({ tipo: 'rect', x: xt - 3, y: centro - 5.5, ancho: ancho + 6, alto: 11, relleno: '#FFFFFF' });
      e.push({ tipo: 'texto', x: xt, y: centro + 3, texto, tamano: 8, color });
    }
  }

  if (hojas.length > 1) {
    hojas.forEach((hoja, i) => hoja.elementos.push({ tipo: 'texto', x: DERECHA, y: PIE + 8, texto: `${i + 1} de ${hojas.length}`, tamano: 8, color: COLOR.suave, alinea: 'fin' }));
  }
  return hojas.map(({ ancho, alto, elementos }) => ({ ancho, alto, elementos }));
}
