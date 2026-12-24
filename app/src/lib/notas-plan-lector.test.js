import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearLector } from './notas-plan/lector.js';
import { crearPlan } from './notas-plan/plan.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { EQUIPO, esHabil, HOY, PROYECTOS, YO } from './notas-plan/pruebas/plan-de-prueba.js';

const lector = crearLector({ hoy: HOY, esHabil, equipo: EQUIPO, yo: YO });
const plan = crearPlan({ hoy: HOY, esHabil });

// Lo que se leyó, en una línea: "mover:cod:2", "pend:Samuel:2026-12-28".
const enCorto = ({ op: o }, s) => {
  const t = s.t.find((x) => x.id === o.t);
  const quien = Array.isArray(o.r) ? o.r.join('+') : o.r;
  const dia = Number.isFinite(o.v) ? `:${aIso(o.v)}` : '';
  switch (o.o) {
    case 'fin': return t.b === o.v ? null : `fin:${o.t}${dia}`;
    case 'ini': return t.a === o.v ? null : `ini:${o.t}${dia}`;
    case 'mover': return `mover:${o.t}:${o.k}`;
    case 'hecho': return `hecho:${o.t}${dia}`;
    case 'espera': return `espera:${String(o.de).replaceAll(' ', '_')}${dia}`;
    case 'pend': return `pend:${quien || '-'}${dia}`;
    case 'cambia': return `cambia:${o.id}${dia}`;
    case 'llego': case 'hechop': case 'sigue': return `${o.o}:${o.id}`;
    case 'dec': return 'dec';
    case 'resp': return t.r === quien ? null : `resp:${o.t}:${quien}`;
    case 'sobre': return null;
    case 'siguen': return `siguen:${o.v}`;
    default: return `${o.o}:${o.t}`;
  }
};
const leido = (id, texto) => lector.leer(PROYECTOS[id], texto).map((x) => enCorto(x, PROYECTOS[id])).filter(Boolean).sort();

const casos = [];
{
  let id = null;
  for (const linea of readFileSync(new URL('./notas-plan/pruebas/frases.txt', import.meta.url), 'utf8').split('\n')) {
    if (!linea || linea[0] === '#') continue;
    if (linea[0] === '@') { id = linea.slice(1); continue; }
    const [frase, esperado = ''] = linea.split(/\s=>\s?/);
    casos.push({ id, texto: frase.replace(/\\n/g, '\n'), esperado: esperado.trim().split(/\s+/).filter(Boolean).sort() });
  }
}

test('cada frase del banco se lee como la leería una persona', () => {
  const mal = casos.map((c) => ({ ...c, salio: leido(c.id, c.texto) })).filter((c) => c.salio.join() !== c.esperado.join());
  assert.equal(mal.length, 0, mal.map((c) => `\n  ${c.id} ${JSON.stringify(c.texto)}\n    esperado ${c.esperado.join(' ') || 'nada'}\n    leído    ${c.salio.join(' ') || 'nada'}`).join(''));
});

test('a medio escribir no falla ni deja fechas imposibles', () => {
  for (const { id, texto } of casos.filter((_, i) => i % 3 === 0)) {
    for (let i = 1; i <= texto.length; i += 1) {
      const parte = texto.slice(0, i);
      const base = PROYECTOS[id];
      lector.piezas(base, parte);
      const lecturas = lector.leer(base, parte);
      for (const x of lecturas) assert.ok(!x.v || (x.v.i >= 0 && x.v.i + x.v.l <= i), `marca fuera del texto: ${parte}`);
      for (const t of plan.conCambios(base, lecturas).t) assert.ok(Number.isFinite(t.a) && t.b >= t.a, `barra al revés en "${parte}"`);
    }
  }
});

test('en enero, un día de fin de año es el que pasó y uno de setiembre, el que viene', () => {
  const deEnero = crearLector({ hoy: deIso('2027-01-04'), esHabil, equipo: EQUIPO, yo: YO });
  const dia = (frase) => aIso(deEnero.leer(Object.values(PROYECTOS)[0], frase)[0].op.v);
  assert.equal(dia('El informe se entregó el 28 de diciembre'), '2026-12-28');
  assert.equal(dia('El informe se entregó a fines de diciembre'), '2026-12-31');
  assert.equal(dia('El informe final va a fines de setiembre'), '2027-09-30');
  assert.equal(dia('El informe final va a fines de agosto'), '2027-08-31');
});
