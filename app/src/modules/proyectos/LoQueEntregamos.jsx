import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { AppDataTable } from '../../components/ui.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { faseDeLaFecha } from '../../lib/acordado.js';
import { feriadoDe, fmtCorto, hoyISO } from '../../lib/domain.js';
import { leerEspacio } from '../../lib/espacio.js';
import { proyectoFinalizado } from '../../lib/project-lifecycle.js';
import { useStoreOpcional } from '../../lib/store.jsx';
import { esVistaDelEquipo } from '../../lib/como-equipo.js';
import { IconInforme, IconLista, IconMas, IconPegarReporte } from '../../lib/icons.js';
import ReporteCliente from './ReporteCliente.jsx';
import { pideMotivoFechaEntregable } from '../../lib/motivo-cambio.js';
import { fechasDeSerie } from '../../lib/serie-entregas.js';
import {
  PARA_QUIEN, actividadesParaEntregable, anotarEntregables, anotarEntregaQueSeRepite,
  crearActividadQueLoProduce, editarDeLaLista, inicioSugerido, leerLineasEntregables,
  nombreTipoEntregable, paraQuienDe, revisarLista, unirAActividad,
} from '../../lib/lo-que-entregamos.js';
import './lo-que-entregamos.css';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// «Lo que entregamos»: la lista de lo prometido encabeza Entregables. Leer es
// el resumen; anotar y revisar la lista son acciones explícitas.
export default function LoQueEntregamos({ data, proyecto, mutate, enCabecera = false }) {
  const [dialogo, setDialogo] = useState(null); // 'anotar' | 'lista' | 'reporte'
  const revision = revisarLista(data, proyecto);
  // Sin editar: proyecto finalizado o quien solo consulta (vista del equipo, tanda 7).
  const soloLectura = Boolean(useStoreOpcional()?.soloLectura);
  const lectura = proyectoFinalizado(proyecto) || soloLectura;
  const { entregables, sinActividad, porDefinir, alCliente } = revision;
  const resumen = entregables.length === 0
    // En Entregables, la lista vacía ya ofrece por dónde empezar.
    ? enCabecera ? '' : 'Anota los entregables de la propuesta, aunque falte la fecha. También se puede pegar la lista.'
    : [
      // En la cabecera de Entregables el total ya va junto al título (17 dic).
      // Sin nada al cliente no se dice «0 al cliente» (18 dic).
      enCabecera ? (alCliente.length ? `${alCliente.length} al cliente` : null)
        : `${plural(entregables.length, soloLectura ? 'producto' : 'entregable', soloLectura ? 'productos' : 'entregables')}${alCliente.length ? `, ${alCliente.length} al cliente` : ''}`,
      sinActividad.length ? `${sinActividad.length} sin actividad que lo produzca` : null,
      porDefinir.length ? `${porDefinir.length} con fecha por definir` : null,
    ].filter(Boolean).join('. ');

  return (
    <section
      className={`lo-que-entregamos ${enCabecera ? 'en-cabecera' : ''} ${enCabecera && entregables.length > 0 ? 'con-menu' : ''}`.trim()}
      aria-labelledby={enCabecera ? undefined : 'lo-que-entregamos-titulo'}
      aria-label={enCabecera ? 'Resumen de entregables' : undefined}
      data-falta={revision.faltaDefinir || undefined}
    >
      <span className="lo-que-entregamos-copia">
        {/* Revisión estética 16 dic, punto 9: dentro del encabezado de
            Entregables el título ya lo da la tarjeta; queda el resumen. */}
        {!enCabecera && <strong id="lo-que-entregamos-titulo">Entregables del proyecto</strong>}
        {((revision.faltaDefinir && !(enCabecera && !entregables.length)) || resumen) && <span>{revision.faltaDefinir ? `Entregables por definir. ${revision.motivo}` : resumen}</span>}
      </span>
      {enCabecera && entregables.length > 0 ? (
        // Tres botones iguales competían con «Nuevo entregable»: van en «Más».
        <span className="lo-que-entregamos-acciones">
          <DropdownMenu
            hasChevron={false}
            menuWidth="var(--popover-menu-width)"
            button={{ label: 'Más acciones de los entregables', icon: <IconMas aria-hidden="true" />, variant: 'ghost', isIconOnly: true }}
            items={[
              ...(!lectura ? [{ label: 'Anotar varios a la vez', icon: <IconPegarReporte aria-hidden="true" />, onClick: () => setDialogo('anotar') }] : []),
              { label: 'Revisar la lista', icon: <IconLista aria-hidden="true" />, onClick: () => setDialogo('lista') },
              ...((alCliente.length > 0 || proyecto.campo?.meta > 0) && !esVistaDelEquipo(data)
                ? [{ label: 'Reporte al cliente', icon: <IconInforme aria-hidden="true" />, onClick: () => setDialogo('reporte') }] : []),
            ]}
          />
        </span>
      ) : <span className="lo-que-entregamos-acciones">
        {(alCliente.length > 0 || proyecto.campo?.meta > 0) && !esVistaDelEquipo(data) && (
          <Button label="Reporte al cliente" variant="ghost" onClick={() => setDialogo('reporte')} />
        )}
        {entregables.length > 0 && <Button label="Revisar la lista" variant="ghost" onClick={() => setDialogo('lista')} />}
        {!lectura && <Button label={enCabecera ? 'Anotar varios a la vez' : 'Anotar entregables'} variant={entregables.length || enCabecera ? 'ghost' : 'primary'} onClick={() => setDialogo('anotar')} />}
      </span>}
      {dialogo === 'anotar' && <DialogoAnotar data={data} proyecto={proyecto} mutate={mutate} onCerrar={() => setDialogo(null)} />}
      {dialogo === 'reporte' && <ReporteCliente data={data} proyecto={proyecto} onCerrar={() => setDialogo(null)} />}
      {dialogo === 'lista' && <DialogoLista data={data} proyecto={proyecto} mutate={mutate} lectura={lectura} onCerrar={() => setDialogo(null)} />}
    </section>
  );
}

