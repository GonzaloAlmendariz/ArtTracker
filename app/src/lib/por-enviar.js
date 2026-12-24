// Lo que coordinación cambió y el servidor todavía no confirmó (lib/backend-nube.js).
// Se guarda en el equipo antes de cada envío y se borra cuando el servidor lo
// confirma: si no hay conexión y la app se cierra o se recarga, al abrirla de
// nuevo se pone encima de lo que traiga el servidor y se envía.
//
// Cada pestaña escribe en su propia clave, para que una con conexión no borre lo
// que a otra le falta enviar; al abrir la app se recogen todas. Lo de otra
// persona que haya entrado en el mismo equipo no se toca.
import { aplicarCambios, validarCambios } from './cambios.js';

export const PREFIJO = 'arttracker:por-enviar:';
const CLAVE_PESTANA = 'arttracker:pestana';

// Sobrevive a recargar la página, pero no a cerrar la pestaña.
function idDePestana() {
  const nuevo = () => Math.random().toString(36).slice(2, 10);
  try {
    const previo = sessionStorage.getItem(CLAVE_PESTANA);
    if (previo) return previo;
    const id = nuevo();
    sessionStorage.setItem(CLAVE_PESTANA, id);
    return id;
  } catch { return nuevo(); }
}

export function crearPorEnviar({
  almacen = (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })(),
  pestana = idDePestana(), ahora = () => new Date().toISOString(),
} = {}) {
  let deQuien = PREFIJO;
  const propia = () => `${deQuien}${pestana}`;
  let recogidas = new Map(); // clave de otra pestaña → el texto que se recogió

  const leer = (clave) => {
    try {
      const texto = almacen.getItem(clave);
      const r = JSON.parse(texto);
      return Array.isArray(r?.cambios) && r.cambios.length && !validarCambios(r.cambios) ? { ...r, texto } : null;
    } catch { return null; }
  };

  return {
    // Quién entró: lo de cada persona va aparte y solo sale con su sesión.
    usar(quien) { deQuien = quien ? `${PREFIJO}${quien}:` : PREFIJO; recogidas = new Map(); },
    guardar(cambios) {
      if (!cambios.length) { this.limpiar(); return; }
      try { almacen?.setItem(propia(), JSON.stringify({ guardado: ahora(), cambios })); } catch { /* sin espacio: queda en pantalla y se reintenta */ }
    },
    // El servidor confirmó: se borra lo propio y lo que se recogió de otras
    // pestañas, salvo que esa pestaña haya anotado algo más desde entonces.
    limpiar() {
      try {
        almacen?.removeItem(propia());
        for (const [clave, texto] of recogidas) if (almacen?.getItem(clave) === texto) almacen.removeItem(clave);
      } catch { /* nada */ }
      recogidas = new Map();
    },
    // Lo pendiente de todas las pestañas encima de `datos`, de lo más viejo a lo
    // más nuevo. Sin nada pendiente devuelve `datos`, el mismo objeto.
    ponerEncima(datos) {
      if (!almacen || !datos) return datos;
      const claves = [];
      try {
        for (let i = 0; i < almacen.length; i += 1) {
          const clave = almacen.key(i);
          if (clave?.startsWith(deQuien) && !clave.slice(deQuien.length).includes(':')) claves.push(clave);
        }
      } catch { return datos; }
      const pendientes = claves.map((clave) => ({ clave, ...leer(clave) })).filter((x) => x.cambios)
        .sort((a, b) => String(a.guardado).localeCompare(String(b.guardado)));
      for (const x of pendientes) if (x.clave !== propia()) recogidas.set(x.clave, x.texto);
      return pendientes.reduce((actual, x) => aplicarCambios(actual, x.cambios).datos, datos);
    },
  };
}
