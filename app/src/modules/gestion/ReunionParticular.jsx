// Reunión particular: una reunión sobre un tema concreto que se escribe
// mientras sucede, con las mismas teclas de la reunión de estatus (/ @ $ #) y
// una nota por proyecto relacionado (F5b de docs/loops/loop-flujos.md).
//
// Si además hay una transcripción, se pega aparte: ArtTracker la lee con
// reglas locales (lib/transcripcion.js) y ofrece los datos clave línea por
// línea; cada línea añadida se suma a la nota de su proyecto. Nada se guarda
// hasta «Registrar reunión particular»: entonces cada proyecto con nota recibe
// una entrada tipo reunión en su bitácora, todas con el mismo `reunionId`, el
// título y la transcripción (si la hubo) como fuente.
//
// Con `agendada` (un evento de Reuniones › Agendar reunión), el proyecto de la
// reunión tiene un campo por punto de agenda —como la reunión de estatus tiene
// uno por estudio— y otro para lo que salga fuera de la agenda. Al registrar se
// arma una sola nota con un apartado por punto comentado; el evento queda
// realizado y apunta a la reunión registrada.
import { Fragment, memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import './gestion-area.css';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { marcaElegida, opcionPersona, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { hoyISO, ROL_LABEL, uid } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import EditorRico from '../../components/EditorRico.jsx';
import { estiloAsignable, Progress } from '../../components/ui.jsx';
import { responsablesActivos } from '../../lib/team-management.js';
import { autorDeRegistro } from '../../lib/enfoque.js';
import BotonSoyYo from '../../components/BotonSoyYo.jsx';
import { actividadesDeProyecto } from '../../lib/reuniones.js';
import { notaDeAgenda, proyectosDeAgendada, puntosSinComentar, TITULO_OTROS_TEMAS } from '../../lib/reuniones-agendadas.js';
import {
  ETIQUETA_TIPO, lineasCandidatas, proyectosParaReunionParticular, tipoDeLinea,
} from '../../lib/transcripcion.js';
import { IconBuscar, IconEditar, IconHecha, IconParticipantes } from '../../lib/icons.js';
import { lineasParaSeguir, notasConMarcas } from '../../lib/marcas-de-nota.js';
import { accionesDeNota } from '../../lib/bitacora-format.js';
import { cambioDeshacible } from '../../lib/deshacer.js';
import { extrasEnTexto, registrarExtras } from '../../lib/registro-reporte.js';
import { DURACION_AVISO } from '../../lib/avisos.js';

const LIMITE_NOTA = 3000;
const LIMITE_FUENTE = 60_000;

const claveDeBusqueda = (texto, fecha, proyectoIds) => JSON.stringify([texto.trim(), fecha, [...proyectoIds].sort()]);

// La nota guardada lleva el título de la reunión como encabezado, igual que
// las que se armaban desde la transcripción.
const notaConTitulo = (titulo, cuerpo) => {
  const encabezado = String(titulo ?? '').replace(/\s+/g, ' ').trim();
  const texto = String(cuerpo ?? '').trim();
  return encabezado ? `### ${encabezado}\n\n${texto}` : texto;
};
// Una línea de la transcripción añadida o quitada de la nota del proyecto.
const sumarLinea = (cuerpo, linea) => {
  const base = String(cuerpo ?? '').replace(/\s+$/, '');
  return base ? `${base}\n\n${linea}` : linea;
};
// Por renglón: al escribir debajo de una casilla, el editor las junta en una lista.
const tieneLinea = (cuerpo, linea) => String(cuerpo ?? '').split('\n').some((renglon) => renglon.trim() === linea.trim());
const quitarLinea = (cuerpo, linea) => String(cuerpo ?? '')
  .split('\n').filter((renglon) => renglon.trim() !== linea.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();

import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { BotonFlotar } from '../../components/AnotadorFlotante.jsx';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';

const CLAVE_BORRADOR = 'arttracker:borrador-reunion-particular';
const CAMPOS_BORRADOR = ['titulo', 'textos', 'texto', 'porPunto'];

export default function ReunionParticular({ data, mutate, onCerrar, agendada = null, flotante = false, alRevisar = null, alRegistrar = null, restoreFocusRef = null }) {
  const toast = useToast();
  const autores = useMemo(() => responsablesActivos(data), [data]);
  const proyectos = useMemo(() => proyectosParaReunionParticular(data), [data]);
  // Borrador (29 sep): lo escrito se guarda mientras se redacta y vuelve al
  // reabrir el diálogo; se borra al registrar o al descartarlo.
  // Cada reunión agendada guarda su propio borrador.
  const claveBorrador = agendada ? `${CLAVE_BORRADOR}:${agendada.id}` : CLAVE_BORRADOR;
  const agenda = agendada?.reunionParticular?.agenda ?? [];
  const [recuperado, setRecuperado] = useState(() => {
    const borrador = leerBorrador(claveBorrador, { campos: CAMPOS_BORRADOR });
    if (!borrador) return null;
    // El título que ya traía la reunión agendada no es algo escrito.
    const escrito = (valor) => String(valor ?? '').trim().length > 0;
    const tituloPropio = escrito(borrador.titulo) && borrador.titulo !== agendada?.titulo;
    const hayAlgo = escrito(borrador.texto) || tituloPropio || (borrador.proyectoIds ?? []).length > 0
      || Object.values(borrador.textos ?? {}).some(escrito) || Object.values(borrador.porPunto ?? {}).some(escrito);
    if (!hayAlgo) return null;
    // Sin los proyectos que ya no se pueden elegir.
    const vigentes = new Set(proyectosParaReunionParticular(data).map((proyecto) => proyecto.id));
    return {
      ...borrador,
      proyectoIds: (borrador.proyectoIds ?? []).filter((id) => vigentes.has(id)),
      textos: Object.fromEntries(Object.entries(borrador.textos ?? {}).filter(([id]) => vigentes.has(id))),
    };
  });
  const [fecha, setFecha] = useState(() => recuperado?.fecha ?? agendada?.fecha ?? hoyISO());
  const [titulo, setTitulo] = useState(recuperado?.titulo ?? agendada?.titulo ?? '');
  const autorFijo = autorDeRegistro(data);
  // Quién registra se deriva en cada render: en la web los datos llegan después
  // del primer dibujo y el valor inicial quedaba vacío («Select…», 12 dic).
  const [autorElegido, setAutorId] = useState(null);
  const autorId = autores.some((persona) => persona.id === autorElegido)
    ? autorElegido
    : autorFijo ?? autores.find((persona) => persona.rol === 'analista')?.id ?? autores[0]?.id ?? null;
  const inicioAgendado = { proyectoIds: agendada ? proyectosDeAgendada(agendada).filter((id) => proyectos.some((proyecto) => proyecto.id === id)) : [], textos: {} };
  const [proyectoIds, setProyectoIds] = useState(() => recuperado?.proyectoIds ?? inicioAgendado.proyectoIds);
  // Lo escrito en vivo, por proyecto.
  const [textos, setTextos] = useState(() => recuperado?.textos ?? inicioAgendado.textos);
  // Lo escrito en cada punto de agenda (solo con una reunión agendada).
  const [porPunto, setPorPunto] = useState(() => recuperado?.porPunto ?? {});
  const proyectoAgenda = agenda.length > 0 ? agendada?.proyectoId : null;
  // La transcripción pegada, si la hay: fuente de datos clave, no la nota.
  const [texto, setTexto] = useState(recuperado?.texto ?? '');
  useEffect(() => {
    guardarBorrador(claveBorrador, { titulo, fecha, proyectoIds, textos, texto, porPunto }, { campos: CAMPOS_BORRADOR });
  }, [claveBorrador, titulo, fecha, proyectoIds, textos, texto, porPunto]);
  // Descartar se puede deshacer: perder lo escrito por un clic es justo lo que
  // el borrador quiere evitar.
  const descartarBorrador = () => {
    const copia = { titulo, fecha, proyectoIds, textos, texto, porPunto, candidatas, buscadoCon };
    borrarBorrador(claveBorrador);
    // Descartar una reunión agendada vuelve a su agenda, no a una hoja en blanco.
    setTitulo(agendada?.titulo ?? ''); setFecha(agendada?.fecha ?? hoyISO()); setProyectoIds(inicioAgendado.proyectoIds); setTextos(inicioAgendado.textos);
    setTexto(''); setPorPunto({}); setRecuperado(null);
    let cerrar = null;
    cerrar = toast({
      body: 'Se descartó el borrador.', uniqueID: 'particular-borrador', autoHideDuration: DURACION_AVISO,
      endContent: <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
        setTitulo(copia.titulo); setFecha(copia.fecha); setProyectoIds(copia.proyectoIds); setTextos(copia.textos); setTexto(copia.texto); setPorPunto(copia.porPunto);
        setCandidatas(copia.candidatas); setBuscadoCon(copia.buscadoCon); cerrar?.();
      }} />,
    });
  };
  // `null` = todavía no se buscó. Cada candidata lleva su estado de revisión
  // ('propuesta' | 'aceptada' | 'descartada') y su línea, que se puede corregir.
  const [candidatas, setCandidatas] = useState(null);
  const [buscadoCon, setBuscadoCon] = useState(null);
  const [editando, setEditando] = useState(null);

  const nombreProyecto = useCallback((id) => proyectos.find((proyecto) => proyecto.id === id), [proyectos]);
  const alternarProyecto = (id) => {
    setProyectoIds((actual) => (
      actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id]
    ));
  };

  const puedeBuscar = texto.trim().length > 0 && proyectoIds.length > 0;
  const desactualizada = candidatas !== null && buscadoCon !== claveDeBusqueda(texto, fecha, proyectoIds);

  const buscar = () => {
    if (!puedeBuscar) return;
    const halladas = lineasCandidatas(texto, data, { proyectoIds, fechaReunion: fecha })
      // Lo que ya está en la nota no se vuelve a proponer: quedaría dos veces.
      .map((candidata) => ({ ...candidata, estado: tieneLinea(textos[candidata.proyectoId], candidata.linea) ? 'aceptada' : 'propuesta' }));
    setCandidatas(halladas);
    setBuscadoCon(claveDeBusqueda(texto, fecha, proyectoIds));
    setEditando(null);
  };

  // Funciones estables (U13 del loop de ingreso): escribir el título o una
  // nota no vuelve a dibujar la lista de líneas ni las otras notas.
  const cambiar = useCallback((id, patch) => setCandidatas((actual) => actual.map((item) => (item.id === id ? { ...item, ...patch } : item))), []);
  const escribir = useCallback((proyectoId, valor) => setTextos((previos) => ({ ...previos, [proyectoId]: valor })), []);
  // Añadir una línea de la transcripción la escribe en la nota de su proyecto;
  // quitarla la saca de ahí.
  const anadir = useCallback((item) => {
    cambiar(item.id, { estado: 'aceptada' });
    setTextos((previos) => ({ ...previos, [item.proyectoId]: sumarLinea(previos[item.proyectoId], item.linea) }));
  }, [cambiar]);
  const quitar = useCallback((item) => {
    cambiar(item.id, { estado: 'propuesta' });
    setTextos((previos) => ({ ...previos, [item.proyectoId]: quitarLinea(previos[item.proyectoId], item.linea) }));
  }, [cambiar]);
  // Corregida a mano, la línea ya no es una propuesta de ArtTracker: los motivos
  // (lo que faltaba, lo que se interpretó) dejan de valer.
  const cambiarLinea = useCallback((id, linea) => cambiar(id, { linea, tipo: tipoDeLinea(linea) ?? 'otra', motivos: [], editada: true }), [cambiar]);

  const altas = useMemo(() => (candidatas ?? []).filter((item) => item.estado === 'propuesta' && item.confianza === 'alta'
    && proyectoIds.includes(item.proyectoId) && item.linea.trim()), [candidatas, proyectoIds]);
  const aceptarAltas = useCallback(() => altas.forEach(anadir), [altas, anadir]);
  // Lo que cada nota necesita y no cambia al escribir: su «onChange» y las
  // actividades que ofrece «#».
  const escritores = useMemo(() => Object.fromEntries(proyectoIds.map((id) => [id, (valor) => escribir(id, valor)])), [proyectoIds, escribir]);
  const actividadesPorProyecto = useMemo(() => Object.fromEntries(proyectoIds.map((id) => [id, actividadesDeProyecto(data, id)])), [proyectoIds, data]);

  const aceptadas = (candidatas ?? []).filter((item) => item.estado === 'aceptada');
  // Una nota por proyecto marcado que tenga algo escrito. Desmarcar un
  // proyecto no borra lo escrito: vuelve al marcarlo de nuevo.
  // El proyecto de la reunión agendada junta sus puntos en una sola nota; el
  // título va en la sesión y los puntos ya ordenan la nota.
  const textoDe = (id) => (id === proyectoAgenda ? notaDeAgenda(agendada, porPunto, textos[id]) : textos[id] ?? '');
  const notas = proyectoIds
    .filter((id) => textoDe(id).trim())
    .map((id) => ({ proyectoId: id, texto: id === proyectoAgenda ? textoDe(id) : notaConTitulo(titulo, textos[id]) }));
  const excedidas = notas.filter((nota) => nota.texto.length > LIMITE_NOTA);
  const tituloValido = titulo.trim().length > 0;
  const valido = tituloValido && notas.length > 0 && excedidas.length === 0 && (Boolean(autorId) || autores.length === 0);

  // Los compromisos escritos llevan la marca que la app sigue después.
  const conMarcas = () => notasConMarcas(notas, new Map(lineasParaSeguir(notas, { acciones: accionesDeNota(data) })
    .filter((linea) => !['plan', 'nada'].includes(linea.destino)).map((linea) => [linea.id, linea.destino])), { hoy: hoyISO() });

  // `revisar`: después, cada nota se abre junto al plan para pasarle lo
  // acordado, con la misma lectura de Escribir.
  const registrar = ({ revisar = false } = {}) => {
    if (!valido) return;
    const reunionId = agendada ? `reu-${agendada.id}` : uid('reu');
    // Las líneas «Lección:» e «Insumo:» crean su lección y su insumo (U8).
    const conNotas = mut.addEntradasReunion({
      fecha, autorId, notas: revisar ? notas : conMarcas(), titulo: titulo.trim(), fuente: texto.trim().slice(0, LIMITE_FUENTE), reunionId,
    });
    const entradas = (d) => registrarExtras(notas, { fecha, autorId })(conNotas(d));
    const extrasTexto = extrasEnTexto(notas).map((parte) => `; ${parte}`).join('');
    // La reunión agendada queda realizada y sabe qué sesión la registró.
    const cambio = cambioDeshacible(agendada
      ? (d) => mut.updEvento(agendada.id, {
        estado: 'completada',
        reunionParticular: { ...agendada.reunionParticular, reunionId },
      })(entradas(d))
      : entradas, { colecciones: ['bitacora', 'macros', 'micros', 'proyectos', 'eventos', 'lecciones'] });
    mutate(cambio.aplicar);
    borrarBorrador(claveBorrador);
    let cerrarAviso = null;
    cerrarAviso = toast({
      body: `Reunión particular registrada: ${notas.length} ${notas.length === 1 ? 'nota' : 'notas'} en la bitácora${extrasTexto}`,
      uniqueID: 'reunion-particular',
      autoHideDuration: DURACION_AVISO,
      endContent: (
        <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
          mutate(cambio.deshacer);
          cerrarAviso?.();
          // Lo escrito vuelve como borrador, salvo que ya haya otro empezado.
          if (!leerBorrador(claveBorrador, { campos: CAMPOS_BORRADOR })) {
            guardarBorrador(claveBorrador, { titulo, fecha, proyectoIds, textos, texto, porPunto }, { campos: CAMPOS_BORRADOR });
          }
          toast({ body: 'Se deshizo el registro. Lo escrito está al volver a abrir la reunión.', uniqueID: 'reunion-particular' });
        }} />
      ),
    });
    (alRegistrar ?? onCerrar)();
    if (revisar) alRevisar(reunionId);
  };

  const faltaParaRegistrar = !tituloValido
    ? 'Escribe el título de la reunión'
    : proyectoIds.length === 0
      ? 'Marca el proyecto del que se habla'
      : notas.length === 0
        ? (proyectoAgenda ? 'Anota lo que se dijo en al menos un punto' : 'Escribe la nota de al menos un proyecto')
        : excedidas.length
          ? 'Una nota supera el largo permitido. Acórtala para continuar'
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

  const cuerpo = (
      <div className="astryx-dialog-cuerpo particular-form">
        {!flotante && <AvisoBorrador borrador={recuperado} onDescartar={descartarBorrador} />}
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
          {!autorFijo && <div className="particular-autor">
            <Selector
              label="Autor del registro"
            size="sm"
              placeholder="Elige a una persona"
              options={autores.map((persona) => opcionPersona(persona, ROL_LABEL[persona.rol] ?? 'Equipo'))}
              renderOption={renderOpcionTarjeta}
              startIcon={marcaElegida(autores.map((persona) => opcionPersona(persona)), autorId)}
              value={autorId ?? undefined}
              onChange={setAutorId}
            />
            <BotonSoyYo autorId={autorId} mutate={mutate} />
          </div>}
        </div>

        <fieldset className="estatus-participantes particular-proyectos">
          <legend>
            Proyectos relacionados <span className="tnum">({proyectoIds.length} de {proyectos.length})</span>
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

        {proyectoIds.length === 0 ? (
          <p className="particular-vacio">Marca el proyecto del que se habla para escribir su nota.</p>
        ) : (
          <section className="particular-vista" aria-label="Notas de la reunión">
            {proyectoIds.map((id) => {
              const proyecto = nombreProyecto(id);
              const nota = notas.find((item) => item.proyectoId === id);
              const largo = nota?.texto.length ?? 0;
              return (
                <article key={id} className="particular-nota">
                  <header>
                    <strong>{proyecto?.nombre ?? 'Proyecto'}</strong>
                    {proyecto?.codigo && (
                      <span className="chip" style={proyecto.color ? estiloAsignable(proyecto.color) : undefined}>{proyecto.codigo}</span>
                    )}
                    {/* El contador solo aparece cerca del límite. */}
                    {largo >= LIMITE_NOTA * 0.9 && (
                      <small className="tnum" data-excede={largo > LIMITE_NOTA ? '' : undefined}>
                        {largo} / {LIMITE_NOTA}
                      </small>
                    )}
                  </header>
                  {id === proyectoAgenda ? (
                    <PuntosDeAgenda
                      agenda={agenda}
                      porPunto={porPunto}
                      otros={textos[id] ?? ''}
                      onPunto={(puntoId, valor) => setPorPunto((previos) => ({ ...previos, [puntoId]: valor }))}
                      onOtros={(valor) => escribir(id, valor)}
                      editorProps={{
                        personas: autores,
                        entregables: proyecto?.entregables ?? [],
                        actividades: actividadesDeProyecto(data, id),
                      }}
                    />
                  ) : (
                  <EditorDeNota
                    value={textos[id] ?? ''}
                    onChange={escritores[id]}
                    limite={LIMITE_NOTA}
                    compacto
                    captura
                    personas={autores}
                    entregables={proyecto?.entregables ?? SIN_ENTREGABLES}
                    actividades={actividadesPorProyecto[id]}
                    etiqueta={`Nota de la reunión para ${proyecto?.nombre ?? 'el proyecto'}`}
                    placeholder="Escribe libre o usa / sección, @ persona, $ fecha, # plan"
                  />
                  )}
                </article>
              );
            })}
          </section>
        )}

        <details className="particular-transcripcion" open={texto ? true : undefined}>
          <summary>¿Tienes una transcripción? Pégala y elige qué sumar a la nota</summary>
        <div className="field particular-fuente">
          <label htmlFor="particular-texto">Transcripción</label>
          <textarea
            id="particular-texto"
            className="textarea"
            rows={candidatas === null ? 9 : 4}
            value={texto}
            maxLength={LIMITE_FUENTE}
            placeholder={'[00:03:40] Ana: Se decidió ampliar la muestra a 1200 casos.'}
            onChange={(evento) => setTexto(evento.target.value)}
          />
          <div className="particular-fuente-pie">
            <small>
              {texto.length >= LIMITE_FUENTE
                ? 'El texto es muy largo y el final quedó fuera. Pega el resto en otra reunión.'
                : 'El texto se lee sin conexión y se guarda como fuente. Solo pasa a la nota lo que añadas.'}
            </small>
            <button type="button" className="btn-ghost" disabled={!puedeBuscar} onClick={buscar}
              title={puedeBuscar ? undefined : !texto.trim() ? 'Pega la transcripción para buscar' : 'Marca al menos un proyecto para buscar'}>
              <IconBuscar aria-hidden="true" />
              {candidatas === null ? 'Buscar datos clave' : 'Volver a buscar'}
            </button>
          </div>
          {!proyectoIds.length && texto.trim() && (
            <small className="particular-aviso">Marca al menos un proyecto para saber a dónde va cada línea.</small>
          )}
          {desactualizada && (
            <small className="particular-aviso" role="status">
              Cambiaste el texto, la fecha o los proyectos. Vuelve a buscar para actualizar la lista. Lo ya revisado se reemplaza.
            </small>
          )}
        </div>

        {candidatas !== null && (
          <ListaCandidatas
            candidatas={candidatas} proyectoIds={proyectoIds} editando={editando} altas={altas} aceptadas={aceptadas.length}
            data={data} autores={autores} nombreProyecto={nombreProyecto}
            onAceptarAltas={aceptarAltas} onCambiar={cambiar} onCambiarLinea={cambiarLinea}
            onAnadir={anadir} onQuitar={quitar} onEditando={setEditando}
          />
        )}

        </details>

        <div className="dialog-actions reunion-actions">
          <span className="reunion-resumen" id="particular-resumen">
            <IconParticipantes aria-hidden="true" />
            {faltaParaRegistrar}
          </span>
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          {[
            { label: 'Registrar', variant: alRevisar ? 'secondary' : 'primary', onClick: () => registrar() },
            ...(alRevisar ? [{ label: 'Registrar y revisar lo acordado', variant: 'primary', onClick: () => registrar({ revisar: true }) }] : []),
          ].map((boton) => (
            <Button key={boton.label} {...boton} isDisabled={!valido} {...(!valido ? { 'aria-describedby': 'particular-resumen', title: String(faltaParaRegistrar ?? '') } : {})} />
          ))}
        </div>
      </div>
  );
  // En un panel aparte sobre la app: solo el cuerpo, el panel pone el marco.
  if (flotante) return cuerpo;
  // El anotador puede pasar a un panel aparte para seguir usando la app.
  const anotador = { tipo: 'particular', titulo: agendada?.titulo ?? 'Reunión particular', props: { agendada } };

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onCerrar()}
      purpose="form"
      width="var(--dialog-width-import)"
      maxHeight="calc(100vh - var(--space-8))"
    >
      <AppDialogHeader
        title={agendada ? agendada.titulo : 'Registrar reunión particular'}
        subtitle={agendada
          ? 'Una nota por punto de agenda. Al final se revisan los acuerdos'
          : 'Una nota de la reunión. Al final se revisan los acuerdos'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
        acciones={<BotonFlotar anotador={anotador} onAntes={onCerrar} />}
      />
      {cuerpo}
    </Dialog>
  );
}

