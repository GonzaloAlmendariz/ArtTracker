// Reunión de estatus: una sola sesión recorre los proyectos aprobados y deja
// una entrada de bitácora por cada uno que se conversó. Fecha y autor se fijan
// una vez; los proyectos sin novedades no generan registro. Los que aún no se
// aprueban quedan en un grupo plegado y también se pueden marcar.
//
// Junto a cada nota se leen las fechas clave del proyecto y sus alertas como
// temas sugeridos. Nada de eso cambia datos: «Añadir a la nota» solo escribe
// en la nota en edición, y todo se guarda al registrar la reunión.
//
// Con `sesion` el diálogo entra en modo completar: la sesión ya existe, su fecha
// y su autor son inmutables, y solo se pueden sumar los proyectos que quedaron
// sin nota. Corregir una nota ya escrita es trabajo de la bitácora del proyecto.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import './gestion-area.css';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { marcaElegida, opcionPersona, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { fmtCorto, fmtLargo, hoyISO } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import EditorRico from '../../components/EditorRico.jsx';
import RevisarAcordado from './RevisarAcordado.jsx';
import { useRevisarAcordado } from './useRevisarAcordado.js';
import { EmptyState, estiloAsignable } from '../../components/ui.jsx';
import { PLACEHOLDER_COMPROMISO, sinCompromisoDeRelleno } from '../../lib/bitacora-format.js';
import { compromisosSueltos } from '../../lib/compromisos.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { autorDeRegistro } from '../../lib/enfoque.js';
import BotonSoyYo from '../../components/BotonSoyYo.jsx';
import { actividadesDeProyecto, arrastrarCompromisos, notasPreviasPorProyecto, pendientesDeNota } from '../../lib/reuniones.js';
import { equipoDeLaReunion, fechasClaveDelRecorrido, proyectosDelRecorrido, anadirTemaANota, resumenDeEjemplos, temaEnNota, temasSugeridosPorProyecto } from '../../lib/reunion-estatus.js';
import { iniciarMedicionOperativa, registrarMedicionOperativa } from '../../lib/operational-metrics.js';
import { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import { IconAgregar, IconBitacora, IconDesplegar, IconHecha, IconHistorial, IconParticipantes } from '../../lib/icons.js';
import { DURACION_AVISO } from '../../lib/avisos.js';
import { BotonFlotar } from '../../components/AnotadorFlotante.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';

const LIMITE_TEXTO = 3000;

// Borrador de la reunión (dueño, 29 sep: «se trabó y perdí todo mi progreso»):
// lo escrito se guarda en el equipo mientras se redacta y se recupera al volver
// a abrir el diálogo. Solo se borra al registrar la reunión o al descartarlo.
const claveBorrador = (sesion) => `arttracker:borrador-reunion:${sesion?.id ?? 'nueva'}`;
const leerBorrador = (clave) => {
  try {
    const borrador = JSON.parse(window.localStorage.getItem(clave) ?? 'null');
    return borrador && Object.values(borrador.textos ?? {}).some((texto) => String(texto).trim()) ? borrador : null;
  } catch { return null; }
};
const guardarBorrador = (clave, borrador) => {
  try {
    if (Object.values(borrador.textos).some((texto) => String(texto).trim())) window.localStorage.setItem(clave, JSON.stringify(borrador));
    else window.localStorage.removeItem(clave);
  } catch { /* sin almacenamiento: se sigue sin borrador */ }
};
const borrarBorrador = (clave) => { try { window.localStorage.removeItem(clave); } catch { /* nada */ } };

export default function ReunionSemanal({ data, mutate, onCerrar, sesion = null, flotante = false, restoreFocusRef = null }) {
  const toast = useToast();
  const completando = Boolean(sesion);
  const autores = useMemo(() => responsablesActivos(data), [data]);
  const medicionRef = useRef(iniciarMedicionOperativa('bitacora.reunion'));
  const clave = claveBorrador(sesion);
  // Solo lo de proyectos que siguen vigentes: un borrador de un proyecto que ya
  // cerró o se borró no se muestra (el aviso diría «recuperado» sin nada a la vista).
  const [recuperado, setRecuperado] = useState(() => {
    const borrador = leerBorrador(clave);
    if (!borrador) return null;
    const vigentes = new Set(proyectosOperativos(data.proyectos).map((proyecto) => proyecto.id));
    const textos = Object.fromEntries(Object.entries(borrador.textos ?? {}).filter(([id, texto]) => vigentes.has(id) && String(texto).trim()));
    if (!Object.keys(textos).length) return null;
    return { ...borrador, textos, incluidos: (borrador.incluidos ?? []).filter((id) => vigentes.has(id)) };
  });
  const [fecha, setFecha] = useState(sesion?.fecha ?? recuperado?.fecha ?? hoyISO());
  // U36: quién está en la reunión según la estructura del equipo.
  const equipo = useMemo(() => equipoDeLaReunion(data), [data]);
  const autorFijo = autorDeRegistro(data);
  const [autorElegido, setAutorId] = useState(sesion?.autorId ?? null);
  const autorId = autores.some((persona) => persona.id === autorElegido)
    ? autorElegido
    : autorFijo ?? autores.find((persona) => persona.rol === 'analista')?.id ?? autores[0]?.id ?? null;
  const faltaAutor = !autorId && autores.length > 0;
  const [previaAbierta, setPreviaAbierta] = useState(null);

  // Al completar, los proyectos ya cubiertos salen de la lista: el diálogo solo
  // ofrece lo que de verdad falta.
  const recorrido = useMemo(() => {
    const { aprobados, sinAprobar, otros } = proyectosDelRecorrido(data, { equipo });
    const faltan = (proyecto) => !completando || !sesion.proyectoIds.includes(proyecto.id);
    return { aprobados: aprobados.filter(faltan), sinAprobar: sinAprobar.filter(faltan), otros: otros.filter(faltan) };
  }, [data, completando, sesion, equipo]);
  const proyectosVivos = useMemo(
    () => [...recorrido.aprobados, ...recorrido.sinAprobar, ...recorrido.otros],
    [recorrido],
  );
  const [sinAprobarAbierto, setSinAprobarAbierto] = useState(false);
  const [otrosAbierto, setOtrosAbierto] = useState(false);
  // Lo que acompaña a cada nota: fechas clave abiertas y alertas del proyecto
  // como temas. Se calcula una vez por apertura del diálogo.
  const hoy = useMemo(() => hoyISO(), []);
  const temas = useMemo(() => temasSugeridosPorProyecto(data, hoy), [data, hoy]);

  // Lo acordado la vez anterior sobre cada proyecto: el insumo que convierte la
  // reunión en seguimiento y no en una hoja en blanco cada semana.
  const previas = useMemo(
    () => notasPreviasPorProyecto(data, { excluyendo: sesion?.id ?? null }),
    [data, sesion],
  );
  // El texto se conserva aunque el proyecto se saque de la reunión: quitarlo por
  // error no debe borrar lo ya escrito.
  const [textos, setTextos] = useState(() => recuperado?.textos ?? {});
  const [incluidos, setIncluidos] = useState(() => new Set(recuperado?.incluidos ?? []));
  useEffect(() => {
    guardarBorrador(clave, { fecha, textos, incluidos: [...incluidos], guardado: new Date().toISOString() });
  }, [clave, fecha, textos, incluidos]);
  // Descartar deja «Deshacer»: perder lo escrito por un clic es justo lo que
  // el borrador quiere evitar.
  const descartarBorrador = () => {
    const copia = { fecha, textos, incluidos: [...incluidos] };
    borrarBorrador(clave);
    setTextos({});
    setIncluidos(new Set());
    setRecuperado(null);
    let cerrar = null;
    cerrar = toast({
      body: 'Se descartó el borrador.',
      uniqueID: 'reunion-borrador',
      autoHideDuration: DURACION_AVISO,
      endContent: (
        <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
          setFecha(copia.fecha);
          setTextos(copia.textos);
          setIncluidos(new Set(copia.incluidos));
          cerrar?.();
        }} />
      ),
    });
  };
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
    // La nota empieza en blanco para escribir en vivo, sin plantilla que
    // recorrer; reincorporar un proyecto recupera lo que ya se había escrito.
    setTextos((previos) => (
      previos[proyectoId] === undefined
        ? { ...previos, [proyectoId]: '' }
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
  const aprobadosConNota = notas.filter((nota) => recorrido.aprobados.some((proyecto) => proyecto.id === nota.proyectoId)).length;
  const sinAprobarMarcados = recorrido.sinAprobar.filter((proyecto) => incluidos.has(proyecto.id)).length;
  // Sin aprobados, el grupo es lo único que hay y se muestra abierto. Plegarlo
  // no quita lo marcado: su nota se registra igual y el resumen lo dice.
  const grupoAbierto = sinAprobarAbierto || recorrido.aprobados.length === 0;

  const anadirTema = (proyectoId, tema) => {
    setTextos((previos) => {
      const actual = previos[proyectoId] ?? '';
      const siguiente = anadirTemaANota(actual, tema);
      if (siguiente.length > LIMITE_TEXTO) {
        toast({ body: 'La nota ya está en su límite; acorta el texto para añadir el tema.', uniqueID: 'reunion-tema-limite' });
        return previos;
      }
      return { ...previos, [proyectoId]: siguiente };
    });
  };

  // Paso final: lo acordado como propuestas para el plan.
  const acordado = useRevisarAcordado(data, notas, hoy, fecha);
  const { propuestas, aCrear, enRevision } = acordado;

  const registrar = () => {
    const registro = mut.addEntradasReunion({
      fecha, autorId, notas: acordado.marcar(notas), reunionId: sesion?.id ?? null,
      // Solo de los proyectos que se registran; el mutador además comprueba
      // que cada pendiente siga escrito en la nota nueva.
      arrastres: notas.flatMap((nota) => arrastres[nota.proyectoId] ?? []),
    });
    const cambio = acordado.cambioConPlan(registro);
    mutate(cambio.aplicar);
    borrarBorrador(clave);
    registrarMedicionOperativa(window.localStorage, medicionRef.current);
    const cuantos = `${notas.length} ${notas.length === 1 ? 'proyecto' : 'proyectos'}`;
    let cerrarAviso = null;
    cerrarAviso = toast({
      body: `${completando ? 'Reunión de estatus completada' : 'Reunión de estatus registrada'}: notas en ${cuantos}${acordado.alPlan}`,
      uniqueID: 'reunion-semanal',
      // Deshacer una reunión entera merece más tiempo que un aviso común.
      autoHideDuration: DURACION_AVISO,
      endContent: (
        <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
          mutate(cambio.deshacer);
          cerrarAviso?.();
          toast({ body: 'Se deshizo el registro de la reunión.', uniqueID: 'reunion-semanal' });
        }} />
      ),
    });
    onCerrar();
  };

  // Una banda por proyecto del recorrido: marca, contexto de la vez anterior,
  // nota y, al lado, lo que conviene conversar.
  const renderProyecto = (proyecto) => {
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
        style={proyecto.color ? { '--proyecto-color': colorPintado(proyecto.color) } : undefined}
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
                    const base = previos[proyecto.id] ?? '';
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
            <div className="reunion-proyecto-editor">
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
              captura
              // Escribir «@» durante la reunión ofrece al equipo
              // activo y las fechas cercanas: es donde más se usa.
              personas={autores}
              entregables={proyecto.entregables ?? []}
              actividades={actividadesDeProyecto(data, proyecto.id)}
              etiqueta={`Nota de la reunión para ${proyecto.nombre}`}
              placeholder="Lo que se conversó de este proyecto. Escribe libre; las teclas de la derecha ayudan."
            />
            {vacio && (
              <p className="reunion-proyecto-aviso" role="note">
                Sin texto este proyecto no se registrará.
              </p>
            )}
            </div>
            <ContextoDelProyecto
              proyecto={proyecto}
              fechas={fechasClaveDelRecorrido(data, proyecto, hoy)}
              temas={temas.get(proyecto.id) ?? []}
              texto={texto}
              onAnadir={(tema) => anadirTema(proyecto.id, tema)}
            />
          </div>
        )}
      </li>
    );
  };

  const contenido = (
    <>
        <div className="astryx-dialog-cuerpo reunion-form">
          {equipo && !enRevision && (
            <p className="reunion-participantes">
              <IconParticipantes aria-hidden="true" />
              <span>
                {equipo.preside ? <>Preside <strong>{equipo.preside.nombre}</strong> · </> : null}
                Participan {equipo.integrantes.map((persona) => persona.nombre).join(', ')}
                <small> · según la estructura del equipo; se recorren sus proyectos</small>
              </span>
            </p>
          )}
          {recuperado && !enRevision && !flotante && (
            <p className="reunion-borrador" role="status">
              <IconHistorial aria-hidden="true" />
              <span>Se recuperó lo que estabas escribiendo ({new Date(recuperado.guardado).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}).</span>
              <Button label="Descartar borrador" variant="ghost" size="sm" onClick={descartarBorrador} />
            </p>
          )}
          {enRevision ? (
            <RevisarAcordado
              data={data}
              propuestas={propuestas}
              marcadas={acordado.marcadas}
              onAlternar={acordado.alternar}
              onAjustar={acordado.ajustar}
              lineas={acordado.lineas}
              onDestino={acordado.cambiarDestino}
              onEfecto={acordado.alternarEfecto}
              todasMarcadas={acordado.todasMarcadas}
              onAlternarTodas={acordado.alternarTodas}
            />
          ) : (<>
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
              {!autorFijo && (
                <div style={{ flex: 1, minWidth: 'var(--field-min-compact)' }}>
                  <Selector
                    label="Quién registra"
                    placeholder="Elige quién registra"
                    options={autores.map((persona) => opcionPersona(persona))}
                    renderOption={renderOpcionTarjeta}
                    startIcon={marcaElegida(autores.map((persona) => opcionPersona(persona)), autorId)}
                    value={autorId ?? undefined}
                    onChange={setAutorId}
                  />
                  <BotonSoyYo autorId={autorId} mutate={mutate} />
                </div>
              )}
            </div>
          )}

          {proyectosVivos.length === 0 ? (
            <EmptyState
              Icon={IconBitacora}
              title={completando ? 'La reunión ya incluye todos los proyectos en curso' : 'No hay proyectos en curso'}
              description={completando
                ? 'Todos los proyectos en curso recibieron nota en esta reunión.'
                : 'La reunión de estatus recorre los proyectos en curso; reactiva o crea uno primero.'}
            />
          ) : (
            <section className="reunion-proyectos" aria-label="Proyectos de la reunión de estatus">
              <header className="reunion-proyectos-head">
                <div>
                  <span className="micro-label">{completando ? 'Proyectos aprobados sin nota' : 'Proyectos aprobados'}</span>
                  <p>
                    Marca cada proyecto que se conversó y escribe lo acordado. Los que quedan
                    sin marcar no generan entrada.
                  </p>
                </div>
                <span
                  className="tnum reunion-proyectos-n"
                  title="Proyectos aprobados con nota en esta reunión"
                >
                  {aprobadosConNota} de {recorrido.aprobados.length}
                </span>
              </header>
              <ul className="reunion-lista">
                {recorrido.aprobados.map(renderProyecto)}
                {recorrido.sinAprobar.length > 0 && (
                  <li className="reunion-grupo">
                    {/* Los no aprobados no se recorren, pero a veces se
                        conversan: quedan a un clic y no se pierden. */}
                    <button
                      type="button"
                      className="reunion-grupo-toggle"
                      aria-expanded={grupoAbierto}
                      onClick={() => setSinAprobarAbierto(!grupoAbierto)}
                    >
                      <IconDesplegar aria-hidden="true" />
                      <span>Sin aprobar ({recorrido.sinAprobar.length})</span>
                      <small>
                        {sinAprobarMarcados > 0
                          ? `${sinAprobarMarcados} ${sinAprobarMarcados === 1 ? 'marcado; se registra' : 'marcados; se registran'}`
                          : 'Márcalos solo si se conversaron'}
                      </small>
                    </button>
                    {grupoAbierto && (
                      <ul className="reunion-lista-anidada">
                        {recorrido.sinAprobar.map(renderProyecto)}
                      </ul>
                    )}
                  </li>
                )}
                {recorrido.otros.length > 0 && (
                  <li className="reunion-grupo">
                    {/* U36: proyectos donde el equipo no participa; no son de
                        esta reunión, pero quedan a un clic. */}
                    <button
                      type="button"
                      className="reunion-grupo-toggle"
                      aria-expanded={otrosAbierto}
                      onClick={() => setOtrosAbierto(!otrosAbierto)}
                    >
                      <IconDesplegar aria-hidden="true" />
                      <span>De otros equipos ({recorrido.otros.length})</span>
                      <small>No son de esta reunión; márcalos solo si se conversaron</small>
                    </button>
                    {otrosAbierto && (
                      <ul className="reunion-lista-anidada">
                        {recorrido.otros.map(renderProyecto)}
                      </ul>
                    )}
                  </li>
                )}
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
                    <span className="reunion-suelto-texto">{suelto.etiqueta || 'Compromiso sin texto'}</span>{' '}
                    <small>{nombreProyecto(suelto.proyectoId)}</small>
                    {/* Lo que falta, en fichas; el espacio real separa las piezas
                        también para el lector de pantalla. */}
                    {suelto.faltas.map((falta) => (
                      <Fragment key={falta}>{' '}<small className="reunion-suelto-falta">{falta}</small></Fragment>
                    ))}
                  </li>
                ))}
              </ul>
            </section>
          )}

          </>)}

          <div className="dialog-actions reunion-actions">
            <span className="reunion-resumen" id="reunion-resumen">
              <IconParticipantes aria-hidden="true" />
              {notas.length === 0
                ? 'Todavía no hay proyectos con nota: escribe al menos una para registrar'
                : faltaAutor
                  ? 'Falta elegir quién registra la reunión'
                : notas.length === 1
                  ? 'Se creará 1 entrada de tipo reunión'
                  : `Se crearán ${notas.length} entradas de tipo reunión`}
            </span>
            {enRevision
              ? <Button label="Volver a la nota" variant="ghost" onClick={acordado.volverALaNota} />
              : <Button label="Cancelar" variant="ghost" onClick={onCerrar} />}
            {acordado.porRevisar > 0 && !enRevision ? (
              <Button
                label={`Revisar lo acordado (${acordado.porRevisar})`}
                variant="primary"
                isDisabled={notas.length === 0 || faltaAutor}
                {...motivoFaltante('reunion-resumen', [notas.length === 0 && 'al menos una nota', faltaAutor && 'quién registra'])}
                onClick={acordado.irARevisar}
              />
            ) : (
              <Button
                label={aCrear.length > 0
                  ? `Registrar y agregar ${aCrear.length} al plan`
                  : completando
                    ? (notas.length > 1 ? `Agregar ${notas.length} proyectos` : 'Agregar a la reunión')
                    : (notas.length > 1 ? `Registrar ${notas.length} entradas` : 'Registrar reunión')}
                variant="primary"
                isDisabled={notas.length === 0 || faltaAutor}
                {...motivoFaltante('reunion-resumen', [notas.length === 0 && 'al menos una nota', faltaAutor && 'quién registra'])}
                onClick={registrar}
              />
            )}
          </div>
        </div>
    </>
  );
  // En un panel aparte sobre la app: solo el contenido, el panel pone el marco.
  if (flotante) return contenido;
  const anotador = { tipo: 'semanal', titulo: completando ? 'Completar la reunión de estatus' : 'Reunión de estatus', props: { sesion } };
  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onCerrar()}
      purpose="form"
      width="var(--dialog-width-import)"
      maxHeight="calc(100vh - var(--space-8))"
    >
      <AppDialogHeader
        title={completando ? 'Completar la reunión de estatus' : 'Registrar reunión de estatus'}
        subtitle={completando
          ? `Suma los proyectos que quedaron sin nota el ${fmtLargo(sesion.fecha)}`
          : 'Recorre los proyectos aprobados; cada uno que se conversó recibe una nota en su bitácora'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
        acciones={<BotonFlotar anotador={anotador} onAntes={onCerrar} />}
      />
      {contenido}
    </Dialog>
  );
}


