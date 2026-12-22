// Esperas — Panorama (C1 de docs/producto/plan-esperas-plazos-y-rondas.md). Lo que el
// equipo espera de alguien de fuera (el cliente, una contraparte): de quién,
// qué, desde cuándo y qué destraba. Lo que no llegó a tiempo va primero; lo que
// llegó en la semana queda a la vista con cuánto tardó (lib/esperas.js).
import { useMemo } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import { EmptyState, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import PasarAlPlan from '../../components/PasarAlPlan.jsx';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import { esperasPorPersona, loQueEsperoDeOtros, respuestasRecientes } from '../../lib/esperas.js';
import { diaEnFrase } from '../../lib/revision.js';
import { IconCalendario, IconHecha, IconSecEsperas } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import './revision-productos.css';
import './esperas.css';

const fechaLarga = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
const fechaDato = (fecha, hoy) => diaEnFrase(fecha, hoy).replace(/^el /, '');
const diasTexto = (n) => (n === 0 ? 'Desde hoy' : `${n} ${n === 1 ? 'día' : 'días'}`);

function FilaEspera({ item, grupo, hoy, data, mutate, onLlego, onAbrir }) {
  const proyecto = data.proyectos.find((p) => p.id === item.proyectoId);
  const equipo = item.responsableIds.map((id) => data.responsables.find((r) => r.id === id)?.nombre).filter(Boolean).join(', ');
  const datos = [];
  // En una macro o micro, el título es lo que se destraba: lo que se espera va
  // como el primer dato, con su etiqueta (U25b del loop de ingreso).
  if (!['compromiso', 'insumo'].includes(item.kind) && item.que) datos.push(['Qué se espera', item.que]);
  if (grupo === 'llego') {
    datos.push(['Llegó', fechaDato(item.llegoEn, hoy)]);
    if (item.tardo != null) datos.push(['Tardó', item.tardo === 0 ? 'El mismo día' : `${item.tardo} ${item.tardo === 1 ? 'día' : 'días'}`, item.aTiempo ? undefined : 'warn']);
  } else {
    if (item.dias != null) datos.push(['Esperando', diasTexto(item.dias)]);
    datos.push(['Respuesta hasta', item.hasta ? fechaDato(item.hasta, hoy) : 'Sin plazo', grupo === 'tarde' ? 'danger' : undefined]);
  }
  if (equipo) datos.push(['A cargo de', equipo]);
  const titulo = ['compromiso', 'insumo'].includes(item.kind) ? item.que : item.destraba;
  return (
    <li className="revision-fila" data-grupo={grupo} data-pieza={item.id}>
      <div className="revision-fila-cabeza">
        {proyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} className="revision-fila-proyecto" />}
        <span className="revision-ronda">{{ compromiso: 'Compromiso de una nota', insumo: 'Insumo por recibir', macro: 'Macro' }[item.kind] ?? 'Micro'}</span>
      </div>
      <button type="button" className="revision-fila-titulo" onClick={onAbrir}
        title={{ compromiso: 'Abrir en la bitácora', insumo: 'Abrir en Entregables' }[item.kind] ?? 'Abrir en el Plan'}>
        {titulo}
      </button>
      <dl className="revision-datos">
        {datos.map(([etiqueta, valor, tono]) => (
          <div key={etiqueta} data-tono={tono}>
            <dt>{etiqueta}</dt>
            <dd className="tnum">{valor}</dd>
          </div>
        ))}
      </dl>
      {item.kind === 'compromiso' && grupo !== 'llego' && <PasarAlPlan data={data} mutate={mutate} compromiso={item} />}
      {grupo !== 'llego' && (
        <div className="revision-acciones">
          {item.kind === 'insumo'
            ? <Button label="Registrar la llegada" variant="secondary" size="sm" onClick={onAbrir} />
            : <Button label="Llegó la respuesta" variant="secondary" size="sm" icon={<IconHecha aria-hidden="true" />} onClick={onLlego} />}
        </div>
      )}
    </li>
  );
}

// Un bloque por persona: su nombre y lo que se le espera.
function PorPersona({ grupo, items, vacio, ...props }) {
  if (!items.length) return <p className="revision-vacio">{vacio}</p>;
  return esperasPorPersona(items).map(({ de, items: suyos }) => (
    <section key={de ?? 'sin-indicar'} className="revision-grupo" data-grupo={grupo} aria-label={de ?? 'Sin indicar de quién'}>
      <h3 className="micro-label">{de ?? 'Sin indicar de quién'}<span className="tnum" data-hay>{suyos.length}</span></h3>
      <ul className="revision-lista">
        {suyos.map((item) => (
          <FilaEspera key={item.id} item={item} grupo={grupo} {...props}
            onLlego={() => props.onLlego(item)} onAbrir={() => props.onAbrir(item)} />
        ))}
      </ul>
    </section>
  ));
}

