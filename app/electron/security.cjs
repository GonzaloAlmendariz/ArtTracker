function safeExternalUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || !url.hostname) return null;
    if (url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

// Calendario externo (M8b): solo la dirección iCal de Google Calendar por
// https. La misma regla que esDireccionGoogleCalendar en src/lib/ics-lectura.js.
function safeGoogleIcalUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.hostname !== 'calendar.google.com') return null;
    if (url.username || url.password || url.port) return null;
    if (!url.pathname.startsWith('/calendar/ical/') || !url.pathname.endsWith('.ics')) return null;
    return url.href;
  } catch {
    return null;
  }
}

// Descarga el calendario con tope de tiempo y de tamaño. Nunca lanza: la capa
// externa es un extra y su falla no debe romper el Calendario.
async function leerCalendarioExterno(value, { fetchImpl = globalThis.fetch, timeoutMs = 10000, maxBytes = 5 * 1024 * 1024 } = {}) {
  const url = safeGoogleIcalUrl(value);
  if (!url) return { ok: false, error: 'La dirección no es un calendario iCal de Google.' };
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), timeoutMs);
  try {
    const respuesta = await fetchImpl(url, { signal: control.signal, redirect: 'error', headers: { Accept: 'text/calendar' } });
    if (!respuesta.ok) return { ok: false, error: `Google respondió ${respuesta.status}.` };
    const texto = await respuesta.text();
    if (texto.length > maxBytes) return { ok: false, error: 'El calendario es demasiado grande.' };
    if (!texto.includes('BEGIN:VCALENDAR')) return { ok: false, error: 'La respuesta no es un calendario.' };
    return { ok: true, texto };
  } catch (error) {
    return { ok: false, error: error?.name === 'AbortError' ? 'Google tardó demasiado en responder.' : 'No se pudo conectar con Google Calendar.' };
  } finally {
    clearTimeout(reloj);
  }
}

module.exports = { safeExternalUrl, safeGoogleIcalUrl, leerCalendarioExterno };