// Lo que acompaña a la nota de cada proyecto: sus fechas clave (solo lectura)
// y sus alertas como temas sugeridos. Añadir un tema escribe en la nota en
// edición; no se guarda hasta registrar la reunión.
const PRIORIDAD_LABEL = { critica: 'Crítica', alta: 'Alta', media: 'Media', baja: 'Baja' };

function ContextoDelProyecto({ proyecto, fechas, temas, texto, onAnadir }) {
  return (
    <aside className="reunion-contexto-lateral" aria-label={`Contexto de ${proyecto.nombre}`}>
      <section>
        <span className="micro-label">Fechas clave</span>
        {fechas.length === 0 ? (
          <p className="reunion-contexto-vacio">Sin fechas abiertas.</p>
        ) : (
          <ul className="reunion-fechas">
            {fechas.map((item) => (
              <li key={`${item.tipo}:${item.id}`} data-estado={item.estado}>
                <span className="reunion-fecha-titulo" title={item.titulo}>{item.titulo}</span>
                <span className="tnum reunion-fecha-plazo">
                  <span>{fmtCorto(item.fecha)}</span>{' '}<span className="reunion-fecha-cuando">{item.plazo}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <span className="micro-label">Temas sugeridos</span>
        {temas.length === 0 ? (
          <p className="reunion-contexto-vacio">Sin alertas en este proyecto.</p>
        ) : (
          <ul className="reunion-temas">
            {temas.map((tema) => {
              const anadido = temaEnNota(texto, tema);
              return (
                <li key={tema.id} data-prioridad={tema.prioridad} data-anadido={anadido ? '' : undefined}>
                  <span className="reunion-tema-texto">
                    <i aria-hidden="true" title={`Prioridad ${PRIORIDAD_LABEL[tema.prioridad]?.toLocaleLowerCase('es') ?? ''}`} />
                    <span>
                      {tema.texto}
                      {tema.ejemplos?.length > 0 && <small className="reunion-tema-ejemplos">{resumenDeEjemplos(tema.ejemplos)}</small>}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="reunion-tema-btn"
                    disabled={anadido}
                    aria-label={anadido
                      ? `Añadido a la nota: ${tema.texto}`
                      : `Añadir a la nota ${tema.linea === 'pendiente' ? 'como pendiente' : 'en el estado'}: ${tema.texto}`}
                    title={anadido ? 'Ya está en la nota' : tema.linea === 'pendiente' ? 'Añadir a la nota como pendiente con casilla' : 'Añadir a la línea «Estado» de la nota'}
                    onClick={() => onAnadir(tema)}
                  >
                    {anadido ? <IconHecha aria-hidden="true" /> : <IconAgregar aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </aside>
  );
}
