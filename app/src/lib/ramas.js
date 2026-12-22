// Ramas (dueño, 18 dic): el plan de un proyecto como un árbol que crece hacia
// arriba. El eje vertical es el tiempo (abajo el inicio, arriba el final); las
// fases son el tronco, las macros ramas que se abren como brazos desde el
// tronco el día que empiezan y suben hasta el día que terminan, y las micros
// hojas de su rama. Contrato puro: calcula posiciones; el componente dibuja.
import { addDays, diffDays, hoyISO, rangoMicro, responsablesDeActividad } from './domain.js';

const lista = (v) => (Array.isArray(v) ? v : []);

export const MEDIDAS_RAMAS = Object.freeze({
  arriba: 96, // aire sobre el último día (copa: nombre de la última rama)
  abajo: 88, // aire bajo el primer día (raíz)
  primerAlcance: 120, // distancia del tronco a la punta de la rama más cercana
  alcance: 290, // separación entre ramas paralelas de un mismo lado (cabe una columna de nombres)
  conTronco: 250, // si el tronco lleva hojas propias, ese lado se abre más
  separacion: 28, // aire vertical mínimo entre dos ramas de una misma columna
  margenLateral: 40,
  caracteres: 30, // largo de línea de un nombre antes de partirlo
  troncoBase: 26, // grosor del tronco abajo
  troncoCopa: 12, // grosor del tronco arriba
});

// En una pantalla angosta (teléfono, iPad en vertical) el árbol se recoge:
// brazos cortos, solo el nombre de cada rama y las hojas sin nombre (se tocan
// para ver el detalle). Así cabe sin deslizar de lado.
export const MEDIDAS_ANGOSTO = Object.freeze({
  ...MEDIDAS_RAMAS,
  arriba: 72, primerAlcance: 42, alcance: 78, conTronco: 30, margenLateral: 10, separacion: 6,
  caracteres: 14, troncoBase: 20, troncoCopa: 9,
});

// Intermedio (iPad acostado, Mac de 13"): con todos los nombres, pero más juntos.
export const MEDIDAS_MEDIO = Object.freeze({
  ...MEDIDAS_RAMAS,
  primerAlcance: 96, alcance: 236, conTronco: 190, margenLateral: 24, caracteres: 24,
});

// Cada pasillo aloja la bandera: 38 px de hojas y el nombre (unos 7,4 px por letra en negrita).
export const MEDIDAS_BANDERA = Object.freeze({ arriba: 56, abajo: 64, primerAlcance: 100, alcance: 270, caracteres: 26, separacion: 14 });
// iPad en vertical: pasillos cortos, nombre en líneas breves y solo las fechas debajo.
export const MEDIDAS_BANDERA_COMPACTA = Object.freeze({ arriba: 48, abajo: 60, primerAlcance: 50, alcance: 190, caracteres: 15, separacion: 10, margenLateral: 14 });
export const MEDIDAS_BANDERA_MEDIO = Object.freeze({ arriba: 56, abajo: 64, primerAlcance: 70, alcance: 236, caracteres: 20, separacion: 12 });
// La bandera empieza pasado el sitio de las hojas.
const BANDERA_X = 26;
// Por debajo de este ancho la tarjeta usa la marca de cada micro más angosta y
// pone el estado en su propio renglón (ramas.css: .es-estrecha).
export const tarjetaEstrecha = (ancho) => ancho < 200;
const ALTO_ESTADO = 18;

// Un nombre largo se parte en líneas (hasta tres) en vez de cortarse.
export function lineas(texto, max = MEDIDAS_RAMAS.caracteres, tope = 3) {
  // Una palabra más larga que la línea se parte, como hace el CSS con
  // overflow-wrap: anywhere; si no, la fila reservaba menos alto del que ocupa.
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean)
    .flatMap((p) => (p.length > max ? p.match(new RegExp(`.{1,${Math.max(1, max)}}`, 'gu')) : [p]));
  const salida = [];
  for (const palabra of palabras) {
    const ultima = salida[salida.length - 1];
    if (ultima != null && `${ultima} ${palabra}`.length <= max) salida[salida.length - 1] = `${ultima} ${palabra}`;
    else salida.push(palabra);
  }
  if (salida.length > tope) return [...salida.slice(0, tope - 1), salida.slice(tope - 1).join(' ')];
  return salida.length ? salida : [''];
}
// Alto de una etiqueta: sus líneas de título y una de detalle.
export const altoEtiqueta = (titulo) => lineas(titulo).length * 15 + 16;

