// Chat del equipo (versión 2, tanda 8): un Durable Object propio, aparte del
// que guarda proyectos y cronograma, para que si el chat falla el plan siga
// funcionando. Guarda los mensajes en SQLite y avisa al instante por
// WebSocket (con hibernación: no cobra mientras nadie escribe).
//
// Canales:
//   general           todo el equipo
//   p:<proyectoId>    uno por proyecto
//   d:<id>+<id>[…]    directos, entre 2 y 6 personas (ids ordenados)
//
// Quién puede leer o escribir cada canal lo decide el Worker (chat.js), que
// conoce la sesión y los datos; este objeto solo guarda y reparte. Al
// repartir un mensaje directo, solo lo reciben las conexiones de sus
// miembros (decisión C7: los directos son privados).
import { avatarValido, construirAvatar, rasgosValidos } from '../../../app/src/lib/avatar-pixeles.js';
import { agruparReacciones, esEmoji, MAX_EMOJIS_POR_MENSAJE } from '../../../app/src/lib/chat-reacciones.js';
import { esMarca } from '../../../app/src/lib/chat-marcas.js';
import { recordatorioAlDia, recordatorioValido } from '../../../app/src/lib/chat-recordar.js';
import { sePuedeEditar } from '../../../app/src/lib/chat-editar.js';
import { dice, MAX_HALLADOS, palabrasBuscadas } from '../../../app/src/lib/chat-buscar.js';
import { esParaMi, esperaConfirmacion, faltanConfirmar, yaReavisado } from '../../../app/src/lib/chat-para-mi.js';
import { entregaValida, lineaDeEntrega } from '../../../app/src/lib/chat-entregas.js';
import { DIAS_DE_PREGUNTA, faltanResponder } from '../../../app/src/lib/chat-sin-respuesta.js';
import { diaEnLima } from '../../../app/src/lib/momento-dia.js';

export const MAX_TEXTO_CHAT = 4000;
export const MAX_MIEMBROS_DIRECTO = 6;
const ID = /^[A-Za-z0-9._:-]{1,80}$/;

export const esCanalProyecto = (canal) => typeof canal === 'string' && /^p:[A-Za-z0-9._-]{1,80}$/.test(canal);
export function miembrosDeDirecto(canal) {
  if (typeof canal !== 'string' || !canal.startsWith('d:')) return null;
  const ids = canal.slice(2).split('+');
  if (ids.length < 2 || ids.length > MAX_MIEMBROS_DIRECTO || !ids.every((id) => ID.test(id))) return null;
  const orden = [...new Set(ids)].sort();
  return orden.length === ids.length && orden.every((id, i) => id === ids[i]) ? ids : null;
}
export const canalDirecto = (ids) => {
  const unicos = [...new Set((ids ?? []).filter((id) => typeof id === 'string' && ID.test(id)))].sort();
  return unicos.length >= 2 && unicos.length <= MAX_MIEMBROS_DIRECTO ? `d:${unicos.join('+')}` : null;
};
export const canalValido = (canal) => canal === 'general' || esCanalProyecto(canal) || Boolean(miembrosDeDirecto(canal));

const textoLimpio = (v) => (typeof v === 'string'
  ? v.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  : '');

// La marca de un mensaje guardado como observación: { entradaId } o { propuestaId }.
const RESERVADA = '{"reservada":true}';
const leerObservacion = (v) => {
  try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : null; } catch { return null; }
};

// Lo que se ve de un mensaje citado: su autor y su texto (o que se borró);
// la app lo muestra legible y recortado.
const comoCita = (f) => ({
  id: f.id,
  ...(f.autor_id ? { autorId: f.autor_id } : {}),
  ...(f.autor_nombre ? { autorNombre: f.autor_nombre } : {}),
  ...(f.borrado_en ? { borrado: true } : { texto: f.texto }),
});

const leerRecordatorio = (v) => {
  try { return recordatorioValido(JSON.parse(v)); } catch { return null; }
};
// El recordatorio con quién confirmó y cuándo: { para, items, confirmaron: { personaId: iso } }.
const conConfirmaciones = (f, confirmaciones) => {
  const r = leerRecordatorio(f.recordatorio);
  if (!r) return null;
  const confirmaron = Object.fromEntries(confirmaciones
    .filter((c) => r.para.includes(c.persona))
    .map((c) => [c.persona, new Date(c.en).toISOString()]));
  return { ...r, confirmaron, ...(f.reavisado ? { reavisadoEn: new Date(f.reavisado).toISOString() } : {}) };
};

const comoMensaje = (f, original = null, reacciones = [], confirmaciones = []) => ({
  id: f.id,
  canal: f.canal,
  en: new Date(f.en).toISOString(),
  ...(f.autor_id ? { autorId: f.autor_id } : {}),
  ...(f.autor_nombre ? { autorNombre: f.autor_nombre } : {}),
  texto: f.borrado_en ? '' : f.texto,
  ...(f.envio ? { envio: f.envio } : {}),
  ...(f.borrado_en ? { borradoEn: new Date(f.borrado_en).toISOString() } : {}),
  ...(f.editado_en && !f.borrado_en ? { editadoEn: new Date(f.editado_en).toISOString() } : {}),
  ...(f.urgente && !f.borrado_en ? { urgente: true } : {}),
  ...(f.marca && !f.borrado_en ? { marca: f.marca } : {}),
  ...(f.aviso ? { aviso: true } : {}),
  ...(f.entrega && !f.borrado_en && leerObservacion(f.entrega) ? { entrega: leerObservacion(f.entrega) } : {}),
  ...(f.observacion && f.observacion !== RESERVADA && !f.borrado_en ? { observacion: leerObservacion(f.observacion) } : {}),
  ...(f.responde_a && !f.borrado_en ? { respondeA: original ? comoCita(original) : { id: f.responde_a, borrado: true } } : {}),
  ...(reacciones.length && !f.borrado_en ? { reacciones } : {}),
  ...(f.recordatorio && !f.borrado_en && conConfirmaciones(f, confirmaciones) ? { recordatorio: conConfirmaciones(f, confirmaciones) } : {}),
});

