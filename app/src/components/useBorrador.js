// Lo escrito a medias en un formulario queda en el equipo hasta guardarlo o
// cancelarlo (25 dic 2026): pasar a otra pantalla o usar Atrás no lo borra.
// `campos`: los que se escriben; si están vacíos no hay nada que guardar.
// `sirve` y `unir`, en `recuperarBorrador`.
import { useEffect, useRef, useState } from 'react';
import { borrarBorrador, guardarBorrador, recuperarBorrador, tieneTexto } from '../lib/borrador.js';

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const conTexto = (valor, campos) => tieneTexto(campos.map((campo) => valor?.[campo]));

// Para lo que se monta al abrirse. Sin `clave` no guarda nada. `olvidar` va al
// guardar o cancelar; `descartar` vuelve a lo inicial y sigue abierto.
// `escrito`: lo inicial ya lo escribió la persona en otra parte, y eso manda.
export function useBorrador(clave, inicial, opciones) {
  const { campos, escrito = false } = opciones;
  const [base] = useState(inicial);
  const [{ valor, borrador }, setEstado] = useState(() => recuperarBorrador(escrito ? null : clave, base, opciones));
  const visto = useRef(escrito ? null : valor);
  useEffect(() => {
    if (!clave || visto.current === valor) return;
    visto.current = valor;
    if (!escrito && igual(valor, base)) borrarBorrador(clave); else guardarBorrador(clave, valor, { campos });
  }, [clave, valor]); // eslint-disable-line react-hooks/exhaustive-deps
  const setValor = (cambio) => setEstado((e) => ({ ...e, valor: typeof cambio === 'function' ? cambio(e.valor) : cambio }));
  const olvidar = () => { if (clave) borrarBorrador(clave); };
  const descartar = () => { olvidar(); setEstado({ valor: base, borrador: null }); };
  return { valor, setValor, borrador, olvidar, descartar };
}

const CERRADO = { form: null, base: null, clave: null, borrador: null };

// Para el formulario que la pantalla abre con `setForm(datos)` y cierra con
// `setForm(null)`. `claveDe(datos)`: null si ese no guarda borrador. Si se abre
// con algo ya escrito, manda eso.
export function useFormularioConBorrador(claveDe, opciones) {
  const { campos } = opciones;
  const [{ form, base, clave, borrador }, setEstado] = useState(CERRADO);
  const visto = useRef(null);
  useEffect(() => {
    const antes = visto.current;
    visto.current = { form, clave };
    // Se cerró a propósito: guardado o cancelado.
    if (antes?.clave && antes.clave !== clave) borrarBorrador(antes.clave);
    if (!clave || !form || (borrador && antes?.form == null)) return;
    if (igual(form, base) && !conTexto(base, campos)) { if (antes?.form) borrarBorrador(clave); } else guardarBorrador(clave, form, { campos });
  }, [form, clave]); // eslint-disable-line react-hooks/exhaustive-deps
  const setForm = (cambio) => setEstado((e) => {
    const nuevo = typeof cambio === 'function' ? cambio(e.form) : cambio;
    if (!nuevo) return CERRADO;
    if (e.form) return { ...e, form: nuevo };
    const suya = claveDe(nuevo);
    const { valor, borrador: recuperado } = recuperarBorrador(conTexto(nuevo, campos) ? null : suya, nuevo, opciones);
    return { form: valor, base: nuevo, clave: suya, borrador: recuperado };
  });
  const descartar = () => setEstado((e) => ({ ...e, form: e.base, borrador: null }));
  return [form, setForm, { borrador, descartar }];
}