export function arbolDelProyecto(data, proyectoId, { pxDia = 10, hoy = hoyISO(), angosto = false, medio = false, compacto = false, visible = 0, nombresMicros = false, rango = null } = {}) {
  // Por defecto solo se nombran las macros: cada hoja se toca para ver su micro.
  // Cada macro es una tarjeta junto a su punta; con «Macros y micros», sus micros van dentro.
  const conMicros = Boolean(nombresMicros);
  const conNombres = false;
  // angosto: true o el ancho disponible en px.
  const base0 = angosto ? MEDIDAS_ANGOSTO : medio ? MEDIDAS_MEDIO : MEDIDAS_RAMAS;
  // Solo con macros nombradas, el nombre va como bandera junto a la punta: el
  // pasillo entre columnas solo tiene que alojar ese nombre.
  // En pantallas amplias el nombre de cada macro va como bandera junto a la
  // punta y, debajo, la lista de sus micros (más chicas y suaves).
  const enBandera = !angosto;
  const conDetalleCorto = enBandera && compacto;
  const M = enBandera ? { ...base0, ...(compacto ? MEDIDAS_BANDERA_COMPACTA : medio ? MEDIDAS_BANDERA_MEDIO : MEDIDAS_BANDERA) } : base0;
  const proyecto = lista(data?.proyectos).find((p) => p.id === proyectoId);
  if (!proyecto) return null;
  const nombre = new Map(lista(data.responsables).map((r) => [r.id, String(r.nombre ?? '').trim().split(/\s+/)[0]]));
  const quienes = (a) => responsablesDeActividad(a).map((id) => nombre.get(id)).filter(Boolean);
  const macros = lista(data.macros).filter((m) => m.proyectoId === proyectoId && m.inicio && m.fin)
    .sort((a, b) => (a.inicio === b.inicio ? (a.fin < b.fin ? -1 : 1) : (a.inicio < b.inicio ? -1 : 1)));
  const idsMacro = new Set(macros.map((m) => m.id));
  const micros = lista(data.micros).filter((m) => m.proyectoId === proyectoId && m.fecha);
  const etapas = lista(proyecto.etapas).filter((e) => e.inicio && e.fin).sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
  const macroDeMicro = new Map(lista(data.micros).map((m) => [m.id, m.macroId]));
  // Un entregable de una micro cuelga de la rama de esa micro.
  const idsMicro = new Set(micros.map((m) => m.id));
  const todosEntregables = lista(proyecto.entregables).filter((e) => e.fecha)
    .map((e) => (!e.macroId && e.microId && macroDeMicro.get(e.microId) ? { ...e, macroId: macroDeMicro.get(e.microId) } : e));
  // La entrega de una micro es el fruto de su hoja: no lleva nombre aparte.
  const frutoDeMicro = new Map();
  for (const e of todosEntregables) if (e.microId && idsMicro.has(e.microId) && !frutoDeMicro.has(e.microId)) frutoDeMicro.set(e.microId, e);
  const enHoja = new Set([...frutoDeMicro.values()].map((e) => e.id));
  const entregables = todosEntregables.filter((e) => !enHoja.has(e.id));

  const fechas = [
    ...etapas.flatMap((e) => [e.inicio, e.fin]),
    ...macros.flatMap((m) => [m.inicio, m.fin]),
    ...micros.flatMap((m) => { const r = rangoMicro(m); return [r.inicio, r.fin]; }),
    ...todosEntregables.map((e) => e.fecha),
    proyecto.deadline,
  ].filter(Boolean).sort();
  if (!fechas.length) return { proyecto, vacio: true };
  // Unos días de aire antes y después (menos días cuanto más ancho es cada día).
  const aire = Math.max(1, Math.min(4, Math.round(30 / pxDia)));
  // rango: el Bosque pone todos los árboles sobre los mismos días.
  const desde = rango?.desde && rango.desde < addDays(fechas[0], -aire) ? rango.desde : addDays(fechas[0], -aire);
  const hasta = rango?.hasta && rango.hasta > addDays(fechas[fechas.length - 1], aire) ? rango.hasta : addDays(fechas[fechas.length - 1], aire);
  // El tiempo sube: el último día arriba, el primero abajo.
  const y = (fecha) => M.arriba + diffDays(fecha, hasta) * pxDia;
  const alto = M.arriba + (diffDays(desde, hasta) + 1) * pxDia + M.abajo;

  // Tronco: un tramo por fase. Sin fases, un solo tramo con el nombre del proyecto.
  const tramos = (etapas.length ? etapas : [{ id: 'tronco', nombre: proyecto.nombre, inicio: fechas[0], fin: fechas[fechas.length - 1] }])
    .map((e, i) => ({ id: e.id, nombre: e.nombre, inicio: e.inicio, fin: e.fin, indice: i, yBase: y(e.inicio) + pxDia, yCopa: y(e.fin) }));
  // Sin huecos: si una fase empieza después de que termina la anterior, su
  // tramo baja hasta tocarla (el tronco es uno solo).
  for (let i = 1; i < tramos.length; i += 1) tramos[i].yBase = Math.max(tramos[i].yBase, tramos[i - 1].yCopa);
  // El tronco nace con el primer trabajo: una macro que empieza antes que la
  // primera fase no queda flotando bajo la raíz.
  tramos[0].yBase = Math.max(tramos[0].yBase, y(fechas[0]) + pxDia);
  // El último tramo llega hasta la fecha final, donde está la copa.
  if (proyecto.deadline) {
    const ultimo = tramos[tramos.length - 1];
    ultimo.yCopa = Math.min(ultimo.yCopa, y(proyecto.deadline));
  }
  const raiz = Math.max(...tramos.map((t) => t.yBase));
  const copa = Math.min(...tramos.map((t) => t.yCopa), proyecto.deadline ? y(proyecto.deadline) : Infinity);

  const microsSueltas = micros.filter((m) => !m.macroId || !idsMacro.has(m.macroId));
  const entregablesSueltos = entregables.filter((e) => !e.macroId || !idsMacro.has(e.macroId));
  const troncoConHojas = microsSueltas.length + entregablesSueltos.length > 0;

  const microsPorMacro = new Map();
  for (const micro of micros) {
    if (!micro.macroId || !idsMacro.has(micro.macroId)) continue;
    const grupo = microsPorMacro.get(micro.macroId) ?? [];
    grupo.push(micro);
    microsPorMacro.set(micro.macroId, grupo);
  }

  // Hojas (micros) y frutos (entregables): la hoja va en su fecha sobre la
  // rama; su nombre se alinea en una columna al lado de la rama y sube lo
  // necesario para no pisar el de abajo.
  const hojasDe = ({ grupo, frutos, punto, xEtiqueta, lado, techo = Infinity }) => {
    const piezas = [
      ...grupo.map((micro) => ({ micro, fecha: rangoMicro(micro).inicio })),
      ...frutos.map((fruto) => ({ fruto, fecha: fruto.fecha })),
    ].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : (a.fruto ? 1 : -1)));
    let topeDeArriba = Infinity; // borde superior de la etiqueta anterior (la de más abajo)
    let hojaAnterior = Infinity; // altura de la hoja anterior en la rama
    const SEPARACION_HOJAS = 18; // dos hojas del mismo día no se tapan: cada una se toca sola
    return piezas.map(({ micro, fruto }) => {
      const r = micro ? rangoMicro(micro) : { inicio: fruto.fecha, fin: fruto.fecha };
      const titulo = micro ? micro.nombre : `Entrega: ${fruto.nombre}`;
      const entrega = micro ? frutoDeMicro.get(micro.id) : null;
      const p = punto(Math.min(y(r.inicio) + pxDia / 2, hojaAnterior - SEPARACION_HOJAS));
      hojaAnterior = p.y;
      const alto = lineas(titulo, M.caracteres).length * 15 + 16;
      // La línea base del título; la etiqueta ocupa de base−12 a base−12+alto.
      const base = Math.min(p.y - 18, topeDeArriba - alto - 4 + 12, techo);
      topeDeArriba = base - 12;
      const comun = { id: micro?.id ?? fruto.id, nombre: micro?.nombre ?? fruto.nombre, titulo, inicio: r.inicio, fin: r.fin, x: p.x, y: p.y, xEtiqueta, yEtiqueta: base, lado };
      if (fruto) return { ...comun, kind: 'entregable', estado: fruto.estado ?? 'pendiente' };
      return {
        ...comun, kind: 'micro',
        estado: micro.estado ?? 'pendiente', atrasada: micro.estado !== 'hecha' && r.fin < hoy,
        quienes: quienes(micro), quienesIds: responsablesDeActividad(micro), nota: micro.nota ?? '',
        entrega: entrega ? { id: entrega.id, nombre: entrega.nombre, fecha: entrega.fecha, estado: entrega.estado ?? 'pendiente' } : null,
      };
    });
  };

  // Ramas sin cruces (dueño, 18 dic: «no pasa la prueba de un proyecto
  // realista»). Cada rama ocupa en vertical desde su brazo hasta lo alto de su
  // nombre. Si dos ramas de un lado conviven en esa franja, la que empieza
  // después va más adentro: así ningún brazo cruza la subida de otra y cada
  // nombre tiene su pasillo libre entre dos columnas. Las largas quedan por
  // fuera; las cortas, cerca del tronco.
  const piezasDe = (m) => [
    ...(microsPorMacro.get(m.id) ?? []).map((x) => x.nombre),
    ...entregables.filter((e) => e.macroId === m.id).map((e) => `Entrega: ${e.nombre}`),
  ];
  // Un brazo siempre sube: en bandera, lo justo para que su nombre quede al
  // lado de la subida y no por debajo del brazo.
  // Alto de la tarjeta de una macro (debe coincidir con ramas.css: .ramas-tarjeta).
  // En una tarjeta estrecha el estado («Atrasada») baja a su renglón: al lado
  // de la fecha se salía del borde. Las medidas son las de .es-estrecha.
  const renglonEstado = (pieza, fin, ancho) => (tarjetaEstrecha(ancho) && pieza.estado
    && (['hecha', 'en_curso'].includes(pieza.estado) || fin < hoy) ? ALTO_ESTADO : 0);
  const renglonDeMicro = (x, ancho) => renglonEstado({ ...x, estado: x.estado ?? 'pendiente' }, rangoMicro(x).fin, ancho);
  const altoTarjeta = (m, ancho) => {
    const estrecha = tarjetaEstrecha(ancho);
    const cTitulo = Math.max(8, Math.floor((ancho - 24) / 8));
    const cFila = Math.max(8, Math.floor((ancho - (estrecha ? 42 : 24 + 28)) / 6.6));
    // Borde 1 + relleno 10, título, 4, fila de quién y cuándo (20), relleno 10 + borde 1.
    let total = 11 + lineas(m.nombre, cTitulo, Infinity).length * 18 + 4 + 20 + 11;
    const piezas = conMicros ? piezasDe(m) : [];
    // Cada micro: 4 + nombre + 1 + 16 de quién y fecha + 4 (recogido, al menos 44 para el dedo).
    if (piezas.length) total += 6 + piezas.reduce((n, t) => n + Math.max(angosto ? 44 : 0, lineas(t, cFila, Infinity).length * 15 + 25), 0);
    total += renglonEstado({ ...m, estado: m.estado ?? 'pendiente' }, m.fin, ancho);
    if (piezas.length) total += (microsPorMacro.get(m.id) ?? []).reduce((n, x) => n + renglonDeMicro(x, ancho), 0);
    return total;
  };
  const anchoTarjetaBase = M.alcance - BANDERA_X - 14;
  // Tarjeta a la medida de sus fechas (dueño, 20 dic: «no es precisa con las
  // fechas»). Con las micros a la vista, la tarjeta de una macro va de su
  // primer día (abajo, donde nace la rama) a su último día (arriba): una
  // banda de su color a lo largo del borde marca esos días contra la regla.
  // Cada micro se pone a la altura de sus días; si no cabe, sube lo justo y
  // una guía fina la une con su día en la banda. El nombre de la macro va
  // encima de la banda, después de su último día.
  const aMedida = enBandera && conMicros;
  const filasDe = (m) => [
    ...(microsPorMacro.get(m.id) ?? []).map((x) => { const r = rangoMicro(x); return { clave: `micro:${x.id}`, titulo: x.nombre, inicio: r.inicio, fin: r.fin, micro: x }; }),
    ...entregables.filter((e) => e.macroId === m.id).map((e) => ({ clave: `entregable:${e.id}`, titulo: `Entrega: ${e.nombre}`, inicio: e.fecha, fin: e.fecha})),
  ];
  const tarjetaAMedida = (m, ancho) => {
    const cTitulo = Math.max(8, Math.floor((ancho - 24) / 8));
    // La rama llega al pie de la tarjeta (el borde de abajo de su primer día).
    // 2,5 px sobre el borde del día: el brazo de otra macro que nace ese mismo
    // día pasa justo debajo sin tocarla.
    const abajo = y(m.inicio) + pxDia - 2.5;
    const bandaArriba = y(m.fin);
    // De la más temprana (abajo) a la más tardía (arriba).
    const filas = filasDe(m).map((f) => ({
      ...f,
      alto: lineas(f.titulo, Math.max(8, Math.floor((ancho - (tarjetaEstrecha(ancho) ? 60 : 36 + 28)) / 6.6)), Infinity).length * 15 + 25
        + (f.micro ? renglonDeMicro(f.micro, ancho) : 0),
      dia: (y(f.fin) + y(f.inicio) + pxDia) / 2,
    })).sort((p, q) => q.dia - p.dia);
    // La ventana de cada paso: desde el día siguiente al paso anterior (o el
    // inicio de la macro) hasta su fecha. Así se lee «el borrador puede empezar
    // el lunes 11 y vence el 13» sin cambiar sus fechas.
    const ventana = new Map();
    let previo = null;
    for (const f of [...filas].sort((p, q) => (p.inicio < q.inicio ? -1 : p.inicio > q.inicio ? 1 : 0))) {
      const desde = previo ? addDays(previo, 1) : m.inicio;
      if (desde < f.inicio) ventana.set(f.clave, desde);
      if (!previo || f.fin > previo) previo = f.fin;
    }
    let limite = abajo - 6;
    const pos = new Map();
    // Cada fila calza con sus días (dueño, 20 dic: «no corta bien»): si cabe,
    // ocupa justo la caja de sus días, con 2 px de aire arriba y abajo, y la
    // franja del día elegido la corta por sus bordes. Las que vencen los mismos
    // días se reparten esa caja. Si no cabe, sube lo justo y una guía la une.
    const grupos = new Map();
    const aceptados = new Set();
    for (const f of filas) { const k = `${f.inicio}|${f.fin}`; grupos.set(k, [...(grupos.get(k) ?? []), f]); }
    for (const f of filas) {
      const grupo = grupos.get(`${f.inicio}|${f.fin}`);
      const i = grupo.indexOf(f);
      const cajaArriba = y(f.fin) + 2;
      const cajaAbajo = Math.min(y(f.inicio) + pxDia - 2, abajo - 2);
      const cajaAlto = (cajaAbajo - cajaArriba - 4 * (grupo.length - 1)) / grupo.length;
      // Las del mismo día van de la primera (arriba) a la última, en el orden de la lista.
      const arribaCaja = cajaArriba + i * (cajaAlto + 4);
      const aceptado = aceptados.has(grupo);
      if (aceptado || (grupo.every((g) => g.alto <= cajaAlto) && cajaAbajo <= limite + 4)) {
        aceptados.add(grupo);
        pos.set(f.clave, { top: arribaCaja, alto: cajaAlto, calza: true, dia: f.dia, desde: y(f.inicio) + pxDia, hasta: y(f.fin), varios: f.inicio !== f.fin, paso: pxDia,
          ventana: ventana.has(f.clave) ? y(ventana.get(f.clave)) + pxDia : null });
        limite = Math.min(limite, cajaArriba - 2);
        continue;
      }
      const top = Math.min(f.dia - f.alto / 2, limite - f.alto);
      // desde/hasta: el borde de abajo del primer día y el de arriba del último;
      // una micro de varios días se dibuja como cápsula entre los dos.
      pos.set(f.clave, { top, alto: f.alto, calza: false, dia: f.dia, desde: y(f.inicio) + pxDia, hasta: y(f.fin), varios: f.inicio !== f.fin, paso: pxDia,
        ventana: ventana.has(f.clave) ? y(ventana.get(f.clave)) + pxDia : null });
      limite = top - 1;
    }
    const cabeza = 11 + lineas(m.nombre, cTitulo, Infinity).length * 18 + 4 + 20 + 8
      + renglonEstado({ ...m, estado: m.estado ?? 'pendiente' }, m.fin, ancho);
    const arribaCabeza = Math.min(bandaArriba, limite) - cabeza;
    return { arriba: arribaCabeza, abajo, bandaArriba, pos };
  };
  const subidaMinima = (m) => (enBandera ? Math.max(48, altoTarjeta(m, anchoTarjetaBase) + 28) : angosto ? 26 : M.primerAlcance * 0.7);
  const extension = macros.map((m) => {
    if (aMedida) {
      const t = tarjetaAMedida(m, anchoTarjetaBase);
      return { macro: m, ys: y(m.inicio) + pxDia - 1, ye: t.arriba, yeFecha: y(m.fin) + pxDia / 2, techo: t.arriba - 4 };
    }
    const ys = y(m.inicio) + pxDia / 2;
    const yeFecha = y(m.fin) + pxDia / 2;
    const ye = Math.min(yeFecha, ys - subidaMinima(m));
    return { macro: m, ys, ye, yeFecha, techo: ye - 10 };
  });
  const choca = (a, b) => a.techo - M.separacion < b.ys + 6 && b.techo - M.separacion < a.ys + 6;
  // De la que empieza más tarde a la más temprana (a igualdad, la más corta primero).
  const orden = [...extension].sort((a, b) => (a.ys === b.ys ? b.ye - a.ye : a.ys - b.ys));
  const conflictos = orden.map((r, i) => orden.slice(0, i).map((o, j) => (choca(o, r) ? j : -1)).filter((j) => j >= 0));
  // Columnas de cada rama dado el lado de cada una: va justo por fuera de las
  // que conviven con ella en su lado.
  const columnas = (lados) => {
    const cols = [];
    const ancho = { 1: 0, [-1]: 0 };
    orden.forEach((_, i) => {
      cols[i] = 1 + Math.max(-1, ...conflictos[i].filter((j) => lados[j] === lados[i]).map((j) => cols[j]));
      ancho[lados[i]] = Math.max(ancho[lados[i]], cols[i] + 1);
    });
    return { cols, ancho };
  };
  // Se elige el reparto de lados más angosto (con pocas ramas se prueban
  // todos; con muchas, de a una). A igualdad, el más parejo.
  const nota = ({ ancho }, lados) => Math.max(ancho[1], ancho[-1]) * 1000 + (ancho[1] + ancho[-1]) * 50
    + Math.abs(lados.filter((l) => l === 1).length - lados.filter((l) => l === -1).length);
  let lados;
  // Recogido (teléfono, iPad en vertical) todas las ramas van a la derecha y
  // sus nombres, en una columna propia junto al árbol.
  if (angosto) lados = orden.map(() => 1);
  else if (orden.length <= 12) {
    let mejor = null;
    for (let mask = 0; mask < 2 ** orden.length; mask += 1) {
      const prueba = orden.map((_, i) => ((mask >> i) & 1 ? -1 : 1));
      const valor = nota(columnas(prueba), prueba);
      if (!mejor || valor < mejor.valor) mejor = { valor, lados: prueba };
    }
    lados = mejor?.lados ?? [];
  } else {
    lados = [];
    orden.forEach((_, i) => {
      const prueba = [1, -1].map((lado) => { const l = [...lados, lado]; return { l, valor: nota(columnas(l), l) }; });
      lados = prueba[0].valor <= prueba[1].valor ? prueba[0].l : prueba[1].l;
    });
  }
  const { cols } = columnas(lados);
  const porId = new Map(orden.map((r, i) => [r.macro.id, { ...r, lado: lados[i], col: cols[i] }]));
  const base = macros.map((m) => porId.get(m.id));
  // Las hojas del tronco van al lado donde menos brazos nacen cerca de ellas
  // (el nombre no se cruza con un brazo); a igualdad, al lado con menos ramas.
  const alturasTronco = [
    ...microsSueltas.map((m) => y(rangoMicro(m).inicio)),
    ...entregablesSueltos.map((e) => y(e.fecha)),
  ];
  // Cercanía: suma de lo que cada brazo de ese lado invade a cada hoja (0 si está a 60 px o más).
  const cruces = (lado) => base.filter((r) => r.lado === lado)
    .reduce((n, r) => n + alturasTronco.reduce((m, yy) => m + Math.max(0, 60 - Math.abs(yy - r.ys)), 0), 0);
  const menosRamas = base.filter((r) => r.lado === 1).length <= base.filter((r) => r.lado === -1).length ? 1 : -1;
  const ladoTronco = angosto ? 1 : cruces(1) === cruces(-1) ? menosRamas : (cruces(1) < cruces(-1) ? 1 : -1);
  const colocadas = base;
  // Las hojas del tronco abren ese lado solo lo que mide su nombre más largo.
  // Cuenta el título y la línea de detalle («Nombre · 28 dic al 29 dic · con entrega»).
  const anchoTitulo = (t) => Math.max(...lineas(t, M.caracteres).map((l) => l.length)) * 6.8;
  const anchoNombresTronco = Math.max(0,
    ...microsSueltas.map((m) => Math.max(anchoTitulo(m.nombre),
      (quienes(m).join(' y ').length + 20 + (frutoDeMicro.has(m.id) ? 14 : 0)) * 6.2)),
    ...entregablesSueltos.map((e) => Math.max(anchoTitulo(`Entrega: ${e.nombre}`), 8 * 6.2)));
  const conTronco = !conNombres ? MEDIDAS_ANGOSTO.conTronco + 14 : Math.min(M.conTronco, Math.max(0, anchoNombresTronco + 64 + 24 - M.primerAlcance));
  const primerAlcance = (lado) => M.primerAlcance + (troncoConHojas && lado === ladoTronco ? conTronco : 0);
  // Recogido, los brazos se estiran para llenar el ancho que hay (iPad en vertical).
  const columnasMax = Math.max(1, ...colocadas.map((r) => r.col + 1));
  // A la izquierda va la regla de fechas (día a día); el árbol empieza después.
  const regla = angosto ? 44 : 88;
  // Junto a la regla, un carril con las fases (barra de su tono y su nombre
  // en vertical): así el nombre no tapa ningún brazo. Recogido, el carril va
  // pegado al tronco.
  const carril = angosto ? 0 : 26;
  const izquierda = regla + carril;
  // Recogido en una pantalla más ancha, el árbol no se estira más allá de lo cómodo de leer.
  const disponible = typeof angosto === 'number' ? Math.min(angosto, 760) - regla : 0;
  // Con ancho de sobra (un proyecto corto en una pantalla grande), los
  // pasillos se abren hasta un 50 % para que el árbol llene la vista.
  const sobra = !disponible && visible ? ((visible - izquierda) / 2 - M.margenLateral - Math.max(primerAlcance(1), primerAlcance(-1))) / columnasMax : 0;
  // Recogido: a la izquierda del tronco, un carril con el nombre de cada fase;
  // a la derecha, las ramas y después la columna de nombres.
  let anchoNombres = disponible ? Math.round(Math.min(240, Math.max(150, disponible * 0.55))) : 0;
  let xNombres = disponible ? regla + disponible - M.margenLateral - anchoNombres : 0;
  const troncoRecogido = regla + 26 + M.troncoBase / 2;
  // Con muchas ramas a la vez, los brazos (12 px cada uno como mínimo) no
  // pueden entrar en la columna de las tarjetas: primero se angosta la
  // columna y, si no alcanza, el lienzo se ensancha y se desliza de lado.
  const necesario = troncoRecogido + primerAlcance(1) + columnasMax * 12 + 20;
  if (disponible && xNombres < necesario) {
    const recorte = Math.min(necesario - xNombres, Math.max(0, anchoNombres - 144));
    anchoNombres -= recorte;
    xNombres = Math.max(xNombres + recorte, necesario);
  }
  const alcance = disponible
    ? Math.max(12, Math.min(44, (xNombres - 20 - troncoRecogido - primerAlcance(1)) / columnasMax))
    : Math.max(M.alcance, Math.min(M.alcance * 1.5, sobra));
  const anchoLado = (lado) => {
    const cols = colocadas.filter((r) => r.lado === lado).map((r) => r.col);
    if (cols.length) return primerAlcance(lado) + Math.max(...cols) * alcance + alcance;
    return troncoConHojas && lado === ladoTronco ? conTronco + M.primerAlcance + 40 : 120;
  };
  // Recogido, los dos lados miden lo mismo: el tronco queda al centro.
  const parejo = Math.max(anchoLado(-1), anchoLado(1));
  // Si sobra ancho, el lado corto se estira y el tronco queda al centro.
  const paraCentrar = disponible || (visible ? visible - izquierda : 0);
  const ladoAncho = paraCentrar && 2 * (parejo + M.margenLateral) <= paraCentrar ? parejo : 0;
  const troncoX = disponible ? troncoRecogido : izquierda + M.margenLateral + (ladoAncho || anchoLado(-1));
  const ancho = disponible ? Math.max(regla + disponible, xNombres + anchoNombres + M.margenLateral) : troncoX + (ladoAncho || anchoLado(1)) + M.margenLateral;
  const caracteresNombres = disponible ? Math.floor(anchoNombres / 8.4) : M.caracteres;
  const grosorEn = (yy) => {
    const t = Math.min(1, Math.max(0, (raiz - yy) / Math.max(1, raiz - copa)));
    return M.troncoBase + (M.troncoCopa - M.troncoBase) * t;
  };

  const ramas = colocadas.map((r) => {
    const m = r.macro;
    const xe = troncoX + r.lado * (primerAlcance(r.lado) + r.col * alcance);
    // Nace dentro del tronco (el tronco se dibuja encima): sin costura.
    const x0 = troncoX + r.lado * (grosorEn(r.ys) / 2 - 3);
    // Un brazo siempre sube en diagonal: aunque la macro sea corta, su punta
    // queda al menos a 0,7 veces su alcance por encima de donde nace.
    const ye = r.ye;
    const alzada = r.ys - ye;
    // Un brazo geométrico: sale de lado, gira 90° con un codo redondo y sube
    // vertical hasta el día que termina.
    const codo = aMedida ? 0 : Math.min(28, alzada * 0.4, Math.abs(xe - x0) * 0.5);
    // A la medida: la rama va derecho del tronco a la tarjeta, el día que empieza.
    // A la medida (dueño, 20 dic: «geometría forzada»): la rama es un solo
    // trazo parejo que sale del tronco, llega a la esquina de su tarjeta, gira
    // con la misma curva que esa esquina y sube por su borde hasta el último
    // día. Así el borde de la tarjeta es la propia rama y marca sus días.
    const borde = xe + r.lado * 0.5;
    const curva = 6;
    // El tramo que sube por el borde se dibuja dentro de la tarjeta (encima de
    // su fondo); acá queda solo el brazo hasta la esquina.
    const subida = aMedida ? `M ${borde - r.lado * curva} ${r.ys} Q ${borde} ${r.ys} ${borde} ${r.ys - curva} V ${y(m.fin)}` : null;
    const d = aMedida
      ? `M ${x0} ${r.ys} H ${borde - r.lado * curva}`
      : `M ${x0} ${r.ys} H ${xe - r.lado * codo} Q ${xe} ${r.ys} ${xe} ${r.ys - codo} V ${ye}`;
    const control = [{ x: x0, y: r.ys }, { x: xe, y: r.ys }, { x: xe, y: r.ys - codo }, { x: xe, y: aMedida ? r.ys : ye }];
    const hojas = hojasDe({
      grupo: microsPorMacro.get(m.id) ?? [],
      frutos: entregables.filter((e) => e.macroId === m.id),
      punto: (yy) => ({ x: xe, y: Math.min(Math.max(yy, ye + 8), r.ys - codo - 4) }),
      xEtiqueta: xe + r.lado * 48, lado: r.lado,
    });
    return {
      id: m.id, kind: 'macro', nombre: m.nombre, inicio: m.inicio, fin: m.fin,
      estado: m.estado ?? 'pendiente', atrasada: m.estado !== 'hecha' && m.fin < hoy,
      quienes: quienes(m), quienesIds: responsablesDeActividad(m), nota: m.nota ?? '', lado: r.lado,
      control, d, subida, union: { x: troncoX + r.lado * (grosorEn(r.ys) / 2 - 0.5), y: r.ys }, punta: { x: xe, y: aMedida ? r.ys : ye }, yBase: r.ys,
      hojas,
      // En angosto el nombre se centra sobre la punta y no se sale del lienzo.
      // La tarjeta de la macro: junto a su punta (recogido, en la columna de nombres).
      etiqueta: (() => {
        const micros = conMicros ? [...hojas].sort((p, q) => p.y - q.y) : [];
        if (angosto) return { x: xNombres, y: ye + 4, ancho: anchoNombres, alto: altoTarjeta(m, anchoNombres), micros };
        const ancho = alcance - BANDERA_X - 14;
        if (aMedida) {
          const t = tarjetaAMedida(m, ancho);
          const x = r.lado > 0 ? xe : xe - ancho;
          return {
            x, y: t.arriba + 12, ancho, alto: t.abajo - t.arriba, bandera: true, aMedida: true,
            banda: { arriba: t.bandaArriba - t.arriba, abajo: t.abajo - t.arriba },
            micros: micros.map((h) => {
              const p = t.pos.get(`${h.kind}:${h.id}`);
              return p ? { ...h, fila: { top: p.top - t.arriba, alto: p.alto, calza: p.calza, dia: p.dia - t.arriba, desde: p.desde - t.arriba, hasta: p.hasta - t.arriba, varios: p.varios, paso: p.paso, ventana: p.ventana == null ? null : p.ventana - t.arriba } } : h;
            }),
          };
        }
        return { x: r.lado > 0 ? xe + BANDERA_X : xe - BANDERA_X - ancho, y: ye + 4, ancho, alto: altoTarjeta(m, ancho), micros, bandera: true };
      })(),
    };
  });
  // El nombre de cada fase va en el tramo, donde ningún brazo lo atraviesa
  // (lo más abajo posible); si no hay hueco, donde menos estorba.
  const brazos = ramas.map((r) => r.yBase);
  for (const t of tramos) {
    let mejor = null;
    for (let yN = t.yBase - 30; yN >= Math.min(t.yBase - 30, t.yCopa + 14); yN -= 3) {
      const holgura = Math.min(Infinity, ...brazos.map((yb) => Math.abs(yb - (yN + 10))));
      if (!mejor || holgura > mejor.holgura) mejor = { yN, holgura };
      if (holgura >= 20) break;
    }
    t.yNombre = mejor ? mejor.yN : Math.max(t.yCopa + 14, t.yBase - 30);
  }
  // Recogido: los nombres van en su columna, cada uno a la altura de su punta;
  // si dos se tocarían, el de arriba sube y el de abajo baja lo justo. Una
  // guía fina une cada punta con su nombre.
  if (angosto) {
    const filas = [...ramas].sort((a, b) => a.etiqueta.y - b.etiqueta.y);
    const caja = (e) => [e.y - 12, e.y - 12 + e.alto];
    for (let vuelta = 0; vuelta < 40; vuelta += 1) {
      let movio = false;
      for (let i = 1; i < filas.length; i += 1) {
        const arriba = filas[i - 1].etiqueta; const abajo = filas[i].etiqueta;
        const solape = caja(arriba)[1] + 8 - caja(abajo)[0];
        if (solape > 0.5) { arriba.y -= solape / 2; abajo.y += solape / 2; movio = true; }
      }
      if (!movio) break;
    }
    // Lo que quede tras las vueltas se separa de arriba abajo: nunca se tapan.
    for (let i = 1; i < filas.length; i += 1) {
      const solape = caja(filas[i - 1].etiqueta)[1] + 8 - caja(filas[i].etiqueta)[0];
      if (solape > 0) filas[i].etiqueta.y += solape;
    }
    for (const r of ramas) r.etiqueta.guia = { x1: r.punta.x + 3, y1: r.punta.y, x2: r.etiqueta.x - 6, y2: r.etiqueta.y - 4 };
  }
  // Micros y entregas sin macro: hojas en el mismo tronco.
  const hojasDelTronco = hojasDe({
    grupo: microsSueltas, frutos: entregablesSueltos,
    punto: (yy) => ({ x: troncoX + ladoTronco * (grosorEn(yy) / 2), y: Math.min(Math.max(yy, copa), raiz) }),
    xEtiqueta: troncoX + ladoTronco * 64, lado: ladoTronco,
  });

  // Regla de fechas: cada día con su número; el lunes dice «lun»; sábado y
  // domingo llevan un tono tenue.
  const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const dias = [];
  for (let f = desde; f <= hasta; f = addDays(f, 1)) {
    const dow = new Date(`${f}T12:00:00`).getDay();
    dias.push({ fecha: f, y: y(f), numero: Number(f.slice(8, 10)), corto: DIAS_CORTOS[dow], lunes: dow === 1, finde: dow === 0 || dow === 6, hoy: f === hoy });
  }
  const meses = [];
  const lunes = [];
  for (let f = desde; f <= hasta; f = addDays(f, 1)) {
    if (f.endsWith('-01')) meses.push({ fecha: f, y: y(f) + pxDia });
    if (new Date(`${f}T12:00:00`).getDay() === 1) lunes.push({ fecha: f, y: y(f) + pxDia });
  }
  // Silueta del tronco: más grueso abajo, se afina hacia la copa.
  const silueta = (y0, y1) => {
    const g0 = grosorEn(y0) / 2; const g1 = grosorEn(y1) / 2;
    return `M ${troncoX - g0} ${y0} L ${troncoX - g1} ${y1} L ${troncoX + g1} ${y1} L ${troncoX + g0} ${y0} Z`;
  };
  // Lo que sube por encima del lienzo (nombres de ramas apiladas) amplía el aire de arriba.
  const minimo = Math.min(0, ...ramas.map((r) => r.etiqueta.y - 16), ...hojasDelTronco.map((h) => h.yEtiqueta - 16));
  // Y lo que baja por debajo (recogido, una lista de micros larga) alarga el lienzo.
  const fondo = Math.max(alto, ...ramas.map((r) => (r.etiqueta.alto ? r.etiqueta.y - 12 + r.etiqueta.alto + 16 : 0)));
  return {
    desplazamiento: -minimo,
    // Recogido con listas de micros: los días que harían falta para que cada nombre quede junto a su punta.
    pxSugerido: angosto && nombresMicros ? Math.ceil(ramas.reduce((n, r) => n + r.etiqueta.alto + 8, 0) / Math.max(1, diffDays(desde, hasta))) : 0,
    angosto, conNombres, conMicros, enBandera, compacto: conDetalleCorto, caracteres: caracteresNombres,
    proyecto, vacio: false, desde, hasta, pxDia, alto: fondo - minimo, ancho, troncoX, raiz, copa, troncoBase: M.troncoBase,
    // Entre fase y fase queda una junta de 3 px: cada tramo se lee solo.
    tramos: tramos.map((t, i) => ({ ...t, silueta: silueta(t.yBase, i < tramos.length - 1 ? t.yCopa + 3 : t.yCopa) })),
    ramas, hojasDelTronco, meses, lunes, dias, regla, carril, ladoTronco,
    hoy: hoy >= desde && hoy <= hasta ? { fecha: hoy, y: y(hoy) + pxDia / 2 } : null,
    final: proyecto.deadline ? { fecha: proyecto.deadline, y: y(proyecto.deadline) } : null,
    y,
  };
}

