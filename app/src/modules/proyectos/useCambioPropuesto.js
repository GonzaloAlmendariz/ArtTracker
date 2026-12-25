// Lo que se movió en el cronograma y todavía no se explica (dueño, 23 dic). El
// cronograma lo dibuja donde se soltó; nada se guarda hasta que la nota lo diga
// (ExplicarCambio.jsx).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { claveActividadCronograma } from '../../lib/schedule-critical.js';
import { efectoDe, frasesDe } from '../../lib/notas-plan/ayudas-del-cambio.js';
import { conLoMovido, loMovido, pedidoDe, tramoDe } from '../../lib/notas-plan/cambio-del-cronograma.js';
import { deIso } from '../../lib/notas-plan/dias.js';
import { crearTaller } from '../../lib/notas-plan/nota.js';

const VACIAS = new Map();
const NINGUNA = [];
const COLECCION = { macro: 'macros', micro: 'micros' };

// Lo único que el plan no acepta es una macro que empiece después de algo suyo
// que ya se hizo.
const porQueNo = (data, m) => (m.kind === 'macro' && data.micros.some((x) => x.macroId === m.id && x.estado === 'hecha' && x.fecha < m.ahora.inicio)
  ? `"${m.nombre}" no puede empezar después de una micro ya hecha`
  : `"${m.nombre}" no puede quedar en esas fechas`);

// Dónde estaba cada barra que en `datos` está en otro sitio: clave → { inicio, fin }.
function dondeEstaban(data, datos) {
  if (datos === data) return VACIAS;
  const salida = new Map();
  for (const [kind, lista] of Object.entries(COLECCION)) {
    const antes = new Map(data[lista].map((x) => [x.id, x]));
    for (const x of datos[lista]) {
      const y = antes.get(x.id);
      if (!y || y === x) continue;
      const [de, a] = [y, x].map((z) => tramoDe(kind, { ...z, dias: z.dias ?? 1 }));
      if (de.inicio !== a.inicio || de.fin !== a.fin) salida.set(claveActividadCronograma(kind, x.id), { ...de, ahora: a });
    }
  }
  return salida;
}