function DialogoAnotar({ data, proyecto, mutate, onCerrar }) {
  const toast = useToast();
  const espacio = leerEspacio(data);
  const [texto, setTexto] = useState('');
  const [repite, setRepite] = useState(false);
  const [serie, setSerie] = useState({ nombre: '', macroId: '', desde: '', hasta: '', cadaSemanas: 1, tipo: 'reporte-de-avance' });
  const filas = useMemo(() => leerLineasEntregables(texto, { data, fechaFinal: proyecto.deadline }), [texto, data, proyecto.deadline]);
  // Una serie vive en una macro (sus entregas son micros de un día).
  const macros = (data.macros ?? []).filter((m) => m.proyectoId === proyecto.id);
  const macroSerie = macros.find((m) => m.id === serie.macroId);
  const fechasSerie = macroSerie && serie.desde && serie.hasta ? fechasDeSerie(serie) : [];

  const anotar = () => {
    if (repite) {
      aplicarConDeshacer({
        toast, mutate, colecciones: ['proyectos', 'macros', 'micros'], uniqueID: 'lo-que-entregamos',
        cambio: anotarEntregaQueSeRepite({ proyectoId: proyecto.id, ...serie }),
        mensaje: `${plural(fechasSerie.length, 'entrega', 'entregas')} de "${serie.nombre.trim()}" en la lista y en el cronograma`,
      });
    } else {
      aplicarConDeshacer({
        toast, mutate, colecciones: ['proyectos'], uniqueID: 'lo-que-entregamos',
        cambio: anotarEntregables({ proyectoId: proyecto.id, filas, hoy: hoyISO() }),
        mensaje: `${plural(filas.length, 'entregable anotado', 'entregables anotados')}`,
      });
    }
    onCerrar();
  };
  const listo = repite ? Boolean(serie.nombre.trim() && macroSerie && fechasSerie.length) : filas.length > 0;

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title="Anotar entregables" subtitle={`${proyecto.nombre}: lo que se promete entregar`} onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo form-stack">
        <Switch label="Es una entrega que se repite" description="Un reporte semanal se anota una vez y crea su serie en el cronograma."
          value={repite} onChange={setRepite} />
        {!repite ? (
          <>
            <TextArea
              label="Uno por línea"
              description='Como viene en la propuesta: "Producto 2: Informe final, 15/03". Sin fecha queda por definir. Con "(interno)" se marca como interno.'
              value={texto} rows={5} onChange={setTexto}
            />
            {filas.length > 0 && (
              <AppDataTable caption="Vista previa" className="lo-que-entregamos-tabla">
                <thead><tr><th scope="col">Entregable</th><th scope="col">Para</th><th scope="col">Tipo</th><th scope="col">Fecha</th></tr></thead>
                <tbody>{filas.map((f, i) => (
                  <tr key={`${f.nombre}-${i}`}>
                    <td><strong>{f.nombre}</strong>{f.referencia && <small>{f.referencia}</small>}</td>
                    <td>{f.paraQuien === 'interno' ? 'Interno' : 'Cliente'}</td>
                    <td>{nombreTipoEntregable(data, f.tipo) || 'Sin tipo'}</td>
                    <td className="tnum">{f.fecha ? fmtCorto(f.fecha) : 'Por definir'}</td>
                  </tr>
                ))}</tbody>
              </AppDataTable>
            )}
          </>
        ) : (
          <>
            <TextInput label="Nombre" value={serie.nombre} placeholder="Reporte de avance" onChange={(nombre) => setSerie({ ...serie, nombre })} />
            <Selector label="Dentro de la macro" placeholder="Elegir macro" value={serie.macroId || undefined}
              options={macros.map((m) => ({ value: m.id, label: m.nombre }))}
              onChange={(macroId) => {
                const m = macros.find((x) => x.id === macroId);
                setSerie({ ...serie, macroId, desde: serie.desde || m?.inicio || '', hasta: serie.hasta || m?.fin || '' });
              }} />
            <span className="lo-que-entregamos-fila">
              <AppDateField label="Primera entrega" value={serie.desde} min={macroSerie?.inicio} max={macroSerie?.fin} onChange={(desde) => setSerie({ ...serie, desde: desde ?? '' })} />
              <AppDateField label="Última entrega" value={serie.hasta} min={serie.desde || macroSerie?.inicio} max={macroSerie?.fin} onChange={(hasta) => setSerie({ ...serie, hasta: hasta ?? '' })} />
              <Selector label="Cada" value={String(serie.cadaSemanas)}
                options={[{ value: '1', label: 'Semana' }, { value: '2', label: 'Dos semanas' }]}
                onChange={(v) => setSerie({ ...serie, cadaSemanas: Number(v) })} />
            </span>
            <Selector label="Tipo" placeholder="Sin tipo" value={serie.tipo ?? undefined} options={espacio.tiposEntregable.map((t) => ({ value: t.id, label: t.nombre }))}
              onChange={(tipo) => setSerie({ ...serie, tipo })} />
            {fechasSerie.length > 0 && <p className="panel-hint">{`${plural(fechasSerie.length, 'entrega', 'entregas')}: ${fechasSerie.map((f) => `${fmtCorto(f)}${feriadoDe(data, f) ? ` (${feriadoDe(data, f).nombre || 'feriado'})` : ''}`).join(', ')}.`}</p>}
          </>
        )}
        <div className="dialog-actions">
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={repite ? 'Anotar la serie' : filas.length > 1 ? `Anotar ${filas.length} entregables` : 'Anotar'} variant="primary" isDisabled={!listo} onClick={anotar} />
        </div>
      </div>
    </Dialog>
  );
}

