// Paleta de comandos (⌘K / Ctrl+K): saltar a módulos, proyectos y acciones.
// Astryx bajo la identidad ArtTracker (D6); textos es-PE en input y pie propios.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CommandPalette, CommandPaletteInput } from '@astryxdesign/core/CommandPalette';
import { ESTADO_PROYECTO_LABEL, fechaDeEntrega, fmtCorto, hoyISO, responsablesDeActividad, responsablesDeEntregable, ROL_LABEL } from '../lib/domain.js';
import { responsablesActivos } from '../lib/team-management.js';
import { proyectosOperativos } from '../lib/project-lifecycle.js';
import { NAVIGATION_MODULES, navigationSearchTerms } from '../app/navigation.js';
import { rutaPersona } from '../lib/que-te-toca.js';
import { moduloActivo, seccionEnMenu } from '../lib/modulos.js';
import { OpcionTarjeta, opcionPersona, opcionProyecto } from './OpcionTarjeta.jsx';
import { antetituloDe, esPublicoEquipo, SECCIONES_DEL_EQUIPO } from '../app/destinos.js';
import { textoPlano } from '../lib/bitacora-format.js';
import { RUTA_ESCRIBIR_NOTA } from '../lib/barra-telefono.js';
import { fuenteDeBusqueda } from '../lib/buscar.js';
import { crearBusquedaDelPlan, cuandoTermina } from '../lib/busqueda-del-plan.js';
import {
  IconActividades, IconAgregar, IconBitacora, IconExportar, IconHistorial, IconImportar, IconLibro, IconOportunidades,
  IconPegarReporte, IconSecReuniones, IconSecRevisiones, IconTeclado,
} from '../lib/icons.js';
import './paleta.css';
import { useEnTelefono } from '../lib/use-en-telefono.js';

const DESCRIPCION_MODULO = {
  panorama: 'fechas clave, avance y alertas de los proyectos',
  proyectos: 'alcance, equipo, plan y control',
  calendario: 'compromisos y conflictos',
  equipo: 'personas, funciones y directorio',
  capacidad: 'diagnóstico y ajustes',
  bitacora: 'registro y seguimiento',
  'gestion-area': 'bitácora, reuniones y decisiones',
};

const ICONO_ACCION = {
  'nuevo-proyecto': IconAgregar,
  reunion: IconSecReuniones,
  revisar: IconSecRevisiones,
  reporte: IconPegarReporte,
  registrar: IconBitacora,
  lecciones: IconLibro,
  atajos: IconTeclado,
  respaldos: IconHistorial,
  exportar: IconExportar,
  importar: IconImportar,
};

// Al abrir, sin escribir: lo que vence, los proyectos y lo de todos los días. Lo
// demás sale al escribir su nombre.
const PROYECTOS_AL_ABRIR = 6;
const DE_TODOS_LOS_DIAS = ['act:registrar', 'act:reporte', 'act:reunion', 'act:revisar', 'act:nuevo-proyecto'];

// En el teléfono (12 dic) la paleta es un buscador: sin pie de teclas ni
// «Ver atajos de teclado», un texto de ayuda que cabe y «Cancelar» para
// cerrar, como el buscador de iOS.
const seccionesDe = (modulo) => modulo.items.flatMap((item) => (
  item.kind === 'group' ? item.items : [item]
));

const paraElEquipo = (id) => {
  const [tipo, ...resto] = id.split(':');
  if (tipo === 'nav') return SECCIONES_DEL_EQUIPO.has(resto.join(':'));
  if (tipo === 'act') return resto[0] === 'atajos';
  return !['mod', 'nota', 'opp'].includes(tipo);
};

