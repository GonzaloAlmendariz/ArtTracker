// Los mensajes del chat que el servidor todavía no confirmó. Se guardan en este
// equipo antes de enviarlos y salen de aquí cuando el servidor los devuelve: si
// falla el envío o la app se cierra, el mensaje sigue en su lugar.
//
// En cada conversación salen de uno en uno, en el orden en que se escribieron.
// Cada uno lleva su clave (`id`); el servidor la guarda con el mensaje y no lo
// repite si le llega otra vez (servicios/web/src/chat-do.js, `envio`).
export const PREFIJO_COLA = 'arttracker:chat-por-enviar:';
const PREFIJO_ORDEN = 'arttracker:chat-orden:';

// Pasado este tiempo, un mensaje no sale solo: puede que ya no venga al caso.
const SALE_SOLO_MS = 10 * 60 * 1000;
const ESPERA_MS = 20_000;

const lista = (v) => (Array.isArray(v) ? v : []);

let contador = 0;
export function nuevaClaveDeEnvio() {
  contador += 1;
  const azar = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `local-${azar}-${contador}`;
}

// El servidor dijo que no a este mensaje; repetirlo igual no cambia la respuesta.
// Lo demás (sin red, sesión vencida, servidor caído) puede salir más tarde.
const esRechazo = (r) => [400, 404, 413].includes(r.estado);

