import test from 'node:test';
import assert from 'node:assert/strict';
import { arbolDelProyecto, lineas, proyectosConArbol } from './ramas.js';

const data = {
  responsables: [{ id: 'u', nombre: 'Ulises Ramos' }],
  proyectos: [{ id: 'p', nombre: 'Acreditación', estado: 'activo', deadline: '2027-01-30', entregables: [{ id: 'e', macroId: 'm2', nombre: 'Informe', fecha: '2027-01-20' }],
    etapas: [{ id: 'f1', nombre: 'Diseño', inicio: '2026-12-01', fin: '2026-12-20' }, { id: 'f2', nombre: 'Ejecución', inicio: '2026-12-21', fin: '2027-01-30' }] }],
  macros: [
    { id: 'm1', proyectoId: 'p', nombre: 'Instrumento', inicio: '2026-12-01', fin: '2026-12-18', responsableIds: ['u'] },
    { id: 'm2', proyectoId: 'p', nombre: 'Tablas', inicio: '2026-12-21', fin: '2027-01-20', responsableIds: ['u'] },
    { id: 'm3', proyectoId: 'p', nombre: 'Campo', inicio: '2026-12-22', fin: '2027-01-10' },
  ],
  micros: [
    { id: 'a', proyectoId: 'p', macroId: 'm2', nombre: 'Borrador', fecha: '2026-12-23', dias: 1 },
    { id: 'b', proyectoId: 'p', macroId: 'm2', nombre: 'Entrega final', fecha: '2026-12-24', dias: 1 },
    { id: 'c', proyectoId: 'p', nombre: 'Suelta', fecha: '2027-01-05', dias: 1 },
  ],
};

test('ramas: el árbol crece hacia arriba; fases en el tronco, macros como ramas y micros como hojas', () => {
  const arbol = arbolDelProyecto(data, 'p', { pxDia: 10, hoy: '2026-12-18' });
  assert.deepEqual(arbol.tramos.map((t) => t.nombre), ['Diseño', 'Ejecución']);
  // El tiempo sube: más tarde, más arriba (y menor).
  assert.ok(arbol.y('2027-01-01') < arbol.y('2026-12-01'));
  assert.ok(arbol.raiz > arbol.copa);
  const tablas = arbol.ramas.find((r) => r.id === 'm2');
  assert.deepEqual(tablas.hojas.map((h) => h.nombre), ['Borrador', 'Entrega final', 'Informe']);
  assert.equal(tablas.hojas[2].kind, 'entregable');
  assert.deepEqual(tablas.quienes, ['Ulises']);
  // La rama sube: su punta está por encima de donde nace, y hacia su lado.
  assert.ok(tablas.punta.y < tablas.yBase);
  assert.ok((tablas.punta.x - arbol.troncoX) * tablas.lado > 0);
  // Las etiquetas de hojas seguidas no se pisan (la de después va más arriba).
  assert.ok(tablas.hojas[0].yEtiqueta - tablas.hojas[1].yEtiqueta >= 31);
  // Tablas y Campo conviven: van a lados distintos (ninguna abre una segunda columna).
  assert.notEqual(arbol.ramas.find((r) => r.id === 'm2').lado, arbol.ramas.find((r) => r.id === 'm3').lado);
  assert.equal(arbol.hojasDelTronco[0].nombre, 'Suelta');
  assert.equal(arbol.hoy.fecha, '2026-12-18');
});

test('ramas: nombres largos en líneas; sin plan queda vacío; primero el trabajo próximo', () => {
  assert.deepEqual(lineas('Reporte de control de calidad: rechazos por encuestador', 30), ['Reporte de control de calidad:', 'rechazos por encuestador']);
  // Una palabra sin espacios más larga que la línea ocupa varias líneas, como en pantalla.
  assert.deepEqual(lineas('a'.repeat(25), 10, Infinity), ['a'.repeat(10), 'a'.repeat(10), 'a'.repeat(5)]);
  assert.equal(arbolDelProyecto({ proyectos: [{ id: 'x', nombre: 'X' }] }, 'x').vacio, true);
  assert.deepEqual(proyectosConArbol(data, '2026-12-18').map((p) => p.id), ['p']);
});