// La clave de un envío: la escribe la app, así que se revisa su forma.
const envioValido = (v) => typeof v === 'string' && /^[\w-]{8,80}$/.test(v);
const ENVIO_EN_CURSO_MS = 60_000;
const ENVIO_GUARDADO_MS = 7 * 24 * 60 * 60 * 1000;

// El núcleo recibe `sql` con la forma de ctx.storage.sql: exec(q, ...v) → cursor con toArray().
export function nucleoChat(sql, { ahora = () => Date.now(), nuevoId = () => crypto.randomUUID() } = {}) {
  sql.exec(`CREATE TABLE IF NOT EXISTS mensajes (
    id TEXT PRIMARY KEY, canal TEXT NOT NULL, en INTEGER NOT NULL,
    autor_clave TEXT NOT NULL, autor_id TEXT, autor_nombre TEXT,
    texto TEXT NOT NULL, borrado_en INTEGER)`);
  sql.exec('CREATE INDEX IF NOT EXISTS mensajes_canal ON mensajes (canal, en)');
  sql.exec('CREATE INDEX IF NOT EXISTS mensajes_en ON mensajes (en, id)');
  // Columnas que llegaron después (responder y urgente).
  const columnas = new Set(sql.exec('PRAGMA table_info(mensajes)').toArray().map((c) => c.name));
  if (!columnas.has('responde_a')) sql.exec('ALTER TABLE mensajes ADD COLUMN responde_a TEXT');
  if (!columnas.has('urgente')) sql.exec('ALTER TABLE mensajes ADD COLUMN urgente INTEGER');
  if (!columnas.has('observacion')) sql.exec('ALTER TABLE mensajes ADD COLUMN observacion TEXT');
  // Avisos del trabajo (bitácora, productos): los escribe el servidor.
  if (!columnas.has('aviso')) sql.exec('ALTER TABLE mensajes ADD COLUMN aviso INTEGER');
  // Los pasos del día de una entrega, en su último aviso (lib/chat-entregas.js).
  if (!columnas.has('entrega')) sql.exec('ALTER TABLE mensajes ADD COLUMN entrega TEXT');
  // Marca del mensaje: nota, consejo, importante, advertencia o urgente.
  if (!columnas.has('marca')) sql.exec('ALTER TABLE mensajes ADD COLUMN marca TEXT');
  // «/recordar»: a quién y qué (JSON) y el último día en que se volvió a recordar.
  if (!columnas.has('recordatorio')) sql.exec('ALTER TABLE mensajes ADD COLUMN recordatorio TEXT');
  if (!columnas.has('recordado')) sql.exec('ALTER TABLE mensajes ADD COLUMN recordado TEXT');
  // Cuándo quien lo mandó volvió a avisar a quien no confirmó.
  if (!columnas.has('reavisado')) sql.exec('ALTER TABLE mensajes ADD COLUMN reavisado INTEGER');
  if (!columnas.has('editado_en')) sql.exec('ALTER TABLE mensajes ADD COLUMN editado_en INTEGER');
  // La clave que la app le pone a cada mensaje al enviarlo: si el envío se repite
  // porque se perdió la respuesta, no se guarda dos veces.
  if (!columnas.has('envio')) sql.exec('ALTER TABLE mensajes ADD COLUMN envio TEXT');
  sql.exec('CREATE UNIQUE INDEX IF NOT EXISTS mensajes_envio ON mensajes (autor_clave, envio) WHERE envio IS NOT NULL');
  // Lo que se guarda antes que su mensaje (el pendiente de «/tarea»), por la misma clave.
  sql.exec('CREATE TABLE IF NOT EXISTS envios (autor TEXT NOT NULL, envio TEXT NOT NULL, en INTEGER NOT NULL, pieza TEXT, PRIMARY KEY (autor, envio))');
  sql.exec('CREATE TABLE IF NOT EXISTS confirmaciones (mensaje TEXT NOT NULL, persona TEXT NOT NULL, en INTEGER NOT NULL, PRIMARY KEY (mensaje, persona))');
  sql.exec('CREATE TABLE IF NOT EXISTS lecturas (lector TEXT NOT NULL, canal TEXT NOT NULL, hasta INTEGER NOT NULL, PRIMARY KEY (lector, canal))');
  // Preguntas sin respuesta que quien preguntó quitó de la vista.
  sql.exec('CREATE TABLE IF NOT EXISTS preguntas_quitadas (lector TEXT NOT NULL, mensaje TEXT NOT NULL, PRIMARY KEY (lector, mensaje))');
  // Lo dirigido a una persona que quedó atrás al abrir la conversación y no llegó a verse.
  sql.exec('CREATE TABLE IF NOT EXISTS sin_ver (lector TEXT NOT NULL, canal TEXT NOT NULL, mensaje TEXT NOT NULL, PRIMARY KEY (lector, mensaje))');
  sql.exec('CREATE TABLE IF NOT EXISTS avatares (dueno TEXT PRIMARY KEY, px TEXT NOT NULL, en INTEGER NOT NULL)');
  if (!sql.exec('PRAGMA table_info(avatares)').toArray().some((c) => c.name === 'rasgos')) sql.exec('ALTER TABLE avatares ADD COLUMN rasgos TEXT');
  // Reacciones: una fila por persona y emoji en cada mensaje.
  sql.exec('CREATE TABLE IF NOT EXISTS reacciones (mensaje TEXT NOT NULL, clave TEXT NOT NULL, emoji TEXT NOT NULL, en INTEGER NOT NULL, PRIMARY KEY (mensaje, clave, emoji))');
  sql.exec('CREATE TABLE IF NOT EXISTS directos (canal TEXT NOT NULL, persona TEXT NOT NULL, PRIMARY KEY (canal, persona))');

  // Avisos con la app cerrada (avisos-telefono.js): los equipos que los reciben, la
  // llave con que se firman y a quién le espera uno para la mañana.
  sql.exec('CREATE TABLE IF NOT EXISTS equipos_avisos (direccion TEXT PRIMARY KEY, lector TEXT NOT NULL, usuario TEXT NOT NULL, origen TEXT NOT NULL, en INTEGER NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS llave_avisos (id INTEGER PRIMARY KEY CHECK (id = 1), valor TEXT NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS espera_avisos (lector TEXT PRIMARY KEY, salir INTEGER NOT NULL)');

  const fila = (id) => sql.exec('SELECT * FROM mensajes WHERE id = ?', id).toArray()[0] ?? null;
  const filaDeEnvio = (autorClave, envio) => (envioValido(envio)
    ? sql.exec('SELECT * FROM mensajes WHERE autor_clave = ? AND envio = ?', autorClave, envio).toArray()[0] ?? null
    : null);
  const reaccionesDe = (id) => agruparReacciones(sql.exec('SELECT emoji, clave, en FROM reacciones WHERE mensaje = ?', id).toArray());
  const confirmacionesDe = (f) => (f.recordatorio ? sql.exec('SELECT persona, en FROM confirmaciones WHERE mensaje = ?', f.id).toArray() : []);
  const leidoHasta = (lector, canal) => sql.exec('SELECT hasta FROM lecturas WHERE lector = ? AND canal = ?', lector, canal).toArray()[0]?.hasta ?? 0;
  const sinLeerDe = (lector, canal, desde) => sql.exec(
    `SELECT m.*, o.autor_clave AS autor_citado FROM mensajes m LEFT JOIN mensajes o ON o.id = m.responde_a
     WHERE m.canal = ? AND m.en > ? AND m.autor_clave != ? AND m.borrado_en IS NULL ORDER BY m.en`,
    canal, desde, lector,
  ).toArray();
  const esPara = (f, { lector, personaId, aCargo }) => esParaMi(
    { canal: f.canal, texto: f.texto, aviso: Boolean(f.aviso), recordatorio: leerRecordatorio(f.recordatorio) },
    { personaId, aCargo, respondeAMio: f.autor_citado === lector },
  );
  const mensajeDe = (f) => comoMensaje(f, f.responde_a ? fila(f.responde_a) : null, reaccionesDe(f.id), confirmacionesDe(f));

  return {
    // { canal, autor: { clave, id?, nombre? }, texto, respondeA?, urgente?, marca? } → mensaje o { error }.
    // `marca` (lib/chat-marcas.js) da el tono; «urgente» además cuenta aparte.
    // `respondeA` es el id de un mensaje del mismo canal que no esté borrado.
    // `recordatorio` (lib/chat-recordar.js): a quién se le recuerda y qué.
    // `envio` es la clave que puso la app: si ya se guardó, devuelve ese mensaje
    // con `repetido` y no agrega otro.
    publicar({ canal, autor, texto, respondeA = null, urgente = false, marca = null, aviso = false, recordatorio = null, envio = null, entrega = null }) {
      if (!canalValido(canal)) return { error: 'canal' };
      const limpio = textoLimpio(texto);
      if (!limpio) return { error: 'vacio' };
      if (limpio.length > MAX_TEXTO_CHAT) return { error: 'largo' };
      if (!autor?.clave) return { error: 'autor' };
      const previo = filaDeEnvio(autor.clave, envio);
      if (previo) return { mensaje: mensajeDe(previo), repetido: true };
      const recuerda = recordatorio == null ? null : recordatorioValido(recordatorio);
      if (recordatorio != null && !recuerda) return { error: 'recordatorio' };
      if (respondeA != null) {
        const original = typeof respondeA === 'string' ? fila(respondeA) : null;
        if (!original || original.canal !== canal || original.borrado_en) return { error: 'respuesta' };
      }
      const id = nuevoId();
      const en = ahora();
      const tono = esMarca(marca) ? marca : urgente === true ? 'urgente' : null;
      sql.exec(
        'INSERT INTO mensajes (id, canal, en, autor_clave, autor_id, autor_nombre, texto, responde_a, urgente, aviso, marca, envio) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, canal, en, autor.clave, autor.id ?? null, autor.nombre ?? null, limpio, respondeA ?? null, tono === 'urgente' ? 1 : null, aviso === true ? 1 : null, tono, envioValido(envio) ? envio : null,
      );
      const deEntrega = aviso === true ? entregaValida(entrega) : null;
      if (deEntrega) {
        const previa = sql.exec('SELECT id, en, entrega FROM mensajes WHERE canal = ? AND entrega IS NOT NULL AND borrado_en IS NULL AND en > ? ORDER BY en DESC, rowid DESC', canal, en - 86400000).toArray()
          .map((f) => ({ ...f, entrega: leerObservacion(f.entrega) }))
          .find((f) => f.entrega?.id === deEntrega.id && diaEnLima(new Date(f.en)) === diaEnLima(new Date(en)));
        const linea = lineaDeEntrega(deEntrega, previa?.entrega?.pasos, { mensajeId: id, en: new Date(en).toISOString(), autorId: autor.id ?? null, autorNombre: autor.nombre ?? null });
        sql.exec('UPDATE mensajes SET entrega = ? WHERE id = ?', JSON.stringify(linea), id);
      }
      if (recuerda) sql.exec('UPDATE mensajes SET recordatorio = ? WHERE id = ?', JSON.stringify(recuerda), id);
      for (const persona of miembrosDeDirecto(canal) ?? []) {
        sql.exec('INSERT OR IGNORE INTO directos (canal, persona) VALUES (?, ?)', canal, persona);
      }
      // Quien escribe ya leyó hasta su propio mensaje. Un aviso del trabajo no:
      // sale al guardar fuera del chat y no debe dar por leído lo anterior.
      // Ni lo que llegó antes y aún no vio: un mensaje escrito sin conexión sale
      // después, sin que nadie haya abierto el chat.
      if (!aviso && !sinLeerDe(autor.clave, canal, leidoHasta(autor.clave, canal)).length) {
        sql.exec('INSERT OR REPLACE INTO lecturas (lector, canal, hasta) VALUES (?, ?, ?)', autor.clave, canal, en);
      }
      return { mensaje: mensajeDe(fila(id)) };
    },
    // Antes de guardar algo que después lleva su mensaje: { mensaje } si ese envío
    // ya terminó, { pieza } si solo faltó publicarlo, { error } si otro pedido
    // igual está en curso, o { ok } y queda apartado.
    apartarEnvio({ autorClave, envio }) {
      if (!envioValido(envio)) return { ok: true };
      const hecho = filaDeEnvio(autorClave, envio);
      if (hecho) return { mensaje: mensajeDe(hecho) };
      const t = ahora();
      const previo = sql.exec('SELECT * FROM envios WHERE autor = ? AND envio = ?', autorClave, envio).toArray()[0];
      if (previo?.pieza) return { pieza: previo.pieza };
      if (previo && t - previo.en < ENVIO_EN_CURSO_MS) return { error: 'en_curso' };
      sql.exec('DELETE FROM envios WHERE en < ?', t - ENVIO_GUARDADO_MS);
      sql.exec('INSERT OR REPLACE INTO envios (autor, envio, en, pieza) VALUES (?, ?, ?, NULL)', autorClave, envio, t);
      return { ok: true };
    },
    // Con `pieza`, lo guardado que falta publicar; sin ella, el envío se suelta.
    anotarEnvio({ autorClave, envio, pieza = null }) {
      if (!envioValido(envio)) return { ok: true };
      if (pieza) sql.exec('UPDATE envios SET pieza = ? WHERE autor = ? AND envio = ?', pieza, autorClave, envio);
      else sql.exec('DELETE FROM envios WHERE autor = ? AND envio = ?', autorClave, envio);
      return { ok: true };
    },
    // Los últimos `limite` mensajes del canal antes de `antes` (ISO), del más antiguo al más reciente.
    listar({ canal, antes = null, limite = 50 }) {
      const tope = antes ? Date.parse(antes) : Number.MAX_SAFE_INTEGER;
      const n = Math.min(Math.max(Number(limite) || 50, 1), 200);
      const filas = sql.exec(
        'SELECT * FROM mensajes WHERE canal = ? AND en < ? ORDER BY en DESC, id DESC LIMIT ?',
        canal, Number.isFinite(tope) ? tope : Number.MAX_SAFE_INTEGER, n + 1,
      ).toArray();
      return { mensajes: filas.slice(0, n).reverse().map(mensajeDe), hayMas: filas.length > n };
    },
    // Los mensajes de esos canales que dicen lo buscado, del más reciente al más
    // antiguo. Se recorren por partes y con un tope, para no leer todo el chat.
    buscar({ canales = [], consulta = '' }) {
      const palabras = palabrasBuscadas(consulta);
      const donde = canales.filter(canalValido);
      if (!palabras.length || !donde.length) return { mensajes: [] };
      const permitidos = new Set(donde);
      const hallados = [];
      let ultima = { en: Number.MAX_SAFE_INTEGER, id: '' };
      for (let vuelta = 0; vuelta < 20 && hallados.length < MAX_HALLADOS; vuelta += 1) {
        const filas = sql.exec(
          'SELECT * FROM mensajes WHERE borrado_en IS NULL AND aviso IS NULL AND (en < ? OR (en = ? AND id < ?)) ORDER BY en DESC, id DESC LIMIT 500',
          ultima.en, ultima.en, ultima.id,
        ).toArray();
        for (const f of filas) if (permitidos.has(f.canal) && dice(f.texto, palabras)) hallados.push(f);
        if (filas.length < 500) break;
        ultima = filas.at(-1);
      }
      return { mensajes: hallados.slice(0, MAX_HALLADOS).map((f) => comoMensaje(f)) };
    },
    // Borra un mensaje propio (o cualquiera, si `cualquiera`): deja su lugar.
    borrar({ id, autorClave, cualquiera = false }) {
      const f = fila(id);
      if (!f) return { error: 'no_encontrado' };
      if (!cualquiera && f.autor_clave !== autorClave) return { error: 'ajeno' };
      if (!f.borrado_en) sql.exec('UPDATE mensajes SET borrado_en = ?, texto = ? WHERE id = ?', ahora(), '', id);
      return { mensaje: mensajeDe(fila(id)) };
    },
    // Cambia el texto de un mensaje propio, solo por unos minutos (lib/chat-editar.js).
    editar({ id = '', autorClave = '', texto = '' }) {
      const f = fila(String(id));
      if (!f || f.borrado_en) return { error: 'no_encontrado' };
      if (f.autor_clave !== autorClave) return { error: 'ajeno' };
      const limpio = textoLimpio(texto);
      if (!limpio) return { error: 'vacio' };
      if (limpio.length > MAX_TEXTO_CHAT) return { error: 'largo' };
      const posible = sePuedeEditar(mensajeDe(f), ahora());
      if (posible.error) return posible;
      if (f.observacion) return { error: 'no_editable' };
      if (limpio !== f.texto) sql.exec('UPDATE mensajes SET texto = ?, editado_en = ? WHERE id = ?', limpio, ahora(), f.id);
      return { mensaje: mensajeDe(fila(f.id)) };
    },
    // Empezar de cero: borra todos los mensajes, reacciones, lecturas y
    // directos. Los avatares se quedan (son de cada persona, no del chat).
    vaciar() {
      const mensajes = sql.exec('SELECT COUNT(*) AS n FROM mensajes').toArray()[0]?.n ?? 0;
      sql.exec('DELETE FROM reacciones');
      sql.exec('DELETE FROM confirmaciones');
      sql.exec('DELETE FROM lecturas');
      sql.exec('DELETE FROM sin_ver');
      sql.exec('DELETE FROM preguntas_quitadas');
      sql.exec('DELETE FROM directos');
      sql.exec('DELETE FROM envios');
      sql.exec('DELETE FROM espera_avisos');
      sql.exec('DELETE FROM mensajes');
      return { ok: true, mensajes };
    },
    // Pone o quita (si ya estaba) el emoji de `clave` en el mensaje.
    reaccionar({ id = '', clave = '', emoji = '' }) {
      const f = fila(String(id));
      if (!f || f.borrado_en) return { error: 'no_encontrado' };
      if (!clave || !esEmoji(emoji)) return { error: 'invalido' };
      const ya = sql.exec('SELECT 1 FROM reacciones WHERE mensaje = ? AND clave = ? AND emoji = ?', f.id, clave, emoji).toArray().length > 0;
      if (ya) {
        sql.exec('DELETE FROM reacciones WHERE mensaje = ? AND clave = ? AND emoji = ?', f.id, clave, emoji);
      } else {
        const distintos = sql.exec('SELECT COUNT(DISTINCT emoji) AS n FROM reacciones WHERE mensaje = ? AND emoji != ?', f.id, emoji).toArray()[0]?.n ?? 0;
        if (distintos >= MAX_EMOJIS_POR_MENSAJE) return { error: 'muchas' };
        sql.exec('INSERT INTO reacciones (mensaje, clave, emoji, en) VALUES (?, ?, ?, ?)', f.id, clave, emoji, ahora());
      }
      return { mensaje: mensajeDe(fila(f.id)) };
    },
    // Una persona nombrada en un «/recordar» confirma que lo vio. Solo una vez.
    confirmar({ id = '', persona = '' }) {
      const f = fila(String(id));
      if (!f || f.borrado_en) return { error: 'no_encontrado' };
      const r = leerRecordatorio(f.recordatorio);
      if (!r) return { error: 'no_es' };
      if (!r.para.includes(persona)) return { error: 'ajeno' };
      sql.exec('INSERT OR IGNORE INTO confirmaciones (mensaje, persona, en) VALUES (?, ?, ?)', f.id, persona, ahora());
      return { mensaje: mensajeDe(fila(f.id)) };
    },
    // Quien mandó un recordatorio vuelve a avisar a quien no confirmó, una vez
    // por día. La marca y el mensaje se guardan juntos: dos toques no avisan dos veces.
    reavisar({ id = '', autor, dia = '', texto = '' }) {
      const f = fila(String(id));
      if (!f || f.borrado_en || !f.recordatorio) return { error: 'no_encontrado' };
      if (!autor?.clave || f.autor_clave !== autor.clave) return { error: 'ajeno' };
      if (yaReavisado(mensajeDe(f).recordatorio, dia)) return { error: 'ya' };
      const r = this.publicar({ canal: f.canal, autor, texto, respondeA: f.id });
      if (r.error) return r;
      sql.exec('UPDATE mensajes SET reavisado = ? WHERE id = ?', ahora(), f.id);
      return { mensaje: r.mensaje, original: mensajeDe(fila(f.id)) };
    },
    // Los recordatorios con fecha que hoy aún no se recordaron (de los últimos 60
    // días). Cuáles vencen `dia` lo decide el cron con el plan de ese momento. El cron marca cada uno con marcarRecordado
    // después de publicarlo: si algo falla a medias, los demás salen en la
    // siguiente vuelta.
    recordatoriosDelDia({ dia = '' }) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return { error: 'invalido' };
      const desde = ahora() - 60 * 86400000;
      const filas = sql.exec(
        'SELECT * FROM mensajes WHERE recordatorio IS NOT NULL AND borrado_en IS NULL AND en > ? AND (recordado IS NULL OR recordado < ?)',
        desde, dia,
      ).toArray().filter((f) => leerRecordatorio(f.recordatorio)?.items.some((i) => i.fecha || i.entregableId || i.microId));
      return { mensajes: filas.map((f) => ({ ...mensajeDe(f), autorClave: f.autor_clave })) };
    },
    marcarRecordado({ id = '', dia = '' }) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return { error: 'invalido' };
      sql.exec('UPDATE mensajes SET recordado = ? WHERE id = ?', dia, String(id));
      return { ok: true };
    },
    // Da por leída la conversación hasta `hasta`. Con `vistos` (los ids que
    // estuvieron a la vista), lo dirigido a esa persona que no se vio sigue
    // contando. Sin `vistos`, se da por visto todo.
    leido({ lector, canal, hasta = null, vistos = null, personaId = null, aCargo = [] }) {
      const marca = Math.min(hasta ? Date.parse(hasta) : ahora(), ahora());
      if (!lector || !canalValido(canal) || !Number.isFinite(marca)) return { error: 'invalido' };
      const previa = leidoHasta(lector, canal);
      if (!Array.isArray(vistos)) sql.exec('DELETE FROM sin_ver WHERE lector = ? AND canal = ?', lector, canal);
      else {
        // Un directo se lee entero: ahí todo es para uno.
        if (!miembrosDeDirecto(canal)) {
          for (const f of sinLeerDe(lector, canal, previa)) {
            if (f.en <= marca && esPara(f, { lector, personaId, aCargo })) sql.exec('INSERT OR IGNORE INTO sin_ver (lector, canal, mensaje) VALUES (?, ?, ?)', lector, canal, f.id);
          }
        }
        for (const id of vistos.slice(0, 200)) sql.exec('DELETE FROM sin_ver WHERE lector = ? AND mensaje = ?', lector, String(id));
      }
      if (marca > previa) sql.exec('INSERT OR REPLACE INTO lecturas (lector, canal, hasta) VALUES (?, ?, ?)', lector, canal, marca);
      return { ok: true };
    },
    // Por canal: no leídos para `lector`, el último mensaje y lo que es para esa
    // persona (`paraMi`, con el más reciente en `mio`; lib/chat-para-mi.js).
    resumen({ lector, canales, personaId = null, aCargo = [], dia = '', hasta: limite = '', entregas = {}, activos = null, feriados = [] }) {
      const salida = {};
      const pendientes = new Map();
      const desde = ahora() - 60 * 86400000;
      // A quien lo mandó le queda pendiente hasta que confirmen o vuelve a avisar.
      const faltan = new Map();
      if (limite) {
        for (const f of sql.exec('SELECT * FROM mensajes WHERE recordatorio IS NOT NULL AND borrado_en IS NULL AND en > ? AND autor_clave = ? ORDER BY en', desde, lector).toArray()) {
          const m = mensajeDe(f);
          const quienes = yaReavisado(m.recordatorio, dia) ? [] : faltanConfirmar({ ...m, recordatorio: recordatorioAlDia(m, entregas) }, { dia, hasta: limite });
          if (!quienes.length) continue;
          faltan.set(f.id, quienes);
          pendientes.set(f.canal, [...(pendientes.get(f.canal) ?? []), f]);
        }
      }
      if (personaId) {
        for (const f of sql.exec('SELECT * FROM mensajes WHERE recordatorio IS NOT NULL AND borrado_en IS NULL AND en > ? AND autor_clave != ? ORDER BY en', desde, lector).toArray()) {
          const m = mensajeDe(f);
          if (esperaConfirmacion(recordatorioAlDia(m, entregas), personaId, dia)) pendientes.set(f.canal, [...(pendientes.get(f.canal) ?? []), f]);
        }
      }
      // La pregunta más reciente de quien lee que nadie le contestó en un día hábil.
      const preguntas = new Map();
      if (activos) {
        const libres = new Set(feriados);
        const propias = sql.exec(
          `SELECT * FROM mensajes WHERE autor_clave = ? AND en > ? AND borrado_en IS NULL AND aviso IS NULL AND recordatorio IS NULL AND texto LIKE '%?%'
           AND id NOT IN (SELECT mensaje FROM preguntas_quitadas WHERE lector = ?) ORDER BY en DESC, rowid DESC`,
          lector, ahora() - DIAS_DE_PREGUNTA * 86400000, lector,
        ).toArray();
        for (const f of propias) {
          if (preguntas.has(f.canal)) continue;
          const contestaron = new Set([
            ...sql.exec('SELECT DISTINCT autor_id AS id FROM mensajes WHERE canal = ? AND en >= ? AND id != ? AND aviso IS NULL AND autor_id IS NOT NULL', f.canal, f.en, f.id).toArray().map((x) => x.id),
            ...sql.exec('SELECT clave FROM reacciones WHERE mensaje = ?', f.id).toArray().map((x) => String(x.clave).replace(/^p:/, '')),
          ]);
          const faltanDe = faltanResponder({ canal: f.canal, texto: f.texto, en: f.en, autorId: f.autor_id }, { miembros: miembrosDeDirecto(f.canal), contestaron, activos, feriados: libres, ahora: ahora() });
          if (faltanDe.length) preguntas.set(f.canal, { id: f.id, en: new Date(f.en).toISOString(), texto: f.texto, de: faltanDe });
        }
      }
      const sinRespuesta = (canal) => preguntas.get(canal) ?? null;
      for (const canal of canales ?? []) {
        if (!canalValido(canal)) continue;
        const hasta = leidoHasta(lector, canal);
        const sinLeer = sinLeerDe(lector, canal, hasta);
        const urgentes = sinLeer.filter((f) => f.urgente).length;
        const mios = new Map((pendientes.get(canal) ?? []).map((f) => [f.id, f]));
        const porVer = sql.exec('SELECT m.* FROM sin_ver s JOIN mensajes m ON m.id = s.mensaje WHERE s.lector = ? AND s.canal = ? AND m.borrado_en IS NULL ORDER BY m.en', lector, canal).toArray();
        for (const f of sinLeer) if (esPara(f, { lector, personaId, aCargo })) porVer.push(f);
        for (const f of porVer) mios.set(f.id, f);
        const mio = [...mios.values()].reduce((a, f) => (!a || f.en >= a.en ? f : a), null);
        const ultimo = sql.exec('SELECT * FROM mensajes WHERE canal = ? ORDER BY en DESC, id DESC LIMIT 1', canal).toArray()[0];
        salida[canal] = {
          noLeidos: sinLeer.length,
          ...(sinLeer.length ? { leidoHasta: new Date(hasta).toISOString() } : {}),
          ...(porVer.length ? { porVer: porVer.slice(0, 200).map((f) => f.id) } : {}),
          ...(urgentes ? { urgentes } : {}),
          ...(mio ? { paraMi: mios.size, mio: { ...comoMensaje(mio), ...(faltan.has(mio.id) ? { faltan: faltan.get(mio.id) } : {}) } } : {}),
          ...(ultimo ? { ultimo: comoMensaje(ultimo) } : {}),
          ...(sinRespuesta(canal) ? { sinRespuesta: sinRespuesta(canal) } : {}),
        };
      }
      return { canales: salida };
    },
    // Quien preguntó deja de ver que falta la respuesta.
    quitarPregunta({ id = '', lector = '' }) {
      const f = fila(String(id));
      if (!f || f.autor_clave !== lector) return { error: 'no_encontrado' };
      sql.exec('INSERT OR IGNORE INTO preguntas_quitadas (lector, mensaje) VALUES (?, ?)', lector, f.id);
      return { ok: true };
    },
    // De esos mensajes, cuáles ya vio `lector` y cuáles ya no están (borrados):
    // con eso una mención leída en el chat no queda pendiente en Novedades.
    vistosPor({ lector = '', ids = [] }) {
      const vistos = [];
      const fuera = [];
      for (const id of ids.slice(0, 200)) {
        const f = fila(String(id));
        if (!f || f.borrado_en) { fuera.push(id); continue; }
        const atras = sql.exec('SELECT 1 FROM sin_ver WHERE lector = ? AND mensaje = ?', lector, f.id).toArray().length > 0;
        if (f.en <= leidoHasta(lector, f.canal) && !atras) vistos.push(id);
      }
      return { vistos, fuera };
    },
    // Un mensaje por su id (para responder a una pregunta de /estado).
    ver({ id = '' }) {
      const f = fila(String(id));
      return f ? { mensaje: mensajeDe(f) } : { error: 'no_encontrado' };
    },
    // Reserva el mensaje antes de guardar la observación: dos pedidos a la vez
    // no la guardan dos veces (el objeto atiende una operación por vez).
    reservarObservacion({ id = '' }) {
      const f = fila(String(id));
      if (!f || f.borrado_en) return { error: 'no_encontrado' };
      if (f.observacion) return { error: 'ya' };
      sql.exec('UPDATE mensajes SET observacion = ? WHERE id = ?', RESERVADA, f.id);
      return { ok: true };
    },
    liberarObservacion({ id = '' }) {
      sql.exec('UPDATE mensajes SET observacion = NULL WHERE id = ? AND observacion = ?', String(id), RESERVADA);
      return { ok: true };
    },
    // Marca el mensaje como guardado en observación (tras reservarlo).
    marcarObservacion({ id = '', observacion = null }) {
      const f = fila(String(id));
      if (!f || f.borrado_en) return { error: 'no_encontrado' };
      if (f.observacion && f.observacion !== RESERVADA) return { error: 'ya' };
      const valor = observacion?.entradaId ? { entradaId: String(observacion.entradaId) }
        : observacion?.propuestaId ? { propuestaId: String(observacion.propuestaId) } : null;
      if (!valor) return { error: 'invalido' };
      sql.exec('UPDATE mensajes SET observacion = ? WHERE id = ?', JSON.stringify(valor), f.id);
      return { mensaje: mensajeDe(fila(f.id)) };
    },
    // Avatares de píxeles: se guardan los rasgos elegidos y el dibujo que
    // sale de ellos (rasgos null lo quita). Se leen todos los dibujos y, para
    // quien pregunta, sus rasgos (para volver a abrir el armador).
    guardarAvatar({ dueno = '', rasgos = null }) {
      if (!dueno || !ID.test(String(dueno))) return { error: 'invalido' };
      if (rasgos == null) { sql.exec('DELETE FROM avatares WHERE dueno = ?', dueno); return { ok: true }; }
      const limpios = rasgosValidos(rasgos);
      const px = limpios ? construirAvatar(limpios) : null;
      if (!px) return { error: 'invalido' };
      sql.exec('INSERT OR REPLACE INTO avatares (dueno, px, en, rasgos) VALUES (?, ?, ?, ?)', dueno, px, ahora(), JSON.stringify(limpios));
      return { ok: true };
    },
    avatares({ dueno = null } = {}) {
      const salida = {};
      let mios = null;
      for (const f of sql.exec('SELECT dueno, px, rasgos FROM avatares').toArray()) {
        // Con rasgos, el dibujo se vuelve a armar: así los guardados antes de un
        // cambio de dibujo (12×12 → 24×24, 16 dic) salen con el nuevo.
        let rasgos = null;
        if (f.rasgos) { try { rasgos = rasgosValidos(JSON.parse(f.rasgos)); } catch { rasgos = null; } }
        const px = rasgos ? construirAvatar(rasgos) : f.px;
        if (avatarValido(px)) salida[f.dueno] = px;
        if (dueno && f.dueno === dueno) mios = rasgos;
      }
      return { avatares: salida, mios };
    },
    llaveAvisos({ nueva = null } = {}) {
      if (nueva) sql.exec('INSERT OR IGNORE INTO llave_avisos (id, valor) VALUES (1, ?)', JSON.stringify(nueva));
      const valor = sql.exec('SELECT valor FROM llave_avisos WHERE id = 1').toArray()[0]?.valor;
      return { llave: valor ? JSON.parse(valor) : null };
    },
    // Un equipo recibe los avisos de quien lo usó al último. Máximo diez por persona.
    guardarEquipo({ direccion, lector, usuario, origen }) {
      sql.exec('INSERT OR REPLACE INTO equipos_avisos (direccion, lector, usuario, origen, en) VALUES (?, ?, ?, ?, ?)', direccion, lector, JSON.stringify(usuario), origen, ahora());
      sql.exec('DELETE FROM equipos_avisos WHERE lector = ? AND direccion NOT IN (SELECT direccion FROM equipos_avisos WHERE lector = ? ORDER BY en DESC LIMIT 10)', lector, lector);
      return { ok: true };
    },
    quitarEquipos({ direcciones = [] }) {
      for (const d of direcciones) sql.exec('DELETE FROM equipos_avisos WHERE direccion = ?', d);
      return { ok: true };
    },
    equiposDeAvisos() {
      return { equipos: sql.exec('SELECT direccion, lector, usuario, origen FROM equipos_avisos').toArray().map((e) => ({ ...e, usuario: JSON.parse(e.usuario) })) };
    },
    // De `lectores` ([{ lector, personaId, aCargo }]), a quiénes va dirigido el mensaje.
    paraQuienes({ id = '', lectores = [] }) {
      const f = fila(String(id));
      if (!f || f.borrado_en) return { para: [] };
      const citado = f.responde_a ? fila(f.responde_a)?.autor_clave ?? null : null;
      const mensaje = comoMensaje(f);
      return { para: lectores.filter((l) => l.lector !== f.autor_clave
        && esParaMi(mensaje, { personaId: l.personaId, aCargo: l.aCargo, respondeAMio: citado === l.lector })).map((l) => l.lector) };
    },
    avisosEnEspera({ lectores = [], salir }) {
      for (const lector of lectores) sql.exec('INSERT OR REPLACE INTO espera_avisos (lector, salir) VALUES (?, ?)', lector, salir);
      return { ok: true };
    },
    // Se toman y se borran juntos: dos vueltas a la vez no avisan dos veces.
    tomarEspera({ ahora: t }) {
      const lectores = sql.exec('SELECT lector FROM espera_avisos WHERE salir <= ?', t).toArray().map((e) => e.lector);
      sql.exec('DELETE FROM espera_avisos WHERE salir <= ?', t);
      return { lectores };
    },
    // Los directos en que está una persona.
    directos({ persona = null }) {
      const filas = sql.exec('SELECT canal FROM directos WHERE persona = ? ORDER BY canal', persona).toArray();
      return { canales: filas.map((f) => f.canal) };
    },
  };
}

