// Por revisar — Panorama. La bandeja del dueño: lo que el equipo
// marcó listo espera su revisión; lo que tomó queda en sus manos; lo que
// devolvió con comentarios lo está corrigiendo el equipo (con los plazos
// vencidos aparte); y las revisiones de los próximos días se ven antes de
// que lleguen (lib/revision.js).
import { EntregaRecibida } from '../../components/SubirArchivos.jsx';
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import EditorObservaciones from '../../components/EditorObservaciones.jsx';
import TextoObservacion from '../../components/TextoObservacion.jsx';
import { devolucionVacia, observacionesEscritas } from '../../lib/devolucion.js';
import PlazoDevolucion from '../../components/PlazoDevolucion.jsx';
import { useCorreoDeDevolucion, useCorreoDeVistoBueno } from '../../components/useCorreoDeDevolucion.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Avatar, EmptyState, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import { feriadosSet } from '../../lib/domain.js';
import { CLASE_ENTREGABLE_LABEL, bandejaRevision, cuandoConHora, diaEnFrase, indicadoresRevision, observacionesAVerificar, plazoCorreccionPorDefecto } from '../../lib/revision.js';
import { IconCita, IconEntregable, IconHecha, IconSecRevisiones } from '../../lib/icons.js';
import Indicadores from '../../components/Indicadores.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { carpetaDeEntregable, versionVigente } from '../../lib/drive-versiones.js';
import { textoPauta } from '../../lib/pautas-revision.js';
import { resumenConversacion } from '../../lib/conversacion-entregable.js';
import * as mut from '../../lib/mutators.js';
import { devolverYAlargar, textoDeDevolucion } from '../../lib/ronda-con-plazo.js';
import './revision-productos.css';
// Con el visto bueno el producto deja la bandeja: sale animado y el foco pasa
// al «Dar visto bueno» del siguiente, como «Hecho» en Hoy (lib/salida.js).
import { TEXTO_FUERA_DE_HORARIO, fueraDeHorario } from '../../lib/momento-dia.js';
import Reacomodo from '../../components/Reacomodo.jsx';
import { salirYAplicar } from '../../lib/salida.js';


function DevolverDialog({ item, hoy, feriados, alargueDe, onDevolver, onClose }) {
  // Una observación por punto (dueño, 2 oct 2026): en la ronda siguiente se
  // verifican una a una en el panel de revisión del entregable.
  const [devolucion, setDevolucion] = useState(devolucionVacia);
  const [plazo, setPlazo] = useState(() => plazoCorreccionPorDefecto(hoy, feriados));
  const escritas = observacionesEscritas(devolucion.observaciones);
  const listo = escritas.length > 0 && plazo;
  // Lo interno se alarga hasta la nueva fecha: se dice antes de devolver.
  const alarga = plazo ? alargueDe(plazo) : null;
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title="Devolver con observaciones" onClose={onClose} />
      <form
        className="astryx-dialog-cuerpo form-stack revision-devolver"
        onSubmit={(event) => { event.preventDefault(); if (listo) onDevolver({ mensaje: devolucion.mensaje, observaciones: escritas, plazo }); }}
      >
        <p className="revision-devolver-producto">
          <strong>{item.entregable.nombre}</strong>
          <span>{item.proyecto.nombre}, versión {item.ciclo.ronda}</span>
        </p>
        <EditorObservaciones value={devolucion} onChange={setDevolucion} autoFocus />
        <PlazoDevolucion value={plazo} onChange={setPlazo} hoy={hoy} feriados={feriados} alargue={alarga} />
        <div className="dialog-actions">
          <span style={{ flex: 1 }} />
          <Button label="Cancelar" variant="ghost" onClick={onClose} />
          <Button label={escritas.length > 1 ? `Devolver con ${escritas.length} observaciones` : 'Devolver al equipo'} variant="primary" type="submit" isDisabled={!listo} />
        </div>
      </form>
    </Dialog>
  );
}

// Una fecha como dato suelto: «Hoy», «Mañana», «Lunes 5 oct», «8 oct».
const fechaDato = (fecha, hoy) => diaEnFrase(fecha, hoy).replace(/^el /, '');