export default function Paleta({ abierta, onOpenChange, data, acciones, recientes = [], iconos = {}, proyectoAbierto = null }) {
  const enTelefono = useEnTelefono();
  // En el teléfono el buscador ocupa la parte visible sobre el teclado: así
  // la lista no queda detrás del teclado (dueño, 13 dic 2026).
  useEffect(() => {
    if (!enTelefono || !abierta) return undefined;
    const vv = window.visualViewport;
    const raiz = document.documentElement;
    const medir = () => {
      if (!vv) return;
      raiz.style.setProperty('--paleta-alto', `${Math.round(vv.height)}px`);
      raiz.style.setProperty('--paleta-arriba', `${Math.round(vv.offsetTop)}px`);
    };
    medir();
    vv?.addEventListener('resize', medir);
    vv?.addEventListener('scroll', medir);
    return () => {
      vv?.removeEventListener('resize', medir);
      vv?.removeEventListener('scroll', medir);
      raiz.style.removeProperty('--paleta-alto');
      raiz.style.removeProperty('--paleta-arriba');
    };
  }, [enTelefono, abierta]);
  const consulta = useRef('');
  // "Reunión con Bruno el lunes a las 10", "Supervisión termina el 15": se carga
  // con el buscador ya abierto, para que abrirlo no espere al lector de notas.
  const delEquipo = esPublicoEquipo(data.ajustes);
  const [frases, setFrases] = useState(null);
  useEffect(() => {
    if (!abierta || delEquipo) return undefined;
    let vigente = true;
    import('../lib/frases-del-buscador.js').then(({ crearFrases }) => { if (vigente) setFrases(() => crearFrases(data, { hoy: hoyISO(), primero: proyectoAbierto })); }, () => {});
    return () => { vigente = false; };
  }, [abierta, delEquipo, data, proyectoAbierto]);
  const source = useMemo(() => {
    const fijados = new Set(data.ajustes?.proyectosFijados ?? []);
    // Recientes (ola 3, dic 2026): los últimos proyectos abiertos encabezan la
    // paleta; luego las acciones, y después los lugares con su nombre público.
    const porId = new Map(data.proyectos.map((p) => [p.id, p]));
    // Lo de una persona sale también al buscar su nombre. El equipo busca en lo suyo.
    const nombreDe = new Map(delEquipo ? [] : responsablesActivos(data).map((r) => [r.id, r.nombre]));
    const nombresDe = (ids) => ids.map((id) => nombreDe.get(id)).filter(Boolean);
    const recientesIds = recientes.filter((id) => porId.has(id) && !fijados.has(id)).slice(0, 3);
    const yaListados = new Set(recientesIds);
    const items = [
      ...recientesIds.map((id) => porId.get(id)).map((p) => ({
        id: `proy:${p.id}`,
        label: `${p.nombre} (${p.codigo})`,
        auxiliaryData: { tarjeta: opcionProyecto(p), group: 'Recientes', aliases: [p.codigo, p.cliente ?? ''] },
      })),
      // Fijados (U23): su grupo encabeza la paleta; el resto va en «Proyectos».
      ...data.proyectos.filter((p) => fijados.has(p.id)).map((p) => ({
        id: `proy:${p.id}`,
        label: `${p.nombre} (${p.codigo})`,
        auxiliaryData: {
          tarjeta: opcionProyecto(p),
          group: 'Proyectos fijados',
          aliases: [p.codigo, p.cliente ?? '', ESTADO_PROYECTO_LABEL[p.estado] ?? ''],
        },
      })),
      // Las acciones van antes que proyectos y plan: si se escribe lo que se
      // quiere hacer («reporte»), la acción sale primero (U17 del loop de
      // ingreso).
      { id: 'act:nuevo-proyecto', label: 'Nuevo proyecto', auxiliaryData: { group: 'Acciones', aliases: ['crear proyecto', 'agregar proyecto'] } },
      { id: 'act:reunion', label: 'Empezar reunión de estatus', auxiliaryData: { group: 'Acciones', aliases: ['registrar reunión', 'reunión', 'estatus', 'lunes', 'nota'] } },
      { id: 'act:revisar', label: 'Ver lo que está por revisar', auxiliaryData: { group: 'Acciones', aliases: ['por revisar', 'pendientes', 'alertas', 'mi equipo'] } },
      { id: 'act:reporte', label: 'Ingresar reporte del día', auxiliaryData: { group: 'Acciones', aliases: ['reporte', 'pegar reporte', 'reporte diario', 'lo de hoy', 'pendientes del día'] } },
      { id: 'act:registrar', label: 'Escribir nota', auxiliaryData: { group: 'Acciones', aliases: ['nota', 'bitácora', 'registrar entrada', 'apunte'] } },
      { id: 'act:lecciones', label: 'Ver lecciones aprendidas', auxiliaryData: { group: 'Acciones', aliases: ['lecciones', 'aprendizajes', 'lecciones aprendidas', 'qué funcionó', 'mejorar'] } },
      ...(enTelefono ? [] : [{ id: 'act:atajos', label: 'Ver atajos de teclado', auxiliaryData: { group: 'Acciones', aliases: ['teclado', 'atajos', 'ayuda', 'shortcuts'] } }]),
      // Recuperar copias, exportar e importar se quedan para el iPad y el
      // computador (dueño, 13 dic 2026: en el iPhone, consultar y lo rápido).
      ...(enTelefono ? [] : [{ id: 'act:respaldos', label: 'Abrir historial de recuperación', auxiliaryData: { group: 'Acciones', aliases: ['backup', 'respaldo', 'restaurar'] } }]),
      // Las secciones antes que los módulos: «decisiones» debe abrir el
      // Decisiones y no el módulo que lo contiene.
      ...NAVIGATION_MODULES.flatMap((modulo) => seccionesDe(modulo).filter((seccion) => seccionEnMenu(data?.ajustes, modulo.id, seccion.id)).map((seccion) => ({
        id: `nav:${modulo.id}:${seccion.id}`,
        label: `${seccion.label} en ${antetituloDe(modulo.id, seccion.id) ?? modulo.label}`,
        auxiliaryData: {
          tarjeta: { label: seccion.label, Icon: iconos.seccion?.[`${modulo.id}:${seccion.id}`], detalle: `En ${antetituloDe(modulo.id, seccion.id) ?? modulo.label}` },
          group: 'Ir a',
          aliases: [...navigationSearchTerms(seccion), ...navigationSearchTerms(modulo)],
        },
      }))),
      ...NAVIGATION_MODULES.map((modulo) => ({
        id: `mod:${modulo.id}`,
        label: `${modulo.label}: ${DESCRIPCION_MODULO[modulo.id]}`,
        auxiliaryData: { tarjeta: { label: modulo.label, Icon: iconos.modulo?.[modulo.id], detalle: DESCRIPCION_MODULO[modulo.id] }, group: 'Ir a', aliases: navigationSearchTerms(modulo) },
      })),
      ...data.proyectos.filter((p) => !fijados.has(p.id) && !yaListados.has(p.id)).map((p) => ({
        id: `proy:${p.id}`,
        label: `${p.nombre} (${p.codigo})`,
        auxiliaryData: {
          tarjeta: opcionProyecto(p),
          group: 'Proyectos',
          aliases: [p.codigo, p.cliente ?? '', ESTADO_PROYECTO_LABEL[p.estado] ?? ''],
        },
      })),
      // Plan y entregables de los proyectos en marcha (U1): se buscan por su
      // nombre o por el del proyecto; abren su fila con el detalle.
      ...proyectosOperativos(data.proyectos).flatMap((p) => [
        ...(data.macros ?? []).filter((m) => m.proyectoId === p.id).map((m) => ({
          id: `macro:${p.id}:${m.id}`,
          label: `${m.nombre}, macro de ${p.codigo}, del ${fmtCorto(m.inicio)} al ${fmtCorto(m.fin)}`,
          auxiliaryData: {
            tarjeta: { label: m.nombre, detalle: `Macro de ${p.codigo}, del ${fmtCorto(m.inicio)} al ${fmtCorto(m.fin)}`, marca: 'macro' },
            group: 'Plan', aliases: [p.nombre, p.codigo, 'macro', ...nombresDe(responsablesDeActividad(m))],
          },
        })),
        ...(data.micros ?? []).filter((mi) => mi.proyectoId === p.id).map((mi) => ({
          id: `micro:${p.id}:${mi.id}`,
          label: `${mi.nombre}, micro de ${p.codigo}, el ${fmtCorto(mi.fecha)}`,
          auxiliaryData: {
            tarjeta: { label: mi.nombre, detalle: `Micro de ${p.codigo}, el ${fmtCorto(mi.fecha)}`, marca: 'micro' },
            group: 'Plan', aliases: [p.nombre, p.codigo, 'micro', ...nombresDe(responsablesDeActividad(mi))],
          },
        })),
        ...(p.entregables ?? []).map((e) => ({
          id: `ent:${p.id}:${e.id}`,
          label: `${e.nombre}, entregable de ${p.codigo}${fechaDeEntrega(e) ? `, el ${fmtCorto(e.fecha)}` : ''}`,
          auxiliaryData: {
            tarjeta: { label: e.nombre, detalle: `Entregable de ${p.codigo}${fechaDeEntrega(e) ? `, el ${fmtCorto(e.fecha)}` : ''}`, marca: 'proyecto', proyecto: p },
            group: 'Entregables', aliases: [p.nombre, p.codigo, 'entregable', ...nombresDe(responsablesDeEntregable(e))],
          },
        })),
      ]),
      // Notas (dic 2026): las 300 más recientes se buscan por su texto.
      ...[...(data.bitacora ?? [])]
        .filter((n) => n?.id && n.texto)
        .sort((a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')))
        .slice(0, 300)
        .map((n) => {
          const p = data.proyectos.find((x) => x.id === n.proyectoId);
          const texto = textoPlano(n.texto).replace(/\s+/g, ' ').trim();
          const corto = texto.length > 90 ? `${texto.slice(0, 89).trimEnd()}…` : texto;
          return {
            id: `nota:${n.proyectoId ?? ''}:${n.id}`,
            label: `${corto}, nota${p ? ` de ${p.codigo}` : ''}${n.fecha ? ` del ${fmtCorto(n.fecha)}` : ''}`,
            auxiliaryData: {
              tarjeta: { label: corto, detalle: `Nota${p ? ` de ${p.codigo}` : ''}${n.fecha ? `, ${fmtCorto(n.fecha)}` : ''}`, ...(p ? { marca: 'proyecto', proyecto: p } : {}) },
              group: 'Notas', aliases: [texto.slice(0, 400), ...(p ? [p.nombre, p.codigo] : []), 'nota'],
            },
          };
        }),
      // Oportunidades: solo con el módulo de indicadores encendido.
      ...(moduloActivo(data?.ajustes, 'indicadores') ? (data.oportunidades ?? []) : []).map((o) => ({
        id: `opp:${o.id}`,
        label: `${o.nombre} (${o.cliente || 'cliente por definir'})`,
        auxiliaryData: {
          tarjeta: { label: o.nombre, detalle: o.cliente || 'Cliente por definir' },
          group: 'Oportunidades',
          aliases: [o.estado ?? '', o.tipoCliente ?? '', o.enfoque ?? ''],
        },
      })),
      // Personas: llevan a su fila en Carga actual (o a Integrantes sin el módulo de equipo).
      ...responsablesActivos(data).map((persona) => ({
        id: `per:${persona.id}`,
        label: persona.nombre,
        auxiliaryData: { tarjeta: opcionPersona(persona), group: 'Personas', aliases: [ROL_LABEL[persona.rol] ?? '', 'persona', 'integrante'] },
      })),
      ...(enTelefono ? [] : [
        { id: 'act:exportar', label: 'Exportar los datos', auxiliaryData: { group: 'Acciones', aliases: ['JSON', 'descargar', 'copia'] } },
        { id: 'act:importar', label: 'Importar datos', auxiliaryData: { group: 'Acciones', aliases: ['JSON', 'subir', 'cargar'] } },
      ]),
    ];
    // El equipo no tiene notas, plan editable ni copias: ofrecérselos llevaba a
    // escribir algo que nunca se guardaba.
    const visibles = delEquipo ? items.filter((item) => paraElEquipo(item.id)) : items;
    // Las acciones llevan su icono, como los lugares y los proyectos.
    items.forEach((item) => {
      const [tipo, id] = item.id.split(':');
      if (tipo === 'act') item.auxiliaryData.tarjeta = { label: item.label, Icon: ICONO_ACCION[id] ?? IconActividades, accion: true };
      if (tipo === 'opp') item.auxiliaryData.tarjeta.Icon = IconOportunidades;
      if (tipo === 'nota' && !item.auxiliaryData.tarjeta.marca) item.auxiliaryData.tarjeta.Icon = IconBitacora;
    });
    const hoy = hoyISO();
    const plan = crearBusquedaDelPlan(data, { hoy, soloDe: delEquipo ? data.ajustes?.miResponsableId ?? 'nadie' : null });
    const filaDelPlan = (group) => (x) => ({
      id: `${x.kind}:${x.proyecto.id}:${x.id}`,
      label: `${x.nombre}, ${x.proyecto.codigo}, ${cuandoTermina(x, hoy)}`,
      auxiliaryData: { group, tarjeta: { label: x.nombre, detalle: `${cuandoTermina(x, hoy)}, ${x.proyecto.codigo}`, tarde: x.tarde, marca: 'proyecto', proyecto: x.proyecto } },
    });
    const porClave = new Map(visibles.map((item) => [item.id, item]));
    const preguntar = (q) => {
      const r = plan.preguntar(q);
      return r ? [...r.personas.map((id) => porClave.get(`per:${id}`)).filter(Boolean), ...r.filas.map(filaDelPlan(r.titulo))] : [];
    };
    const deProyectos = visibles.filter((item) => item.id.startsWith('proy:'));
    const operativos = new Set(proyectosOperativos(data.proyectos).map((p) => `proy:${p.id}`));
    const primeros = deProyectos.filter((item) => item.auxiliaryData.group !== 'Proyectos' || operativos.has(item.id)).slice(0, PROYECTOS_AL_ABRIR);
    return fuenteDeBusqueda(visibles, {
      inicio: [
        ...plan.alAbrir().map(filaDelPlan('Por terminar')),
        ...primeros,
        ...DE_TODOS_LOS_DIAS.map((id) => porClave.get(id)).filter(Boolean),
        // El equipo no tiene esas acciones: ve sus secciones.
        ...(delEquipo ? visibles.filter((item) => item.id.startsWith('nav:')) : []),
      ],
      alBuscar: (q) => { consulta.current = q; },
      frases: (q) => [...preguntar(q), ...(frases?.(q) ?? []).map((x) => ({
        id: x.clase === 'reunion' ? `frase:reunion:${x.texto}` : `frase:${x.proyecto.id}:${x.texto}`,
        label: `${x.titulo}, ${x.detalle}`,
        auxiliaryData: {
          tarjeta: { label: x.titulo, detalle: x.detalle, ...(x.clase === 'reunion' ? { Icon: IconSecReuniones, accion: true } : { marca: 'proyecto', proyecto: x.proyecto }) },
          group: x.clase === 'reunion' ? 'Agendar reunión' : 'Escribir en una nota',
        },
      }))],
    });
  }, [data.proyectos, data.macros, data.micros, data.bitacora, data.oportunidades, data.ajustes?.proyectosFijados, data.ajustes?.modulos, data.responsables, data.ajustes?.miResponsableId, delEquipo, recientes, iconos, enTelefono, frases]);

  const ejecutar = (id) => {
    onOpenChange(false);
    const [tipo, valor, detalle] = id.split(':');
    // Lo escrito puede llevar dos puntos ("a las 10:30").
    const frase = id.split(':').slice(2).join(':');
    if (tipo === 'frase' && valor === 'reunion') acciones.abrirResultado(`/gestion-area/reuniones?agendar=${encodeURIComponent(frase)}`);
    else if (tipo === 'frase') acciones.abrirResultado(`/gestion-area/bitacora?modo=escribir&proyecto=${encodeURIComponent(valor)}&frase=${encodeURIComponent(frase)}`);
    else if (tipo === 'mod') acciones.irAModulo(valor);
    else if (tipo === 'nav') acciones.abrirSeccion(valor, detalle);
    else if (tipo === 'proy') acciones.abrirResultado(`/proyectos/${encodeURIComponent(valor)}/ficha`);
    else if (tipo === 'opp') acciones.abrirPuerto('oportunidades', valor);
    // Una persona abre su ficha.
    else if (tipo === 'per') acciones.abrirResultado(rutaPersona(valor));
    else if (tipo === 'macro' || tipo === 'micro') acciones.abrirResultado(`/proyectos/${encodeURIComponent(valor)}/plan-trabajo?actividad=${tipo}:${encodeURIComponent(detalle)}`);
    else if (tipo === 'nota') acciones.abrirResultado(`/gestion-area/bitacora?modo=diario${valor ? `&proyecto=${encodeURIComponent(valor)}` : ''}&entrada=${encodeURIComponent(detalle)}`);
    else if (tipo === 'ent') acciones.abrirResultado(`/proyectos/${encodeURIComponent(valor)}/insumos-entregables?entregable=${encodeURIComponent(detalle)}`);
    else if (valor === 'nuevo-proyecto') acciones.nuevoProyecto();
    else if (valor === 'reunion') acciones.navegar('/gestion-area/reuniones?reunion=nueva');
    else if (valor === 'reporte') acciones.navegar('/gestion-area/reporte');
    else if (valor === 'revisar') acciones.navegar('/panorama/estado-alertas?alcance=mi-equipo');
    else if (valor === 'lecciones') acciones.navegar('/gestion-area/bitacora?modo=lecciones');
    else if (valor === 'registrar') acciones.navegar(RUTA_ESCRIBIR_NOTA);
    else if (valor === 'atajos') acciones.abrirAtajos?.();
    else if (valor === 'respaldos') acciones.abrirRespaldos();
    else if (valor === 'exportar') acciones.exportar();
    else if (valor === 'importar') acciones.importar();
  };

  // Al filtrar, la paleta de Astryx puede quedarse con un índice activo de la
  // lista anterior (aria-activedescendant apunta a una opción que ya no
  // existe) y Enter no hace nada. En ese caso Enter elige la primera visible.
  const alTeclearCaptura = (event) => {
    if (event.key !== 'Enter') return;
    const id = event.target?.getAttribute?.('aria-activedescendant');
    if (id && document.getElementById(id)) return;
    const primera = document.querySelector('dialog[open] [role="option"]');
    if (!primera) return;
    event.preventDefault();
    event.stopPropagation();
    primera.click();
  };

  // Con cada letra la marca vuelve al primer resultado: la paleta de Astryx la
  // dejaba donde estaba, o en lo que quedara bajo el puntero, y Enter abría otro.
  // Se repite a los 60 ms, cuando la lista ya cambió.
  const relojMarca = useRef(0);
  const alEscribir = (event) => {
    const campo = event.target;
    const marcar = () => { if (campo.isConnected && campo.value) campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })); };
    window.clearTimeout(relojMarca.current);
    requestAnimationFrame(marcar);
    relojMarca.current = window.setTimeout(marcar, 60);
  };

  return (
    <div className="paleta-teclado" onKeyDownCapture={alTeclearCaptura} onInput={alEscribir}>
    <CommandPalette
      isOpen={abierta}
      onOpenChange={onOpenChange}
      searchSource={source}
      label="Buscar"
      maxHeight={enTelefono ? '100%' : 'min(560px, 72dvh)'}
      input={enTelefono ? (
        <CommandPaletteInput
          placeholder="Proyectos, personas o acciones"
          endContent={<button type="button" className="paleta-cancelar" onClick={() => onOpenChange(false)}>Cancelar</button>}
        />
      ) : <CommandPaletteInput placeholder="Buscar en ArtTracker" />}
      footer={enTelefono
        ? <span className="paleta-pie-movil" hidden />
        : <span className="paleta-pie tnum"><span><kbd>↑</kbd><kbd>↓</kbd> Recorrer</span> <span><kbd>↵</kbd> Abrir</span> <span><kbd>Esc</kbd> Cerrar</span></span>}
      emptySearchText="Nada con ese nombre. Prueba con el código del proyecto o el nombre de una persona."
      emptyBootstrapText="Escribe para buscar."
      onValueChange={ejecutar}
      renderItem={(item) => (item.auxiliaryData?.tarjeta ? <OpcionTarjeta opcion={item.auxiliaryData.tarjeta} consulta={consulta.current} /> : item.label)}
    />
    </div>
  );
}