// Cada conexión en vivo dura poco: al vencer, la app se reconecta y el Worker
// vuelve a revisar el acceso (una sesión revocada o una persona retirada deja
// de recibir mensajes a más tardar en este plazo).
export const VIGENCIA_CONEXION_MS = 5 * 60 * 1000;
export const CIERRE_REVALIDAR = 4001;
export const conexionVencida = (adjunto, ahora = Date.now()) => !adjunto || !(Number(adjunto.hasta) > ahora);

// ¿Esta conexión puede recibir lo de `canal`? (la conexión guarda su persona y sus canales)
export function conexionVe(adjunto, canal) {
  if (!adjunto) return false;
  const miembros = miembrosDeDirecto(canal);
  if (!miembros) return canalValido(canal) && (adjunto.canales === '*' || (adjunto.canales ?? []).includes(canal));
  return Boolean(adjunto.personaId) && miembros.includes(adjunto.personaId);
}

// El Durable Object: operaciones por fetch con JSON (como el almacén, para
// probar el Worker en Node) y la conexión en vivo por WebSocket.
export class ChatArtTracker {
  constructor(ctx) {
    this.ctx = ctx;
    this.nucleo = nucleoChat(ctx.storage.sql);
  }

  repartir(evento, ahora = Date.now()) {
    const canal = evento.mensaje?.canal;
    for (const ws of this.ctx.getWebSockets?.() ?? []) {
      let adjunto = null;
      try { adjunto = ws.deserializeAttachment(); } catch { adjunto = null; }
      // Una conexión vencida se cierra sin recibir nada: la app vuelve a
      // conectarse pasando otra vez por el Worker, que revisa la sesión, si la
      // persona sigue activa y si el equipo sigue abierto.
      if (conexionVencida(adjunto, ahora)) {
        try { ws.close(CIERRE_REVALIDAR, 'revalidar'); } catch { /* ya cerrada */ }
        continue;
      }
      if (!conexionVe(adjunto, canal)) continue;
      try { ws.send(JSON.stringify(evento)); } catch { /* conexión cerrada: la limpia el runtime */ }
    }
  }

