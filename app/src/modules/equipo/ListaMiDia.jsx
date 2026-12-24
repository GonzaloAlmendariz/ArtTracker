// Lo que le toca a una persona, en una sola lista: la ve ella en Mi día y
// coordinación en su ficha (Equipo › Personas).
import { useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { MarcaEstado } from '../../components/Estado.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import RespuestaDeTarea from '../../components/RespuestaDeTarea.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import TiraDeDias from '../../components/TiraDeDias.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { nombresDeFeriados } from '../../lib/domain.js';
import { IconActividades, IconEntregable, IconListaTareas, IconSubirArchivo } from '../../lib/icons.js';
import { GRUPOS_MI_DIA, rutaActividad } from '../../lib/que-te-toca.js';
import { useRecorridoTeclado } from '../../lib/use-recorrido-teclado.js';
import { gruposDeCelda, tiraDeDias } from '../../lib/tira-dias.js';
import '../puerto/hoy.css';
import './tu-espacio.css';

const TOPE = 6;
const conMayuscula = (texto) => String(texto ?? '').replace(/^./, (c) => c.toUpperCase());
const diaDeOrden = (item) => item.orden;
// Lo que avisó que terminó no trae ruta: se abre en el plan.
const rutaDeTarea = ({ proyectoId, tarea }) => rutaActividad(proyectoId, ...tarea.split(':'));

function FilaMiDia({ data, hoy, item, proyecto, navegar, entregar = false, onTarea = null }) {
  // El icono dice qué es; en qué va lo dice la marca de la derecha. El círculo
  // vacío parecía una casilla y no respondía al toque (22 dic).
  const Icono = item.tipo === 'producto' ? IconEntregable : IconActividades;
  // Un producto propio se entrega desde aquí: «Entregar» abre su envío con
  // los archivos (en vez de pasarlos por un chat externo).
  // Igual su borrador: la tarea que vence hoy es la que se entrega (23 dic).
  const conEntregar = entregar && item.entregar;
  return (
    <li data-pieza={item.clave} style={{ '--p-color': colorPintado(proyecto?.color) }} className={conEntregar ? 'mi-dia-fila-entregar' : undefined}>
      <button type="button" className="hoy-fila fila-tinte" onClick={() => (onTarea && item.tarea ? onTarea(item.tarea) : navegar?.(item.ruta ?? rutaDeTarea(item)))}>
        <Icono className="hoy-fila-icono" aria-hidden="true" />
        <span className="hoy-fila-texto">
          <strong>{item.nombre}</strong>
          <span className="hoy-fila-linea"><ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} />{item.detalle && <span>{item.detalle}</span>}{item.pasos?.total > 0 && <span className="mi-dia-pasos tnum"><IconListaTareas aria-hidden="true" />{item.pasos.hechos} de {item.pasos.total} {item.pasos.total === 1 ? 'paso' : 'pasos'}</span>}</span>
          <RespuestaDeTarea data={data} devuelta={item.devuelta} pedido={item.pedido} fecha={item.fechaActual} hoy={hoy} />
        </span>
        {/* Lo que aún no empieza es solo una fecha: sin marca de estado. */}
        {item.tono === 'pendiente'
          ? <span className="hoy-fila-plazo hoy-fila-fecha tnum">{conMayuscula(item.texto)}</span>
          : <MarcaEstado tono={item.tono} className="hoy-fila-plazo">{conMayuscula(item.texto)}</MarcaEstado>}
      </button>
      {conEntregar && (
        <Button label="Entregar" variant={item.urgente ? 'primary' : 'secondary'} size="sm" className="mi-dia-entregar"
          icon={<IconSubirArchivo aria-hidden="true" />}
          aria-label={`Entregar ${item.nombre}`}
          onClick={() => navegar?.(`${item.rutaEntregar}${item.rutaEntregar.includes('?') ? '&' : '?'}enviar=1`)} />
      )}
    </li>
  );
}

// `dia`: miDia(data, personaId, hoy). `entregar`: con el botón para enviar.
export default function ListaMiDia({ data, dia, hoy, navegar, entregar = false, onTarea = null, titulo = 'Pendientes', cuanto = 'Cantidad de pendientes', cabeza = null }) {
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;
  const [abiertos, setAbiertos] = useState({});
  const listaRef = useRef(null);
  const celdas = useMemo(() => tiraDeDias(dia.grupos, { hoy, feriados: nombresDeFeriados(data), fechaDe: diaDeOrden, tonoAtraso: 'warn' }), [dia, data, hoy]);
  const [diaElegido, setDiaElegido] = useState(null);
  const celda = celdas.find((c) => c.id === diaElegido && c.valor > 0) ?? null;
  const grupos = useMemo(() => gruposDeCelda(dia.grupos, celda?.id, diaDeOrden), [dia, celda?.id]);
  const claveLista = GRUPOS_MI_DIA.map((g) => `${g.id}:${Boolean(abiertos[g.id])}:${(grupos[g.id] ?? []).map((i) => i.clave).join()}`).join('|');
  useRecorridoTeclado(listaRef, { filas: '.hoy-grupo > ul > li', principales: ['.hoy-fila'] });
  return (
    <section ref={listaRef} className="panel hoy-principal mi-dia-lista" aria-label={titulo}>
      {cabeza}
      <Reacomodo clave={claveLista} raiz={listaRef} piezas=".hoy-grupo-cabeza, .hoy-grupo > ul > li, .hoy-grupo-mas" />
      <div className="mi-dia-indicadores"><TiraDeDias label={cuanto} celdas={celdas} elegida={celda?.id ?? null} onElegir={setDiaElegido} colorDe={(id) => proyectoDe(id)?.color} /></div>
      {dia.total === 0 && <p className="hoy-vacio">Nada pendiente</p>}
      {GRUPOS_MI_DIA.map((g) => {
        const items = grupos[g.id];
        if (!items.length) return null;
        const visibles = abiertos[g.id] ? items : items.slice(0, TOPE);
        return (
          <section key={g.id} className="hoy-grupo" data-grupo={`mi-dia-${g.id}`} aria-label={g.titulo}>
            <div className="hoy-grupo-cabeza">
              <h2 className="hoy-grupo-titulo">{g.id === 'semana' && celda ? celda.titulo : g.titulo}</h2>
            </div>
            <ul>
              {visibles.map((item) => <FilaMiDia key={item.clave} data={data} hoy={hoy} item={item} proyecto={proyectoDe(item.proyectoId)} navegar={navegar} entregar={entregar} onTarea={onTarea} />)}
            </ul>
            {items.length > visibles.length && (
              <button type="button" className="btn-quiet hoy-grupo-mas" onClick={() => setAbiertos((a) => ({ ...a, [g.id]: true }))}>
                Ver los {items.length}
              </button>
            )}
          </section>
        );
      })}
      {!celda && dia.avisadas.length > 0 && (
        <section className="hoy-grupo" data-grupo="mi-dia-revision" aria-label="En revisión">
          <div className="hoy-grupo-cabeza"><h2 className="hoy-grupo-titulo">En revisión</h2></div>
          <ul>
            {dia.avisadas.map((item) => <FilaMiDia key={item.clave} data={data} hoy={hoy} item={item} proyecto={proyectoDe(item.proyectoId)} navegar={navegar} onTarea={onTarea} />)}
          </ul>
        </section>
      )}
    </section>
  );
}