// Con las micros a la vista, cada fila de micro (unas 60 px con su nombre en
// dos o tres líneas) debe caber a la altura de su día: los píxeles por día que
// hacen falta para que dos micros de días seguidos no se empujen (tope: max).
export function pxDiaParaMicros(data, proyectoId, { max = 64, caracteres = 21 } = {}) {
  const ids = new Set(lista(data?.macros).filter((m) => m.proyectoId === proyectoId).map((m) => m.id));
  const porMacro = new Map();
  for (const x of lista(data?.micros)) {
    if (x.proyectoId !== proyectoId || !x.fecha || !ids.has(x.macroId)) continue;
    const r = rangoMicro(x);
    const g = porMacro.get(x.macroId) ?? [];
    g.push({ dia: r.fin, inicio: r.inicio, alto: lineas(x.nombre, caracteres, Infinity).length * 15 + 25 });
    porMacro.set(x.macroId, g);
  }
  let px = 0;
  // Que cada fila quepa en la caja de sus días (y las que comparten días, juntas).
  for (const g of porMacro.values()) {
    const cajas = new Map();
    for (const f of g) { const k = `${f.inicio}|${f.dia}`; cajas.set(k, [...(cajas.get(k) ?? []), f]); }
    for (const c of cajas.values()) {
      const dias = diffDays(c[0].inicio, c[0].dia) + 1;
      px = Math.max(px, (c.reduce((n, f) => n + f.alto, 0) + 4 + 4 * (c.length - 1)) / dias);
    }
  }
  for (const g of porMacro.values()) {
    g.sort((a, b) => (a.dia < b.dia ? -1 : 1));
    for (let i = 1; i < g.length; i += 1) {
      const dias = diffDays(g[i - 1].dia, g[i].dia);
      if (dias > 0) px = Math.max(px, (g[i - 1].alto + g[i].alto) / 2 / dias);
    }
  }
  return Math.min(max, Math.ceil(px));
}