function DialogoLista({ data, proyecto, mutate, lectura, onCerrar }) {
  const toast = useToast();
  const espacio = leerEspacio(data);
  // Primero lo que falta unir a una actividad; luego por fecha.
  const entregables = [...revisarLista(data, proyecto).entregables].sort((a, b) =>
    Number(Boolean(a.macroId || a.microId)) - Number(Boolean(b.macroId || b.microId))
    || Number(Boolean(a.porDefinir)) - Number(Boolean(b.porDefinir))
    || a.fecha.localeCompare(b.fecha));
  const [uniendo, setUniendo] = useState(null);   // entregable
  const [creando, setCreando] = useState(null);   // { entregable, inicio, fin, etapaId, nombre }
  const actividades = actividadesParaEntregable(data, proyecto.id);
  const actividadDe = (e) => (e.microId
    ? (data.micros ?? []).find((m) => m.id === e.microId)
    : (data.macros ?? []).find((m) => m.id === e.macroId));
  const editar = (e, cambios) => mutate(editarDeLaLista({ proyectoId: proyecto.id, entregableId: e.id, cambios }));
  const etapas = proyecto.etapas ?? [];

  const unir = (e, valor) => {
    const [kind, id] = String(valor).split(':');
    const actividad = actividades.find((a) => a.kind === kind && a.id === id);
    aplicarConDeshacer({
      toast, mutate, colecciones: ['proyectos'], uniqueID: 'lo-que-entregamos',
      cambio: unirAActividad({ proyectoId: proyecto.id, entregableId: e.id, kind, id }),
      mensaje: `"${e.nombre}" sale de "${actividad?.nombre}"`,
    });
    setUniendo(null);
  };
  const crear = () => {
    const { entregable, ...campos } = creando;
    aplicarConDeshacer({
      toast, mutate, colecciones: ['proyectos', 'macros'], uniqueID: 'lo-que-entregamos',
      cambio: crearActividadQueLoProduce({ proyectoId: proyecto.id, entregableId: entregable.id, ...campos }),
      mensaje: `Macro "${campos.nombre.trim() || entregable.nombre}" creada para "${entregable.nombre}"`,
    });
    setCreando(null);
  };

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-wide)">
      <AppDialogHeader title="Entregables del proyecto" subtitle="Une cada entregable con la actividad del plan que lo produce." onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo form-stack">
        {uniendo && (
          <section className="lo-que-entregamos-paso" aria-label={`Unir "${uniendo.nombre}" a una actividad`}>
            <Selector label={`¿Qué actividad produce "${uniendo.nombre}"?`} placeholder="Elegir macro o micro"
              options={actividades.map((a) => ({ value: `${a.kind}:${a.id}`, label: `${a.nombre} (${a.detalle})` }))}
              onChange={(v) => v && unir(uniendo, v)} />
            <p className="panel-hint">Su fecha pasa a ser el fin de esa actividad. Una macro con micros no aparece: el entregable va en una de sus micros.</p>
            <Button label="Cancelar" variant="ghost" onClick={() => setUniendo(null)} />
          </section>
        )}
        {creando && (
          <section className="lo-que-entregamos-paso" aria-label={`Crear la macro de "${creando.entregable.nombre}"`}>
            <TextInput label="Nombre de la macro" value={creando.nombre} onChange={(nombre) => setCreando({ ...creando, nombre })} />
            <span className="lo-que-entregamos-fila">
              {etapas.length > 0 && <Selector label="Fase" placeholder="Elige una fase" value={creando.etapaId ?? undefined}
                options={etapas.map((x) => ({ value: x.id, label: x.nombre }))}
                onChange={(etapaId) => setCreando({ ...creando, etapaId })} />}
              <AppDateField label="Inicio" value={creando.inicio} max={creando.fin} onChange={(inicio) => setCreando({ ...creando, inicio: inicio ?? '' })} permiteVaciar={false} />
              <AppDateField label="Fin" value={creando.fin} min={creando.inicio} onChange={(fin) => setCreando({ ...creando, fin: fin ?? '' })} permiteVaciar={false} />
            </span>
            {creando.entregable.porDefinir && <p className="panel-hint">La fecha del entregable sigue por definir. La macro termina en la fecha que elijas.</p>}
            <span className="lo-que-entregamos-acciones">
              <Button label="Cancelar" variant="ghost" onClick={() => setCreando(null)} />
              <Button label="Crear la macro" variant="primary" isDisabled={!creando.inicio || !creando.fin || creando.inicio > creando.fin} onClick={crear} />
            </span>
          </section>
        )}
        <AppDataTable caption="Entregables del proyecto" className="lo-que-entregamos-tabla">
          <thead><tr><th scope="col">Entregable</th><th scope="col">Para</th><th scope="col">Tipo</th><th scope="col">Fecha</th><th scope="col">Actividad</th></tr></thead>
          <tbody>{entregables.map((e) => {
            const actividad = actividadDe(e);
            const enActividad = Boolean(e.macroId || e.microId);
            return (
              <tr key={e.id}>
                <td><strong>{e.nombre}</strong>{e.referencia && <small>{e.referencia}</small>}</td>
                <td data-rotulo="Para">{lectura ? (paraQuienDe(e) === 'interno' ? 'Interno' : 'Cliente') : (
                  <select aria-label={`Para quién es ${e.nombre}`} value={paraQuienDe(e)} onChange={(ev) => editar(e, { paraQuien: ev.target.value })}>
                    {PARA_QUIEN.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                )}</td>
                <td data-rotulo="Tipo">{lectura ? (nombreTipoEntregable(data, e.tipo) || 'Sin tipo') : (
                  <select aria-label={`Tipo de ${e.nombre}`} value={e.tipo ?? ''} onChange={(ev) => editar(e, { tipo: ev.target.value || null })}>
                    <option value="">Sin tipo</option>
                    {espacio.tiposEntregable.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                    {e.tipo && !espacio.tiposEntregable.some((t) => t.id === e.tipo) && <option value={e.tipo}>{e.tipo}</option>}
                  </select>
                )}</td>
                <td data-rotulo="Fecha" className="tnum lo-que-entregamos-fecha">{enActividad || lectura || (!e.porDefinir && pideMotivoFechaEntregable(data, proyecto, e))
                  ? (e.porDefinir ? 'Por definir' : fmtCorto(e.fecha))
                  : <SelectorFecha etiqueta={`Fecha de ${e.nombre}`} valor={e.porDefinir ? null : e.fecha} permiteVaciar
                    detalle={e.porDefinir ? 'Por definir' : null}
                    onCambio={(fecha) => editar(e, { fecha: fecha ?? null })} />}
                </td>
                <td data-rotulo="Actividad">{actividad ? <span className="lo-que-entregamos-actividad">{actividad.nombre}</span> : (
                  <span className="lo-que-entregamos-sin">
                    <span>Sin actividad que lo produzca</span>
                    {!lectura && (
                      <span className="lo-que-entregamos-acciones">
                        <Button label="Crear la macro" variant="ghost" size="sm" onClick={() => setCreando({
                          entregable: e, nombre: e.nombre, fin: e.fecha, inicio: inicioSugerido(e.fecha) ?? e.fecha,
                          etapaId: faseDeLaFecha(proyecto, e.fecha)?.id ?? null,
                        })} />
                        {actividades.length > 0 && <Button label="Unir a una actividad" variant="ghost" size="sm" onClick={() => setUniendo(e)} />}
                      </span>
                    )}
                  </span>
                )}</td>
              </tr>
            );
          })}</tbody>
        </AppDataTable>
        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
