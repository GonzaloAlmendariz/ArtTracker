// Lo que le toca a una persona, en una sola lista: la ve ella en Mi día y
// coordinación en su ficha (Equipo › Personas).
import { useMemo, useRef, useState } from 'react';
import FilaDeSerie from '../../components/FilaDeSerie.jsx';
import FilaMiDia, { useAccionesDeFila } from '../../components/FilaMiDia.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import TiraDeDias from '../../components/TiraDeDias.jsx';
import { nombresDeFeriados } from '../../lib/domain.js';
import { juntarSeries } from '../../lib/filas-entregables.js';
import { GRUPOS_MI_DIA, loSiguiente } from '../../lib/que-te-toca.js';
import { useRecorridoTeclado } from '../../lib/use-recorrido-teclado.js';
import { gruposDeCelda, tiraDeDias } from '../../lib/tira-dias.js';
import '../puerto/hoy.css';
import './tu-espacio.css';

const TOPE = 6;
const GRUPOS = [{ id: 'siguiente', titulo: 'Lo siguiente' }, ...GRUPOS_MI_DIA];
const diaDeOrden = (item) => item.orden;

// La ayuda de la primera entrega y la de la primera devolución: una línea junto
// a su fila, una sola vez por navegador (dueño, 23 dic). No hay guía al entrar.
const AYUDAS = [
  { clave: 'arttracker.ayuda-entrega.v1', de: (x) => x.entregar && !x.devuelta && x.tono !== 'espera', texto: '"Entregar" abre el envío: ahí se cargan los archivos y se describe qué contienen.' },
  { clave: 'arttracker.ayuda-devolucion.v1', de: (x) => x.tipo === 'producto' && x.tono === 'espera', texto: 'Las observaciones están dentro del producto. Cada una se marca al resolverla.' },
];
const ayudaCerrada = (clave) => { try { return localStorage.getItem(clave) === '1' || localStorage.getItem('arttracker.primera-entrada.v1') === 'vista'; } catch { return true; } };

// `dia`: miDia(data, personaId, hoy). `personaId`: quién puede entregar y
// avisar desde aquí; sin él, solo se lee.
export default function ListaMiDia({ data, dia, hoy, personaId = null, navegar, onTarea = null, titulo = 'Pendientes', cuanto = 'Cantidad de pendientes', cabeza = null }) {
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;
  const [abiertos, setAbiertos] = useState({});
  const listaRef = useRef(null);
  const celdas = useMemo(() => tiraDeDias(dia.grupos, { hoy, feriados: nombresDeFeriados(data), fechaDe: diaDeOrden, tonoAtraso: 'warn' }), [dia, data, hoy]);
  const [diaElegido, setDiaElegido] = useState(null);
  const celda = celdas.find((c) => c.id === diaElegido && c.valor > 0) ?? null;
  // Sin nada atrasado, para hoy ni en curso, lo primero que viene se destaca.
  const siguiente = useMemo(() => loSiguiente(dia.grupos), [dia]);
  const grupos = useMemo(() => {
    if (!celda && siguiente) return { ...siguiente.resto, siguiente: [siguiente.item] };
    return gruposDeCelda(dia.grupos, celda?.id, diaDeOrden);
  }, [dia, celda?.id, siguiente]);
  const acciones = useAccionesDeFila(personaId);
  const [cerradas, setCerradas] = useState(() => new Set(AYUDAS.filter((a) => ayudaCerrada(a.clave)).map((a) => a.clave)));
  const cerrarAyuda = (clave) => {
    try { localStorage.setItem(clave, '1'); } catch { /* sin almacenamiento: vuelve a salir */ }
    setCerradas((previas) => new Set([...previas, clave]));
  };
  // Una sola a la vez, en la primera fila que corresponde.
  const enOrden = GRUPOS.flatMap((g) => grupos[g.id] ?? []);
  const ayuda = personaId ? AYUDAS.filter((a) => !cerradas.has(a.clave)).map((a) => ({ ...a, fila: enOrden.find(a.de)?.clave })).find((a) => a.fila) : null;
  const primera = grupos.hoy?.[0]?.clave;
  const fila = (item) => (
    <FilaMiDia key={item.clave} data={data} hoy={hoy} item={item} proyecto={proyectoDe(item.proyectoId)} navegar={navegar} onTarea={onTarea}
      entregar={Boolean(personaId)} acciones={acciones} principal={item.clave === primera}
      ayuda={ayuda?.fila === item.clave ? ayuda.texto : null} onCerrarAyuda={() => cerrarAyuda(ayuda.clave)} />
  );
  const claveLista = GRUPOS.map((g) => `${g.id}:${Boolean(abiertos[g.id])}:${(grupos[g.id] ?? []).map((i) => i.clave).join()}`).join('|');
  useRecorridoTeclado(listaRef, { filas: '.hoy-grupo > ul > li', principales: ['.hoy-fila'] });
  return (
    <section ref={listaRef} className="panel hoy-principal mi-dia-lista" aria-label={titulo}>
      {cabeza}
      <Reacomodo clave={claveLista} raiz={listaRef} piezas=".hoy-grupo-cabeza, .hoy-grupo > ul > li, .hoy-grupo-mas" />
      <div className="mi-dia-indicadores"><TiraDeDias label={cuanto} celdas={celdas} elegida={celda?.id ?? null} onElegir={setDiaElegido} colorDe={(id) => proyectoDe(id)?.color} /></div>
      {dia.total === 0 && <p className="hoy-vacio">Nada pendiente</p>}
      {GRUPOS.map((g) => {
        const items = grupos[g.id];
        if (!items?.length) return null;
        // Lo de más adelante que se repite cada semana va en una fila.
        const filas = g.id === 'despues' ? juntarSeries(items) : items;
        const visibles = abiertos[g.id] ? filas : filas.slice(0, TOPE);
        return (
          <section key={g.id} className="hoy-grupo" data-grupo={`mi-dia-${g.id}`} aria-label={g.titulo}>
            <div className="hoy-grupo-cabeza">
              <h2 className="hoy-grupo-titulo">{g.id === 'semana' && celda ? celda.titulo : g.titulo}</h2>
            </div>
            <ul className="filas-mi-dia">{visibles.map((x) => (x.items ? <FilaDeSerie key={x.clave} serie={x} proyecto={proyectoDe(x.items[0].proyectoId)} navegar={navegar} /> : fila(x)))}</ul>
            {filas.length > visibles.length && (
              <button type="button" className="btn-quiet hoy-grupo-mas" onClick={() => setAbiertos((a) => ({ ...a, [g.id]: true }))}>
                Ver los {items.length}
              </button>
            )}
          </section>
        );
      })}
      {!celda && dia.avisadas.length > 0 && (
        <section className="hoy-grupo" data-grupo="mi-dia-revision" aria-label="Completado">
          <div className="hoy-grupo-cabeza"><h2 className="hoy-grupo-titulo">Completado</h2></div>
          <ul className="filas-mi-dia">{dia.avisadas.map(fila)}</ul>
        </section>
      )}
    </section>
  );
}