// Un campo por punto de agenda, numerado como en la agenda, y al final uno
// para lo que se converse fuera de ella. Cada campo acepta las mismas teclas
// que la nota (/ @ $ #).
function PuntosDeAgenda({ agenda, porPunto, otros, onPunto, onOtros, editorProps }) {
  const sinComentar = new Set(puntosSinComentar(agenda, porPunto));
  return (
    <div className="particular-puntos">
      <div className="particular-puntos-avance tnum" role="status">
        <Progress pct={Math.round(((agenda.length - sinComentar.size) / agenda.length) * 100)} />
        {agenda.length - sinComentar.size} de {agenda.length} puntos con comentarios
      </div>
      <ol>
        {agenda.map((punto, indice) => (
          <li key={punto.id} className="particular-punto" data-comentado={sinComentar.has(punto.id) ? undefined : ''}>
            <header>
              <span className="agendar-punto-n tnum" aria-hidden="true">{indice + 1}</span>
              <strong>{punto.titulo}</strong>
              {!sinComentar.has(punto.id) && <IconHecha aria-label="Con comentarios" />}
            </header>
            <EditorRico
              value={porPunto[punto.id] ?? ''}
              onChange={(valor) => onPunto(punto.id, valor)}
              limite={LIMITE_NOTA}
              compacto
              captura
              {...editorProps}
              etiqueta={`Comentarios sobre ${punto.titulo}`}
              placeholder="Comentarios del punto. @ persona, $ fecha, # plan"
            />
          </li>
        ))}
        <li className="particular-punto is-otros">
          <header>
            <span className="agendar-punto-n" aria-hidden="true">+</span>
            <strong>{TITULO_OTROS_TEMAS}</strong>
            <small>Opcional</small>
          </header>
          <EditorRico
            value={otros}
            onChange={onOtros}
            limite={LIMITE_NOTA}
            compacto
            captura
            {...editorProps}
            etiqueta="Temas fuera de la agenda"
            placeholder="Otros temas conversados"
          />
        </li>
      </ol>
    </div>
  );
}

