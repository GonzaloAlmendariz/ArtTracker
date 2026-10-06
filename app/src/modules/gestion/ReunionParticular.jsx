// Reunión particular: una reunión sobre un tema concreto que se escribe
// mientras sucede, con las mismas teclas de la reunión de estatus (/ @ $ #) y
// una nota por proyecto relacionado (F5b de docs/loop-flujos.md).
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
//
// Con `reporte` (loop de ingreso, U5): el reporte del día que el dueño escribe
// por proyecto. Se abre en el campo para pegar; «Leer el reporte» elige solos
// los proyectos que el texto nombra, suma todas las líneas a la nota de cada
// uno y deja lo demás igual: corregir, quitar, revisar lo acordado, registrar.
import { Fragment, memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import './gestion-area.css';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { marcaElegida, opcionPersona, opcionProyecto, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { fmtCorto, hoyISO, ROL_LABEL } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import EditorRico from '../../components/EditorRico.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { estiloAsignable, IconButton, Progress, ViewRegion } from '../../components/ui.jsx';
import { responsablesActivos } from '../../lib/team-management.js';
import { autorDeRegistro, AVISO_QUIEN_REGISTRA } from '../../lib/enfoque.js';
import { actividadesDeProyecto } from '../../lib/reuniones.js';
import { notaDeAgenda, puntosSinComentar, TITULO_OTROS_TEMAS } from '../../lib/reuniones-agendadas.js';
import {
  ETIQUETA_TIPO, lineasCandidatas, proyectosParaReunionParticular, seccionesDelReporte, tipoDeLinea,
} from '../../lib/transcripcion.js';
import { IconBuscar, IconCerrar, IconEditar, IconHecha, IconParticipantes, IconPegarReporte } from '../../lib/icons.js';
import RevisarAcordado from './RevisarAcordado.jsx';
import { useRevisarAcordado } from './useRevisarAcordado.js';
import { extrasDeNotas, registrarExtras } from '../../lib/registro-reporte.js';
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
const quitarLinea = (cuerpo, linea) => String(cuerpo ?? '')
  .split('\n\n').filter((bloque) => bloque.trim() !== linea.trim()).join('\n\n');

import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { BotonFlotar } from '../../components/AnotadorFlotante.jsx';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';

const CLAVE_BORRADOR = 'arttracker:borrador-reunion-particular';
const CAMPOS_BORRADOR = ['titulo', 'textos', 'texto', 'porPunto', 'sinProyecto'];

export default function ReunionParticular({ data, mutate, onCerrar, agendada = null, reporte = false, enPagina = false, flotante = false, restoreFocusRef = null }) {
  const toast = useToast();
  const autores = useMemo(() => responsablesActivos(data), [data]);
  const proyectos = useMemo(() => proyectosParaReunionParticular(data), [data]);
  // Borrador (29 sep): lo escrito se guarda mientras se redacta y vuelve al
  // reabrir el diálogo; se borra al registrar o al descartarlo.
  // Cada reunión agendada guarda su propio borrador.
  const claveBorrador = agendada ? `${CLAVE_BORRADOR}:${agendada.id}` : reporte ? `${CLAVE_BORRADOR}:reporte` : CLAVE_BORRADOR;
  const agenda = agendada?.reunionParticular?.agenda ?? [];
  const [recuperado, setRecuperado] = useState(() => {
    const borrador = leerBorrador(claveBorrador, { campos: CAMPOS_BORRADOR });
    if (!borrador) return null;
    // Solo el título que la app pone sola («Reporte del 2 oct») no es algo
    // escrito: sin eso, el aviso «Se recuperó…» salía con la página vacía (U25g).
    const escrito = (valor) => String(valor ?? '').trim().length > 0;
    const tituloPropio = escrito(borrador.titulo) && !(reporte && /^Reporte del \d/.test(borrador.titulo)) && borrador.titulo !== agendada?.titulo;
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
  const [titulo, setTitulo] = useState(recuperado?.titulo ?? agendada?.titulo ?? (reporte ? `Reporte del ${fmtCorto(fecha)}` : ''));
  const autorFijo = autorDeRegistro(data);
  const [autorId, setAutorId] = useState(
    () => autorFijo ?? autores.find((persona) => persona.rol === 'analista')?.id ?? autores[0]?.id,
  );
  const inicioAgendado = agendada?.proyectoId && proyectos.some((proyecto) => proyecto.id === agendada.proyectoId)
    ? { proyectoIds: [agendada.proyectoId], textos: {} }
    : { proyectoIds: [], textos: {} };
  const [proyectoIds, setProyectoIds] = useState(() => recuperado?.proyectoIds ?? inicioAgendado.proyectoIds);
  // Lo escrito en vivo, por proyecto.
  const [textos, setTextos] = useState(() => recuperado?.textos ?? inicioAgendado.textos);
  // Lo escrito en cada punto de agenda (solo con una reunión agendada).
  const [porPunto, setPorPunto] = useState(() => recuperado?.porPunto ?? {});
  // Reporte del día: lo que va bajo un título que no es un proyecto
  // («Adicionales:»), una sección por título, hasta que el dueño elija a qué
  // proyecto va (U7 del loop del reporte del día).
  const [sinProyecto, setSinProyecto] = useState(() => recuperado?.sinProyecto ?? []);
  const proyectoAgenda = agenda.length > 0 ? agendada?.proyectoId : null;
  // La transcripción pegada, si la hay: fuente de datos clave, no la nota.
  const [texto, setTexto] = useState(recuperado?.texto ?? '');
  // Reporte del día: pegar un reporte entero es una opción, no el camino.
  const [pegarAbierto, setPegarAbierto] = useState(() => Boolean(recuperado?.texto?.trim()));
  useEffect(() => {
    guardarBorrador(claveBorrador, { titulo, fecha, proyectoIds, textos, texto, porPunto, sinProyecto }, { campos: CAMPOS_BORRADOR });
  }, [claveBorrador, titulo, fecha, proyectoIds, textos, texto, porPunto, sinProyecto]);
  // Descartar se puede deshacer: perder lo escrito por un clic es justo lo que
  // el borrador quiere evitar.
  const descartarBorrador = () => {
    const copia = { titulo, proyectoIds, textos, texto, porPunto, sinProyecto, candidatas, buscadoCon };
    borrarBorrador(claveBorrador);
    // Descartar una reunión agendada vuelve a su agenda, no a una hoja en blanco.
    setTitulo(agendada?.titulo ?? (reporte ? `Reporte del ${fmtCorto(fecha)}` : '')); setProyectoIds(inicioAgendado.proyectoIds); setTextos(inicioAgendado.textos);
    setTexto(''); setPorPunto({}); setSinProyecto([]); setRecuperado(null);
    // En el reporte, descartar vuelve al paso de escribir (U32).
    if (reporte) { setCandidatas(null); setBuscadoCon(null); }
    let cerrar = null;
    cerrar = toast({
      body: 'Se descartó el borrador.', uniqueID: 'particular-borrador', autoHideDuration: DURACION_AVISO,
      endContent: <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
        setTitulo(copia.titulo); setProyectoIds(copia.proyectoIds); setTextos(copia.textos); setTexto(copia.texto); setPorPunto(copia.porPunto); setSinProyecto(copia.sinProyecto);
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
  const alternarProyecto = (id) => setProyectoIds((actual) => (
    actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id]
  ));

  const puedeBuscar = texto.trim().length > 0 && proyectoIds.length > 0;
  // En el reporte, mover o quitar secciones no deja la lectura vieja: solo el
  // texto y la fecha cuentan.
  const desactualizada = candidatas !== null && buscadoCon !== claveDeBusqueda(texto, fecha, reporte ? [] : proyectoIds);

  const buscar = () => {
    if (!puedeBuscar) return;
    const halladas = lineasCandidatas(texto, data, { proyectoIds, fechaReunion: fecha })
      .map((candidata) => ({ ...candidata, estado: 'propuesta' }));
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

  // Reporte del día pegado o dictado entero (U40): se lee contra todos los
  // proyectos en curso y cada línea se SUMA a la nota de su proyecto, como si
  // se hubiera escrito ahí; lo sin proyecto va a «Adicionales». Se puede
  // deshacer.
  const leerReporte = () => {
    if (!texto.trim()) return;
    const copia = { proyectoIds, textos, sinProyecto, candidatas, buscadoCon, texto };
    const todos = proyectos.map((proyecto) => proyecto.id);
    const halladas = lineasCandidatas(texto, data, { proyectoIds: todos, fechaReunion: fecha, reporte: true })
      .filter((candidata) => candidata.linea.trim());
    const nombrados = [...new Set(halladas.map((candidata) => candidata.proyectoId).filter((id) => id && todos.includes(id)))];
    const notasNuevas = { ...textos };
    const secciones = sinProyecto.map((seccion) => ({ ...seccion }));
    for (const candidata of halladas) {
      if (candidata.proyectoId) {
        notasNuevas[candidata.proyectoId] = sumarLinea(notasNuevas[candidata.proyectoId], candidata.linea);
        continue;
      }
      const tituloSeccion = candidata.seccionSinProyecto ?? 'Adicionales';
      const seccion = secciones.find((item) => item.titulo === tituloSeccion);
      if (seccion) seccion.texto = sumarLinea(seccion.texto, candidata.linea);
      else secciones.push({ id: `sin-${Date.now()}-${secciones.length}`, titulo: tituloSeccion, texto: candidata.linea });
    }
    setProyectoIds((actual) => [...actual, ...nombrados.filter((id) => !actual.includes(id))]);
    setTextos(notasNuevas);
    setSinProyecto(secciones);
    setCandidatas(halladas.map((candidata) => ({ ...candidata, estado: 'aceptada' })));
    setBuscadoCon(claveDeBusqueda(texto, fecha, []));
    setEditando(null);
    setTexto('');
    let cerrar = null;
    cerrar = toast({
      body: `Reporte repartido en ${nombrados.length} ${nombrados.length === 1 ? 'proyecto' : 'proyectos'}${secciones.length > sinProyecto.length ? ' y Adicionales' : ''}.`,
      uniqueID: 'reporte-repartido', autoHideDuration: DURACION_AVISO,
      endContent: <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
        setProyectoIds(copia.proyectoIds); setTextos(copia.textos); setSinProyecto(copia.sinProyecto);
        setCandidatas(copia.candidatas); setBuscadoCon(copia.buscadoCon); setTexto(copia.texto); cerrar?.();
      }} />,
    });
  };
  // Mientras se escribe, a dónde irá cada sección (U9): la misma lectura que
  // «Leer el reporte», con prioridad baja para no frenar la escritura.
  const textoDiferido = useDeferredValue(texto);
  const destinos = useMemo(() => {
    if (!reporte || !textoDiferido.trim()) return [];
    const ids = proyectos.map((proyecto) => proyecto.id);
    return seccionesDelReporte(lineasCandidatas(textoDiferido, data, { proyectoIds: ids, fechaReunion: fecha, reporte: true })
      .filter((candidata) => candidata.linea.trim()));
  }, [reporte, textoDiferido, proyectos, data, fecha]);
  // Cada sección del reporte leído puede cambiar de proyecto (U6): lo escrito
  // pasa entero al elegido y se suma a lo que ya tenía.
  const moverSeccion = useCallback((desde, hacia) => {
    if (!hacia || desde === hacia) return;
    setTextos((previos) => {
      const { [desde]: movido = '', ...resto } = previos;
      return { ...resto, [hacia]: sumarLinea(resto[hacia], movido) };
    });
    setProyectoIds((actual) => {
      const sinDesde = actual.filter((id) => id !== desde);
      return sinDesde.includes(hacia) ? sinDesde : actual.map((id) => (id === desde ? hacia : id));
    });
  }, []);
  const asignarSinProyecto = useCallback((seccionId, hacia) => {
    const seccion = sinProyecto.find((item) => item.id === seccionId);
    if (!seccion || !hacia) return;
    setTextos((previos) => ({ ...previos, [hacia]: sumarLinea(previos[hacia], seccion.texto) }));
    setProyectoIds((actual) => (actual.includes(hacia) ? actual : [...actual, hacia]));
    setSinProyecto((actual) => actual.filter((item) => item.id !== seccionId));
  }, [sinProyecto]);
  // Una sola línea a otro proyecto (U6b): sale de la nota donde estaba (o de
  // su sección sin proyecto) y se suma a la del elegido.
  const moverLinea = useCallback((item, hacia) => {
    if (!hacia || hacia === item.proyectoId) return;
    if (item.estado === 'aceptada') {
      if (item.proyectoId) setTextos((previos) => ({ ...previos, [item.proyectoId]: quitarLinea(previos[item.proyectoId], item.linea) }));
      // La sección sin proyecto que queda vacía se va.
      else setSinProyecto((actual) => actual
        .map((seccion) => (seccion.titulo === (item.seccionSinProyecto ?? 'Sin proyecto') ? { ...seccion, texto: quitarLinea(seccion.texto, item.linea) } : seccion))
        .filter((seccion) => seccion.texto.trim()));
      setTextos((previos) => ({ ...previos, [hacia]: sumarLinea(previos[hacia], item.linea) }));
      setProyectoIds((actual) => (actual.includes(hacia) ? actual : [...actual, hacia]));
    }
    cambiar(item.id, { proyectoId: hacia, revisarProyecto: false });
  }, [cambiar]);
  const escribirSinProyecto = useCallback((seccionId, valor) => setSinProyecto((actual) => actual.map((item) => (item.id === seccionId ? { ...item, texto: valor } : item))), []);
  const opcionesProyecto = useMemo(() => proyectos.map(opcionProyecto), [proyectos]);
  // Líneas que piden una mirada (otro proyecto, persona o fecha dudosa), por
  // proyecto: la sección lo señala sin tener que bajar a la lista (U27).
  const porRevisar = useMemo(() => {
    const mapa = {};
    for (const item of candidatas ?? []) {
      if (!item.proyectoId || !pideMirada(item)) continue;
      (mapa[item.proyectoId] ??= []).push(item);
    }
    return mapa;
  }, [candidatas]);
  const irALinea = (item) => {
    const fila = document.getElementById(`particular-linea-${item.id}`);
    // Primero el foco (sin mover) y después el desplazamiento: al revés, el
    // foco corta el desplazamiento suave a medio camino.
    fila?.querySelector('select, button')?.focus({ preventScroll: true });
    fila?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const pendientesSinProyecto = sinProyecto.filter((seccion) => seccion.texto.trim());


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
  const valido = tituloValido && notas.length > 0 && excedidas.length === 0 && Boolean(autorId) && pendientesSinProyecto.length === 0;

  // Paso final, como en la reunión de estatus: lo acordado como propuestas
  // para el plan, nada marcado, y el registro se puede deshacer.
  const hoy = useMemo(() => hoyISO(), []);
  // Lo acordado se recalcula con prioridad baja: escribir no espera a que se
  // relean las notas (U13 del loop de ingreso).
  const notasDiferidas = useDeferredValue(notas);
  const acordado = useRevisarAcordado(data, notasDiferidas, hoy, fecha);
  const { propuestas, aCrear, enRevision } = acordado;

  const registrar = () => {
    if (!valido) return;
    const reunionId = agendada ? `reu-${agendada.id}` : null;
    // Las líneas «Lección:» e «Insumo:» crean su lección y su insumo (U8).
    // El reporte del día no es una reunión (dueño, 2 oct): cada proyecto recibe
    // una nota tipo «Reporte del día», sin sesión de reunión.
    const conNotas = reporte
      ? (d) => acordado.marcar(notas).reduce((acc, nota) => mut.addEntrada({ proyectoId: nota.proyectoId, tipo: 'reporte', texto: nota.texto, autorId, fecha })(acc), d)
      : mut.addEntradasReunion({
        fecha, autorId, notas: acordado.marcar(notas), titulo: titulo.trim(), fuente: texto.trim().slice(0, LIMITE_FUENTE), reunionId,
      });
    const entradas = (d) => registrarExtras(notas, { fecha, autorId })(conNotas(d));
    const extras = extrasDeNotas(notas);
    const extrasTexto = [
      extras.lecciones.length === 1 ? '1 lección' : extras.lecciones.length > 1 ? `${extras.lecciones.length} lecciones` : '',
      extras.insumos.length === 1 ? '1 insumo por recibir' : extras.insumos.length > 1 ? `${extras.insumos.length} insumos por recibir` : '',
    ].filter(Boolean).map((parte) => `; ${parte}`).join('');
    // La reunión agendada queda realizada y sabe qué sesión la registró.
    const cambio = acordado.cambioConPlan(agendada
      ? (d) => mut.updEvento(agendada.id, {
        estado: 'completada',
        reunionParticular: { ...agendada.reunionParticular, reunionId },
      })(entradas(d))
      : entradas);
    mutate(cambio.aplicar);
    borrarBorrador(claveBorrador);
    let cerrarAviso = null;
    cerrarAviso = toast({
      body: `${reporte ? 'Reporte registrado' : 'Reunión particular registrada'}: ${notas.length} ${notas.length === 1 ? 'nota' : 'notas'} en la bitácora${acordado.alPlan}${extrasTexto}`,
      uniqueID: 'reunion-particular',
      autoHideDuration: DURACION_AVISO,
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
    : pendientesSinProyecto.length
      ? `Selecciona el proyecto de «${pendientesSinProyecto[0].titulo}» o borra sus líneas`
    : proyectoIds.length === 0
      ? 'Marca el proyecto del que se habla'
      : notas.length === 0
        ? (proyectoAgenda ? 'Anota lo que se dijo en al menos un punto' : 'Escribe la nota de al menos un proyecto')
        : excedidas.length
          ? 'Una nota supera el largo permitido; acórtala'
          : notas.length === 1
            ? (reporte ? 'Se creará 1 nota' : 'Se creará 1 nota tipo reunión')
            : `Se crearán ${notas.length} ${reporte ? 'notas' : 'notas tipo reunión'}, una por proyecto`;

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

  // Reporte del día (U40): igual que la reunión semanal. Cada proyecto activo
  // es una banda con su interruptor; al encenderlo se escribe su nota con el
  // mismo editor y teclas (/ @ $ #, el plan del proyecto). «Adicionales» va al
  // final y pegar un reporte entero es una opción que lo reparte en las notas.
  const adicionalesActivo = sinProyecto.length > 0;

  const alternarAdicionales = () => setSinProyecto((actual) => (actual.length
    ? actual.filter((seccion) => seccion.texto.trim())
    : [{ id: `sin-${Date.now()}`, titulo: 'Adicionales', texto: '' }]));
  const cuerpoReporte = (
    <>
      <div className="particular-meta">
        <div className="field">
          <label htmlFor="particular-titulo">Título del reporte</label>
          <input id="particular-titulo" className="input" value={titulo} maxLength={160}
            placeholder="Por ejemplo: Reporte inicio de semana" onChange={(evento) => setTitulo(evento.target.value)} />
        </div>
        <AppDateField label="Fecha" value={fecha} onChange={(valor) => {
          const nueva = valor || hoyISO();
          if (titulo === `Reporte del ${fmtCorto(fecha)}`) setTitulo(`Reporte del ${fmtCorto(nueva)}`);
          setFecha(nueva);
        }} />
        {!autorFijo && <div className="particular-autor">
          <Selector
            label="Quién registra"
            description={AVISO_QUIEN_REGISTRA}
            options={autores.map((persona) => opcionPersona(persona, ROL_LABEL[persona.rol] ?? 'Equipo'))}
            renderOption={renderOpcionTarjeta}
            startIcon={marcaElegida(autores.map((persona) => opcionPersona(persona)), autorId)}
            value={autorId}
            onChange={setAutorId}
          />
        </div>}
      </div>

      <section className="reunion-proyectos" aria-label="Proyectos del reporte">
        <header className="reunion-proyectos-head">
          <span className="micro-label">Proyectos activos</span>
          <span className="reporte-proyectos-acciones">
            <span className="tnum reunion-proyectos-n" title="Proyectos con nota en este reporte">
              {notas.length} de {proyectos.length}
            </span>
            {!pegarAbierto && (
              <Button label="Pegar un reporte" variant="ghost" size="sm" icon={<IconPegarReporte aria-hidden="true" />}
                onClick={() => setPegarAbierto(true)} />
            )}
          </span>
        </header>
        <ul className="reunion-lista">
          {proyectos.map((proyecto) => {
            const activo = proyectoIds.includes(proyecto.id);
            const textoNota = textos[proyecto.id] ?? '';
            return (
              <li key={proyecto.id} className={`reunion-proyecto ${activo ? 'is-activo' : ''}`.trim()}
                style={proyecto.color ? { '--proyecto-color': proyecto.color } : undefined}>
                <div className="reunion-proyecto-head">
                  <button type="button" role="switch" aria-checked={activo}
                    aria-label={`Incluir ${proyecto.nombre} en el reporte`} className="reunion-toggle"
                    onClick={() => alternarProyecto(proyecto.id)}>
                    <span className="reunion-toggle-marca" aria-hidden="true">{activo && <IconHecha />}</span>
                    <span className="reunion-proyecto-nombre">{proyecto.nombre}</span>
                    <span className="chip reunion-proyecto-codigo" style={proyecto.color ? estiloAsignable(proyecto.color) : undefined}>
                      {proyecto.codigo}
                    </span>
                  </button>
                  {porRevisar[proyecto.id]?.length > 0 && (
                    <span className="chip reporte-revisar"
                      title={porRevisar[proyecto.id].map((item) => `${item.original}: ${item.motivos.find((m) => DUDA.test(m))}`).join('\n')}>
                      Revisar {porRevisar[proyecto.id].length === 1 ? '1 línea' : `${porRevisar[proyecto.id].length} líneas`}
                    </span>
                  )}
                  {activo ? (
                    <span className="tnum reunion-proyecto-count">{textoNota.length} / {LIMITE_NOTA}</span>
                  ) : (
                    <span className="reunion-proyecto-vacio">Sin novedades</span>
                  )}
                </div>
                {activo && (
                  <div className="reunion-proyecto-nota">
                    <div className="reunion-proyecto-editor">
                      <EditorDeNota
                        value={textoNota}
                        onChange={escritores[proyecto.id]}
                        limite={LIMITE_NOTA}
                        compacto
                        captura
                        personas={autores}
                        entregables={proyecto.entregables ?? SIN_ENTREGABLES}
                        actividades={actividadesPorProyecto[proyecto.id]}
                        etiqueta={`Nota del reporte para ${proyecto.nombre}`}
                        placeholder="Escribe libre o usa / sección, @ persona, $ fecha, # plan"
                      />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
          <li className={`reunion-proyecto ${adicionalesActivo ? 'is-activo' : ''}`.trim()} data-sin-proyecto="">
            <div className="reunion-proyecto-head">
              <button type="button" role="switch" aria-checked={adicionalesActivo}
                aria-label="Incluir Adicionales en el reporte" className="reunion-toggle" onClick={alternarAdicionales}>
                <span className="reunion-toggle-marca" aria-hidden="true">{adicionalesActivo && <IconHecha />}</span>
                <span className="reunion-proyecto-nombre">Adicionales</span>
                <span className="chip">Sin proyecto</span>
              </button>
            </div>
            {sinProyecto.map((seccion) => (
              <div key={seccion.id} className="reunion-proyecto-nota">
                {seccion.titulo !== 'Adicionales' && <strong className="reporte-sin-titulo">{seccion.titulo}</strong>}
                <div className="reunion-proyecto-editor">
                  <EditorDeNota
                    value={seccion.texto}
                    onChange={(valor) => escribirSinProyecto(seccion.id, valor)}
                    limite={LIMITE_NOTA}
                    compacto
                    captura
                    personas={autores}
                    entregables={SIN_ENTREGABLES}
                    actividades={SIN_ENTREGABLES}
                    etiqueta={`Líneas sin proyecto: ${seccion.titulo}`}
                    placeholder="Lo que no es de ningún proyecto; / sección, @ persona, $ fecha"
                  />
                </div>
                {seccion.texto.trim() && (
                  <div className="reporte-asignar">
                    <Selector
                      label={`Mandar ${seccion.titulo} a un proyecto`}
                      isLabelHidden
                      size="sm"
                      placeholder="Mandar estas líneas a un proyecto"
                      options={opcionesProyecto}
                      renderOption={renderOpcionTarjeta}
                      hasSearch={opcionesProyecto.length > 8}
                      onChange={(hacia) => asignarSinProyecto(seccion.id, hacia)}
                    />
                  </div>
                )}
              </div>
            ))}
          </li>
        </ul>
      </section>

      {pegarAbierto && (
        <section className="reporte-pegar" aria-label="Pegar un reporte completo">
          <header className="reporte-pegar-head">
            <strong>Pegar un reporte completo</strong>
            <IconButton className="btn-ghost reporte-pegar-cerrar" label="Cerrar" Icon={IconCerrar} onClick={() => setPegarAbierto(false)} />
          </header>
          <div className="reporte-pegar-editor" onKeyDown={(evento) => {
            if (evento.key === 'Enter' && (evento.metaKey || evento.ctrlKey) && texto.trim()) {
              evento.preventDefault();
              leerReporte();
            }
          }}>
            <EditorDeNota
              value={texto}
              onChange={setTexto}
              limite={LIMITE_FUENTE}
              personas={autores}
              entregables={SIN_ENTREGABLES}
              actividades={SIN_ENTREGABLES}
              etiqueta="Reporte completo para repartir"
              autoFocus
              placeholder="Nombre de cada proyecto y debajo sus viñetas"
            />
          </div>
          <footer className="reporte-pegar-pie">
            {destinos.length > 0 && (
              <ul className="reporte-destinos" aria-label="A dónde irá cada sección">
                {destinos.map((destino) => {
                  const proyecto = destino.proyectoId ? nombreProyecto(destino.proyectoId) : null;
                  return (
                    <li key={destino.clave} data-sin-proyecto={proyecto ? undefined : ''}>
                      {proyecto ? (<><IconoProyecto proyecto={proyecto} size="compacto" /><span className="chip">{proyecto.codigo}</span></>)
                        : <span className="chip">Sin proyecto</span>}
                      <span>{proyecto ? proyecto.nombre : destino.titulo}</span>
                      <small className="tnum">{destino.lineas} {destino.lineas === 1 ? 'línea' : 'líneas'}</small>
                    </li>
                  );
                })}
              </ul>
            )}
            <Button label="Repartir en los proyectos" variant="primary" size="sm" icon={<IconPegarReporte aria-hidden="true" />}
              tooltip="Repartir en los proyectos (⌘↵)" isDisabled={!texto.trim()} onClick={() => { leerReporte(); setPegarAbierto(false); }} />
          </footer>
        </section>
      )}
    </>
  );

  const cuerpo = (
      <div className={enPagina ? 'particular-form reporte-pagina-cuerpo' : 'astryx-dialog-cuerpo particular-form'}>
        {!enRevision && !flotante && <AvisoBorrador borrador={recuperado} onDescartar={enPagina ? null : descartarBorrador} />}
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
            soloMarcadasAbiertas={reporte}
          />
        ) : reporte ? cuerpoReporte : (<>
        <div className="particular-meta">
          <div className="field">
            <label htmlFor="particular-titulo">{reporte ? 'Título del reporte' : 'Título de la reunión'}</label>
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
              label="Quién registra"
              description={AVISO_QUIEN_REGISTRA}
              options={autores.map((persona) => opcionPersona(persona, ROL_LABEL[persona.rol] ?? 'Equipo'))}
              renderOption={renderOpcionTarjeta}
              startIcon={marcaElegida(autores.map((persona) => opcionPersona(persona)), autorId)}
              value={autorId}
              onChange={setAutorId}
            />
          </div>}
        </div>

        {reporte ? (
          // En el reporte cada sección ya elige su proyecto (U6): en vez de una
          // lista de casillas, se agrega el proyecto que falte (U14).
          proyectos.some((proyecto) => !proyectoIds.includes(proyecto.id)) && (
            <div className="reporte-agregar">
              <Selector
                key={proyectoIds.join(',')}
                label="Agregar un proyecto al reporte"
                isLabelHidden
                size="sm"
                placeholder="Agrega otro proyecto al reporte"
                options={opcionesProyecto.filter((opcion) => !proyectoIds.includes(opcion.value))}
                renderOption={renderOpcionTarjeta}
                hasSearch={opcionesProyecto.length > 8}
                onChange={(id) => setProyectoIds((actual) => (actual.includes(id) ? actual : [...actual, id]))}
              />
            </div>
          )
        ) : (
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
        )}

        {proyectoIds.length === 0 && sinProyecto.length === 0 ? (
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
                    {reporte ? (
                      <Selector
                        label={`Proyecto de la sección ${proyecto?.nombre ?? ''}`.trim()}
                        isLabelHidden
                        size="sm"
                        options={opcionesProyecto}
                        renderOption={renderOpcionTarjeta}
                        startIcon={marcaElegida(opcionesProyecto, id)}
                        hasSearch={opcionesProyecto.length > 8}
                        value={id}
                        onChange={(hacia) => moverSeccion(id, hacia)}
                      />
                    ) : (<>
                      <strong>{proyecto?.nombre ?? 'Proyecto'}</strong>
                      {proyecto?.codigo && (
                        <span className="chip" style={proyecto.color ? estiloAsignable(proyecto.color) : undefined}>{proyecto.codigo}</span>
                      )}
                    </>)}
                    {reporte && porRevisar[id]?.length > 0 && (
                      <button type="button" className="chip reporte-revisar" onClick={() => irALinea(porRevisar[id][0])}
                        title={porRevisar[id].map((item) => item.motivos.find((m) => DUDA.test(m))).filter(Boolean).join('\n')}>
                        Revisar {porRevisar[id].length === 1 ? '1 línea' : `${porRevisar[id].length} líneas`}
                      </button>
                    )}
                    {/* Quitar la sección no borra lo escrito: vuelve al agregar
                        el proyecto de nuevo, como al desmarcar la casilla. */}
                    {reporte && (
                      <span className="reporte-quitar">
                        <Button label={`Quitar ${proyecto?.nombre ?? 'el proyecto'} del reporte`} isIconOnly variant="ghost" size="sm"
                          icon={<IconCerrar aria-hidden="true" />} onClick={() => alternarProyecto(id)} />
                      </span>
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
            {sinProyecto.map((seccion) => (
              <article key={seccion.id} className="particular-nota" data-sin-proyecto="">
                <header>
                  <strong>{seccion.titulo}</strong>
                  <span className="chip">Sin proyecto</span>
                  <Selector
                    label={`Proyecto de la sección ${seccion.titulo}`}
                    isLabelHidden
                    size="sm"
                    placeholder="Selecciona el proyecto de estas líneas"
                    options={opcionesProyecto}
                    renderOption={renderOpcionTarjeta}
                    hasSearch={opcionesProyecto.length > 8}
                    onChange={(hacia) => asignarSinProyecto(seccion.id, hacia)}
                  />
                </header>
                <EditorDeNota
                  value={seccion.texto}
                  onChange={(valor) => escribirSinProyecto(seccion.id, valor)}
                  limite={LIMITE_NOTA}
                  compacto
                  captura
                  personas={autores}
                  entregables={SIN_ENTREGABLES}
                  actividades={SIN_ENTREGABLES}
                  etiqueta={`Líneas sin proyecto bajo ${seccion.titulo}`}
                  placeholder="Escribe libre o usa / sección, @ persona, $ fecha"
                />
              </article>
            ))}
          </section>
        )}

        <details className="particular-transcripcion" open={texto ? true : undefined}>
          <summary>{reporte ? 'Reporte pegado' : '¿Tienes una transcripción? Pégala y elige qué sumar a la nota'}</summary>
        <div className="field particular-fuente">
          {reporte ? (<>
            {/* El reporte se corrige con el mismo editor con que se escribió (U24). */}
            <span className="micro-label">Reporte</span>
            <EditorDeNota
              value={texto}
              onChange={setTexto}
              limite={LIMITE_FUENTE}
              personas={autores}
              entregables={SIN_ENTREGABLES}
              actividades={SIN_ENTREGABLES}
              etiqueta="Reporte pegado"
              placeholder="Nombre del proyecto y debajo sus viñetas"
            />
          </>) : (<>
          <label htmlFor="particular-texto">Transcripción</label>
          <textarea
            id="particular-texto"
            className="textarea"
            rows={candidatas === null ? 9 : 4}
            value={texto}
            maxLength={LIMITE_FUENTE}
            placeholder={'[00:03:40] Renzo: Se decidió ampliar la muestra a 1200 casos.'}
            onChange={(evento) => setTexto(evento.target.value)}
          />
          </>)}
          <div className="particular-fuente-pie">
            {!reporte && (
              <small>
                Se lee aquí mismo, sin conexión y se guarda como fuente. Solo pasa a la nota lo que añadas.
              </small>
            )}
            <button type="button" className="btn-ghost" disabled={reporte ? !texto.trim() : !puedeBuscar} onClick={reporte ? leerReporte : buscar}
              title={reporte || puedeBuscar ? undefined : !texto.trim() ? 'Pega la transcripción para buscar' : 'Marca al menos un proyecto para buscar'}>
              <IconBuscar aria-hidden="true" />
              {candidatas === null ? 'Buscar datos clave' : reporte ? 'Volver a leer' : 'Volver a buscar'}
            </button>
          </div>
          {!reporte && !proyectoIds.length && texto.trim() && (
            <small className="particular-aviso">Marca al menos un proyecto para saber a dónde va cada línea.</small>
          )}
          {desactualizada && (
            <small className="particular-aviso" role="status">
              {reporte
                ? 'Cambiaste el reporte o la fecha: vuelve a leer para repartirlo de nuevo'
                : 'Cambiaste el texto, la fecha o los proyectos. Vuelve a buscar para actualizar la lista; lo que ya revisaste se reemplaza.'}
            </small>
          )}
        </div>

        {candidatas !== null && (
          <ListaCandidatas
            candidatas={candidatas} proyectoIds={proyectoIds} editando={editando} altas={altas} aceptadas={aceptadas.length}
            data={data} autores={autores} nombreProyecto={nombreProyecto} reporte={reporte}
            onAceptarAltas={aceptarAltas} onCambiar={cambiar} onCambiarLinea={cambiarLinea}
            onMover={reporte ? moverLinea : null} todosLosProyectos={proyectos}
            onAnadir={anadir} onQuitar={quitar} onEditando={setEditando}
          />
        )}

        </details>

        </>)}

        <div className="dialog-actions reunion-actions">
          {/* En el reporte el pie solo dice cuánto se registrará; lo que falta
              lo dice el botón al pasar el mouse. */}
          {reporte && !enRevision ? (
            <span className="reunion-resumen" id="particular-resumen">
              {valido ? faltaParaRegistrar : <span className="sr-only">{faltaParaRegistrar}</span>}
            </span>
          ) : (
            <span className="reunion-resumen" id="particular-resumen">
              <IconParticipantes aria-hidden="true" />
              {faltaParaRegistrar}
            </span>
          )}
          {enRevision
            ? <Button label="Volver a la nota" variant="ghost" onClick={acordado.volverALaNota} />
            : <Button label={enPagina ? 'Descartar' : 'Cancelar'} variant="ghost" onClick={enPagina ? descartarBorrador : onCerrar} />}
          {acordado.porRevisar > 0 && !enRevision ? (
            <Button
              label={`Revisar lo acordado (${acordado.porRevisar})`}
              variant="primary"
              isDisabled={!valido}
              {...(!valido ? { 'aria-describedby': 'particular-resumen', title: String(faltaParaRegistrar ?? '') } : {})}
              onClick={acordado.irARevisar}
            />
          ) : (
            <Button
              label={aCrear.length > 0 ? `Registrar y agregar ${aCrear.length} al plan` : reporte ? 'Registrar reporte' : 'Registrar reunión particular'}
              variant="primary"
              isDisabled={!valido}
              {...(!valido ? { 'aria-describedby': 'particular-resumen', title: String(faltaParaRegistrar ?? '') } : {})}
              onClick={registrar}
            />
          )}
        </div>
      </div>
  );
  // En un panel aparte sobre la app: solo el cuerpo, el panel pone el marco.
  if (flotante) return cuerpo;
  // El anotador puede pasar a un panel aparte para seguir usando la app.
  const anotador = reporte
    ? { tipo: 'reporte', titulo: 'Reporte del día', props: {} }
    : { tipo: 'particular', titulo: agendada?.titulo ?? 'Reunión particular', props: { agendada } };
  // En su subpestaña (Gestión del área › Reporte del día), sin diálogo.
  if (enPagina) {
    return (
      <ViewRegion description="Marca cada proyecto y escribe lo del día" label="Reporte del día" bodyClassName="reporte-pagina"
        actions={<BotonFlotar anotador={anotador} />}>
        {cuerpo}
      </ViewRegion>
    );
  }
  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onCerrar()}
      purpose="form"
      width="var(--dialog-width-import)"
      maxHeight="calc(100vh - var(--space-8))"
    >
      <AppDialogHeader
        title={agendada ? agendada.titulo : reporte ? 'Ingresar reporte del día' : 'Registrar reunión particular'}
        subtitle={agendada
          ? 'Anota bajo cada punto de agenda lo que se diga; al final revisas lo acordado'
          : reporte
            ? 'Marca cada proyecto y escribe lo del día'
            : 'Escribe la nota mientras sucede; al final revisas lo acordado'}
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
              placeholder="Lo que se dijo en este punto; @ persona, $ fecha, # plan"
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
            placeholder="Lo que se conversó fuera de la agenda"
          />
        </li>
      </ol>
    </div>
  );
}

// El editor de cada nota solo se vuelve a dibujar si cambia lo suyo.
const EditorDeNota = memo(EditorRico);
// En el reporte, «Revisar» marca solo lo que puede estar mal leído: el destino,
// una persona o una fecha dudosa. Que falte quién o cuándo no es un error de
// lectura y queda como detalle (U28 del loop del reporte del día).
const DUDA = /^(?:También nombra|Nombra más de un proyecto|No nombra el proyecto)|puede ser|revisa la fecha|se reconoció por algunas palabras/;
const pideMirada = (item) => Boolean(item.revisarProyecto) || (item.motivos ?? []).some((motivo) => DUDA.test(motivo));
const SIN_ENTREGABLES = [];

// Las líneas leídas del texto pegado, con sus acciones. Memorizada: escribir el
// título o una nota no la vuelve a dibujar (U13 del loop de ingreso).
const ListaCandidatas = memo(function ListaCandidatas({
  candidatas, proyectoIds, editando, altas, aceptadas, data, autores, nombreProyecto, reporte = false,
  onAceptarAltas, onCambiar, onCambiarLinea, onAnadir, onQuitar, onEditando, onMover = null, todosLosProyectos = [],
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
                    const destinoValido = onMover ? Boolean(item.proyectoId) : proyectoIds.includes(item.proyectoId);
                    return (
                      <li key={item.id} id={`particular-linea-${item.id}`} className="particular-linea" data-estado={item.estado}>
                        <div className="particular-linea-meta">
                          <span className="chip particular-tipo" data-tipo={item.tipo}>
                            {ETIQUETA_TIPO[item.tipo] ?? 'Sin tipo'}
                          </span>
                          {item.editada ? (
                            <span className="particular-corregida">Corregida</span>
                          ) : (reporte ? pideMirada(item) : item.confianza === 'media') && (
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
                            onChange={(evento) => (onMover
                              ? onMover(item, evento.target.value)
                              : onCambiar(item.id, { proyectoId: evento.target.value, revisarProyecto: false }))}
                          >
                            {!destinoValido && <option value="">{onMover ? 'Sin proyecto' : 'Elige un proyecto'}</option>}
                            {(onMover ? todosLosProyectos.map((proyecto) => proyecto.id) : proyectoIds).map((id) => (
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
                              <summary>{reporte ? 'Lo que escribiste' : 'Lo que se dijo'}</summary>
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
