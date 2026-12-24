// Correo de resumen diario (versión 2, tanda 10): lo que te toca hoy y las
// novedades que no has visto, en un correo corto que llega a la hora en que
// empieza tu jornada. Puro: arma asunto, texto y HTML; el servidor decide
// cuándo y a quién (servicios/web/src/resumen-diario.js) y lo envía
// (servicios/web/src/correo.js). Solo sale si hay algo pendiente.
import { enlaceDirecto } from './entrada.js';
import { queTeToca } from './que-te-toca.js';
import { esFeriado } from './horario-correo.js';
import { jornadaDe, trabajaEl } from './jornada.js';
import { leerEspacio } from './espacio.js';

export const MAX_NOVEDADES_EN_CORREO = 12;
export const MAX_PENDIENTES_EN_CORREO = 12;

const lista = (v) => (Array.isArray(v) ? v : []);
const escapar = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Lo que dice el correo de una persona (o de coordinación, sin personaId).
// novedades: las no leídas. Devuelve { vacio, asunto, texto, html, pendientes, novedades }.
export function resumenDelDia(data, { personaId = null, nombre = null, coordinacion = !personaId, novedades = [], hoy, urlApp = '' } = {}) {
  const toca = data ? queTeToca(data, { personaId, hoy, coordinacion }) : { grupos: { revision: [], atraso: [] } };
  const todos = [
    ...lista(toca.grupos?.revision).map((p) => ({ ...p, grupo: coordinacion ? 'Por revisar' : 'Por corregir' })),
    ...lista(toca.grupos?.atraso).map((p) => ({ ...p, grupo: 'Con atraso' })),
  ];
  const pendientes = todos.slice(0, MAX_PENDIENTES_EN_CORREO);
  const restan = todos.length - pendientes.length;
  const otros = restan ? `Y ${contar(restan, 'pendiente', 'pendientes')} más en la app.` : '';
  const nuevas = lista(novedades).slice(0, MAX_NOVEDADES_EN_CORREO);
  const nombreProyecto = new Map(lista(data?.proyectos).map((p) => [p.id, p.nombre]));
  const vacio = !pendientes.length && !nuevas.length;
  const organizacion = leerEspacio(data).organizacion || 'ArtTracker';

  const partesAsunto = [];
  if (pendientes.length) partesAsunto.push(contar(todos.length, 'pendiente', 'pendientes'));
  if (nuevas.length) partesAsunto.push(contar(lista(novedades).length, 'novedad', 'novedades'));
  const asunto = vacio ? `${organizacion}: nada pendiente hoy` : `${organizacion}: ${partesAsunto.join(' y ')} para hoy`;
  const saludo = nombre ? `Hola, ${String(nombre).split(' ')[0]}.` : 'Hola.';

  const lineaPendiente = (p) => `${p.texto}${p.detalle ? `: ${p.detalle}` : ''}${nombreProyecto.get(p.proyectoId) ? ` (${nombreProyecto.get(p.proyectoId)})` : ''}`;
  const lineaNovedad = (n) => `${n.texto}${n.detalle ? `. ${n.detalle}` : ''}${n.proyecto ? ` (${n.proyecto})` : ''}`;
  const enlace = (ruta) => (urlApp && ruta ? enlaceDirecto(urlApp, ruta) : urlApp);

  const texto = [
    saludo,
    '',
    ...(pendientes.length ? ['Pendientes de hoy:', ...pendientes.map((p) => `- ${p.grupo}: ${lineaPendiente(p)}`), ...(otros ? [otros] : []), ''] : []),
    ...(nuevas.length ? ['Novedades sin leer:', ...nuevas.map((n) => `- ${lineaNovedad(n)}`), ''] : []),
    ...(lista(novedades).length > nuevas.length ? [`Y ${lista(novedades).length - nuevas.length} más en la app.`, ''] : []),
    ...(urlApp ? [`Abrir la app: ${urlApp}`, ''] : []),
    'Puedes apagar este correo en la app, en Novedades.',
  ].join('\n');

  const item = (contenido, ruta) => `<li style="margin:0 0 6px">${ruta && urlApp ? `<a href="${escapar(enlace(ruta))}" style="color:#134E4A">${contenido}</a>` : contenido}</li>`;
  const html = `<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#F4F7F5;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1F2A27">
<div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #DCE5E0;border-radius:12px;padding:24px">
<p style="margin:0 0 16px;font-size:16px">${escapar(saludo)}</p>
${pendientes.length ? `<h2 style="font-size:15px;margin:0 0 8px">Pendientes de hoy</h2><ul style="padding-left:18px;margin:0 0 16px">${pendientes.map((p) => item(`<strong>${escapar(p.grupo)}:</strong> ${escapar(lineaPendiente(p))}`, p.ruta)).join('')}</ul>${otros ? `<p style="margin:0 0 16px">${otros}</p>` : ''}` : ''}
${nuevas.length ? `<h2 style="font-size:15px;margin:0 0 8px">Novedades sin leer</h2><ul style="padding-left:18px;margin:0 0 16px">${nuevas.map((n) => item(escapar(lineaNovedad(n)), n.ruta)).join('')}</ul>` : ''}
${lista(novedades).length > nuevas.length ? `<p style="margin:0 0 16px">Y ${lista(novedades).length - nuevas.length} más en la app.</p>` : ''}
${vacio ? '<p style="margin:0 0 16px">Nada pendiente hoy.</p>' : ''}
${urlApp ? `<p style="margin:0 0 16px"><a href="${escapar(urlApp)}" style="display:inline-block;background:#134E4A;color:#FFFFFF;text-decoration:none;padding:8px 14px;border-radius:8px">Abrir la app</a></p>` : ''}
<p style="margin:0;font-size:12px;color:#5B6B66">Puedes apagar este correo en la app, en Novedades.</p>
</div></body></html>`;

  return { vacio, asunto, texto, html, pendientes: todos.length, novedades: lista(novedades).length };
}

const minutos = (hora) => {
  const [h, m] = String(hora ?? '').split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

// ¿Toca mandarle el resumen ahora? Solo en sus días de trabajo, si no
// son feriado, desde la hora en que empieza su jornada y hasta su fin, y una
// vez por día.
// ahoraLocal: { dia: 'AAAA-MM-DD', hora: 'HH:MM' } en la zona del negocio.
export function tocaResumen(data, personaId, { dia, hora }, { ultimoCorreo = null } = {}) {
  if (ultimoCorreo === dia) return false;
  const jornada = personaId ? jornadaDe(data, personaId) : leerEspacio(data).jornada;
  if (!trabajaEl(jornada, dia) || esFeriado(data, dia)) return false;
  const ahora = minutos(hora);
  const inicio = minutos(jornada.inicio);
  const fin = minutos(jornada.fin);
  if (ahora == null || inicio == null) return false;
  return ahora >= inicio && (fin == null || fin <= inicio || ahora < fin);
}
