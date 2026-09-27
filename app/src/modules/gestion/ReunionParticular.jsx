// Reunión particular (F4c): una reunión sobre un tema concreto, grabada y
// resumida por una IA fuera de ArtTracker, o anotada a mano con las mismas
// teclas de las notas (@ $ / #). El dueño pega o escribe aquí el texto;
// ArtTracker lo lee con reglas locales (lib/transcripcion.js) y le ofrece
// los datos clave línea por línea —decisiones, compromisos, envíos, fechas,
// reuniones acordadas— ya escritos en el formato de la nota.
//
// Nada se aplica solo. Cada línea se añade, se corrige o se descarta con un
// botón, y nada se guarda hasta «Registrar reunión particular»: entonces cada
// proyecto relacionado recibe una nota tipo reunión en su bitácora, todas con
// el mismo `reunionId`, el título y el texto pegado como fuente.
import { useMemo, useState } from 'react';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { marcaElegida, opcionPersona, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { hoyISO, ROL_LABEL } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import EditorRico from '../../components/EditorRico.jsx';
import { estiloAsignable } from '../../components/ui.jsx';
import { responsablesActivos } from '../../lib/team-management.js';
import { actividadesDeProyecto } from '../../lib/reuniones.js';
import {
  ETIQUETA_TIPO, lineasCandidatas, notasPorProyecto, proyectosParaReunionParticular, tipoDeLinea,
} from '../../lib/transcripcion.js';
import { IconBuscar, IconEditar, IconHecha, IconParticipantes } from '../../lib/icons.js';
import RevisarAcordado from './RevisarAcordado.jsx';
import { useRevisarAcordado } from './useRevisarAcordado.js';

const LIMITE_NOTA = 3000;
const LIMITE_FUENTE = 60_000;

const claveDeBusqueda = (texto, fecha, proyectoIds) => JSON.stringify([texto.trim(), fecha, [...proyectoIds].sort()]);

export default function ReunionParticular({ data, mutate, onCerrar, restoreFocusRef = null }) {
  const toast = useToast();
  const autores = useMemo(() => responsablesActivos(data), [data]);
  const proyectos = useMemo(() => proyectosParaReunionParticular(data), [data]);
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState(() => hoyISO());
  const [autorId, setAutorId] = useState(
    () => autores.find((persona) => persona.rol === 'analista')?.id ?? autores[0]?.id,
  );
  const [proyectoIds, setProyectoIds] = useState([]);
  const [texto, setTexto] = useState('');
  // `null` = todavía no se buscó. Cada candidata lleva su estado de revisión
  // ('propuesta' | 'aceptada' | 'descartada') y su línea, que se puede corregir.
  const [candidatas, setCandidatas] = useState(null);
  const [buscadoCon, setBuscadoCon] = useState(null);
  const [editando, setEditando] = useState(null);

  const nombreProyecto = (id) => proyectos.find((proyecto) => proyecto.id === id);
  const alternarProyecto = (id) => setProyectoIds((actual) => (
    actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id]
  ));

  const puedeBuscar = texto.trim().length > 0 && proyectoIds.length > 0;
  const desactualizada = candidatas !== null && buscadoCon !== claveDeBusqueda(texto, fecha, proyectoIds);

  const buscar = () => {
    if (!puedeBuscar) return;
    const halladas = lineasCandidatas(texto, data, { proyectoIds, fechaReunion: fecha })
      .map((candidata) => ({ ...candidata, estado: 'propuesta' }));
    setCandidatas(halladas);
    setBuscadoCon(claveDeBusqueda(texto, fecha, proyectoIds));
    setEditando(null);
  };

  const cambiar = (id, patch) => setCandidatas((actual) => actual.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  // Corregida a mano, la línea ya no es una propuesta de ArtTracker: los motivos
  // (lo que faltaba, lo que se interpretó) dejan de valer.
  const cambiarLinea = (id, linea) => cambiar(id, { linea, tipo: tipoDeLinea(linea) ?? 'otra', motivos: [], editada: true });

  const altas = (candidatas ?? []).filter((item) => item.estado === 'propuesta' && item.confianza === 'alta');
  const aceptarAltas = () => setCandidatas((actual) => actual.map((item) => (
    item.estado === 'propuesta' && item.confianza === 'alta' ? { ...item, estado: 'aceptada' } : item
  )));

  // Solo cuentan las aceptadas cuyo destino sigue entre los proyectos
  // relacionados: quitar un proyecto no debe dejar una nota huérfana.
  const aceptadas = (candidatas ?? []).filter((item) => item.estado === 'aceptada');
  const sinDestino = aceptadas.filter((item) => !proyectoIds.includes(item.proyectoId));
  const notas = notasPorProyecto(titulo, aceptadas.filter((item) => proyectoIds.includes(item.proyectoId)));
  const excedidas = notas.filter((nota) => nota.texto.length > LIMITE_NOTA);
  const tituloValido = titulo.trim().length > 0;
  const valido = tituloValido && notas.length > 0 && excedidas.length === 0 && Boolean(autorId) && sinDestino.length === 0;

  // Paso final, como en la reunión de estatus: lo acordado como propuestas
  // para el plan, nada marcado, y el registro se puede deshacer.
  const hoy = useMemo(() => hoyISO(), []);
  const acordado = useRevisarAcordado(data, notas, hoy, fecha);
  const { propuestas, aCrear, enRevision } = acordado;

  const registrar = () => {
    if (!valido) return;
    const cambio = acordado.cambioConPlan(mut.addEntradasReunion({
      fecha, autorId, notas, titulo: titulo.trim(), fuente: texto.slice(0, LIMITE_FUENTE),
    }));
    mutate(cambio.aplicar);
    let cerrarAviso = null;
    cerrarAviso = toast({
      body: `Reunión particular registrada: ${notas.length} ${notas.length === 1 ? 'nota' : 'notas'} en la bitácora${acordado.alPlan}`,
      uniqueID: 'reunion-particular',
      autoHideDuration: 10000,
      endContent: (
        <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
          mutate(cambio.deshacer);
          cerrarAviso?.();
          toast({ body: 'Se deshizo el registro de la reunión.', uniqueID: 'reunion-particular' });
        }} />
      ),
    });
    onCerrar();
  };

  const faltaParaRegistrar = !tituloValido
    ? 'Escribe el título de la reunión'
    : candidatas === null
      ? 'Busca los datos clave y añade los que correspondan'
      : sinDestino.length
        ? `${sinDestino.length === 1 ? 'Una línea añadida no tiene' : `${sinDestino.length} líneas añadidas no tienen`} proyecto`
        : notas.length === 0
          ? 'Todavía no añadiste ninguna línea'
          : excedidas.length
            ? 'Una nota supera el largo permitido; descarta o acorta líneas'
            : notas.length === 1
              ? 'Se creará 1 nota tipo reunión'
              : `Se crearán ${notas.length} notas tipo reunión, una por proyecto`;

  const aprobados = proyectos.filter((proyecto) => proyecto.aprobado);
  const sinAprobar = proyectos.filter((proyecto) => !proyecto.aprobado);
  const renderProyecto = (proyecto) => {
    const marcado = proyectoIds.includes(proyecto.id);
    return (
      <label key={proyecto.id} className={marcado ? 'is-checked' : ''} title={proyecto.nombre}>
        <input type="checkbox" checked={marcado} onChange={() => alternarProyecto(proyecto.id)} />
        <span
          className="chip particular-codigo"
          style={proyecto.color ? estiloAsignable(proyecto.color) : undefined}
        >
          {proyecto.codigo}
        </span>
        <span>{proyecto.nombre}</span>
      </label>
    );
  };

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onCerrar()}
      purpose="form"
      width="var(--dialog-width-import)"
      maxHeight="calc(100vh - var(--space-8))"
    >
      <AppDialogHeader
        title="Registrar reunión particular"
        subtitle="Pega la transcripción o escribe un resumen; ArtTracker te ofrece los datos clave y tú decides cuáles van a la nota"
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo particular-form">
        {enRevision ? (
          <RevisarAcordado
            data={data}
            propuestas={propuestas}
            marcadas={acordado.marcadas}
            onAlternar={acordado.alternar}
            onAjustar={acordado.ajustar}
          />
        ) : (<>
        <div className="particular-meta">
          <div className="field">
            <label htmlFor="particular-titulo">Título de la reunión</label>
            <input
              id="particular-titulo"
              className="input"
              value={titulo}
              maxLength={160}
              placeholder="Por ejemplo: Muestra con el cliente"
              onChange={(evento) => setTitulo(evento.target.value)}
            />
          </div>
          <AppDateField label="Fecha" value={fecha} onChange={(valor) => setFecha(valor || hoyISO())} />
          <div className="particular-autor">
            <Selector
              label="Quién registra"
              options={autores.map((persona) => opcionPersona(persona, ROL_LABEL[persona.rol] ?? 'Equipo'))}
              renderOption={renderOpcionTarjeta}
              startIcon={marcaElegida(autores.map((persona) => opcionPersona(persona)), autorId)}
              value={autorId}
              onChange={setAutorId}
            />
          </div>
        </div>

        <fieldset className="estatus-participantes particular-proyectos">
          <legend>
            Proyectos relacionados <span className="tnum">· {proyectoIds.length} de {proyectos.length}</span>
          </legend>
          {proyectos.length === 0 ? (
            <p className="particular-vacio">No hay proyectos en curso para relacionar.</p>
          ) : (
            <div>
              {aprobados.map(renderProyecto)}
              {sinAprobar.map(renderProyecto)}
            </div>
          )}
        </fieldset>

        <div className="field particular-fuente">
          <label htmlFor="particular-texto">Pega la transcripción o escribe el resumen</label>
          <textarea
            id="particular-texto"
            className="textarea"
            rows={candidatas === null ? 9 : 4}
            value={texto}
            maxLength={LIMITE_FUENTE}
            placeholder={'Una transcripción:\n[00:03:40] Renzo: Se decidió ampliar la muestra a 1200 casos.\n\nO un resumen con las mismas teclas de las notas (@ persona, $ fecha, / acción, # plan):\n/revisar cuestionario @Kamila $viernes #Trabajo de campo\n/decision ampliar la muestra a 1200 casos'}
            onChange={(evento) => setTexto(evento.target.value)}
          />
          <div className="particular-fuente-pie">
            <small>
              Se lee aquí mismo, sin conexión. El texto se guarda con la nota como fuente, pero solo
              cambian los datos que tú añadas.
            </small>
            <button type="button" className="btn-ghost" disabled={!puedeBuscar} onClick={buscar}
              title={puedeBuscar ? undefined : !texto.trim() ? 'Pega la transcripción o el resumen para buscar' : 'Marca al menos un proyecto para buscar'}>
              <IconBuscar aria-hidden="true" />
              {candidatas === null ? 'Buscar datos clave' : 'Volver a buscar'}
            </button>
          </div>
          {!proyectoIds.length && texto.trim() && (
            <small className="particular-aviso">Marca al menos un proyecto para saber a dónde va cada línea.</small>
          )}
          {desactualizada && (
            <small className="particular-aviso" role="status">
              Cambiaste el texto, la fecha o los proyectos. Vuelve a buscar para actualizar la lista; lo que ya
              revisaste se reemplaza.
            </small>
          )}
        </div>

        {candidatas !== null && (
          <section className="particular-resultados" aria-label="Datos clave encontrados">
            <header className="particular-resultados-head">
              <div>
                <span className="micro-label">Datos clave</span>
                <p>
                  {candidatas.length === 0
                    ? 'No se encontraron decisiones, compromisos ni fechas en el texto.'
                    : `${candidatas.length} ${candidatas.length === 1 ? 'línea propuesta' : 'líneas propuestas'} · ${aceptadas.length} ${aceptadas.length === 1 ? 'añadida' : 'añadidas'}`}
                </p>
              </div>
              {altas.length > 0 && (
                <button type="button" className="btn-ghost" onClick={aceptarAltas}>
                  <IconHecha aria-hidden="true" />
                  Añadir {altas.length === 1 ? 'la 1 de confianza alta' : `las ${altas.length} de confianza alta`}
                </button>
              )}
            </header>
            {candidatas.length > 0 && (
              <ul className="particular-lista">
                {candidatas.map((item) => {
                  const enEdicion = editando === item.id;
                  const destino = nombreProyecto(item.proyectoId);
                  const destinoValido = proyectoIds.includes(item.proyectoId);
                  return (
                    <li key={item.id} className="particular-linea" data-estado={item.estado}>
                      <div className="particular-linea-meta">
                        <span className="chip particular-tipo" data-tipo={item.tipo}>
                          {ETIQUETA_TIPO[item.tipo] ?? 'Sin tipo'}
                        </span>
                        {item.editada ? (
                          <span className="particular-corregida">Corregida</span>
                        ) : item.confianza === 'media' && (
                          <span className="particular-confianza" title="ArtTracker no está seguro de algo en esta línea; revisa los detalles">
                            Revisar
                          </span>
                        )}
                        <select
                          className="select particular-destino"
                          value={destinoValido ? item.proyectoId : ''}
                          aria-label="Proyecto destino"
                          aria-invalid={!destinoValido}
                          data-revisar={item.revisarProyecto && item.estado === 'propuesta' ? '' : undefined}
                          onChange={(evento) => cambiar(item.id, { proyectoId: evento.target.value, revisarProyecto: false })}
                        >
                          {!destinoValido && <option value="">Elige un proyecto</option>}
                          {proyectoIds.map((id) => (
                            <option key={id} value={id}>{nombreProyecto(id)?.codigo ?? id}</option>
                          ))}
                        </select>
                      </div>
                      <div className="particular-linea-texto">
                        {enEdicion ? (
                          <EditorRico
                            value={item.linea}
                            onChange={(linea) => cambiarLinea(item.id, linea)}
                            compacto
                            limite={600}
                            etiqueta="Corregir la línea propuesta"
                            personas={autores}
                            entregables={destino?.entregables ?? []}
                            actividades={actividadesDeProyecto(data, item.proyectoId)}
                          />
                        ) : (
                          <BitacoraFormattedContent texto={item.linea} className="particular-linea-render" />
                        )}
                        {item.motivos.length > 0 && item.estado !== 'descartada' && (
                          <small className="particular-motivos">{item.motivos.join(' · ')}</small>
                        )}
                        {item.estado !== 'descartada' && (
                          <details className="particular-original">
                            <summary>Lo que se dijo</summary>
                            <q>{item.original}</q>
                          </details>
                        )}
                      </div>
                      <div className="particular-linea-acciones">
                        {item.estado !== 'descartada' && (
                          <button
                            type="button"
                            className="particular-btn"
                            aria-pressed={enEdicion}
                            onClick={() => setEditando(enEdicion ? null : item.id)}
                          >
                            <IconEditar aria-hidden="true" />
                            {enEdicion ? 'Listo' : 'Corregir'}
                          </button>
                        )}
                        {item.estado === 'propuesta' && (
                          <>
                            <button
                              type="button"
                              className="particular-btn is-principal"
                              disabled={!item.linea.trim() || !destinoValido}
                              onClick={() => cambiar(item.id, { estado: 'aceptada' })}
                            >
                              Añadir
                            </button>
                            <button
                              type="button"
                              className="particular-btn"
                              onClick={() => { cambiar(item.id, { estado: 'descartada' }); if (enEdicion) setEditando(null); }}
                            >
                              Descartar
                            </button>
                          </>
                        )}
                        {item.estado === 'aceptada' && (
                          <>
                            <span className="particular-estado"><IconHecha aria-hidden="true" /> Añadida</span>
                            <button type="button" className="particular-btn" onClick={() => cambiar(item.id, { estado: 'propuesta' })}>
                              Quitar
                            </button>
                          </>
                        )}
                        {item.estado === 'descartada' && (
                          <>
                            <span className="particular-estado">Descartada</span>
                            <button type="button" className="particular-btn" onClick={() => cambiar(item.id, { estado: 'propuesta' })}>
                              Recuperar
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {notas.length > 0 && (
          <section className="particular-vista" aria-label="Notas que se guardarán">
            <span className="micro-label">Así quedará en la bitácora</span>
            {notas.map((nota) => {
              const proyecto = nombreProyecto(nota.proyectoId);
              const largo = nota.texto.length;
              return (
                <article key={nota.proyectoId} className="particular-nota">
                  <header>
                    <strong>{proyecto?.nombre ?? 'Proyecto'}</strong>
                    {proyecto?.codigo && (
                      <span className="chip" style={proyecto.color ? estiloAsignable(proyecto.color) : undefined}>{proyecto.codigo}</span>
                    )}
                    <small className="tnum" data-excede={largo > LIMITE_NOTA ? '' : undefined}>
                      {largo} de {LIMITE_NOTA} caracteres
                    </small>
                  </header>
                  <BitacoraFormattedContent texto={nota.texto} />
                </article>
              );
            })}
            <p className="particular-vista-pie">El texto pegado se guarda aparte como fuente y se puede leer desde Reuniones.</p>
          </section>
        )}

        </>)}

        <div className="dialog-actions reunion-actions">
          <span className="reunion-resumen" id="particular-resumen">
            <IconParticipantes aria-hidden="true" />
            {faltaParaRegistrar}
          </span>
          {enRevision
            ? <Button label="Volver a la nota" variant="ghost" onClick={acordado.volverALaNota} />
            : <Button label="Cancelar" variant="ghost" onClick={onCerrar} />}
          {propuestas.length > 0 && !enRevision ? (
            <Button
              label={`Revisar lo acordado (${propuestas.length})`}
              variant="primary"
              isDisabled={!valido}
              {...(!valido ? { 'aria-describedby': 'particular-resumen', title: String(faltaParaRegistrar ?? '') } : {})}
              onClick={acordado.irARevisar}
            />
          ) : (
            <Button
              label={aCrear.length > 0 ? `Registrar y agregar ${aCrear.length} al plan` : 'Registrar reunión particular'}
              variant="primary"
              isDisabled={!valido}
              {...(!valido ? { 'aria-describedby': 'particular-resumen', title: String(faltaParaRegistrar ?? '') } : {})}
              onClick={registrar}
            />
          )}
        </div>
      </div>
    </Dialog>
  );
}