// `donde`: la pantalla y el proyecto. Lo que se movió y lo que se iba escribiendo
// se guardan ahí mientras no se decida, y siguen al volver (dueño, 25 dic).
export function useCambioPropuesto({ data, hoy: hoyIso, toast, donde = null }) {
  const hoy = deIso(hoyIso);
  const clave = donde && `arttracker:borrador-cambio:${donde}`;
  // Lo de un proyecto no se arrastra a otro al cambiar de uno a otro.
  const [puestas, setPuestas] = useState({ clave, lista: NINGUNA });
  const movidas = puestas.clave === clave ? puestas.lista : NINGUNA;
  const setMovidas = (lista) => setPuestas({ clave, lista });
  const [recuperado, setRecuperado] = useState(null);
  const escritoRef = useRef(null); // { texto, anclas }: las anclas son lo que ya se contestó
  const decididoRef = useRef(false);
  // Mover algo mientras la ventana se va abre otra: lo ya decidido no cuenta.
  const [vez, setVez] = useState(0);
  const pendientes = () => (decididoRef.current ? NINGUNA : movidas);
  const [visto, setVisto] = useState(null); // el plan que se dibuja mientras se escribe
  const [seVa, setSeVa] = useState(false);
  const hay = movidas.length > 0;
  const tallerRef = useRef(null);
  const taller = () => {
    if (tallerRef.current?.data !== data || tallerRef.current.hoy !== hoy) {
      tallerRef.current = { data, hoy, taller: crearTaller(data, { hoy, yoId: data.ajustes?.miResponsableId ?? null, repetidos: false }) };
    }
    return tallerRef.current.taller;
  };

  const guardar = () => {
    if (!clave || decididoRef.current || !movidas.length) return;
    guardarBorrador(clave, { movidas: movidas.map(({ kind, id, nombre, antes, pedido }) => ({ kind, id, nombre, antes, ahora: pedido })), ...escritoRef.current });
  };
  const alEscribir = (escrito) => { escritoRef.current = escrito; guardar(); };
  // Se guardó o se dejó como estaba: ya no hay nada que recuperar.
  const olvidar = () => { decididoRef.current = true; escritoRef.current = null; setRecuperado(null); if (clave) borrarBorrador(clave); };
  useLayoutEffect(() => {
    decididoRef.current = false;
    escritoRef.current = null;
    setVisto(null);
    setSeVa(false);
    setRecuperado(null);
    const previo = clave && leerBorrador(clave);
    if (!previo) return;
    // Si mientras tanto cambió desde otra pantalla o la cambió otra persona, manda lo guardado.
    const siguen = (previo.movidas ?? []).map((que) => {
      const m = loMovido(data, que, taller());
      return m && JSON.stringify(m.antes) === JSON.stringify(que.antes) && frasesDe(m, { data, taller: taller(), hoy, cuantas: 1 }).length ? m : null;
    }).filter(Boolean);
    if (!siguen.length) {
      borrarBorrador(clave);
      if (previo.texto) toast({ body: `"${previo.movidas?.[0]?.nombre}" ya cambió: el movimiento sin guardar se descartó`, uniqueID: 'gantt-arrastre' });
      return;
    }
    escritoRef.current = { texto: previo.texto ?? '', anclas: previo.anclas ?? [] };
    setRecuperado(previo);
    setMovidas(siguen);
  }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(guardar, [movidas]); // eslint-disable-line react-hooks/exhaustive-deps

  // `ahora` trae las fechas, los días o las personas con que quedó.
  // Se suma a lo que ya se había movido de lo mismo.
  const sumado = ({ kind, id, ahora }) => {
    const previa = pendientes().find((x) => x.clave === claveActividadCronograma(kind, id));
    return loMovido(data, { kind, id, ahora: { ...(previa ? pedidoDe(previa) : {}), ...ahora } }, taller());
  };
  // Del día en que empieza al día en que termina si se suelta ahí.
  const comoQueda = ({ kind, id, ahora }) => {
    const m = sumado({ kind, id, ahora });
    // Una que la nota está creando todavía no está en el plan guardado.
    const x = m?.ahora ?? [data, dibujo].map((d) => d[COLECCION[kind]].find((y) => y.id === id)).find(Boolean);
    return tramoDe(kind, { ...x, dias: x.dias ?? 1 });
  };
  // Lo que se movería con ella si se suelta ahí, para verlo mientras se arrastra.
  const ensayar = (que) => {
    const m = sumado(que);
    if (!m) return VACIAS;
    const { datos } = efectoDe([...pendientes().filter((x) => x.clave !== m.clave && x.proyectoId === m.proyectoId), m], { data, taller: taller(), hoy });
    return dondeEstaban(data, datos);
  };
  const proponer = ({ kind, id, ahora }) => {
    const suya = claveActividadCronograma(kind, id);
    const m = sumado({ kind, id, ahora });
    const vivas = pendientes();
    const otras = vivas.filter((x) => x.clave !== suya);
    if (!m) {
      if (otras.length) setMovidas(otras);
      else if (vivas.length) { setVisto(data); setSeVa(true); } // la barra vuelve ya, sin esperar a la ventana
      return;
    }
    if (otras.some((x) => x.proyectoId !== m.proyectoId)) {
      toast({ body: 'Falta guardar la decisión del cambio anterior', uniqueID: 'gantt-arrastre' });
      return;
    }
    if (!frasesDe(m, { data, taller: taller(), hoy, cuantas: 1 }).length) {
      toast({ body: porQueNo(data, m), uniqueID: 'gantt-arrastre' });
      return;
    }
    if (decididoRef.current) { decididoRef.current = false; setVisto(null); setVez((n) => n + 1); }
    setSeVa(false);
    setMovidas(vivas.some((x) => x.clave === suya) ? vivas.map((x) => (x.clave === suya ? m : x)) : [...vivas, m]);
  };
  const cerrar = () => { setMovidas([]); setVisto(null); setSeVa(false); };

  // Si llegan datos nuevos mientras se escribe, lo de antes se mira otra vez.
  // Lo ya guardado no se vuelve a pedir: la ventana está saliendo.
  useEffect(() => {
    if (!hay) return;
    const siguen = movidas.map((m) => loMovido(data, { kind: m.kind, id: m.id, ahora: m.pedido }, taller())).filter(Boolean);
    if (siguen.length && JSON.stringify(siguen) !== JSON.stringify(movidas)) setMovidas(siguen);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const puesto = useMemo(() => (hay ? conLoMovido(data, movidas) : data), [data, movidas, hay]);
  const dibujo = hay ? visto ?? puesto : data;
  // Dónde estaba cada barra que ahora está en otro sitio.
  const estaban = useMemo(() => dondeEstaban(data, dibujo), [dibujo, data]);

  return { borrador: { vez, recuperado, alEscribir, olvidar }, hoy, movidas, hay, seVa, proponer, comoQueda, ensayar, cerrar, dibujo, estaban, setVisto, taller: hay ? taller() : null };
}
