// Fechas › Vista de árbol › Bosque (dueño, 20 dic): todos los proyectos en
// marcha, cada uno como un árbol angosto, uno al lado del otro sobre la misma
// regla de días. Sirve para ver de un vistazo qué pasa en un mismo día en toda
// todos los proyectos. El tronco es el proyecto (sus fases en dos tonos), cada macro una
// rama que sale del tronco el día que empieza y sube hasta el día que termina,
// y cada micro un punto en su día sobre esa rama.
import { addDays, diffDays, fmtCorto, hoyISO } from './domain.js';

// «8 al 13 ene» si es el mismo mes; «30 dic al 6 ene» si no.
const rangoCorto = (a, b) => {
  if (!b || a === b) return fmtCorto(a);
  return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8, 10))} al ${fmtCorto(b)}` : `${fmtCorto(a)} al ${fmtCorto(b)}`;
};
import { arbolDelProyecto, proyectosConArbol } from './ramas.js';

export const MEDIDAS_BOSQUE = {
  regla: 76, // la misma regla del árbol
  arriba: 24, abajo: 24,
  borde: 20, // aire dentro de cada columna
  salida: 24, // del tronco al primer carril
  carril: 30, // entre una rama y la siguiente
  guia: 36, // de la última rama a la columna de nombres
  margen: 20, // entre un proyecto y el siguiente
  nombres: 250, // ancho mínimo de la columna de nombres
  nombresMax: 340,
  linea: 14, // alto de una línea del nombre
};

const partir = (texto, max, tope = 3) => {
  // Una palabra más larga que la línea se parte: el nombre nunca se sale de su columna.
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean)
    .flatMap((p) => (p.length <= max ? [p] : p.match(new RegExp(`.{1,${Math.max(1, max - 1)}}`, 'g')).map((t, i, a) => (i < a.length - 1 ? `${t}-` : t))));
  const salida = [];
  for (const p of palabras) {
    const u = salida[salida.length - 1];
    if (u != null && `${u} ${p}`.length <= max) salida[salida.length - 1] = `${u} ${p}`;
    else salida.push(p);
  }
  if (salida.length <= tope) return salida;
  const resto = salida.slice(tope - 1).join(' ');
  return [...salida.slice(0, tope - 1), `${resto.slice(0, max - 1).trimEnd()}…`];
};

const libre = (ocupado, a, b) => ocupado.every(([x, y]) => b <= x || a >= y);

// Rediseño (dueño, 20 dic: «se ve bastante fea», «siempre con nombres»): cada
// proyecto es una columna con su tronco a la izquierda, las ramas a un solo
// lado en carriles angostos y, a la derecha, una columna de nombres alineada.
// Cada nombre va a la altura del último día de su macro (o lo más cerca que
// permita el de arriba) y una guía fina lo une con la punta de su rama.
export function bosqueDeProyectos(data, { pxDia = 12, hoy = hoyISO(), ids = null, anchoVisible = 0 } = {}) {
  const M = MEDIDAS_BOSQUE;
  const proyectos = proyectosConArbol(data, hoy).filter((p) => !ids || ids.includes(p.id));
  const arboles = proyectos
    .map((p) => arbolDelProyecto(data, p.id, { pxDia: 10, hoy }))
    .filter((a) => a && !a.vacio);
  if (!arboles.length) return { vacio: true };
  const desde = arboles.map((a) => a.desde).sort()[0];
  const hasta = arboles.map((a) => a.hasta).sort().at(-1);
  const y = (fecha) => M.arriba + diffDays(fecha, hasta) * pxDia;
  let alto = M.arriba + (diffDays(desde, hasta) + 1) * pxDia + M.abajo;

  // Primero los carriles de cada proyecto; con eso se sabe cuánto ancho queda
  // para los nombres y todas las columnas de nombres miden lo mismo.
  const conCarriles = arboles.map((a) => {
    const ramas = [...a.ramas].sort((r, s) => (r.inicio < s.inicio ? -1 : r.inicio > s.inicio ? 1 : r.fin > s.fin ? -1 : 1));
    // Cada rama va al carril libre donde menos se cruza (dueño, 20 dic: en
    // DCI «se ve bastante confuso»): su brazo cruza las subidas de los
    // carriles de adentro y su subida cruza los brazos de los de afuera.
    const carriles = [];
    const brazos = []; // { y, j }
    const puestas = ramas.map((r) => {
      const tramo = [y(r.fin) - 5, y(r.inicio) + pxDia + 5];
      const yb = y(r.inicio) + pxDia / 2;
      let mejor = null;
      for (let j = 0; j <= carriles.length; j += 1) {
        if (j < carriles.length && !libre(carriles[j], ...tramo)) continue;
        const adentro = carriles.slice(0, j).filter((c) => !libre(c, yb - 1, yb + 1)).length;
        const afuera = brazos.filter((b) => b.j > j && b.y > tramo[0] && b.y < tramo[1]).length;
        const costo = adentro + afuera + (j === carriles.length ? 0.5 : 0);
        if (!mejor || costo < mejor.costo) mejor = { j, costo };
      }
      const { j } = mejor;
      if (j === carriles.length) carriles.push([]);
      carriles[j].push(tramo);
      brazos.push({ y: yb, j });
      return { r, j };
    });
    return { a, puestas, n: Math.max(1, carriles.length) };
  });
  const fijo = (c) => 2 * M.borde + M.salida + (c.n - 1) * M.carril + M.guia;
  const usado = M.regla + conCarriles.reduce((n, c) => n + fijo(c) + M.margen, M.margen);
  const anchoNombres = Math.round(Math.min(M.nombresMax, Math.max(M.nombres, anchoVisible ? (anchoVisible - usado - 2) / conCarriles.length : M.nombres)));
  const caracteres = Math.floor((anchoNombres - 8) / 7);

  let x = M.regla + M.margen;
  const columnas = conCarriles.map(({ a, puestas, n }) => {
    const troncoX = x + M.borde + 3;
    const xNombres = troncoX + M.salida + (n - 1) * M.carril + M.guia;
    const ancho = xNombres + anchoNombres + M.borde - x;
    // Los nombres, de arriba (lo más tardío) hacia abajo, sin pisarse.
    const orden = [...puestas].sort((p, q) => (p.r.fin > q.r.fin ? -1 : p.r.fin < q.r.fin ? 1 : p.r.inicio > q.r.inicio ? -1 : 1));
    let piso = -Infinity;
    const etiquetas = new Map();
    for (const { r } of orden) {
      const lineas = partir(r.nombre, caracteres);
      const altoE = lineas.length * M.linea + 14;
      const ideal = y(r.fin) + 1;
      const top = Math.max(ideal, piso + 8);
      etiquetas.set(r.id, { lineas, top, alto: altoE });
      piso = top + altoE;
    }
    alto = Math.max(alto, piso + M.abajo);
    const ramasB = puestas.map(({ r, j }) => {
      const xr = troncoX + M.salida + j * M.carril;
      const ys = y(r.inicio) + pxDia / 2;
      const ye = y(r.fin) + 2;
      const e = etiquetas.get(r.id);
      const yl = e.top + 9; // a la altura de la primera línea del nombre
      const xg = xNombres - 6;
      const puntos = r.hojas
        .filter((h) => h.inicio)
        .map((h) => ({ id: h.id, kind: h.kind, nombre: h.kind === 'entregable' ? h.titulo : h.nombre, inicio: h.inicio, fin: h.fin ?? h.inicio, entrega: Boolean(h.entrega || h.kind === 'entregable'), estado: h.estado, quienes: h.quienes, y: y(h.fin ?? h.inicio) + pxDia / 2 }));
      const curva = Math.min(5, (ys - ye) / 2);
      return {
        id: r.id, kind: 'macro', nombre: r.nombre, inicio: r.inicio, fin: r.fin, estado: r.estado, atrasada: r.atrasada,
        quienes: r.quienes, quienesIds: r.quienesIds, hojas: r.hojas, x: xr, ys, ye,
        // Brazo recto del tronco, giro redondo y subida hasta el último día.
        d: `M ${troncoX} ${ys} H ${xr - curva} Q ${xr} ${ys} ${xr} ${ys - curva} V ${ye}`,
        // Guía de la punta al nombre: recta si están a la misma altura; si el
        // nombre bajó, una curva suave al final.
        guia: Math.abs(yl - ye) < 1 ? `M ${xr + 4} ${ye} H ${xg}` : `M ${xr + 4} ${ye} H ${xg - 14} C ${xg - 6} ${ye}, ${xg - 8} ${yl}, ${xg} ${yl}`,
        etiqueta: { x: xNombres, top: e.top, lineas: e.lineas, fecha: rangoCorto(r.inicio, r.fin) },
        puntos,
      };
    });
    const inicioP = a.ramas.map((r) => r.inicio).concat(a.tramos.map((t) => t.inicio)).sort()[0];
    const finP = [a.proyecto.deadline, ...a.ramas.map((r) => r.fin), ...a.tramos.map((t) => t.fin)].filter(Boolean).sort().at(-1);
    // El tronco llega siempre hasta la fecha final (dueño, 20 dic: «¿por qué
    // aquí no llega al cierre?»): el último tramo se estira hasta tocar su aro
    // y cada tramo empieza donde termina el anterior, sin huecos.
    const fases = [...a.tramos].sort((p, q) => (p.inicio < q.inicio ? -1 : p.inicio > q.inicio ? 1 : 0));
    const yAro = a.proyecto.deadline ? y(a.proyecto.deadline) + 3 : y(finP);
    const tramos = fases.map((t, i) => {
      const sig = fases[i + 1];
      const yCopa = sig ? Math.min(y(t.fin), y(sig.inicio) + pxDia) : Math.min(y(t.fin), yAro);
      return { id: t.id, nombre: t.nombre, inicio: t.inicio, fin: t.fin, indice: t.indice, yCopa, yBase: y(t.inicio) + pxDia };
    });
    // Micros y entregas sin macro: puntos sobre el propio tronco.
    const sueltas = (a.hojasDelTronco ?? []).filter((h) => h.inicio).map((h) => ({
      id: h.id, kind: h.kind, nombre: h.kind === 'entregable' ? h.titulo : h.nombre, inicio: h.inicio, fin: h.fin ?? h.inicio,
      entrega: Boolean(h.entrega || h.kind === 'entregable'), estado: h.estado, quienes: h.quienes, y: y(h.fin ?? h.inicio) + pxDia / 2,
    }));
    const columna = {
      proyecto: a.proyecto, x, ancho, troncoX, xNombres, ramas: ramasB, tramos, sueltas,
      tronco: { y0: y(finP), y1: y(inicioP) + pxDia },
      inicio: inicioP, fin: finP,
      final: a.proyecto.deadline ? { fecha: a.proyecto.deadline, y: y(a.proyecto.deadline) } : null,
    };
    x += ancho + M.margen;
    return columna;
  });

  const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const dias = [];
  const meses = [];
  const lunes = [];
  for (let f = desde; f <= hasta; f = addDays(f, 1)) {
    const dow = new Date(`${f}T12:00:00`).getDay();
    dias.push({ fecha: f, y: y(f), numero: Number(f.slice(8, 10)), corto: DIAS_CORTOS[dow], lunes: dow === 1, finde: dow === 0 || dow === 6 });
    if (f.endsWith('-01')) meses.push({ fecha: f, y: y(f) + pxDia });
    if (dow === 1) lunes.push({ fecha: f, y: y(f) + pxDia });
  }
  return {
    vacio: false, desde, hasta, pxDia, y, alto, ancho: x, regla: M.regla, columnas, dias, meses, lunes,
    hoy: hoy >= desde && hoy <= hasta ? { fecha: hoy, y: y(hoy) + pxDia / 2 } : null,
  };
}

// Lo que cae en un día, proyecto por proyecto: las macros en curso y las micros de ese día.
export function enElDia(bosque, fecha) {
  const cae = (x) => x.inicio && x.inicio <= fecha && (x.fin ?? x.inicio) >= fecha;
  return bosque.columnas.map((c) => ({
    proyecto: c.proyecto,
    piezas: [
      ...c.ramas.filter((r) => cae(r) || r.puntos.some(cae)).map((r) => ({ macro: r, puntos: r.puntos.filter(cae) })),
      ...(c.sueltas.some(cae) ? [{ macro: null, puntos: c.sueltas.filter(cae) }] : []),
    ],
  })).filter((g) => g.piezas.length);
}