function FilaRevision({ item, grupo, hoy, data, personaDe, onEmpezar, onVistoBueno, onDevolver, onRecibir, onEntregado, onAbrir }) {
  const { entregable, ciclo, proyecto } = item;
  const quien = personaDe(item.enviadoPor)?.nombre;
  // Quién lo lleva, con su avatar delante del nombre (18 dic).
  const personas = item.responsableIds.map((id) => personaDe(id)).filter(Boolean);
  const equipo = personas.length ? (
    <span className="revision-personas">
      {personas.map((p) => <span key={p.id} className="revision-persona"><Avatar resp={p} title={p.nombre} />{p.nombre}</span>)}
    </span>
  ) : null;
  // Los datos en pares, siempre en el mismo orden: qué toca y cuándo, luego quién.
  const datos = [];
  if (grupo === 'esperando' || grupo === 'revisando') {
    if (item.recibido) datos.push(['Lo recibiste', cuandoConHora(item.enviadoEn, hoy)]);
    else {
      datos.push(['Llegó', `${cuandoConHora(item.enviadoEn, hoy)}${fueraDeHorario(item.enviadoEn) ? `, ${TEXTO_FUERA_DE_HORARIO}` : ''}`]);
      // Con nota o archivos, la caja de abajo ya dice de quién es la entrega.
      const envio = (entregable.rondas ?? []).at(-1);
      if (quien && !envio?.adjuntos?.length && !envio?.cambios?.trim?.()) datos.push(['Lo envió', quien]);
    }
  } else if (grupo === 'por_enviar') {
    const cerrada = (entregable.rondas ?? []).at(-1)?.cerradaEn;
    if (cerrada) datos.push(['Visto bueno', cuandoConHora(cerrada, hoy)]);
    if (entregable.fecha) datos.push(['Entrega', fechaDato(entregable.fecha, hoy), entregable.fecha <= hoy ? 'warn' : undefined]);
  } else if (grupo === 'proximas') {
    datos.push(['Revisión desde', fechaDato(item.fechaRevision, hoy)], ['Entrega', fechaDato(entregable.fecha, hoy)]);
  } else {
    datos.push(['Corrección para', fechaDato(ciclo.plazo, hoy), grupo === 'vencidas' ? 'danger' : 'warn']);
  }
  // Por enviar no nombra al equipo: enviarlo es de coordinación.
  if (!['esperando', 'revisando', 'por_enviar'].includes(grupo) && equipo) datos.push(['A cargo de', equipo]);
  // El archivo de la versión que llegó y su carpeta de Drive (tanda 6).
  if (grupo === 'esperando' || grupo === 'revisando') {
    const version = versionVigente(entregable);
    const carpeta = version?.archivo?.carpeta ?? carpetaDeEntregable(data, entregable);
    if (version?.archivo?.nombre) datos.push(['Archivo', version.archivo.nombre]);
    if (carpeta != null) datos.push(['Carpeta', `Carpeta ${carpeta}`]);
    const pauta = textoPauta((entregable.rondas ?? []).at(-1));
    if (pauta) datos.push(['Pauta', pauta]);
    const { total } = resumenConversacion(entregable);
    if (total) datos.push(['Conversación', total === 1 ? '1 mensaje' : `${total} mensajes`]);
  }
  // Un avance de un entregable formal lo dice (dueño, 1 oct).
  const formal = entregable.avanceDe ? (proyecto.entregables ?? []).find((item) => item.id === entregable.avanceDe) : null;
  if (formal) datos.push(['Avance de', formal.nombre]);
  return (
    <li className="revision-fila" data-grupo={grupo} data-pieza={entregable.id}>
      <div className="revision-fila-cabeza">
        <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} className="revision-fila-proyecto" />
        {(item.clase === 'cliente' || ciclo.ronda > 1) && (
          <span className="revision-fila-marcas">
            {item.clase === 'cliente' && <span className="revision-clase">{CLASE_ENTREGABLE_LABEL.cliente}</span>}
            {ciclo.ronda > 1 && <span className="revision-ronda tnum">Versión {ciclo.ronda}</span>}
          </span>
        )}
      </div>
      <button type="button" className="revision-fila-titulo" onClick={onAbrir} title="Abrir en Entregables">
        <IconEntregable aria-hidden="true" />
        {entregable.nombre}
      </button>
      <dl className="revision-datos">
        {datos.map(([etiqueta, valor, tono]) => (
          <div key={etiqueta} data-tono={tono}>
            <dt>{etiqueta}</dt>
            <dd className="tnum">{valor}</dd>
          </div>
        ))}
      </dl>
      {(grupo === 'esperando' || grupo === 'revisando') && <EntregaRecibida producto={entregable.nombre} ronda={(entregable.rondas ?? []).at(-1)} quien={item.recibido ? null : quien} />}
      {(grupo === 'corrigiendo' || grupo === 'vencidas') && ciclo.comentarios && (
        <figure className="revision-comentarios">
          <figcaption><IconCita aria-hidden="true" /> Tus observaciones{ciclo.ronda > 1 ? ` a la versión ${ciclo.ronda}` : ''}</figcaption>
          {/* Una por punto, como se escribieron (2 oct 2026). */}
          <ol>{(observacionesAVerificar(entregable)?.observaciones ?? []).map((o) => <li key={o.id}><TextoObservacion observacion={o} /></li>)}</ol>
        </figure>
      )}
      {(grupo === 'esperando' || grupo === 'revisando') && (
        <div className="revision-acciones" role="group" aria-label={`Revisión de ${entregable.nombre}`}>
          {grupo === 'esperando' && <Button label="Empezar revisión" variant="secondary" size="sm" onClick={onEmpezar} />}
          <Button label="Devolver" variant="secondary" size="sm" onClick={onDevolver} />
          <Button label="Dar visto bueno" variant="primary" size="sm" icon={<IconHecha aria-hidden="true" />} onClick={onVistoBueno} />
        </div>
      )}
      {grupo === 'por_enviar' && (
        <div className="revision-acciones" role="group" aria-label={`Entrega de ${entregable.nombre}`}>
          <Button label="Marcar entregado" variant="primary" size="sm" icon={<IconHecha aria-hidden="true" />} onClick={onEntregado} />
        </div>
      )}
      {/* Llegó por correo o en persona, sin pasar por el formulario. */}
      {['proximas', 'corrigiendo', 'vencidas'].includes(grupo) && (
        <div className="revision-acciones" role="group" aria-label={`Recepción de ${entregable.nombre}`}>
          <Button label="Ya lo recibí" variant="secondary" size="sm" icon={<IconHecha aria-hidden="true" />} onClick={onRecibir} />
        </div>
      )}
    </li>
  );
}