test('ramas: dos micros del mismo día quedan en hojas separadas (cada una se toca sola)', () => {
  const mismoDia = { ...data, micros: [
    { id: 'x', proyectoId: 'p', macroId: 'm2', nombre: 'Uno', fecha: '2026-12-28', dias: 1 },
    { id: 'y', proyectoId: 'p', macroId: 'm2', nombre: 'Dos', fecha: '2026-12-28', dias: 1 },
    { id: 'z', proyectoId: 'p', macroId: 'm2', nombre: 'Tres', fecha: '2026-12-28', dias: 1 },
  ] };
  for (const angosto of [false, 390]) {
    const arbol = arbolDelProyecto(mismoDia, 'p', { pxDia: 7, hoy: '2026-12-18', angosto });
    const hojas = arbol.ramas.find((r) => r.id === 'm2').hojas.filter((h) => h.kind === 'micro');
    const alturas = hojas.map((h) => h.y).sort((a, b) => a - b);
    for (let i = 1; i < alturas.length; i += 1) assert.ok(alturas[i] - alturas[i - 1] >= 18, `hojas a ${alturas.join(', ')}`);
  }
});

test('ramas: el lado de las hojas del tronco deja sitio también para su línea de detalle', () => {
  const corta = { ...data, micros: [{ id: 's', proyectoId: 'p', nombre: 'X', fecha: '2027-01-05', dias: 2, responsableIds: ['u'] }] };
  const arbol = arbolDelProyecto(corta, 'p', { pxDia: 10, hoy: '2026-12-18' });
  const lado = arbol.ladoTronco;
  const hoja = arbol.hojasDelTronco[0];
  // «Ulises · 5 ene al 6 ene» cabe entre la etiqueta y la regla (o el borde).
  const ancho = ('Ulises'.length + 20) * 6.2;
  if (lado < 0) assert.ok(hoja.xEtiqueta - ancho >= arbol.regla, `${hoja.xEtiqueta} - ${ancho} < ${arbol.regla}`);
  else assert.ok(hoja.xEtiqueta + ancho <= arbol.ancho, `${hoja.xEtiqueta} + ${ancho} > ${arbol.ancho}`);
});

test('ramas: ningún brazo cruza la subida de otra rama de su lado (proyecto denso)', () => {
  const dias = ['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-08', '2026-12-10', '2026-12-12', '2026-12-15', '2026-12-17'];
  const denso = { ...data, micros: [], macros: dias.map((inicio, i) => ({ id: `d${i}`, proyectoId: 'p', nombre: `Macro número ${i} con un nombre largo de verdad`, inicio, fin: i % 3 === 0 ? '2027-01-20' : `2026-12-${String(Number(inicio.slice(8)) + 6).padStart(2, '0')}` })) };
  for (const opciones of [{}, { medio: true }, { nombresMicros: true }, { angosto: 390 }]) {
    const arbol = arbolDelProyecto(denso, 'p', { pxDia: 8, hoy: '2026-12-18', ...opciones });
    for (const a of arbol.ramas) for (const b of arbol.ramas) {
      if (a === b || a.lado !== b.lado) continue;
      // El brazo de «a» llega más lejos que la subida de «b» y pasa a su altura: cruce.
      const masLejos = Math.abs(a.punta.x - arbol.troncoX) > Math.abs(b.punta.x - arbol.troncoX);
      assert.ok(!(masLejos && a.yBase < b.yBase && a.yBase > b.punta.y), `${JSON.stringify(opciones)}: ${a.nombre} cruza ${b.nombre}`);
    }
  }
});

test('ramas: en el teléfono, las tarjetas de macros del mismo día nunca se tapan', () => {
  const macros = Array.from({ length: 12 }, (_, i) => ({ id: `t${i}`, proyectoId: 'p', nombre: `Macro ${i}`, inicio: '2026-12-01', fin: '2026-12-02' }));
  const micros = macros.flatMap((m) => Array.from({ length: 5 }, (_, j) => ({ id: `${m.id}-${j}`, proyectoId: 'p', macroId: m.id, nombre: `M${j}`, fecha: '2026-12-01', dias: 1 })));
  const arbol = arbolDelProyecto({ ...data, macros, micros }, 'p', { pxDia: 60, hoy: '2026-12-18', angosto: 390, nombresMicros: true });
  const cajas = arbol.ramas.map(({ etiqueta: e }) => ({ x1: e.x, x2: e.x + e.ancho, y1: e.y - 12, y2: e.y - 12 + e.alto }));
  cajas.forEach((a, i) => cajas.slice(i + 1).forEach((b, j) => {
    assert.ok(!(a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2), `tarjetas ${i} y ${i + 1 + j} se tapan`);
  }));
});

