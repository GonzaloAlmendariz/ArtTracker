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
  alcance: 270, // separación entre ramas paralelas de un mismo lado (cabe una columna de nombres)
  conTronco: 250, // si el tronco lleva hojas propias, ese lado se abre más
  separacion: 28, // aire vertical mínimo entre dos ramas de una misma columna
  margenLateral: 40,
  caracteres: 30, // largo de línea de un nombre antes de partirlo
  troncoBase: 26, // grosor del tronco abajo
  troncoCopa: 12, // grosor del tronco arriba
});

// Un nombre largo se parte en líneas (hasta tres) en vez de cortarse.
export function lineas(texto, max = MEDIDAS_RAMAS.caracteres, tope = 3) {
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean);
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

// Punto de una curva cúbica.
const bezier = (p, t) => {
  const u = 1 - t;
  return {
    x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x,
    y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y,
  };
};
// Punto de la rama a la altura `y` (la rama siempre sube: y decrece con t).
function puntoEnAltura(p, y) {
  let lo = 0; let hi = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (bezier(p, mid).y > y) lo = mid; else hi = mid;
  }
  return bezier(p, (lo + hi) / 2);
}

// Las ramas de un lado que conviven en el tiempo van a distinto alcance; la
// que empieza más tarde va más adentro para que ninguna cruce a otra.
function asignarAlcances(ramas, separacion) {
  const columnas = [];
  return [...ramas].sort((a, b) => a.ys - b.ys).map((rama) => {
    let col = columnas.findIndex((ocupadas) => ocupadas.every((o) => o.ys + separacion <= rama.ye || rama.ys + separacion <= o.ye));
    if (col === -1) { col = columnas.length; columnas.push([]); }
    columnas[col].push(rama);
    return { ...rama, col };
  });
}