function Grupo({ id, titulo, items, vacio, sinTitulo = false, ...props }) {
  return (
    <section className="revision-grupo" aria-label={titulo} data-grupo={id}>
      <h3 className={sinTitulo ? 'sr-only' : 'micro-label'}>{titulo}<span className="tnum" data-hay={items.length > 0 || undefined}>{items.length}</span></h3>
      {items.length ? (
        <ul className="revision-lista">
          {items.map((item) => <FilaRevision key={item.id} item={item} grupo={id} {...props} onEmpezar={() => props.onEmpezar(item)} onVistoBueno={(evento) => salirYAplicar(evento?.currentTarget?.closest?.('.revision-fila') ?? null, () => props.onVistoBueno(item), { parecido: '.revision-acciones .astryx-button.primary', boton: evento?.currentTarget ?? null })} onDevolver={() => props.onDevolver(item)} onRecibir={() => props.onRecibir(item)} onEntregado={() => props.onEntregado(item)} onAbrir={() => props.onAbrir(item)} />)}
        </ul>
      ) : <p className="revision-vacio">{vacio}</p>}
    </section>
  );
}

function RegionRevision({ title, label, vacio, grupos, acciones }) {
  const conItems = grupos.filter((grupo) => grupo.items.length > 0);
  if (!conItems.length) return null;
  // Una región de un solo grupo no repite cabecera: el grupo pasa a ser la
  // descripción de la región y su cuenta va a la derecha del título.
  const unico = conItems.length === 1 ? conItems[0] : null;
  return (
    <ViewRegion title={title} label={label} flush bodyClassName="revision-region-cuerpo"
      description={unico?.titulo} meta={unico ? <span className="tnum">{unico.items.length}</span> : undefined}>
      {conItems.length
        ? conItems.map((grupo) => <Grupo key={grupo.id} {...grupo} sinTitulo={Boolean(unico)} vacio="" {...acciones} />)
        : <p className="revision-vacio">{vacio}</p>}
    </ViewRegion>
  );
}