  async fetch(request) {
    if (request.headers.get('upgrade') === 'websocket') {
      let adjunto;
      try { adjunto = JSON.parse(request.headers.get('x-chat-conexion') ?? 'null'); } catch { adjunto = null; }
      if (!adjunto) return new Response('sin conexión', { status: 400 });
      const par = new WebSocketPair();
      const [cliente, servidor] = Object.values(par);
      this.ctx.acceptWebSocket(servidor);
      servidor.serializeAttachment(adjunto);
      return new Response(null, { status: 101, webSocket: cliente });
    }
    const { op, ...args } = await request.json();
    const r = op === 'publicar' ? this.nucleo.publicar(args)
      : op === 'apartarEnvio' ? this.nucleo.apartarEnvio(args)
      : op === 'anotarEnvio' ? this.nucleo.anotarEnvio(args)
      : op === 'listar' ? this.nucleo.listar(args)
      : op === 'buscar' ? this.nucleo.buscar(args)
      : op === 'borrar' ? this.nucleo.borrar(args)
      : op === 'editar' ? this.nucleo.editar(args)
      : op === 'leido' ? this.nucleo.leido(args)
      : op === 'resumen' ? this.nucleo.resumen(args)
      : op === 'directos' ? this.nucleo.directos(args)
      : op === 'ver' ? this.nucleo.ver(args)
      : op === 'marcarObservacion' ? this.nucleo.marcarObservacion(args)
      : op === 'reservarObservacion' ? this.nucleo.reservarObservacion(args)
      : op === 'liberarObservacion' ? this.nucleo.liberarObservacion(args)
      : op === 'guardarAvatar' ? this.nucleo.guardarAvatar(args)
      : op === 'avatares' ? this.nucleo.avatares(args)
      : op === 'reaccionar' ? this.nucleo.reaccionar(args)
      : op === 'confirmar' ? this.nucleo.confirmar(args)
      : op === 'reavisar' ? this.nucleo.reavisar(args)
      : op === 'recordatoriosDelDia' ? this.nucleo.recordatoriosDelDia(args)
      : op === 'marcarRecordado' ? this.nucleo.marcarRecordado(args)
      : op === 'vaciar' ? this.nucleo.vaciar()
      : ['llaveAvisos', 'guardarEquipo', 'quitarEquipos', 'equiposDeAvisos', 'paraQuienes', 'avisosEnEspera', 'tomarEspera', 'quitarPregunta', 'vistosPor'].includes(op) ? this.nucleo[op](args)
      : undefined;
    if (r === undefined) return new Response('operación desconocida', { status: 400 });
    if ((op === 'publicar' || op === 'borrar' || op === 'marcarObservacion' || op === 'reaccionar' || op === 'confirmar' || op === 'editar') && r.mensaje && !r.repetido) {
      this.repartir({ tipo: op === 'publicar' ? 'mensaje' : op === 'borrar' ? 'borrado' : 'cambio', mensaje: r.mensaje });
    }
    if (op === 'reavisar' && r.mensaje) {
      this.repartir({ tipo: 'mensaje', mensaje: r.mensaje });
      this.repartir({ tipo: 'cambio', mensaje: r.original });
    }
    return Response.json({ r });
  }

  // La app no manda nada por el socket salvo «ping» para mantenerlo vivo.
  webSocketMessage(ws, mensaje) {
    if (mensaje === 'ping') ws.send('pong');
  }

  webSocketClose(ws, codigo) {
    try { ws.close(codigo, 'adiós'); } catch { /* ya cerrado */ }
  }
}

// Desde el Worker: pedir una operación al único objeto del chat.
export function chatDO(espacio) {
  const stub = espacio.get(espacio.idFromName('chat'));
  return {
    async pedir(cuerpo) {
      const respuesta = await stub.fetch('https://chat/op', { method: 'POST', body: JSON.stringify(cuerpo) });
      if (!respuesta.ok) throw new Error(`Chat: ${respuesta.status} ${await respuesta.text()}`);
      return (await respuesta.json()).r;
    },
    conectar(request, adjunto) {
      const cabeceras = new Headers(request.headers);
      cabeceras.set('x-chat-conexion', JSON.stringify(adjunto));
      return stub.fetch(new Request('https://chat/vivo', { headers: cabeceras }));
    },
  };
}
