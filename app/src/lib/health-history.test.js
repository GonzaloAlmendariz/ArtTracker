import test from 'node:test';
import assert from 'node:assert/strict';
import { carteraFicticia } from './fixtures/cartera-ficticia.js';
import { migrarDatos } from './domain.js';
import { evaluarSaludCartera } from './project-health.js';
import { proyectosOperativos } from './project-lifecycle.js';
import { evaluarGobernanzaCartera } from './responsibility-governance.js';
import { analizarTendenciaSalud, crearCorteSalud } from './health-history.js';

test('captura un corte compacto y reproducible de salud y gobernanza', () => {
  const data = migrarDatos(carteraFicticia());
  const corte = crearCorteSalud(data, '2026-07-18', new Date('2026-07-18T15:30:00-05:00'));
  const gobernanza = evaluarGobernanzaCartera(data);
  assert.equal(corte.version, 2);
  assert.equal(corte.fecha, '2026-07-18');
  assert.equal(corte.creadoEn, '2026-07-18T20:30:00.000Z');
  assert.equal(corte.proyectos.length, proyectosOperativos(data.proyectos).length);
  assert.equal(corte.gobernanza.completos, gobernanza.completos);
  assert.equal(corte.nivelSalud, corte.estado);
  assert.ok(corte.proyectos.every((proyecto) =>
    Number.isInteger(proyecto.puntaje) && proyecto.nivelSalud === proyecto.estado));
});

test('compara contra el último corte sin duplicar la fecha actual en la serie', () => {
  const data = migrarDatos(carteraFicticia());
  const salud = evaluarSaludCartera(data, '2026-07-18');
  data.cortesSalud = [{
    fecha: '2026-07-11', puntaje: salud.puntaje - 3, estado: 'vigilado',
    proyectos: salud.proyectos.map((proyecto) => ({ proyectoId: proyecto.proyectoId, puntaje: proyecto.puntaje - 2, estado: proyecto.estado })),
  }, {
    fecha: '2026-07-18', puntaje: salud.puntaje - 1, nivelSalud: 'vigilado',
    proyectos: salud.proyectos.map((proyecto) => ({
      proyectoId: proyecto.proyectoId,
      puntaje: proyecto.puntaje - 1,
      nivelSalud: proyecto.nivelSalud,
    })),
  }];
  const tendencia = analizarTendenciaSalud(data, salud, '2026-07-18');
  assert.equal(tendencia.delta, 1);
  assert.equal(tendencia.direccion, 'mejora');
  assert.equal(tendencia.serie.filter((corte) => corte.fecha === '2026-07-18').length, 1);
  assert.ok(tendencia.cambiosProyecto.every((proyecto) => proyecto.delta === 1));
  assert.equal(tendencia.ultimo.nivelSalud, 'vigilado');
  assert.equal(tendencia.ultimo.estado, 'vigilado');
  assert.ok(tendencia.ultimo.proyectos.every((proyecto) => proyecto.nivelSalud === proyecto.estado));
});