export default function RevisionProductos({ data, mutate, hoy, navegar }) {
  const toast = useToast();
  const bandeja = useMemo(() => bandejaRevision(data, hoy), [data, hoy]);
  const feriados = useMemo(() => feriadosSet(data), [data]);
  const indicadores = useMemo(() => indicadoresRevision(data), [data]);
  const [devolviendo, setDevolviendo] = useState(null);
  const personaDe = (id) => data.responsables.find((persona) => persona.id === id);
  const ids = (item) => ({ proyectoId: item.proyecto.id, entregableId: item.entregable.id });

  const empezar = (item) => mutate(mut.empezarRevision(ids(item)));
  const avisarPorCorreo = useCorreoDeDevolucion();
  const correoDeVistoBueno = useCorreoDeVistoBueno();
  const vistoBueno = (item) => {
    let cancelarCorreo = null;
    aplicarConDeshacer({
      toast, mutate, cambio: mut.darVistoBueno(ids(item)), colecciones: ['proyectos', 'micros'],
      mensaje: `Visto bueno a "${item.entregable.nombre}"`, uniqueID: 'revision-visto-bueno', alDeshacer: () => cancelarCorreo?.(),
    });
    cancelarCorreo = correoDeVistoBueno({ ...ids(item), ronda: item.ciclo.ronda });
  };
  const entregado = (item) => aplicarConDeshacer({
    toast, mutate, cambio: mut.updSub(item.proyecto.id, 'entregables', item.entregable.id, { estado: 'entregado' }), colecciones: ['proyectos', 'micros'],
    mensaje: `"${item.entregable.nombre}" quedó entregado`, uniqueID: 'revision-entregado',
  });
  const recibir = (item) => aplicarConDeshacer({
    toast, mutate, cambio: mut.recibirParaRevision(ids(item)), colecciones: ['proyectos', 'micros'],
    mensaje: `"${item.entregable.nombre}" pasa a tu revisión`, uniqueID: 'revision-recibir',
  });
  const devolver = (item, { mensaje, observaciones, plazo }) => {
    setDevolviendo(null);
    aplicarConDeshacer({
      toast, mutate, cambio: devolverYAlargar({ ...ids(item), mensaje, observaciones, plazo }), colecciones: ['proyectos', 'macros', 'micros'],
      mensaje: `"${item.entregable.nombre}" vuelve al equipo con ${observaciones.length === 1 ? '1 observación' : `${observaciones.length} observaciones`}`, uniqueID: 'revision-devolver',
    });
    avisarPorCorreo({ ...ids(item), ronda: item.ciclo.ronda });
  };
  const abrir = (item) => navegar?.(`/proyectos/${encodeURIComponent(item.proyecto.id)}/insumos-entregables?entregable=${encodeURIComponent(item.entregable.id)}`);
  const acciones = { hoy, data, personaDe, onEmpezar: empezar, onVistoBueno: vistoBueno, onDevolver: setDevolviendo, onRecibir: recibir, onEntregado: entregado, onAbrir: abrir };

  const tuResponsabilidad = bandeja.esperando.length + bandeja.revisando.length + bandeja.por_enviar.length;
  const delEquipo = bandeja.vencidas.length + bandeja.corrigiendo.length;
  const vacio = !tuResponsabilidad && !delEquipo && !bandeja.proximas.length;
  // Un producto que pasa a otro grupo viaja hasta él; los demás se acomodan.
  const claveBandeja = ['esperando', 'revisando', 'por_enviar', 'vencidas', 'corrigiendo', 'proximas']
    .map((id) => bandeja[id].map((i) => i.entregable.id).join()).join('|');
  // Las cifras del ciclo salen cuando dicen algo: más de una versión en
  // promedio o productos que llegaron tarde a revisión (21 dic).
  const hayMetricas = indicadores.rondasPorProducto > 1 || indicadores.sobreLaHora > 0;
  const regiones = [tuResponsabilidad, delEquipo, bandeja.proximas.length].filter(Boolean).length;

  return (
    <ViewGrid template={hayMetricas ? 'rows-band-main' : undefined} className="revision-page">
      <Reacomodo clave={claveBandeja} raiz=".revision-page" piezas=".revision-grupo > h3, .revision-fila" />
      {hayMetricas && (
      <div className="view-toolbar revision-banda">
        {/* Los conteos de cada grupo ya están en su cabecera, abajo (17 dic):
            aquí solo cómo viene el ciclo, no qué hacer hoy. */}
        <Indicadores enLinea label="Resumen de la revisión de productos" items={[
          indicadores.rondasPorProducto > 1 && {
            valor: indicadores.rondasPorProducto.toLocaleString('es-PE', { maximumFractionDigits: 1 }),
            etiqueta: 'Versiones por producto',
            ayuda: `Promedio de versiones de ${indicadores.conRondas} ${indicadores.conRondas === 1 ? 'producto revisado' : 'productos revisados'}; ${indicadores.masDeDos} ${indicadores.masDeDos === 1 ? 'necesitó' : 'necesitaron'} más de dos`,
          },
          indicadores.sobreLaHora > 0 && {
            valor: indicadores.sobreLaHora,
            etiqueta: 'Llegaron sobre la hora',
            tono: 'warn',
            ayuda: 'Productos cuya primera versión llegó después del día en que debía empezar su revisión',
          },
        ]} />
      </div>
      )}

      {vacio ? (
        <ViewRegion center flat label="Sin productos por revisar">
          <EmptyState
            Icon={IconSecRevisiones}
            title="Nada por revisar"
            description="Cuando alguien del equipo marque un producto como listo, aparecerá aquí para que lo revises."
          />
        </ViewRegion>
      ) : (
        <ViewGrid className={`revision-grid revision-grid--${regiones}`}>
          {/* Cada región muestra solo los grupos con productos; sin ninguno, una
              sola línea (antes: dos cabeceras con «0» y su frase de vacío). */}
          <RegionRevision title="Tu responsabilidad" label="Productos bajo tu responsabilidad" vacio="Nada espera tu revisión."
            grupos={[
              { id: 'esperando', titulo: 'Esperan tu revisión', items: bandeja.esperando },
              { id: 'revisando', titulo: 'En tu revisión', items: bandeja.revisando },
              { id: 'por_enviar', titulo: 'Por enviar', items: bandeja.por_enviar },
            ]} acciones={acciones} />
          <RegionRevision title="Responsabilidad del equipo" label="Productos bajo responsabilidad del equipo" vacio="El equipo no tiene correcciones pendientes."
            grupos={[
              { id: 'vencidas', titulo: 'Corrección con plazo vencido', items: bandeja.vencidas },
              { id: 'corrigiendo', titulo: 'El equipo está corrigiendo', items: bandeja.corrigiendo },
            ]} acciones={acciones} />
          <RegionRevision title="Próximas revisiones" label="Próximas revisiones" vacio="Ninguna revisión en los próximos 7 días."
            grupos={[{ id: 'proximas', titulo: 'En los próximos 7 días', items: bandeja.proximas }]} acciones={acciones} />
        </ViewGrid>
      )}

      {devolviendo && (
        <DevolverDialog
          item={devolviendo}
          hoy={hoy}
          feriados={feriados}
          alargueDe={(plazo) => textoDeDevolucion(data, devolviendo.proyecto.id, devolviendo.entregable.id, plazo, hoy)}
          onDevolver={(datos) => devolver(devolviendo, datos)}
          onClose={() => setDevolviendo(null)}
        />
      )}
    </ViewGrid>
  );
}

