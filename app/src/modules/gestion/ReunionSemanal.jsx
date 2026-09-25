// Reunión interna: una sola sesión recorre los proyectos activos y deja una
// entrada de bitácora por cada uno que se conversó. Fecha y autor se fijan una
// vez; los proyectos sin novedades no generan registro.
//
// Con `sesion` el diálogo entra en modo completar: la sesión ya existe, su fecha
// y su autor son inmutables, y solo se pueden sumar los proyectos que quedaron
// sin nota. Corregir una nota ya escrita es trabajo de la bitácora del proyecto.
import { useMemo, useRef, useState } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { useToast } from '@astryxdesign/core/Toast';
import { fmtCorto, fmtLargo, hoyISO, ROL_LABEL } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import EditorRico from '../../components/EditorRico.jsx';
import { EmptyState, estiloAsignable } from '../../components/ui.jsx';
import { PLACEHOLDER_COMPROMISO, PLANTILLA_REUNION_PROYECTO, sinCompromisoDeRelleno } from '../../lib/bitacora-format.js';
import { compromisosSueltos } from '../../lib/compromisos.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { actividadesDeProyecto, arrastrarCompromisos, notasPreviasPorProyecto, pendientesDeNota } from '../../lib/reuniones.js';
import { iniciarMedicionOperativa, registrarMedicionOperativa } from '../../lib/operational-metrics.js';
import { IconBitacora, IconDesplegar, IconHecha, IconHistorial, IconParticipantes } from '../../lib/icons.js';

const LIMITE_TEXTO = 3000;

