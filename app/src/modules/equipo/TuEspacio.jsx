import { useEffect, useMemo, useRef, useState } from 'react';
import TiraDeDias from '../../components/TiraDeDias.jsx';
import { Selector } from '@astryxdesign/core/Selector';
import { useStore } from '../../lib/store.jsx';
import { feriadosSet, hoyISO } from '../../lib/domain.js';
import { gruposDeCelda, tiraDeDias } from '../../lib/tira-dias.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { esVistaDelEquipo } from '../../lib/como-equipo.js';
import { GRUPOS_MI_DIA, miDia, personaDelEspacio } from '../../lib/que-te-toca.js';
import { Cifras, PageHeader } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import TareaDelEquipo from '../../components/TareaDelEquipo.jsx';
import PrimeraEntrada from '../../components/PrimeraEntrada.jsx';
import { IconActividades, IconEntregable, IconListaTareas, IconSubirArchivo } from '../../lib/icons.js';
import { Button } from '@astryxdesign/core/Button';
import { PreguntaSemanal, ReporteDelDia, useRutinas } from './RutinasDelEquipo.jsx';
import { RitmoSemanal } from '../../components/graficos-trabajo.jsx';
import { ritmoSemanal } from '../../lib/graficos-trabajo.js';
import { personaDemoRecordada, recordarPersonaDemo, usePersonaSesion } from '../../lib/use-persona-sesion.js';
import '../puerto/hoy.css';
import './tu-espacio.css';

export { usePersonaSesion };