export function arbolDelProyecto(data, proyectoId, { pxDia = 10, hoy = hoyISO() } = {}) {
  const M = MEDIDAS_RAMAS;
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
  const desde = addDays(fechas[0], -3);
  const hasta = addDays(fechas[fechas.length - 1], 4);
  // El tiempo sube: el último día arriba, el primero abajo.
  const y = (fecha) => M.arriba + diffDays(fecha, hasta) * pxDia;
  const alto = M.arriba + (diffDays(desde, hasta) + 1) * pxDia + M.abajo;

  // Tronco: un tramo por fase. Sin fases, un solo tramo con el nombre del proyecto.
  const tramos = (etapas.length ? etapas : [{ id: 'tronco', nombre: proyecto.nombre, inicio: fechas[0], fin: fechas[fechas.length - 1] }])
    .map((e, i) => ({ id: e.id, nombre: e.nombre, inicio: e.inicio, fin: e.fin, indice: i, yBase: y(e.inicio) + pxDia, yCopa: y(e.fin) }));
  // Sin huecos: si una fase empieza después de que termina la anterior, su
  // tramo baja hasta tocarla (el tronco es uno solo).
  for (let i = 1; i < tramos.length; i += 1) tramos[i].yBase = Math.max(tramos[i].yBase, tramos[i - 1].yCopa);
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

  // Ramas: alternan derecha e izquierda; nacen en su inicio y su punta llega
  // a la altura de su fin (al menos un brazo de largo).
  // Cada rama va al lado donde cabe sin abrir una columna nueva; si en ninguno
  // cabe, al lado con menos columnas. Así el árbol queda parejo.
  const ocupa = { 1: [], [-1]: [] };
  const libreEn = (lado, r) => ocupa[lado].some((col) => col.every((o) => o.ys + M.separacion <= r.ye || r.ys + M.separacion <= o.ye));
  let turno = 1;
  const base = macros.map((m) => {
    const ys = y(m.inicio) + pxDia / 2;
    // Para repartir columnas se cuenta también lo que el brazo sube como
    // mínimo y el nombre que corona su punta.
    const r = { macro: m, ys, ye: Math.min(y(m.fin) + pxDia / 2, ys - M.primerAlcance * 0.7) - 60, yeFecha: y(m.fin) + pxDia / 2 };
    const caben = [turno, -turno].filter((lado) => libreEn(lado, r));
    const menos = Math.sign(ocupa[-1].length - ocupa[1].length);
    const lado = caben[0] ?? (menos || turno);
    const col = ocupa[lado].find((c) => c.every((o) => o.ys + M.separacion <= r.ye || r.ys + M.separacion <= o.ye));
    if (col) col.push(r); else ocupa[lado].push([r]);
    turno = -lado;
    return { ...r, lado };
  });
  const ladoTronco = base.filter((r) => r.lado === 1).length <= base.filter((r) => r.lado === -1).length ? 1 : -1;
  const colocadas = [1, -1].flatMap((lado) => asignarAlcances(base.filter((r) => r.lado === lado), M.separacion));
  const primerAlcance = (lado) => M.primerAlcance + (troncoConHojas && lado === ladoTronco ? M.conTronco : 0);
  const anchoLado = (lado) => {
    const cols = colocadas.filter((r) => r.lado === lado).map((r) => r.col);
    if (cols.length) return primerAlcance(lado) + Math.max(...cols) * M.alcance + M.alcance;
    return troncoConHojas && lado === ladoTronco ? M.conTronco + 40 : 120;
  };
  const troncoX = M.margenLateral + anchoLado(-1);
  const ancho = troncoX + anchoLado(1) + M.margenLateral;
  const grosorEn = (yy) => {
    const t = Math.min(1, Math.max(0, (raiz - yy) / Math.max(1, raiz - copa)));
    return M.troncoBase + (M.troncoCopa - M.troncoBase) * t;
  };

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
    return piezas.map(({ micro, fruto }) => {
      const r = micro ? rangoMicro(micro) : { inicio: fruto.fecha, fin: fruto.fecha };
      const titulo = micro ? micro.nombre : `Entrega: ${fruto.nombre}`;
      const entrega = micro ? frutoDeMicro.get(micro.id) : null;
      const p = punto(y(r.inicio) + pxDia / 2);
      const alto = altoEtiqueta(titulo);
      // La línea base del título; la etiqueta ocupa de base−12 a base−12+alto.
      const base = Math.min(p.y + 4, topeDeArriba - alto - 4 + 12, techo);
      topeDeArriba = base - 12;
      const comun = { id: micro?.id ?? fruto.id, nombre: micro?.nombre ?? fruto.nombre, titulo, inicio: r.inicio, fin: r.fin, x: p.x, y: p.y, xEtiqueta, yEtiqueta: base, lado };
      if (fruto) return { ...comun, kind: 'entregable', estado: fruto.estado ?? 'pendiente' };
      return {
        ...comun, kind: 'micro',
        estado: micro.estado ?? 'pendiente', atrasada: micro.estado !== 'hecha' && r.fin < hoy,
        quienes: quienes(micro), nota: micro.nota ?? '',
        entrega: entrega ? { id: entrega.id, nombre: entrega.nombre, fecha: entrega.fecha, estado: entrega.estado ?? 'pendiente' } : null,
      };
    });
  };

  const ramas = colocadas.map((r) => {
    const m = r.macro;
    const xe = troncoX + r.lado * (primerAlcance(r.lado) + r.col * M.alcance);
    const x0 = troncoX + r.lado * (grosorEn(r.ys) / 2 - 2);
    // Un brazo siempre sube en diagonal: aunque la macro sea corta, su punta
    // queda al menos a 0,7 veces su alcance por encima de donde nace.
    const ye = Math.min(r.yeFecha, r.ys - Math.abs(xe - x0) * 0.7);
    const alzada = r.ys - ye;
    // Un brazo: sale del tronco abriéndose casi de lado y luego sube derecho.
    const control = [
      { x: x0, y: r.ys },
      { x: x0 + (xe - x0) * 0.62, y: r.ys - alzada * 0.06 },
      { x: xe, y: r.ys - alzada * 0.3 },
      { x: xe, y: ye },
    ];
    const etiquetaRama = lineas(m.nombre).length * 15 + 18;
    const hojas = hojasDe({
      grupo: microsPorMacro.get(m.id) ?? [],
      frutos: entregables.filter((e) => e.macroId === m.id),
      punto: (yy) => puntoEnAltura(control, Math.min(Math.max(yy, ye + 8), r.ys - 6)),
      xEtiqueta: xe + r.lado * 22, lado: r.lado,
    });
    // El nombre de la rama corona su punta, por encima de sus hojas.
    const masAlta = Math.min(ye, ...hojas.map((h) => h.yEtiqueta - 12));
    return {
      id: m.id, kind: 'macro', nombre: m.nombre, inicio: m.inicio, fin: m.fin,
      estado: m.estado ?? 'pendiente', atrasada: m.estado !== 'hecha' && m.fin < hoy,
      quienes: quienes(m), nota: m.nota ?? '', lado: r.lado,
      control, punta: { x: xe, y: ye }, yBase: r.ys,
      hojas,
      etiqueta: { x: xe + r.lado * 4, y: masAlta - etiquetaRama + 10 },
    };
  });
  // Micros y entregas sin macro: hojas en el mismo tronco.
  const hojasDelTronco = hojasDe({
    grupo: microsSueltas, frutos: entregablesSueltos,
    punto: (yy) => ({ x: troncoX + ladoTronco * (grosorEn(yy) / 2), y: Math.min(Math.max(yy, copa), raiz) }),
    xEtiqueta: troncoX + ladoTronco * 48, lado: ladoTronco,
  });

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
  return {
    desplazamiento: -minimo,
    proyecto, vacio: false, desde, hasta, pxDia, alto: alto - minimo, ancho, troncoX, raiz, copa,
    tramos: tramos.map((t) => ({ ...t, silueta: silueta(t.yBase, t.yCopa) })),
    ramas, hojasDelTronco, meses, lunes, ladoTronco,
    hoy: hoy >= desde && hoy <= hasta ? { fecha: hoy, y: y(hoy) + pxDia / 2 } : null,
    final: proyecto.deadline ? { fecha: proyecto.deadline, y: y(proyecto.deadline) } : null,
    y,
  };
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