// Píxeles por día para que el plan entero llene un alto dado.
export function pxDiaParaAlto(data, proyectoId, alto, opciones = {}, { min = 5, max = 60 } = {}) {
  if (!alto) return min;
  let px = 10;
  // Tres pasadas: el aire de arriba y abajo (y los días de margen) cambian algo con la escala.
  for (let vuelta = 0; vuelta < 3; vuelta += 1) {
    const prueba = arbolDelProyecto(data, proyectoId, { ...opciones, pxDia: px });
    if (!prueba || prueba.vacio) return min;
    const fijo = prueba.alto - prueba.dias.length * px;
    px = Math.min(max, Math.max(min, (alto - fijo) / prueba.dias.length));
  }
  return Math.floor(px * 2) / 2;
}

// Proyectos que tienen algo que dibujar, el de trabajo más próximo primero.
export function proyectosConArbol(data, hoy = hoyISO()) {
  const conMacros = new Set(lista(data?.macros).map((m) => m.proyectoId));
  return lista(data?.proyectos)
    .filter((p) => conMacros.has(p.id) && p.estado !== 'cerrado' && p.estado !== 'finalizado')
    .map((p) => {
      const proximas = lista(data.macros).filter((m) => m.proyectoId === p.id && m.fin >= hoy).map((m) => m.inicio).sort();
      return { proyecto: p, proxima: proximas[0] ?? '9999' };
    })
    .sort((a, b) => (a.proxima < b.proxima ? -1 : 1))
    .map((x) => x.proyecto);
}
