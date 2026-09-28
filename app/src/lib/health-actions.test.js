import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANES_RECUPERACION } from './health-actions.js';

// Los consejos solo aparecen cuando el factor está activo, así que qa:jerga
// casi nunca los ve en la demo: se revisan aquí.
test('los consejos de recuperación están en lenguaje llano', () => {
  const jerga = /reasignaci[oó]n segura|trabajo t[aá]ctico|pico previsto|ajustes? seguros?|presi[oó]n de capacidad/i;
  for (const [id, plan] of Object.entries(PLANES_RECUPERACION)) {
    assert.doesNotMatch(plan.accion, jerga, `consejo de ${id}`);
    assert.doesNotMatch(plan.label, jerga, `nombre de ${id}`);
  }
});
