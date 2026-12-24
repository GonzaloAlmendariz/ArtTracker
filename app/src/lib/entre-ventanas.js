// Dos ventanas de ArtTracker a la vez (dueño, 23 dic): la reunión en una y el
// cronograma en otra. Se pasan dos cosas:
// - La reunión que se está llevando, para que lo que se mueva en el cronograma
//   quede en ella. Va en localStorage y no en un mensaje: en el iPad la pestaña
//   que queda atrás se congela y no contestaría.
// - El aviso de que algo se guardó, para que la otra lo muestre en el acto.
import { useSyncExternalStore } from 'react';
import { aplicarCambios, calcularCambios } from './cambios.js';
import { hoyISO } from './domain.js';

const NOMBRE = 'arttracker-cronograma';
const CLAVE = 'arttracker:reunion-abierta';
// Si la ventana de la reunión se cierra de golpe no alcanza a decirlo.
const VENCE_MS = 4 * 60 * 60 * 1000;

// Con ella abre la app instalada, que no puede ponerle nombre a la ventana. El
// nombre dura al recargar y al cambiar de proyecto.
const MARCA = 'ventana=cronograma';
if (typeof window !== 'undefined' && window.location?.hash.includes(MARCA)) window.name = NOMBRE;
export const esVentanaCronograma = () => typeof window !== 'undefined' && window.name === NOMBRE;

export const rutaDeVentana = (proyectoId) => `/proyectos/${encodeURIComponent(proyectoId)}/cronograma`;

// En la mitad derecha de la pantalla: a la izquierda queda a la vista lo que se
// escribe en la reunión.
export function medidasDeVentana({ availLeft = 0, availTop = 0, availWidth = 1440, availHeight = 900 } = {}) {
  const ancho = Math.min(availWidth, Math.max(780, Math.round(availWidth * 0.56)));
  return { left: availLeft + availWidth - ancho, top: availTop, width: ancho, height: availHeight };
}

export const AVISO_SIN_VENTANA = 'El navegador bloqueó la ventana. Permite las ventanas emergentes de ArtTracker y vuelve a tocar el botón.';

// Abre el cronograma en su ventana, o la trae al frente si ya está. Falso si el
// navegador no dejó abrirla.
export function abrirCronograma(proyectoId) {
  if (window.arttracker) {
    void window.arttracker.abrirCronograma?.(proyectoId);
    return true;
  }
  const { left, top, width, height } = medidasDeVentana(window.screen);
  const url = `${window.location.pathname}${window.location.search}#${rutaDeVentana(proyectoId)}`;
  const ventana = window.open(url, NOMBRE, `popup,left=${left},top=${top},width=${width},height=${height}`);
  ventana?.focus();
  return Boolean(ventana);
}

// ---- La reunión que se está llevando ----

// La anotación guardada, si todavía vale: es de hoy o la abrieron hace poco.
export function reunionVigente(texto, { ahora = Date.now(), hoy } = {}) {
  let r = null;
  try { r = JSON.parse(texto ?? 'null'); } catch { return null; }
  if (!r?.id || !r.fecha || !(ahora - r.visto < VENCE_MS)) return null;
  return r.dia === hoy ? { id: r.id, fecha: r.fecha, proyectoId: r.proyectoId ?? null, ...(r.titulo ? { titulo: r.titulo } : {}) } : null;
}

const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const enEstaVentana = new Set();
export function anunciarReunion(reunion) {
  try {
    if (reunion) localStorage.setItem(CLAVE, JSON.stringify({ ...reunion, dia: hoyISO(), visto: Date.now() }));
    else localStorage.removeItem(CLAVE);
  } catch { /* almacenamiento no disponible */ }
  for (const avisar of enEstaVentana) avisar();
}
const alCambiar = (avisar) => {
  const deOtra = (e) => { if (e.key === CLAVE || e.key === null) avisar(); };
  enEstaVentana.add(avisar);
  window.addEventListener('storage', deOtra);
  return () => { enEstaVentana.delete(avisar); window.removeEventListener('storage', deOtra); };
};

// { id, fecha, proyectoId, titulo } o null.
let vista = { texto: null, reunion: null };
const reunionDeAhora = () => {
  const texto = leer();
  const reunion = reunionVigente(texto, { hoy: hoyISO() });
  if (vista.texto !== texto || Boolean(vista.reunion) !== Boolean(reunion)) vista = { texto, reunion };
  return vista.reunion;
};
export const useReunionAbierta = () => useSyncExternalStore(alCambiar, reunionDeAhora, () => null);

// ---- Lo guardado ----

const canal = typeof BroadcastChannel === 'undefined' || typeof window === 'undefined' ? null : new BroadcastChannel('arttracker');
canal?.unref?.();
// Sin servidor (la demo y la copia de este navegador) los datos van en el
// mensaje, y solo entre la app y la ventana del cronograma.
export function avisarGuardado(datos = null) {
  canal?.postMessage({ que: 'guardado', datos, deVentana: esVentanaCronograma() });
}
// Lo que guardó la otra ventana con lo que aquí cambió desde `comun`, lo último
// que las dos conocían. Sin nada propio devuelve lo recibido, el mismo objeto.
export function conLoPropio(recibidos, comun, actual) {
  const propios = comun && actual && comun !== actual ? calcularCambios(comun, actual) : [];
  return propios.length ? aplicarCambios(recibidos, propios).datos : recibidos;
}
export const pedirDatos = () => canal?.postMessage({ que: 'pide', deVentana: esVentanaCronograma() });
// `alGuardar(datos | null)`; `alPedir()` cuando la ventana recién abierta
// pregunta cómo va todo.
export function escucharVentanas({ alGuardar, alPedir }) {
  if (!canal) return () => {};
  const recibir = ({ data: m }) => {
    if (m?.datos && !m.deVentana && !esVentanaCronograma()) return;
    if (m?.que === 'guardado') alGuardar(m.datos ?? null);
    else if (m?.que === 'pide' && m.deVentana) alPedir?.();
  };
  canal.addEventListener('message', recibir);
  return () => canal.removeEventListener('message', recibir);
}
