const test = require('node:test');
const assert = require('node:assert/strict');
const { createReminderScheduler, validateReminderSchedule } = require('./reminders.cjs');

const NOW = Date.parse('2026-07-18T12:00:00.000Z');
const sample = (id, minutes = 15) => ({
  id, title: `Aviso ${id}`, body: 'Seguimiento Pulso',
  when: new Date(NOW + minutes * 60000).toISOString(),
});

test('valida límites, duplicados y horizonte del plan nativo', () => {
  assert.equal(validateReminderSchedule([sample('uno')], NOW).length, 1);
  assert.throws(() => validateReminderSchedule([sample('uno'), sample('uno')], NOW), /duplicados/);
  assert.throws(() => validateReminderSchedule([{ ...sample('uno'), when: 'ayer' }], NOW), /inválidos/);
  assert.throws(() => validateReminderSchedule([sample('lejano', 23 * 24 * 60)], NOW), /ventana/);
});

test('reemplaza temporizadores sin duplicarlos y dispara la notificación', () => {
  const programados = [];
  const cancelados = [];
  const notificados = [];
  const scheduler = createReminderScheduler({
    notify: (reminder) => notificados.push(reminder.id),
    now: () => NOW,
    setTimer: (fn, delay) => {
      const timer = { fn, delay, unref() {} };
      programados.push(timer);
      return timer;
    },
    clearTimer: (timer) => cancelados.push(timer),
  });

  assert.equal(scheduler.sync([sample('uno'), sample('dos', 30)]), 2);
  assert.deepEqual(programados.map((timer) => timer.delay), [15 * 60000, 30 * 60000]);
  assert.equal(scheduler.sync([sample('tres', 45)]), 1);
  assert.equal(cancelados.length, 2);
  programados.at(-1).fn();
  assert.deepEqual(notificados, ['tres']);
  assert.equal(scheduler.size(), 0);
});