export default function ReunionSemanal({ data, mutate, onCerrar, sesion = null, restoreFocusRef = null }) {
  const toast = useToast();
  const completando = Boolean(sesion);
  const autores = useMemo(() => responsablesActivos(data), [data]);
  const medicionRef = useRef(iniciarMedicionOperativa('bitacora.reunion'));
  const [fecha, setFecha] = useState(sesion?.fecha ?? hoyISO());
  const [autorId, setAutorId] = useState(
    sesion?.autorId
    ?? autores.find((persona) => persona.rol === 'analista')?.id
    ?? autores[0]?.id,
  );
  const [previaAbierta, setPreviaAbierta] = useState(null);

  // Al completar, los proyectos ya cubiertos salen de la lista: el diálogo solo
  // ofrece lo que de verdad falta.
  const proyectosVivos = useMemo(() => {
    const vivos = proyectosOperativos(data.proyectos);
    return completando ? vivos.filter((proyecto) => !sesion.proyectoIds.includes(proyecto.id)) : vivos;
  }, [data.proyectos, completando, sesion]);

  // Lo acordado la vez anterior sobre cada proyecto: el insumo que convierte la
  // reunión en seguimiento y no en una hoja en blanco cada semana.
  const previas = useMemo(
    () => notasPreviasPorProyecto(data, { excluyendo: sesion?.id ?? null }),
    [data, sesion],
  );
  // El texto se conserva aunque el proyecto se saque de la reunión: quitarlo por
  // error no debe borrar lo ya escrito.
  const [textos, setTextos] = useState({});
  const [incluidos, setIncluidos] = useState(() => new Set());
  const [arrastres, setArrastres] = useState({});

  // Ambas actualizaciones van en forma funcional: marcar dos proyectos dentro
  // del mismo lote de React leería el mismo estado obsoleto y perdería el
  // primero.
  const alternar = (proyectoId) => {
    setIncluidos((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(proyectoId)) siguiente.delete(proyectoId);
      else siguiente.add(proyectoId);
      return siguiente;
    });
    // La plantilla corta solo se siembra la primera vez: reincorporar un
    // proyecto recupera lo que ya se había escrito.
    setTextos((previos) => (
      previos[proyectoId] === undefined
        ? { ...previos, [proyectoId]: PLANTILLA_REUNION_PROYECTO }
        : previos
    ));
  };

  const notas = useMemo(
    () => proyectosVivos
      .filter((proyecto) => incluidos.has(proyecto.id) && (textos[proyecto.id] ?? '').trim())
      .map((proyecto) => ({ proyectoId: proyecto.id, texto: sinCompromisoDeRelleno(textos[proyecto.id]) })),
    [proyectosVivos, incluidos, textos],
  );

  // Lo que el acta va dejando sin dueño o sin cuándo, a la vista antes de
  // registrar. No bloquea: a veces el dueño se decide después, pero que quede
  // dicho es lo que antes se escribía a mano al cierre del acta.
  const sueltos = useMemo(
    () => compromisosSueltos(notas.map((nota) => ({
      id: nota.proyectoId, proyectoId: nota.proyectoId, texto: nota.texto, fecha,
    }))),
    [notas, fecha],
  );
  const nombreProyecto = (id) => proyectosVivos.find((proyecto) => proyecto.id === id)?.nombre ?? '';

  const registrar = () => {
    mutate(mut.addEntradasReunion({
      fecha, autorId, notas, reunionId: sesion?.id ?? null,
      // Solo de los proyectos que se registran; el mutador además comprueba
      // que cada pendiente siga escrito en la nota nueva.
      arrastres: notas.flatMap((nota) => arrastres[nota.proyectoId] ?? []),
    }));
    registrarMedicionOperativa(window.localStorage, medicionRef.current);
    const cuantos = `${notas.length} ${notas.length === 1 ? 'proyecto' : 'proyectos'}`;
    toast({
      body: completando ? `Reunión completada: notas en ${cuantos}` : `Reunión registrada: notas en ${cuantos}`,
      uniqueID: 'reunion-semanal',
    });
    onCerrar();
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
        title={completando ? 'Completar la reunión' : 'Registrar reunión'}
        subtitle={completando
          ? `Suma los proyectos que quedaron sin nota el ${fmtLargo(sesion.fecha)}`
          : 'Cada proyecto que se conversó recibe una nota en su bitácora'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo reunion-form">
        {completando ? (
          // Fecha y autor pertenecen a la sesión ya registrada: se muestran como
          // contexto, no como campos, para que completar no reescriba el pasado.
          <p className="reunion-contexto" role="note">
            <IconHistorial aria-hidden="true" />
            <span>
              Se agregará a la reunión del <strong>{fmtLargo(sesion.fecha)}</strong>, que ya incluye{' '}
              <strong>{sesion.proyectoIds.length}</strong>
              {sesion.proyectoIds.length === 1 ? ' proyecto' : ' proyectos'}.
            </span>
          </p>
        ) : (
          <div className="reunion-meta">
            <AppDateField
              label="Fecha de la reunión"
              value={fecha}
              onChange={(value) => setFecha(value ?? hoyISO())}
            />
            <div style={{ flex: 1, minWidth: 'var(--field-min-compact)' }}>
              <Selector
                label="Quién registra"
                options={autores.map((persona) => ({
                  value: persona.id,
                  label: `${persona.nombre} — ${ROL_LABEL[persona.rol]}`,
                }))}
                value={autorId}
                onChange={setAutorId}
              />
            </div>
          </div>
        )}

        {proyectosVivos.length === 0 ? (
          <EmptyState
            Icon={IconBitacora}
            title={completando ? 'La reunión ya incluye todos los proyectos activos' : 'No hay proyectos activos'}
            description={completando
              ? 'Todos los proyectos en curso recibieron nota en esta reunión.'
              : 'La reunión se registra sobre proyectos en curso; reactiva o crea uno primero.'}
          />
        ) : (
          <section className="reunion-proyectos" aria-label="Proyectos activos de la reunión">
            <header className="reunion-proyectos-head">
              <div>
                <span className="micro-label">{completando ? 'Proyectos sin nota' : 'Proyectos activos'}</span>
                <p>
                  Marca cada proyecto que se conversó y escribe lo acordado. Los que quedan
                  sin marcar no generan entrada.
                </p>
              </div>
              <span className="tnum reunion-proyectos-n">
                {notas.length} de {proyectosVivos.length}
              </span>
            </header>
            <ul className="reunion-lista">
              {proyectosVivos.map((proyecto) => {
                const activo = incluidos.has(proyecto.id);
                const texto = textos[proyecto.id] ?? '';
                const vacio = activo && !texto.trim();
                const previa = previas.get(proyecto.id);
                const previaVisible = previaAbierta === proyecto.id;
                // Los compromisos abiertos de la vez pasada son la agenda de
                // este proyecto: se revisan antes de escribir lo nuevo.
                const abiertosPrevios = previa ? pendientesDeNota(previa.texto) : [];
                const pendientes = abiertosPrevios.map((item) => item.texto);
                return (
                  <li
                    key={proyecto.id}
                    className={`reunion-proyecto ${activo ? 'is-activo' : ''}`.trim()}
                    // El color del proyecto tiñe la banda entera, no solo su
                    // chip: es lo que hace que al recorrer el acta se vea de un
                    // vistazo dónde termina un proyecto y empieza el siguiente.
                    style={proyecto.color ? { '--proyecto-color': proyecto.color } : undefined}
                  >
                    <div className="reunion-proyecto-head">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={activo}
                        aria-label={`Incluir ${proyecto.nombre} en la reunión`}
                        className="reunion-toggle"
                        onClick={() => alternar(proyecto.id)}
                      >
                        <span className="reunion-toggle-marca" aria-hidden="true">
                          {activo && <IconHecha />}
                        </span>
                        <span className="reunion-proyecto-nombre">{proyecto.nombre}</span>
                        <span
                          className="chip reunion-proyecto-codigo"
                          style={proyecto.color ? estiloAsignable(proyecto.color) : undefined}
                        >
                          {proyecto.codigo}
                        </span>
                      </button>
                      {/* La continuidad es el punto de la reunión: antes de escribir
                          hay que poder ver qué se acordó la vez pasada. */}
                      {pendientes.length > 0 && (
                        <span
                          className="reunion-pendientes-marca"
                          title={`${pendientes.length} ${pendientes.length === 1 ? 'compromiso abierto' : 'compromisos abiertos'} de la reunión anterior`}
                        >
                          {pendientes.length} {pendientes.length === 1 ? 'pendiente' : 'pendientes'}
                        </span>
                      )}
                      {previa && (
                        <button
                          type="button"
                          className="reunion-previa-btn"
                          aria-expanded={previaVisible}
                          aria-label={`Ver lo acordado sobre ${proyecto.nombre} el ${fmtLargo(previa.fecha)}`}
                          title={`Lo acordado el ${fmtLargo(previa.fecha)}`}
                          onClick={() => setPreviaAbierta(previaVisible ? null : proyecto.id)}
                        >
                          <IconDesplegar aria-hidden="true" />
                          {fmtCorto(previa.fecha)}
                        </button>
                      )}
                      {activo ? (
                        <span className="tnum reunion-proyecto-count">
                          {texto.length} / {LIMITE_TEXTO}
                        </span>
                      ) : (
                        <span className="reunion-proyecto-vacio">Sin novedades</span>
                      )}
                    </div>
                    {previa && previaVisible && (
                      <div className="reunion-previa" role="note">
                        <span className="micro-label">Acordado el {fmtLargo(previa.fecha)}</span>
                        <BitacoraFormattedContent texto={previa.texto} />
                        {pendientes.length > 0 && (
                          <button
                            type="button"
                            className="reunion-arrastrar"
                            onClick={() => {
                              // Marca el proyecto si hacía falta y siembra los
                              // pendientes: revisar un compromiso es motivo
                              // suficiente para que el proyecto entre a la sesión.
                              setIncluidos((actual) => new Set(actual).add(proyecto.id));
                              setTextos((previos) => {
                                const base = previos[proyecto.id] ?? PLANTILLA_REUNION_PROYECTO;
                                // Compromisos reales sustituyen al placeholder
                                // de la plantilla en vez de apilarse sobre él.
                                const limpio = base.includes(PLACEHOLDER_COMPROMISO)
                                  ? base.replace(PLACEHOLDER_COMPROMISO, '').trimEnd()
                                  : base;
                                return { ...previos, [proyecto.id]: arrastrarCompromisos(limpio, pendientes) };
                              });
                              // Se recuerda de dónde vino cada uno: al registrar, el
                              // original queda «Arrastrado» y no se cuenta dos veces.
                              setArrastres((previos) => ({
                                ...previos,
                                [proyecto.id]: abiertosPrevios.map((item) => ({ entradaId: previa.entradaId, ...item })),
                              }));
                              setPreviaAbierta(null);
                            }}
                          >
                            <IconHistorial aria-hidden="true" />
                            Pasar {pendientes.length === 1
                              ? 'el pendiente'
                              : `los ${pendientes.length} pendientes`} a la nota de hoy
                          </button>
                        )}
                      </div>
                    )}
                    {activo && (
                      <div className="reunion-proyecto-nota">
                        {/* El botón de compromisos deja la casilla lista: ya no
                            hace falta saber que `- [ ]` es lo que convierte una
                            línea en compromiso revisable. */}
                        <EditorRico
                          value={texto}
                          onChange={(valor) => setTextos((previos) => ({
                            ...previos,
                            [proyecto.id]: valor,
                          }))}
                          limite={LIMITE_TEXTO}
                          compacto
                          // Escribir «@» durante la reunión ofrece al equipo
                          // activo y las fechas cercanas: es donde más se usa.
                          personas={autores}
                          entregables={proyecto.entregables ?? []}
                          actividades={actividadesDeProyecto(data, proyecto.id)}
                          etiqueta={`Nota de la reunión para ${proyecto.nombre}`}
                          placeholder="Estado, acuerdos y próximos pasos de este proyecto…"
                        />
                        {vacio && (
                          <p className="reunion-proyecto-aviso" role="note">
                            Sin texto este proyecto no se registrará.
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {sueltos.length > 0 && (
          <section className="reunion-sueltos" role="status" aria-label="Compromisos sin dueño o sin plazo">
            <p className="reunion-sueltos-titulo">
              {sueltos.length === 1
                ? 'Queda 1 compromiso sin dueño o sin plazo'
                : `Quedan ${sueltos.length} compromisos sin dueño o sin plazo`}
            </p>
            <ul>
              {sueltos.map((suelto) => (
                <li key={suelto.id}>
                  <span className="reunion-suelto-texto">{suelto.etiqueta || 'Compromiso sin texto'}</span>
                  <small>{[nombreProyecto(suelto.proyectoId), ...suelto.faltas].filter(Boolean).join(' · ')}</small>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="dialog-actions reunion-actions">
          <span className="reunion-resumen">
            <IconParticipantes aria-hidden="true" />
            {notas.length === 0
              ? 'Todavía no hay proyectos con nota'
              : notas.length === 1
                ? 'Se creará 1 entrada de tipo reunión'
                : `Se crearán ${notas.length} entradas de tipo reunión`}
          </span>
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button
            label={completando
              ? (notas.length > 1 ? `Agregar ${notas.length} proyectos` : 'Agregar a la reunión')
              : (notas.length > 1 ? `Registrar ${notas.length} entradas` : 'Registrar reunión')}
            variant="primary"
            isDisabled={notas.length === 0 || !autorId}
            onClick={registrar}
          />
        </div>
      </div>
    </Dialog>
  );
}