// El editor de cada nota solo se vuelve a dibujar si cambia lo suyo.
const EditorDeNota = memo(EditorRico);
const SIN_ENTREGABLES = [];

// Las líneas leídas del texto pegado, con sus acciones. Memorizada: escribir el
// título o una nota no la vuelve a dibujar (U13 del loop de ingreso).
const ListaCandidatas = memo(function ListaCandidatas({
  candidatas, proyectoIds, editando, altas, aceptadas, data, autores, nombreProyecto,
  onAceptarAltas, onCambiar, onCambiarLinea, onAnadir, onQuitar, onEditando,
}) {
  return (
  <section className="particular-resultados" aria-label="Datos clave encontrados">
              <header className="particular-resultados-head">
                <div>
                  <span className="micro-label">Datos clave</span>
                  <p>
                    {candidatas.length === 0
                      ? 'No se encontraron decisiones, compromisos ni fechas en el texto.'
                      : `${candidatas.length} ${candidatas.length === 1 ? 'línea propuesta' : 'líneas propuestas'}`}
                    {aceptadas > 0 && (
                      <>{' '}<span className="chip">{aceptadas} {aceptadas === 1 ? 'añadida' : 'añadidas'}</span></>
                    )}
                  </p>
                </div>
                {altas.length > 0 && (
                  <button type="button" className="btn-ghost" onClick={onAceptarAltas}>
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
                      <li key={item.id} id={`particular-linea-${item.id}`} className="particular-linea" data-estado={item.estado}>
                        <div className="particular-linea-meta">
                          <span className="chip particular-tipo" data-tipo={item.tipo}>
                            {ETIQUETA_TIPO[item.tipo] ?? 'Sin tipo'}
                          </span>
                          {item.editada ? (
                            <span className="particular-corregida">Corregida</span>
                          ) : item.confianza === 'media' && (
                            <span className="particular-confianza" title="Esta línea tiene un dato por confirmar. Revisa los detalles">
                              Revisar
                            </span>
                          )}
                          <select
                            className="select particular-destino"
                            value={destinoValido ? item.proyectoId : ''}
                            aria-label="Proyecto destino"
                            aria-invalid={!destinoValido}
                            data-revisar={item.revisarProyecto && item.estado === 'propuesta' ? '' : undefined}
                            onChange={(evento) => onCambiar(item.id, { proyectoId: evento.target.value, revisarProyecto: false })}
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
                              onChange={(linea) => onCambiarLinea(item.id, linea)}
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
                            <small className="particular-motivos">
                              {item.motivos.map((motivo, indice) => (
                                <Fragment key={motivo}>{indice > 0 && ' '}<span>{motivo}</span></Fragment>
                              ))}
                            </small>
                          )}
                          {item.estado !== 'descartada' && (
                            <details className="particular-original">
                              <summary>Texto original</summary>
                              <q>{item.original}</q>
                            </details>
                          )}
                        </div>
                        <div className="particular-linea-acciones">
                          {/* Una vez en la nota, la línea se corrige ahí mismo. */}
                          {item.estado === 'propuesta' && (
                            <button
                              type="button"
                              className="particular-btn"
                              aria-pressed={enEdicion}
                              onClick={() => onEditando(enEdicion ? null : item.id)}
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
                                onClick={() => { onAnadir(item); if (enEdicion) onEditando(null); }}
                              >
                                Añadir
                              </button>
                              <button
                                type="button"
                                className="particular-btn"
                                onClick={() => { onCambiar(item.id, { estado: 'descartada' }); if (enEdicion) onEditando(null); }}
                              >
                                Descartar
                              </button>
                            </>
                          )}
                          {item.estado === 'aceptada' && (
                            <>
                              <span className="particular-estado"><IconHecha aria-hidden="true" /> Añadida</span>
                              <button type="button" className="particular-btn" onClick={() => onQuitar(item)}>
                                Quitar
                              </button>
                            </>
                          )}
                          {item.estado === 'descartada' && (
                            <>
                              <span className="particular-estado">Descartada</span>
                              <button type="button" className="particular-btn" onClick={() => onCambiar(item.id, { estado: 'propuesta' })}>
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
  );
});
