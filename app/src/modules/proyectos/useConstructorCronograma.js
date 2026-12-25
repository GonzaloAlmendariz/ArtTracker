// Modo «Construir» del cronograma: crear fases, macros y micros escribiendo o
// dibujando sobre los días, y unirlas arrastrando de una barra a otra. Toda la
// edición pasa por mutadores con aviso y Deshacer; fuera de este modo el
// cronograma sigue siendo de lectura y arrastre de fechas.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { feriadosSet, fmtCorto } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { responsablesActivos } from '../../lib/team-management.js';
import {
  conPersonaElegida, crearEnCronograma, crearLectorDeEntrada, diasHabiles, fechasConLoEscrito, fechasNuevaFase, fechasNuevaMacro, fechasNuevaMicro, fechasSinAlargar,
  motivoVinculoInvalido, moverAContinuacion, quitarVinculo, vincularEnCronograma, vinculoEnConflicto,
} from '../../lib/constructor-cronograma.js';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { quienHariaLaActividad } from '../../lib/funciones-a-cargo.js';
import { claveActividadCronograma } from '../../lib/schedule-critical.js';

// Clave estable de cada fila creadora: también decide a cuál va el foco.

// Lo que hay que mantener el dedo sobre los días antes de dibujar.
const ESPERA_DIBUJO_TACTIL = 350;
export const claveDestino = (destino) => (destino.tipo === 'fase' ? 'fase'
  : destino.tipo === 'macro' ? `macro:${destino.etapaId}` : `micro:${destino.etapaId}:${destino.macroId}`);

const COLECCIONES = ['macros', 'micros', 'proyectos'];
const VACIO = { destino: null, texto: '', dibujo: null };
const SIN_FILAS = { borrador: VACIO, guardados: {} };
// Lo escrito sin agregar queda en el equipo hasta agregarlo o salir de Construir.
const claveBorrador = (proyectoId) => `arttracker:borrador-construir:${proyectoId}`;
const ORDEN = { fase: 0, macro: 1, micro: 2 };

