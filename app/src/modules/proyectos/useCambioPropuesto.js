// Lo que se movió en el cronograma y todavía no se explica (dueño, 23 dic). El
// cronograma lo dibuja donde se soltó; nada se guarda hasta que la nota lo diga
// (ExplicarCambio.jsx).
import { useEffect, useMemo, useRef, useState } from 'react';
import { claveActividadCronograma } from '../../lib/schedule-critical.js';
import { efectoDe, frasesDe } from '../../lib/notas-plan/ayudas-del-cambio.js';
import { conLoMovido, loMovido, pedidoDe, tramoDe } from '../../lib/notas-plan/cambio-del-cronograma.js';
import { deIso } from '../../lib/notas-plan/dias.js';
import { crearTaller } from '../../lib/notas-plan/nota.js';

const VACIAS = new Map();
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

export function useCambioPropuesto({ data, hoy: hoyIso, toast }) {
  const hoy = deIso(hoyIso);
  const [movidas, setMovidas] = useState([]);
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

  // `ahora` trae las fechas, los días o las personas con que quedó.
  // Se suma a lo que ya se había movido de lo mismo.
  const sumado = ({ kind, id, ahora }) => {
    const previa = movidas.find((x) => x.clave === claveActividadCronograma(kind, id));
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
    const { datos } = efectoDe([...movidas.filter((x) => x.clave !== m.clave && x.proyectoId === m.proyectoId), m], { data, taller: taller(), hoy });
    return dondeEstaban(data, datos);
  };
  const proponer = ({ kind, id, ahora }) => {
    const clave = claveActividadCronograma(kind, id);
    const m = sumado({ kind, id, ahora });
    const otras = movidas.filter((x) => x.clave !== clave);
    if (!m) {
      if (otras.length) setMovidas(otras);
      else if (hay) setSeVa(true);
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
    setSeVa(false);
    setMovidas(movidas.some((x) => x.clave === clave) ? movidas.map((x) => (x.clave === clave ? m : x)) : [...movidas, m]);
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

  return { hoy, movidas, hay, seVa, proponer, comoQueda, ensayar, cerrar, dibujo, estaban, setVisto, taller: hay ? taller() : null };
}
