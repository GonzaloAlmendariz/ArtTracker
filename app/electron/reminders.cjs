const MAX_ITEMS = 200;
const MAX_FUTURE_MS = 22 * 86400000;
const MAX_TIMER_MS = 0x7fffffff;

const cleanText = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

function validateReminderSchedule(input, nowMs = Date.now()) {
  if (!Array.isArray(input) || input.length > MAX_ITEMS) {
    throw new TypeError('La agenda de recordatorios excede el límite permitido.');
  }
  const seen = new Set();
  return input.map((item) => {
    const id = cleanText(item?.id, 180);
    const title = cleanText(item?.title, 120);
    const body = cleanText(item?.body, 280);
    const whenMs = Date.parse(item?.when);
    if (!id || !title || !Number.isFinite(whenMs)) {
      throw new TypeError('Un recordatorio contiene campos inválidos.');
    }
    if (seen.has(id)) throw new TypeError('La agenda contiene recordatorios duplicados.');
    seen.add(id);
    if (whenMs <= nowMs || whenMs - nowMs > MAX_FUTURE_MS) {
      throw new RangeError('Un recordatorio está fuera de la ventana programable.');
    }
    return { id, title, body, when: new Date(whenMs).toISOString(), whenMs };
  }).sort((a, b) => a.whenMs - b.whenMs || a.title.localeCompare(b.title));
}

function createReminderScheduler({ notify, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
  const timers = new Map();
  const clear = () => {
    for (const timer of timers.values()) clearTimer(timer);
    timers.clear();
  };
  const sync = (input) => {
    const nowMs = now();
    const reminders = validateReminderSchedule(input, nowMs);
    clear();
    for (const reminder of reminders) {
      const delay = Math.min(reminder.whenMs - nowMs, MAX_TIMER_MS);
      const timer = setTimer(() => {
        timers.delete(reminder.id);
        notify(reminder);
      }, delay);
      timer?.unref?.();
      timers.set(reminder.id, timer);
    }
    return reminders.length;
  };
  return { clear, sync, size: () => timers.size };
}

module.exports = { createReminderScheduler, validateReminderSchedule };