export default function useConstructorCronograma({ data, proyecto, mutate, toast, hoy, habilitado, diaW, getDias, bodyRef }) {
  const [activo, setActivo] = useState(false);
  // Cada fila conserva lo suyo: `borrador` es la que está en uso y `guardados`,
  // las otras con algo escrito, por su clave.
  const [{ borrador, guardados }, setFilas] = useState(SIN_FILAS);
  const setBorrador = (cambio) => setFilas((f) => ({ ...f, borrador: typeof cambio === 'function' ? cambio(f.borrador) : cambio }));
  const pasarA = (destino) => setFilas((f) => {
    const clave = claveDestino(destino);
    if (f.borrador.destino && claveDestino(f.borrador.destino) === clave) return { ...f, borrador: { ...f.borrador, destino } };
    const resto = { ...f.guardados };
    if (f.borrador.destino && f.borrador.texto.trim()) resto[claveDestino(f.borrador.destino)] = f.borrador;
    const previo = resto[clave];
    delete resto[clave];
    return { borrador: previo ? { ...previo, destino } : { ...VACIO, destino }, guardados: resto };
  });
  const [porCerrar, setPorCerrar] = useState(false);
  const [foco, setFoco] = useState(null);
  const [dibujando, setDibujando] = useState(false);
  // Hay una fila «Nueva…» con el foco: la guía muestra las teclas.
  const [escribiendo, setEscribiendo] = useState(false);
  const [union, setUnion] = useState(null);
  const [recientes, setRecientes] = useState(() => new Set());
  const creadoRef = useRef(null);

  useEffect(() => {
    if (!habilitado && activo) setActivo(false);
  }, [habilitado, activo]);
  useEffect(() => {
    setActivo(false);
    setFilas(SIN_FILAS);
    setPorCerrar(false);
  }, [proyecto?.id]);

  // Al entrar no se mueve el foco ni la vista: se empieza donde se haga clic.
  const entrar = useCallback(() => {
    setActivo(true);
    const existe = ({ tipo, etapaId, macroId }) => tipo === 'fase' || (tipo === 'macro'
      ? proyecto.etapas.some((e) => e.id === etapaId) : data.macros.some((m) => m.id === macroId));
    const escritas = (leerBorrador(claveBorrador(proyecto.id))?.filas ?? []).filter((f) => existe(f.destino));
    if (!escritas.length) { setFilas(SIN_FILAS); return; }
    setFilas({ borrador: escritas.at(-1), guardados: Object.fromEntries(escritas.slice(0, -1).map((f) => [claveDestino(f.destino), f])) });
    toast({ body: 'Se recuperó lo que estabas escribiendo', uniqueID: 'gantt-construir' });
  }, [proyecto, data.macros, toast]);
  const salir = useCallback(() => {
    borrarBorrador(claveBorrador(proyecto.id));
    setActivo(false);
    setFilas(SIN_FILAS);
    setPorCerrar(false);
    setUnion(null);
  }, [proyecto?.id]);
  // El proyecto al que pertenece lo escrito: al cambiar de proyecto, lo del
  // anterior no se guarda en el nuevo.
  const escritoEn = useRef(null);
  useEffect(() => {
    if (!activo || !proyecto) { escritoEn.current = null; return; }
    if (escritoEn.current === null) { escritoEn.current = proyecto.id; return; }
    if (escritoEn.current !== proyecto.id) return;
    const filas = [...Object.values(guardados), borrador].filter((f) => f.destino && f.texto.trim());
    guardarBorrador(claveBorrador(proyecto.id), { filas }, { campos: ['filas'] });
  }, [activo, proyecto?.id, borrador, guardados]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- contexto de cada destino ----------
  const personas = useMemo(() => responsablesActivos(data), [data]);
  const leerEntrada = useMemo(() => (activo && proyecto ? crearLectorDeEntrada(data, proyecto.id, hoy, personas) : null), [activo, data, proyecto?.id, hoy, personas]); // eslint-disable-line react-hooks/exhaustive-deps
  const macrosDeEtapa = (etapaId, d = data) => d.macros.filter((m) => m.proyectoId === proyecto?.id && m.etapaId === etapaId);

  // Lo que se crearía con lo escrito y lo dibujado: nombre, responsable y fechas.
  const feriados = feriadosSet(data);
  // `datos`: el plan con lo que se agregó justo antes, al agregar varias juntas.
  const vistaPrevia = (destino, texto, dibujo, datos = data) => {
    const suyo = datos.proyectos.find((p) => p.id === proyecto?.id);
    if (!destino || !suyo || !leerEntrada) return null;
    const entrada = leerEntrada(texto);
    let fechas = null;
    let responsable = entrada.responsable;
    // Sin @nombre, quien tiene en el proyecto la función que dice el nombre; un
    // paso, la persona de su actividad o, si es revisar o enviar, quien coordina.
    // Con dos personas posibles va la más probable y se ofrece la otra.
    let otra = null;
    if (destino.tipo !== 'fase' && !responsable && !entrada.mencionSinPersona) {
      const { segura, dudas = [] } = quienHariaLaActividad(datos, suyo.id, entrada.nombre, { macroId: destino.macroId ?? null });
      responsable = segura?.persona ?? dudas[0]?.persona ?? null;
      otra = dudas[1]?.persona ?? null;
    }
    let alarga = null;
    let aviso = entrada.mencionSinPersona ? `No hay nadie del equipo llamado "${entrada.mencionSinPersona}"` : '';
    if (destino.tipo === 'fase') {
      fechas = fechasConLoEscrito(entrada.escrita, dibujo, (dicho) => fechasNuevaFase({ etapas: suyo.etapas, duracion: entrada.duracion, dibujo: dicho, hoy, paralelaA: destino.paralelaA ?? null, feriados }));
      const companera = destino.paralelaA && !dibujo && !entrada.escrita ? suyo.etapas.find((etapa) => etapa.id === destino.paralelaA) : null;
      if (companera) aviso = `En paralelo con "${companera.nombre}"`;
    } else if (destino.tipo === 'macro') {
      const etapa = suyo.etapas.find((item) => item.id === destino.etapaId);
      fechas = fechasConLoEscrito(entrada.escrita, dibujo, (dicho) => fechasNuevaMacro({ etapa, macrosEtapa: macrosDeEtapa(destino.etapaId, datos), duracion: entrada.duracion, dibujo: dicho, hoy, feriados }));
    } else {
      const macro = datos.macros.find((item) => item.id === destino.macroId);
      if (macro) {
        const escrita = entrada.escrita?.hasta ? { inicio: entrada.escrita.hasta } : entrada.escrita;
        fechas = fechasConLoEscrito(escrita, dibujo, (dicho) => fechasNuevaMicro({ macro, microsMacro: datos.micros.filter((mi) => mi.macroId === macro.id), duracion: entrada.duracion, dibujo: dicho, hoy, feriados }));
        responsable ??= data.responsables.find((r) => r.id === (macro.responsableIds?.[0] ?? macro.responsableId)) ?? null;
        if (fechas?.fin > macro.fin) {
          const entregas = (suyo.entregables ?? []).filter((item) => item.macroId === macro.id && !item.noAplica).length;
          alarga = { macroId: macro.id, desde: macro.fin, fin: fechas.fin, entregas };
        }
        aviso = [
          fechas?.recortada ? 'Una micro dura hasta 4 días hábiles' : aviso,
          alarga ? `La macro${alarga.entregas ? (alarga.entregas === 1 ? ' y su entrega pasan' : ' y sus entregas pasan') : ' pasa'} al ${fmtCorto(fechas.fin)}`
            : fechas && fechas.inicio < macro.inicio ? `La macro empezará el ${fmtCorto(fechas.inicio)}` : '',
        ].filter(Boolean).join('. ');
      }
    }
    if (!fechas) return null;
    return { ...entrada, responsable, otra, fechas, aviso, alarga, dibujado: Boolean(dibujo), habiles: diasHabiles(fechas.inicio, fechas.fin, destino.tipo === 'micro' ? null : feriados) };
  };

  // ---------- escribir ----------
  const activar = pasarA;
  const escribir = (texto) => { setPorCerrar(false); setBorrador((actual) => ({ ...actual, texto })); };
  const elegirPersona = (id) => {
    const persona = personas.find((p) => p.id === id);
    if (persona) escribir(conPersonaElegida(borrador.texto, persona, personas));
  };
  const limpiar = () => setBorrador((actual) => ({ ...actual, texto: '', dibujo: null }));
  // Lo que se escribe va con quien lo lleva a otra fila, salvo que esa ya tenga algo.
  const cambiarDestino = (destino) => {
    if (guardados[claveDestino(destino)]) pasarA(destino);
    else setBorrador((actual) => ({ ...actual, destino }));
    setFoco(claveDestino(destino));
  };
  const focoAtendido = () => setFoco(null);

  const paraCrear = (destino, previa) => ({
    tipo: destino.tipo, proyectoId: proyecto.id, etapaId: destino.etapaId ?? null, macroId: destino.macroId ?? null,
    nombre: previa.nombre, responsableIds: previa.responsable && destino.tipo !== 'fase' ? [previa.responsable.id] : [],
    fechas: previa.fechas,
  });
  // Lo escrito en todas las filas que todavía no se agregó.
  const sinAgregar = [...Object.values(guardados), ...(borrador.destino && borrador.texto.trim() ? [borrador] : [])]
    .sort((a, b) => ORDEN[a.destino.tipo] - ORDEN[b.destino.tipo]);
  const terminar = () => { if (sinAgregar.length) setPorCerrar(true); else salir(); };
  const agregarTodas = () => {
    const listas = [];
    const faltan = [];
    const corridas = [];
    let datos = data;
    for (const fila of sinAgregar) {
      const previa = vistaPrevia(fila.destino, fila.texto, fila.dibujo, datos);
      if (!previa?.nombre || previa.mencionSinPersona) { faltan.push(fila); continue; }
      const params = paraCrear(fila.destino, previa);
      listas.push(params);
      if (previa.alarga?.entregas) corridas.push(previa.alarga.fin);
      datos = crearEnCronograma(params)(datos);
    }
    if (listas.length) {
      aplicarConDeshacer({
        toast, mutate, colecciones: COLECCIONES, uniqueID: 'gantt-construir',
        cambio: (d) => listas.reduce((previo, params) => crearEnCronograma(params)(previo), d),
        mensaje: `${listas.length === 1 ? `"${listas[0].nombre}" agregada` : `${listas.length} agregadas al cronograma`}${
          corridas.length === 0 ? '' : corridas.length === 1 ? `. La entrega pasó al ${fmtCorto(corridas[0])}` : `. ${corridas.length} entregas cambiaron de fecha`}`,
      });
    }
    if (!faltan.length) { salir(); return; }
    setFilas({ borrador: faltan[0], guardados: Object.fromEntries(faltan.slice(1).map((f) => [claveDestino(f.destino), f])) });
    setPorCerrar(false);
    setFoco(claveDestino(faltan[0].destino));
  };

  const crear = () => {
    const { destino, texto, dibujo } = borrador;
    const previa = vistaPrevia(destino, texto, dibujo);
    if (!previa?.nombre || previa.mencionSinPersona) return false;
    const params = paraCrear(destino, previa);
    const crearCon = (fechas) => (d) => {
      const siguiente = crearEnCronograma({ ...params, fechas })(d);
      if (siguiente === d) return d;
      if (destino.tipo === 'fase') {
        creadoRef.current = { tipo: 'fase', id: siguiente.proyectos.find((p) => p.id === proyecto.id)?.etapas.at(-1)?.id };
      } else {
        const coleccion = destino.tipo === 'macro' ? 'macros' : 'micros';
        creadoRef.current = { tipo: destino.tipo, id: siguiente[coleccion].at(-1)?.id };
      }
      return siguiente;
    };
    const tipoTexto = destino.tipo === 'fase' ? 'Fase' : destino.tipo === 'macro' ? 'Macro' : 'Micro';
    const crearla = (fechas, extra = '', acciones = []) => aplicarConDeshacer({
      toast, mutate, cambio: crearCon(fechas), colecciones: COLECCIONES, uniqueID: 'gantt-construir', acciones,
      mensaje: `${tipoTexto} "${previa.nombre}" creada del ${fmtCorto(fechas.inicio)} al ${fmtCorto(fechas.fin)}${extra}`,
    });
    // Una entrega puede ser una fecha pactada: si la micro la corre, se dice y
    // se ofrece dejarla donde estaba.
    const { alarga } = previa;
    const macro = alarga?.entregas ? data.macros.find((item) => item.id === alarga.macroId) : null;
    const creada = crearla(previa.fechas, macro ? `. La entrega pasó al ${fmtCorto(alarga.fin)}` : '', macro ? [{
      label: `Dejar la entrega el ${fmtCorto(alarga.desde)}`,
      onClick: () => { mutate(creada.deshacer); crearla(fechasSinAlargar(macro, previa.fechas.dias)); },
    }] : []);
    setBorrador((actual) => ({ ...actual, texto: '', dibujo: null }));
    return true;
  };

  // Lo recién creado aparece con un brote breve; una fase nueva recibe el foco
  // para seguir escribiendo sus macros.
  useEffect(() => {
    const creado = creadoRef.current;
    if (!creado?.id) return undefined;
    creadoRef.current = null;
    if (creado.tipo === 'fase') {
      const destino = { tipo: 'macro', etapaId: creado.id };
      pasarA(destino);
      setFoco(claveDestino(destino));
      return undefined;
    }
    const clave = claveActividadCronograma(creado.tipo, creado.id);
    setRecientes((actual) => new Set(actual).add(clave));
    const temporizador = setTimeout(() => setRecientes((actual) => {
      const siguiente = new Set(actual);
      siguiente.delete(clave);
      return siguiente;
    }), 1400);
    return () => clearTimeout(temporizador);
  }, [data.macros, data.micros, data.proyectos]);

  // ---------- dibujar sobre los días ----------
  // Con el dedo, deslizar sobre los días recorre el cronograma; dibujar pide
  // mantener el dedo un momento (como arrastrar una barra). Antes el gesto
  // desplazaba y además dejaba un dibujo a medias que nunca terminaba.
  const dibujoTactilRef = useRef(false);
  useEffect(() => {
    const bloquear = (e) => { if (dibujoTactilRef.current && e.cancelable) e.preventDefault(); };
    window.addEventListener('touchmove', bloquear, { passive: false });
    return () => window.removeEventListener('touchmove', bloquear);
  }, []);
  const iniciarDibujo = (ev, destino) => {
    const dias = getDias();
    if (ev.button !== 0 || !dias?.length) return;
    if (ev.target.closest('.gantt-pieza, button, input, [role="button"]')) return;
    if (ev.pointerType === 'touch') {
      const inicio = { x: ev.clientX, y: ev.clientY };
      const pistaTactil = ev.currentTarget;
      const limpiar = () => {
        window.clearTimeout(espera);
        window.removeEventListener('pointermove', siSeMueve);
        window.removeEventListener('pointerup', limpiar);
        window.removeEventListener('pointercancel', limpiar);
      };
      const siSeMueve = (e) => { if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 8) limpiar(); };
      const espera = window.setTimeout(() => {
        limpiar();
        dibujoTactilRef.current = true;
        navigator.vibrate?.(10);
        comenzarDibujo({ clientX: inicio.x, currentTarget: pistaTactil }, destino, dias);
      }, ESPERA_DIBUJO_TACTIL);
      window.addEventListener('pointermove', siSeMueve);
      window.addEventListener('pointerup', limpiar);
      window.addEventListener('pointercancel', limpiar);
      return;
    }
    ev.preventDefault();
    comenzarDibujo(ev, destino, dias);
  };
  const comenzarDibujo = (ev, destino, dias) => {
    const pista = ev.currentTarget;
    const rect = pista.getBoundingClientRect();
    const columna = (x) => Math.max(0, Math.min(dias.length - 1, Math.floor((x - rect.left) / diaW)));
    const origen = columna(ev.clientX);
    const inicioX = ev.clientX;
    let movido = false;
    const rango = (x) => {
      const actual = columna(x);
      return { inicio: dias[Math.min(origen, actual)], fin: dias[Math.max(origen, actual)] };
    };
    pasarA(destino);
    setBorrador((previo) => ({ ...previo, dibujo: rango(ev.clientX) }));
    setDibujando(true);
    const alMover = (e) => {
      if (Math.abs(e.clientX - inicioX) > 4) movido = true;
      setBorrador((previo) => ({ ...previo, dibujo: rango(e.clientX) }));
    };
    const terminar = (cancelar) => (e) => {
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alCancelar);
      window.removeEventListener('keydown', alEscape);
      dibujoTactilRef.current = false;
      setDibujando(false);
      if (cancelar) {
        setBorrador((previo) => ({ ...previo, dibujo: null }));
        return;
      }
      // Un clic sin arrastre fija solo el inicio; la duración sale de lo escrito.
      setBorrador((previo) => ({ ...previo, dibujo: movido ? rango(e.clientX) : { inicio: dias[origen] } }));
      setFoco(claveDestino(destino));
    };
    const alSoltar = terminar(false);
    const alEscape = (e) => { if (e.key === 'Escape') terminar(true)(e); };
    const alCancelar = terminar(true);
    window.addEventListener('pointermove', alMover);
    window.addEventListener('pointerup', alSoltar);
    window.addEventListener('pointercancel', alCancelar);
    window.addEventListener('keydown', alEscape);
  };

  // ---------- unir ----------
  const aviso = (body) => toast({ body, uniqueID: 'gantt-construir' });
  const unir = (origen, destino) => {
    const motivo = motivoVinculoInvalido(data, origen, destino);
    if (motivo) { aviso(motivo); return; }
    const nombre = (ref) => (ref.kind === 'macro' ? data.macros : data.micros).find((item) => item.id === ref.id)?.nombre ?? '';
    const vinculado = vincularEnCronograma({ origen, destino })(data);
    const conflicto = vinculoEnConflicto(vinculado, origen, destino);
    aplicarConDeshacer({
      toast, mutate, cambio: vincularEnCronograma({ origen, destino }), uniqueID: 'gantt-construir',
      mensaje: conflicto
        ? `"${nombre(destino)}" va después de "${nombre(origen)}", pero hoy empieza antes de que termine`
        : `"${nombre(destino)}" va después de "${nombre(origen)}"`,
      acciones: conflicto ? [{
        label: 'Mover a continuación',
        onClick: () => aplicarConDeshacer({
          toast, mutate, cambio: moverAContinuacion({ origen, destino }), colecciones: COLECCIONES, uniqueID: 'gantt-construir',
          mensaje: `"${nombre(destino)}" ahora empieza al terminar "${nombre(origen)}"`,
        }),
      }] : [],
    });
  };
  const quitar = (claveDestinoActividad) => {
    const [kind, id] = claveDestinoActividad.split(':');
    const nombre = (kind === 'macro' ? data.macros : data.micros).find((item) => item.id === id)?.nombre ?? '';
    aplicarConDeshacer({
      toast, mutate, cambio: quitarVinculo({ kind, id }), uniqueID: 'gantt-construir',
      mensaje: `"${nombre}" ya no espera a otra actividad`,
    });
  };

  const iniciarUnion = (ev, origen) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const cuerpo = bodyRef.current;
    if (!cuerpo) return;
    const base = cuerpo.getBoundingClientRect();
    const punto = ev.currentTarget.getBoundingClientRect();
    const x1 = punto.left + punto.width / 2 - base.left;
    const y1 = punto.top + punto.height / 2 - base.top;
    const claveOrigen = claveActividadCronograma(origen.kind, origen.id);
    const destinoBajo = (e) => {
      const pieza = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-gantt-actividad]');
      const clave = pieza?.dataset.ganttActividad;
      if (!clave || clave === claveOrigen) return null;
      const [kind, id] = clave.split(':');
      return { kind, id, clave };
    };
    const alMover = (e) => {
      const ahora = cuerpo.getBoundingClientRect();
      const destino = destinoBajo(e);
      setUnion({
        x1: x1 + (base.left - ahora.left), y1: y1 + (base.top - ahora.top),
        x2: e.clientX - ahora.left, y2: e.clientY - ahora.top,
        origen: claveOrigen,
        destino: destino?.clave ?? null,
        valido: destino ? !motivoVinculoInvalido(data, origen, destino) : false,
      });
    };
    const terminar = () => {
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', terminar);
      window.removeEventListener('keydown', alEscape);
      setUnion(null);
    };
    const alSoltar = (e) => {
      terminar();
      const destino = destinoBajo(e);
      if (destino) unir(origen, { kind: destino.kind, id: destino.id });
    };
    const alEscape = (e) => { if (e.key === 'Escape') terminar(); };
    alMover(ev);
    window.addEventListener('pointermove', alMover);
    window.addEventListener('pointerup', alSoltar);
    window.addEventListener('pointercancel', terminar);
    window.addEventListener('keydown', alEscape);
  };

  // ---------- teclas sobre una barra ----------
  // Supr quita una actividad sin micros ni entregables (con Deshacer); Cmd/Ctrl+D la duplica.
  const teclaEnBarra = (e, fila) => {
    if (!activo || !['macro', 'micro'].includes(fila.kind)) return false;
    const proyectoFila = data.proyectos.find((p) => p.id === fila.proyectoId);
    if ((e.key === 'Delete' || e.key === 'Backspace') && !e.altKey) {
      e.preventDefault();
      const conMicros = fila.kind === 'macro' && data.micros.some((mi) => mi.macroId === fila.id);
      const conEntregables = (proyectoFila?.entregables ?? []).some((item) => item[fila.kind === 'macro' ? 'macroId' : 'microId'] === fila.id);
      if (conMicros || conEntregables) {
        aviso(`"${fila.nombre}" tiene ${conMicros ? 'micros' : 'entregables'}: quítala desde Editar en su detalle`);
        return true;
      }
      aplicarConDeshacer({
        toast, mutate, cambio: fila.kind === 'macro' ? mut.delMacro(fila.id) : mut.delMicro(fila.id),
        colecciones: COLECCIONES, uniqueID: 'gantt-construir', mensaje: `"${fila.nombre}" se quitó del cronograma`,
      });
      return true;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      if (fila.kind === 'macro' && data.micros.some((mi) => mi.macroId === fila.id)) {
        aviso('Una macro con micros no se duplica desde aquí');
        return true;
      }
      aplicarConDeshacer({
        toast, mutate, cambio: mut.duplicarActividad(fila.kind, fila.id), uniqueID: 'gantt-construir',
        mensaje: `"${fila.nombre}" duplicada`,
      });
      return true;
    }
    return false;
  };

  return {
    activo, entrar, salir, borrador, foco, focoAtendido, dibujando, union, recientes, escribiendo, setEscribiendo,
    guardados, sinAgregar, porCerrar, seguir: () => setPorCerrar(false), terminar, agregarTodas, elegirPersona, personas,
    activar, escribir, limpiar, cambiarDestino, crear, vistaPrevia, macrosDeEtapa,
    iniciarDibujo, iniciarUnion, quitar, teclaEnBarra,
  };
}