export default function EsperasDeOtros({ data, mutate, hoy, navegar }) {
  const toast = useToast();
  const esperas = useMemo(() => loQueEsperoDeOtros(data, hoy), [data, hoy]);
  const llegaron = useMemo(() => respuestasRecientes(data, hoy), [data, hoy]);
  const tarde = esperas.filter((item) => item.vencida);
  const esperando = esperas.filter((item) => !item.vencida);
  const personas = new Set(esperas.map((item) => (item.de ?? '').toLowerCase())).size;

  const llego = (item) => {
    if (item.kind === 'compromiso') {
      const entrada = data.bitacora.find((e) => e.id === item.entradaId);
      const compromiso = Number(item.id.split(':').at(-1));
      if (!entrada || !Number.isInteger(compromiso)) return;
      aplicarConDeshacer({
        toast, mutate, colecciones: ['bitacora'], uniqueID: 'espera-llego',
        cambio: mut.updEntrada(entrada.id, { texto: alternarCompromiso(entrada.texto, compromiso) }),
        mensaje: 'Compromiso marcado como hecho',
      });
      return;
    }
    aplicarConDeshacer({
      toast, mutate, colecciones: ['macros', 'micros'], uniqueID: 'espera-llego',
      cambio: mut.llegoLaRespuesta({ kind: item.kind, id: item.actividadId, fecha: hoy }),
      mensaje: `Llegó la respuesta${item.de ? ` de ${item.de}` : ''}: "${item.destraba}" sigue su curso`,
    });
  };
  const abrir = (item) => {
    if (item.kind === 'insumo') {
      navegar?.(`/proyectos/${encodeURIComponent(item.proyectoId)}/insumos-entregables`);
      return;
    }
    if (item.kind === 'compromiso') {
      navegar?.(`/gestion-area/bitacora?modo=pendientes&entrada=${encodeURIComponent(item.entradaId)}`);
      return;
    }
    navegar?.(`/proyectos/${encodeURIComponent(item.proyectoId)}/plan-trabajo?actividad=${encodeURIComponent(`${item.kind}:${item.actividadId}`)}`);
  };
  const acciones = { hoy, data, mutate, onLlego: llego, onAbrir: abrir };
  const vacio = !esperas.length && !llegaron.length;

  return (
    <ViewGrid template="rows-band-main" className="revision-page esperas-page">
      <Reacomodo clave={[tarde, esperando, llegaron].map((lista) => lista.map((i) => i.id).join()).join('|')} raiz=".esperas-page" piezas=".revision-grupo > h3, .revision-fila" />
      <div className="view-toolbar revision-banda" aria-label="Resumen de lo que se espera de otros">
        <div className="revision-banda-dia">
          <IconCalendario aria-hidden="true" />
          <span>
            <span className="micro-label">Esperas</span>
            <strong className="revision-banda-fecha">{fechaLarga(hoy)}</strong>
          </span>
        </div>
        <dl className="revision-metricas">
          <div data-tono={tarde.length ? 'danger' : undefined}><dt>Sin respuesta a tiempo</dt><dd className="tnum">{tarde.length}</dd></div>
          <div><dt>Esperando respuesta</dt><dd className="tnum">{esperando.length}</dd></div>
          <div><dt>Personas de fuera</dt><dd className="tnum">{personas}</dd></div>
          <div><dt>Llegaron en la semana</dt><dd className="tnum">{llegaron.length}</dd></div>
        </dl>
      </div>

      {vacio ? (
        <ViewRegion center flat label="Sin esperas">
          <EmptyState
            Icon={IconSecEsperas}
            title="No esperas nada de nadie"
            description='Cuando una macro o micro espere a alguien de fuera, falte un insumo o una nota diga "Esperando", aparecerá aquí.'
          />
        </ViewRegion>
      ) : (
        <ViewGrid className="revision-grid">
          <ViewRegion title="Sin respuesta a tiempo" label="Respuestas que no llegaron a tiempo" flush bodyClassName="revision-region-cuerpo">
            <PorPersona grupo="tarde" items={tarde} vacio="Todas las respuestas están dentro de su plazo." {...acciones} />
          </ViewRegion>
          <ViewRegion title="Esperando respuesta" label="Respuestas por llegar" flush bodyClassName="revision-region-cuerpo">
            <PorPersona grupo="esperando" items={esperando} vacio="No hay respuestas por llegar." {...acciones} />
          </ViewRegion>
          <ViewRegion title="Llegaron en la semana" label="Respuestas de los últimos 7 días" flush bodyClassName="revision-region-cuerpo">
            <PorPersona grupo="llego" items={llegaron} vacio="Ninguna respuesta en los últimos 7 días." {...acciones} />
          </ViewRegion>
        </ViewGrid>
      )}
    </ViewGrid>
  );
}