const TOPE = 6;
const fechaConDia = (iso) => {
  const texto = new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
const conMayuscula = (texto) => String(texto ?? '').replace(/^./, (c) => c.toUpperCase());
const diaDeOrden = (item) => item.orden;

function FilaMiDia({ item, proyecto, navegar, entregar = false, onTarea = null }) {
  // El icono dice qué es; en qué va lo dice la marca de la derecha. El círculo
  // vacío parecía una casilla y no respondía al toque (22 dic).
  const Icono = item.tipo === 'producto' ? IconEntregable : IconActividades;
  // Un producto propio se entrega desde aquí: «Entregar» abre su envío con
  // los archivos (en vez de pasarlos por un chat externo).
  // Igual su borrador: la tarea que vence hoy es la que se entrega (23 dic).
  const conEntregar = entregar && item.entregar;
  return (
    <li data-pieza={item.clave} style={{ '--p-color': colorPintado(proyecto?.color) }} className={conEntregar ? 'mi-dia-fila-entregar' : undefined}>
      <button type="button" className="hoy-fila fila-tinte" onClick={() => (onTarea && item.tarea ? onTarea(item.tarea) : navegar?.(item.ruta))}>
        <Icono className="hoy-fila-icono" aria-hidden="true" />
        <span className="hoy-fila-texto">
          <strong>{item.nombre}</strong>
          <span className="hoy-fila-linea"><ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} />{item.detalle && <span>{item.detalle}</span>}{item.pasos?.total > 0 && <span className="mi-dia-pasos tnum"><IconListaTareas aria-hidden="true" />{item.pasos.hechos} de {item.pasos.total} {item.pasos.total === 1 ? 'paso' : 'pasos'}</span>}</span>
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

// Mi día (vistas por rol, 16 dic, E1): lo que le toca a cada persona, en una
// sola lista. Arriba el reporte del día; debajo actividades y productos
// juntos, cada uno una vez, por cuándo le tocan. Lo que cambió vive en
// Novedades. Coordinación abre el de cualquier persona desde Equipo › Personas.
export default function TuEspacio({ navegar, persona: elegida = null, onPersona, tarea = null, onTarea = null }) {
  const { data, accionDelEquipo } = useStore();
  const hoy = hoyISO();
  const sesion = usePersonaSesion();
  const equipo = esVistaDelEquipo(data);
  // Regla del dueño (15 dic): en la vista del equipo cada persona ve solo su
  // propio espacio; mirar el de otra persona es de coordinación. (La demo
  // ?demo=equipo, solo en desarrollo, deja elegir para revisar la pantalla.)
  const puedeElegir = Boolean(onPersona) && (!equipo || (import.meta.env?.DEV && !sesion));
  const demoEquipo = equipo && puedeElegir;
  const personaId = personaDelEspacio(data, {
    elegida: puedeElegir ? (elegida ?? (demoEquipo ? personaDemoRecordada() : null)) : null, sesion, demo: Boolean(import.meta.env?.DEV),
  });
  useEffect(() => { if (demoEquipo && personaId) recordarPersonaDemo(personaId); }, [demoEquipo, personaId]);
  const activas = useMemo(() => (data.responsables ?? []).filter((r) => r.estado !== 'retirado'), [data.responsables]);
  const persona = activas.find((r) => r.id === personaId) ?? null;
  const dia = useMemo(() => miDia(data, personaId, hoy), [data, personaId, hoy]);
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;
  const [abiertos, setAbiertos] = useState({});
  const listaRef = useRef(null);
  const celdas = useMemo(() => tiraDeDias(dia.grupos, { hoy, feriados: feriadosSet(data), fechaDe: diaDeOrden, tonoAtraso: 'warn' }), [dia, data, hoy]);
  const [diaElegido, setDiaElegido] = useState(null);
  const celda = celdas.find((c) => c.id === diaElegido && c.valor > 0) ?? null;
  const grupos = useMemo(() => gruposDeCelda(dia.grupos, celda?.id, diaDeOrden), [dia, celda?.id]);
  const claveLista = GRUPOS_MI_DIA.map((g) => `${g.id}:${Boolean(abiertos[g.id])}:${(grupos[g.id] ?? []).map((i) => i.clave).join()}`).join('|');
  // Pregunta semanal y reporte del día (tanda 12): solo en la vista del
  // equipo, de la persona de la sesión (en la demo, la elegida).
  const conRutinas = equipo && Boolean(accionDelEquipo) && Boolean(persona);
  const [rutinas, recargarRutinas] = useRutinas(conRutinas ? personaId : null);
  const propio = equipo || personaId === (sesion ?? data.ajustes?.miResponsableId);

  const elegir = puedeElegir && (
    <Selector
      label="Ver el espacio de"
      isLabelHidden
      placeholder="Elige a una persona"
      options={activas.map((r) => ({ value: r.id, label: r.nombre }))}
      value={personaId ?? ''}
      onChange={(v) => onPersona(v || null)}
    />
  );

  return (
    <div className="page-frame tu-espacio-frame">
      <PageHeader
        eyebrow={equipo ? fechaConDia(hoy) : 'Equipo'}
        title={equipo ? 'Mi día' : persona ? `Espacio de ${persona.nombre}` : 'Espacio de una persona'}
        meta={persona ? <Cifras items={[
          dia.productos > 0 && { valor: dia.productos, etiqueta: dia.productos === 1 ? 'producto a cargo' : 'productos a cargo' },
          dia.enRevision > 0 && { valor: dia.enRevision, etiqueta: 'en revisión' },
        ]} /> : null}
        action={persona && activas.length > 1 ? elegir : null}
      />
      {conRutinas && tarea && <TareaDelEquipo key={tarea} clave={tarea} personaId={personaId} navegar={navegar} onCerrar={() => onTarea?.(null)} />}
      <div className="page-frame-body es-workbench">
        <div className="tu-espacio hoy-lectura">
          {equipo && <PrimeraEntrada />}
          {!persona ? (
            <section className="panel tu-espacio-sin-persona">
              <p className="hoy-vacio">{puedeElegir ? 'Elige de quién es el espacio para ver lo que le toca.' : 'Tu cuenta todavía no está unida a una persona del equipo. Pídeselo a coordinación.'}</p>
              {puedeElegir && activas.length > 0 && <div className="tu-espacio-elegir">{elegir}</div>}
            </section>
          ) : (
            <div className="lista-lectura mi-dia">
              {conRutinas && (
                <div className="mi-dia-lado">
                  <ReporteDelDia reporte={rutinas?.reporte} accion={accionDelEquipo} personaId={personaId} alEnviar={recargarRutinas} />
                  <PreguntaSemanal pregunta={rutinas?.pregunta} accion={accionDelEquipo} personaId={personaId} alResponder={recargarRutinas} />
                </div>
              )}
              <section ref={listaRef} key={personaId} className="panel hoy-principal mi-dia-lista" aria-label="Lo que te toca">
                <Reacomodo clave={claveLista} raiz={listaRef} piezas=".hoy-grupo-cabeza, .hoy-grupo > ul > li, .hoy-grupo-mas" />
                <div className="mi-dia-indicadores"><TiraDeDias label="Cuánto te toca" celdas={celdas} elegida={celda?.id ?? null} onElegir={setDiaElegido} colorDe={(id) => proyectoDe(id)?.color} /></div>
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
                        {visibles.map((item) => <FilaMiDia key={item.clave} item={item} proyecto={proyectoDe(item.proyectoId)} navegar={navegar} entregar={conRutinas} onTarea={conRutinas ? onTarea : null} />)}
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
                      {dia.avisadas.map((item) => <FilaMiDia key={item.clave} item={item} proyecto={proyectoDe(item.proyectoId)} navegar={navegar} onTarea={conRutinas ? onTarea : null} />)}
                    </ul>
                  </section>
                )}
              </section>
              {/* El ritmo de una persona es lectura de coordinación. */}
              {!equipo && (
                <section className="panel hoy-principal">
                  <RitmoSemanal
                    ritmo={ritmoSemanal(data, personaId, hoy)}
                    quien={persona?.nombre}
                    titulo={propio ? 'Tu ritmo semanal' : `Ritmo semanal de ${persona?.nombre ?? 'esta persona'}`}
                    className="tu-espacio-ritmo"
                  />
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
