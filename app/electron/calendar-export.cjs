const MAX_CALENDAR_BYTES = 5 * 1024 * 1024;

function validateCalendarExport(content) {
  if (typeof content !== 'string') throw new TypeError('El calendario debe ser texto iCalendar.');
  if (Buffer.byteLength(content, 'utf8') > MAX_CALENDAR_BYTES) {
    throw new RangeError('El calendario supera el límite seguro de 5 MB.');
  }
  if (content.includes('\0') || !content.startsWith('BEGIN:VCALENDAR\r\n') || !content.endsWith('END:VCALENDAR\r\n')) {
    throw new TypeError('El contenido no es un calendario iCalendar válido.');
  }
  return content;
}

function safeCalendarName(name) {
  const clean = String(name || 'arttracker-agenda.ics')
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 120)
    .toLowerCase();
  return clean.endsWith('.ics') ? clean : `${clean}.ics`;
}

module.exports = { MAX_CALENDAR_BYTES, safeCalendarName, validateCalendarExport };
