import { useEfectoAlCumplir } from './useEfectoAlCumplir.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { senalar } from '../app/llegada.js';
import { fmtCorto, hoyISO } from '../lib/domain.js';
import { alternarCompromiso, textoPlano } from '../lib/bitacora-format.js';
import { compromisosDelArea } from '../lib/compromisos.js';
import { useToast } from '@astryxdesign/core/Toast';
import BitacoraFormattedContent from './BitacoraFormattedContent.jsx';
import * as mut from '../lib/mutators.js';
import {
  IconAbrir, IconBandera, IconParticipantes,
} from '../lib/icons.js';
import { ChipTipo, EmptyState, ViewRegion } from './ui.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import './seguimiento-bitacora.css';
import SelectorFecha from './SelectorFecha.jsx';
import PasarAlPlan from './PasarAlPlan.jsx';

const ESTADOS = {
  requiere_accion: 'Requiere acción',
  en_seguimiento: 'En seguimiento',
  resuelto: 'Resuelto',
  registrado: 'Registrado',
};
const estadoDe = (entrada) => entrada.seguimientoEstado ??
  (entrada.tipo === 'dificultad' ? 'requiere_accion' : 'registrado');

export default function SeguimientoBitacora({ data, entradas, mutate, abrirProyecto, entradaSeleccionadaId = null }) {
  const [verResueltos, setVerResueltos] = useState(false);
  const listaRef = useRef(null);
  const hoy = hoyISO();
  const resumen = useMemo(() => {
    const enriquecidas = entradas.map((e) => ({ ...e, estadoReal: estadoDe(e) }));
    return {
      abiertas: enriquecidas.filter((e) => ['requiere_accion', 'en_seguimiento'].includes(e.estadoReal)).length,
      vencidas: enriquecidas.filter((e) => ['requiere_accion', 'en_seguimiento'].includes(e.estadoReal) && e.seguimientoFecha && e.seguimientoFecha < hoy).length,
      resueltas: enriquecidas.filter((e) => e.estadoReal === 'resuelto').length,
    };
  }, [entradas, hoy]);

  const asuntos = useMemo(() => entradas
    .map((e) => ({ ...e, estadoReal: estadoDe(e) }))
    .filter((e) => verResueltos ? e.estadoReal === 'resuelto' : ['requiere_accion', 'en_seguimiento'].includes(e.estadoReal))
    .sort((a, b) => {
      const fechaA = a.seguimientoFecha ?? '9999-12-31';
      const fechaB = b.seguimientoFecha ?? '9999-12-31';
      return fechaA.localeCompare(fechaB) || b.fecha.localeCompare(a.fecha);
    }), [entradas, verResueltos]);

  const actualizar = (id, patch) => mutate(mut.updEntrada(id, patch));

  // Compromisos abiertos de estas entradas (casillas con responsable y
  // plazo): lo que alguien quedó en hacer, para cerrarlo aquí mismo. Vencidos
  // primero, luego por fecha; sin fecha al final.
  const toast = useToast();
  const efectoAlCumplir = useEfectoAlCumplir();
  const compromisos = useMemo(() => {
    if (verResueltos) return [];
    const ids = new Set(entradas.map((entrada) => entrada.id));
    return compromisosDelArea(data, hoy).abiertos
      .filter((compromiso) => ids.has(compromiso.entradaId))
      .sort((a, b) => (a.fecha ?? '9999-12-31').localeCompare(b.fecha ?? '9999-12-31') || a.id.localeCompare(b.id));
  }, [data, entradas, hoy, verResueltos]);
  // M13: el compromiso cumplido se guarda al instante, pero su fila se queda
  // un momento marcada y sale con un fundido en vez de desaparecer de golpe.
  const [saliendo, setSaliendo] = useState(() => new Map());
  const visibles = useMemo(() => {
    if (!saliendo.size) return compromisos;
    const abiertos = new Set(compromisos.map((c) => c.id));
    return [...compromisos, ...[...saliendo.values()].filter((c) => !abiertos.has(c.id))]
      .sort((a, b) => (a.fecha ?? '9999-12-31').localeCompare(b.fecha ?? '9999-12-31') || a.id.localeCompare(b.id));
  }, [compromisos, saliendo]);
  const cumplir = (compromiso) => {
    const entrada = data.bitacora.find((item) => item.id === compromiso.entradaId);
    if (!entrada) return;
    setSaliendo((actual) => new Map(actual).set(compromiso.id, compromiso));
    const espera = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-slow')) || 0) * 3;
    setTimeout(() => setSaliendo((actual) => {
      const siguiente = new Map(actual);
      siguiente.delete(compromiso.id);
      return siguiente;
    }), espera);
    mutate(mut.updEntrada(entrada.id, { texto: alternarCompromiso(entrada.texto, compromiso.indice) }));
    // Si el verbo propone un paso siguiente, el aviso lo ofrece; si no, el de siempre.
    if (!efectoAlCumplir.ofrecer(compromiso)) toast({ body: 'Compromiso marcado como hecho', uniqueID: 'compromiso-cumplido' });
  };

  useEffect(() => {
    if (!entradaSeleccionadaId) return;
    const entrada = entradas.find((item) => item.id === entradaSeleccionadaId);
    if (!entrada) return;
    setVerResueltos(estadoDe(entrada) === 'resuelto');
  }, [entradaSeleccionadaId, entradas]);

  // Señal de llegada una sola vez por entrada.
  const senaladaRef = useRef(null);
  useEffect(() => {
    if (!entradaSeleccionadaId) return;
    const frame = requestAnimationFrame(() => {
      const objetivo = [...(listaRef.current?.querySelectorAll('[data-entrada-id]') ?? [])]
        .find((elemento) => elemento.dataset.entradaId === entradaSeleccionadaId);
      if (!objetivo || senaladaRef.current === entradaSeleccionadaId) return;
      senaladaRef.current = entradaSeleccionadaId;
      senalar(objetivo);
    });
    return () => cancelAnimationFrame(frame);
  }, [asuntos, entradaSeleccionadaId]);

  // En espera, como una micro: espera una respuesta o algo lo bloquea.
  const esEspera = (compromiso) => compromiso.estado === 'en_espera';
  const propios = visibles.filter((compromiso) => !esEspera(compromiso));
  const esperando = visibles.filter(esEspera);
  const filaCompromiso = (compromiso, espera = false) => {
          // Lo que se espera de otros se cierra cuando llega su respuesta.
          const accion = espera && compromiso.cierre?.valor === 'esperando' ? 'Llegó la respuesta' : 'Marcar como hecho';
          const cumplido = saliendo.has(compromiso.id);
          const proyecto = data.proyectos.find((p) => p.id === compromiso.proyectoId);
          const vencido = Boolean(compromiso.fecha && compromiso.fecha < hoy);
          return (
            <article key={compromiso.id} className={`seguimiento-compromiso ${vencido ? 'is-vencida' : ''} ${cumplido ? 'is-cumplido' : ''}`.trim()}>
              <button
                type="button"
                className="seguimiento-cumplir"
                aria-label={`${accion}: ${compromiso.titulo || compromiso.etiqueta || 'compromiso sin texto'}`}
                title={accion}
                onClick={() => cumplir(compromiso)}
                disabled={cumplido}
              >
                <span className="bitacora-tarea-check" aria-hidden="true">{cumplido ? '✓' : ''}</span>
              </button>
              <div className="seguimiento-fila-asunto">
                <header>
                  {proyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} />}
                  {vencido && <span className="seguimiento-vencida-chip">Vencido</span>}
                  {/* La fecha ya va en el texto como ficha; solo se dice si falta. */}
                  {!compromiso.fecha && <time>Sin fecha</time>}
                </header>
                <BitacoraFormattedContent texto={compromiso.texto} className="seguimiento-compromiso-texto" />
                {!cumplido && <PasarAlPlan data={data} mutate={mutate} compromiso={compromiso} />}
              </div>
              <span className="seguimiento-fila-accion">
                {proyecto && <button className="seguimiento-abrir" onClick={() => abrirProyecto(proyecto.id)}>
                  Abrir proyecto <IconAbrir aria-hidden="true" />
                </button>}
              </span>
            </article>
          );
  };

  const vacio = asuntos.length === 0 && compromisos.length === 0;
  const nPropios = compromisos.length - compromisos.filter(esEspera).length;
  const nEspera = compromisos.filter(esEspera).length;
  // Cifras a la derecha de la cabecera, como en Entradas y Decisiones; solo
  // las que dicen algo: sin «0 abiertos», «0 vencidos» ni «0 resueltos».
  const metricas = (
    <span className="seguimiento-metricas">
      {!verResueltos && nPropios > 0 && <span><strong className="tnum">{nPropios}</strong> {nPropios === 1 ? 'compromiso' : 'compromisos'}</span>}
      {!verResueltos && nEspera > 0 && <span><strong className="tnum">{nEspera}</strong> en espera</span>}
      {resumen.abiertas > 0 && <span><strong className="tnum">{resumen.abiertas}</strong> {resumen.abiertas === 1 ? 'abierto' : 'abiertos'}</span>}
      {resumen.vencidas > 0 && <span className="is-alerta"><strong className="tnum">{resumen.vencidas}</strong> {resumen.vencidas === 1 ? 'vencido' : 'vencidos'}</span>}
      {(verResueltos || resumen.resueltas > 0) && <button type="button" onClick={() => setVerResueltos((v) => !v)} aria-pressed={verResueltos}>
        {verResueltos ? 'Ver abiertos' : <><strong className="tnum">{resumen.resueltas}</strong> {resumen.resueltas === 1 ? 'resuelto' : 'resueltos'}</>}
      </button>}
    </span>
  );
  const conMetricas = nPropios > 0 || nEspera > 0 || resumen.abiertas > 0 || resumen.vencidas > 0 || verResueltos || resumen.resueltas > 0;

  // Mismo marco que las otras pestañas de la Bitácora (Gonzalo, 18 dic):
  // región a todo el ancho y alto, cabecera con sus cifras a la derecha y el
  // vacío grande y centrado.
  return (
    <ViewRegion
      eyebrow="Seguimiento"
      title={verResueltos ? 'Resueltos' : 'Abiertos'}
      meta={conMetricas ? metricas : null}
      label="Seguimiento de la bitácora"
      className="seguimiento-panel"
      flush={!vacio}
      center={vacio}
    >
      {vacio ? (
        <EmptyState
          Icon={IconBandera}
          title={verResueltos ? 'Aún no hay seguimientos resueltos' : 'No hay seguimientos abiertos'}
          description={verResueltos ? 'Aquí verás los seguimientos que se resuelvan.' : 'Las dificultades y los compromisos de las notas aparecerán aquí para cerrarlos.'}
        />
      ) : (
      <div className="seguimiento-lista" ref={listaRef}>
        {/* Lo que alguien del equipo quedó en hacer, y aparte lo que se espera
            de otros (plan de notas, 29 sep): una respuesta, una confirmación. */}
        {propios.length > 0 && <h3 className="seguimiento-grupo">Compromisos</h3>}
        {propios.map((compromiso) => filaCompromiso(compromiso))}
        {esperando.length > 0 && <h3 className="seguimiento-grupo">En espera</h3>}
        {esperando.map((compromiso) => filaCompromiso(compromiso, true))}
        {compromisos.length > 0 && asuntos.length > 0 && <h3 className="seguimiento-grupo">Asuntos de la bitácora</h3>}
        {asuntos.map((entrada) => {
          const proyecto = data.proyectos.find((p) => p.id === entrada.proyectoId);
          const vencida = entrada.seguimientoFecha && entrada.seguimientoFecha < hoy && entrada.estadoReal !== 'resuelto';
          const textoResumen = textoPlano(entrada.texto, { unaLinea: true });
          return (
            <article
              key={entrada.id}
              data-entrada-id={entrada.id}
              data-destacable={`entrada:${entrada.id}`}
              tabIndex={entrada.id === entradaSeleccionadaId ? -1 : undefined}
              aria-current={entrada.id === entradaSeleccionadaId ? 'true' : undefined}
              className={`seguimiento-fila ${vencida ? 'is-vencida' : ''}`}
            >
              <div className="seguimiento-fila-asunto">
                <header>
                  <ChipTipo tipo={entrada.tipo} />
                  {proyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} />}
                  {vencida && (
                    <span className="seguimiento-vencida-chip" title={`Revisión prevista para el ${fmtCorto(entrada.seguimientoFecha)}`}>
                      Vencido
                    </span>
                  )}
                  <time dateTime={entrada.fecha} title={`Registrado el ${fmtCorto(entrada.fecha)}`}>{fmtCorto(entrada.fecha)}</time>
                </header>
                {/* Fila compacta: el texto se recorta a dos líneas, pero nunca
                    aparece `**` ni `- [ ]` en pantalla. */}
                <p title={textoResumen}>{textoResumen}</p>
              </div>
              <label className="seguimiento-campo" title="Estado del seguimiento">
                <IconBandera aria-hidden="true" />
                <select value={entrada.estadoReal} onChange={(e) => actualizar(entrada.id, { seguimientoEstado: e.target.value })}
                  aria-label={`Estado de seguimiento: ${textoResumen}`}>
                  {Object.entries(ESTADOS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <label className="seguimiento-campo" title="Responsable del seguimiento">
                <IconParticipantes aria-hidden="true" />
                <select value={entrada.seguimientoResponsableId ?? ''}
                  onChange={(e) => actualizar(entrada.id, { seguimientoResponsableId: e.target.value || null })}
                  aria-label={`Responsable de seguimiento: ${textoResumen}`}>
                  <option value="">Sin responsable</option>
                  {data.responsables.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                </select>
              </label>
              <SelectorFecha
                className={`seguimiento-fecha ${vencida ? 'is-vencida' : ''}`}
                etiqueta={`Próxima revisión: ${textoResumen}`}
                permiteVaciar
                valor={entrada.seguimientoFecha || null}
                onCambio={(v) => actualizar(entrada.id, { seguimientoFecha: v || null })}
              />
              <span className="seguimiento-fila-accion">
                {proyecto && <button className="seguimiento-abrir" onClick={() => abrirProyecto(proyecto.id)}>
                  Abrir proyecto <IconAbrir aria-hidden="true" />
                </button>}
              </span>
            </article>
          );
        })}
      </div>
      )}
      {efectoAlCumplir.dialogo}
    </ViewRegion>
  );
}