test('ramas: en el teléfono, el mismo árbol de la Mac: ramas a la derecha, a la medida y una columna que llena el ancho', () => {
  const macros = [{ id: 'a', proyectoId: 'p', nombre: 'Base', inicio: '2026-12-21', fin: '2026-12-23' }, { id: 'b', proyectoId: 'p', nombre: 'Informe', inicio: '2027-01-11', fin: '2027-01-15' }];
  const arbol = arbolDelProyecto({ ...data, macros, micros: [] }, 'p', { pxDia: 22, hoy: '2026-12-18', angosto: 358 });
  assert.equal(arbol.ancho, 358);
  for (const r of arbol.ramas) assert.ok(r.lado === 1 && r.etiqueta.aMedida && r.etiqueta.ancho > 230, `${r.nombre}: ${r.etiqueta.ancho}`);
});

test('ramas: una micro de varios días se lee a la altura de su punto, el último día', () => {
  const macros = [{ id: 'a', proyectoId: 'p', nombre: 'Campo', inicio: '2026-12-21', fin: '2027-01-08' }];
  const micros = [{ id: 'x', proyectoId: 'p', macroId: 'a', nombre: 'Piloto', fecha: '2026-12-22', dias: 3 }];
  const arbol = arbolDelProyecto({ ...data, macros, micros, entregables: [] }, 'p', { pxDia: 60, hoy: '2026-12-22', angosto: 358 });
  const { fila } = arbol.ramas[0].etiqueta.micros[0];
  assert.ok(fila.varios && fila.calza && fila.aire > 0);
  assert.ok(Math.abs(fila.top + (fila.alto - fila.aire) / 2 - (fila.hasta + fila.paso / 2)) < 0.01);
});

test('ramas: en proyectos al azar, ninguna tarjeta se sale, tapa otra ni la cruza una rama ajena', () => {
  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const sumar = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const palabras = 'revisión del informe final con análisis de la base y envío al cliente'.split(' ');
  const nombre = (n) => Array.from({ length: n }, () => palabras[Math.floor(azar() * palabras.length)]).join(' ');
  for (let caso = 0; caso < 60; caso += 1) {
    const macros = Array.from({ length: 3 + Math.floor(azar() * 10) }, (_, i) => {
      const inicio = sumar('2026-12-20', Math.floor(azar() * 60));
      return { id: `z${i}`, proyectoId: 'p', nombre: nombre(2 + Math.floor(azar() * 7)), inicio, fin: sumar(inicio, Math.floor(azar() * 14)), responsableIds: ['u'] };
    });
    const micros = macros.flatMap((m) => Array.from({ length: Math.floor(azar() * 6) }, (_, j) => ({ id: `${m.id}-${j}`, proyectoId: 'p', macroId: m.id, nombre: nombre(1 + Math.floor(azar() * 6)), fecha: sumar(m.inicio, Math.floor(azar() * 5)), dias: 1, responsableIds: ['u'] })));
    const datos = { ...data, macros, micros };
    for (const opciones of [{}, { medio: true }, { compacto: true }, { angosto: 390 }]) for (const nombresMicros of [true, false]) {
      const arbol = arbolDelProyecto(datos, 'p', { pxDia: 22, hoy: '2026-12-18', nombresMicros, ...opciones });
      const caja = (r) => ({ x1: r.etiqueta.x, x2: r.etiqueta.x + r.etiqueta.ancho, y1: r.etiqueta.y - 12, y2: r.etiqueta.y - 12 + r.etiqueta.alto });
      const donde = `caso ${caso} ${JSON.stringify(opciones)} micros=${nombresMicros}`;
      for (const r of arbol.ramas) {
        const c = caja(r);
        assert.ok(c.x1 >= arbol.regla + (arbol.carril ?? 0) - 0.5 && c.x2 <= arbol.ancho + 0.5, `${donde}: la tarjeta se sale`);
        for (const s of arbol.ramas) {
          if (s === r) continue;
          assert.ok(!(s.punta.x > c.x1 && s.punta.x < c.x2 && s.punta.y < c.y2 && s.yBase > c.y1), `${donde}: una subida cruza una tarjeta`);
          const [xa, xb] = [Math.min(arbol.troncoX, s.punta.x), Math.max(arbol.troncoX, s.punta.x)];
          assert.ok(!(s.yBase > c.y1 && s.yBase < c.y2 && xb > c.x1 && xa < c.x2), `${donde}: un brazo cruza una tarjeta`);
          const d = caja(s);
          if (s.id > r.id) assert.ok(!(d.x1 < c.x2 && c.x1 < d.x2 && d.y1 < c.y2 && c.y1 < d.y2), `${donde}: dos tarjetas se tapan`);
        }
      }
    }
  }
});