export function crearCola({
  enviar,
  almacen = (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })(),
  ahora = () => Date.now(), espera = ESPERA_MS,
}) {
  let quien = null;
  let mensajes = [];
  // Falso si el equipo no dejó guardar: entonces manda lo que hay en memoria.
  let guarda = Boolean(almacen);
  const oyentes = new Set();
  const alLlegar = new Set();
  const enCurso = new Set();
  const clave = () => `${PREFIJO_COLA}${quien}`;
  const avisar = () => { for (const oyente of oyentes) oyente(); };

  const leer = () => {
    if (!quien) return [];
    try { return lista(JSON.parse(almacen.getItem(clave()) ?? '[]')).filter((m) => m?.id && m.canal && typeof m.texto === 'string'); } catch { return mensajes; }
  };
  const poner = (nuevos) => {
    mensajes = nuevos;
    if (quien) {
      try {
        if (nuevos.length) almacen.setItem(clave(), JSON.stringify(nuevos));
        else almacen.removeItem(clave());
        guarda = true;
      } catch { guarda = false; }
    }
    avisar();
  };
  // Se parte de lo guardado: otra pestaña pudo agregar o quitar.
  const cambiar = (fn) => poner(fn(guarda ? leer() : mensajes));
  const marcar = (id, cambios) => cambiar((l) => l.map((m) => (m.id === id ? { ...m, ...cambios } : m)));

  async function pedir(m) {
    let reloj;
    const tope = new Promise((resolver) => { reloj = setTimeout(() => resolver({ ok: false, codigo: 'red' }), espera); });
    try {
      const r = await Promise.race([enviar(m), tope]);
      // Una sesión vencida puede contestar con la página de ingreso: sin
      // mensaje en la respuesta, no se da por enviado.
      return r?.ok && !r.mensaje?.id ? { ok: false, codigo: 'sesion' } : r;
    } catch { return { ok: false, codigo: 'red' }; } finally { clearTimeout(reloj); }
  }

  async function mover(canal) {
    const turno = `${quien}:${canal}`;
    if (!quien || enCurso.has(turno)) return;
    enCurso.add(turno);
    const deQuien = quien;
    try {
      for (;;) {
        const m = mensajes.find((x) => x.canal === canal && !x.fallo);
        if (!m) break;
        // eslint-disable-next-line no-await-in-loop
        const r = await pedir(m);
        if (quien !== deQuien) break;
        if (r.ok) {
          for (const oyente of alLlegar) oyente(r.mensaje);
          cambiar((l) => l.filter((x) => x.id !== m.id));
        } else if (esRechazo(r)) {
          marcar(m.id, { fallo: { codigo: r.codigo, error: r.error ?? null, rechazo: true } });
        } else {
          // Los que siguen esperan a este, para no llegar en desorden.
          cambiar((l) => l.map((x) => (x.canal === canal && !x.fallo ? { ...x, fallo: { codigo: r.codigo ?? 'red' } } : x)));
          break;
        }
      }
    } finally { enCurso.delete(turno); }
  }
  const soltar = (canal, cuales) => {
    cambiar((l) => l.map((m) => {
      if (m.canal !== canal || !m.fallo || !cuales(m)) return m;
      const { fallo, ...resto } = m;
      // Si el original citado se borró, el mensaje sale sin la cita.
      if (fallo.codigo === 'respuesta') { const { respondeA, ...sinCita } = resto; return sinCita; }
      return resto;
    }));
    void mover(canal);
  };

  const cola = {
    // Quién escribe: lo que dejó otra persona en este equipo no se ve ni se envía.
    usar(nuevo) {
      if ((nuevo ?? null) === quien) return;
      quien = nuevo ?? null;
      mensajes = leer();
      avisar();
      cola.reanudar({ alAbrir: true });
    },
    mensajes: () => mensajes,
    alCambiar(oyente) { oyentes.add(oyente); return () => oyentes.delete(oyente); },
    alEnviarse(oyente) { alLlegar.add(oyente); return () => alLlegar.delete(oyente); },
    agregar(mensaje) {
      cambiar((l) => [...l, mensaje]);
      // Los anteriores que esperaban conexión salen antes que este.
      soltar(mensaje.canal, (m) => !m.fallo.rechazo);
    },
    // Reintentar uno rechazado envía ese; uno sin conexión, también los demás.
    reintentar(id) {
      const m = mensajes.find((x) => x.id === id);
      if (m) soltar(m.canal, (x) => x.id === id || (!m.fallo?.rechazo && !x.fallo.rechazo));
    },
    // El servidor ya los tenía: la respuesta se perdió, pero el mensaje llegó.
    yaLlegaron(delServidor) {
      const claves = new Set(lista(delServidor).map((m) => m?.envio).filter(Boolean));
      if (mensajes.some((m) => claves.has(m.id))) cambiar((l) => l.filter((m) => !claves.has(m.id)));
    },
    // «/tarea» y «/recordar» no pasan por la cola: si fallan, el texto sigue en el
    // cuadro. Enviar otra vez lo mismo lleva la misma clave, también al recargar.
    claveDeOrden(canal, texto) {
      const donde = `${PREFIJO_ORDEN}${quien}:${canal}`;
      try {
        const previa = JSON.parse(almacen.getItem(donde) ?? 'null');
        if (previa?.texto === texto && ahora() - previa.en < SALE_SOLO_MS) return previa.id;
      } catch { /* sin nada guardado */ }
      const id = nuevaClaveDeEnvio();
      try { almacen.setItem(donde, JSON.stringify({ id, texto, en: ahora() })); } catch { /* sin espacio */ }
      return id;
    },
    ordenHecha(canal) { try { almacen.removeItem(`${PREFIJO_ORDEN}${quien}:${canal}`); } catch { /* nada */ } },
    borrar(id) { cambiar((l) => l.filter((m) => m.id !== id)); },
    // Volvió la conexión, o se abrió la app: lo reciente sale solo.
    reanudar({ alAbrir = false } = {}) {
      const reciente = (m) => ahora() - Date.parse(m.en) < SALE_SOLO_MS;
      if (alAbrir && mensajes.some((m) => !m.fallo && !reciente(m))) {
        cambiar((l) => l.map((m) => (m.fallo || reciente(m) ? m : { ...m, fallo: { codigo: 'red' } })));
      }
      for (const canal of new Set(mensajes.map((m) => m.canal))) {
        // Si el más antiguo ya no sale solo, los de después tampoco.
        if (mensajes.filter((m) => m.canal === canal && !m.fallo?.rechazo).every(reciente)) soltar(canal, (m) => !m.fallo.rechazo);
      }
    },
    // Otra pestaña cambió lo guardado.
    releer(claveCambiada) {
      if (!quien || claveCambiada !== clave()) return;
      mensajes = leer();
      avisar();
    },
  };
  return cola;
}
