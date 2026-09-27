// Paleta de comandos (⌘K / Ctrl+K): saltar a módulos, proyectos y acciones.
// Astryx bajo la identidad ArtTracker (D6); textos es-PE en input y pie propios.
import { useMemo } from 'react';
import { CommandPalette, CommandPaletteInput } from '@astryxdesign/core/CommandPalette';
import { createStaticSource } from '@astryxdesign/core/Typeahead';
import { ESTADO_PROYECTO_LABEL, fmtCorto } from '../lib/domain.js';
import { proyectosOperativos } from '../lib/project-lifecycle.js';
import { NAVIGATION_MODULES, navigationSearchTerms } from '../app/navigation.js';
import { OpcionTarjeta, opcionProyecto } from './OpcionTarjeta.jsx';
import './paleta.css';

const DESCRIPCION_MODULO = {
  panorama: 'fechas clave, avance y alertas de la cartera',
  proyectos: 'alcance, equipo, plan y control',
  calendario: 'compromisos y conflictos',
  equipo: 'personas, funciones y directorio',
  capacidad: 'diagnóstico y ajustes',
  bitacora: 'registro y seguimiento',
  'gestion-area': 'bitácora, reuniones y decisiones',
};

const seccionesDe = (modulo) => modulo.items.flatMap((item) => (
  item.kind === 'group' ? item.items : [item]
));

export default function Paleta({ abierta, onOpenChange, data, acciones }) {
  const source = useMemo(() => {
    const fijados = new Set(data.ajustes?.proyectosFijados ?? []);
    const items = [
      // Fijados (U23): su grupo encabeza la paleta; el resto va en «Proyectos».
      ...data.proyectos.filter((p) => fijados.has(p.id)).map((p) => ({
        id: `proy:${p.id}`,
        label: `${p.nombre} · ${p.codigo}`,
        auxiliaryData: {
          tarjeta: opcionProyecto(p),
          group: 'Proyectos fijados',
          aliases: [p.codigo, p.cliente ?? '', ESTADO_PROYECTO_LABEL[p.estado] ?? ''],
        },
      })),
      ...NAVIGATION_MODULES.map((modulo) => ({
        id: `mod:${modulo.id}`,
        label: `${modulo.label} — ${DESCRIPCION_MODULO[modulo.id]}`,
        auxiliaryData: { tarjeta: { label: modulo.label, detalle: DESCRIPCION_MODULO[modulo.id] }, group: 'Módulos', aliases: navigationSearchTerms(modulo) },
      })),
      ...NAVIGATION_MODULES.flatMap((modulo) => seccionesDe(modulo).map((seccion) => ({
        id: `nav:${modulo.id}:${seccion.id}`,
        label: `${seccion.label} — ${modulo.label}`,
        auxiliaryData: {
          tarjeta: { label: seccion.label, detalle: `En ${modulo.label}` },
          group: 'Destinos',
          aliases: [...navigationSearchTerms(seccion), ...navigationSearchTerms(modulo)],
        },
      }))),
      ...data.proyectos.filter((p) => !fijados.has(p.id)).map((p) => ({
        id: `proy:${p.id}`,
        label: `${p.nombre} · ${p.codigo}`,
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
          label: `${m.nombre} — macro de ${p.codigo} · ${fmtCorto(m.inicio)} → ${fmtCorto(m.fin)}`,
          auxiliaryData: {
            tarjeta: { label: m.nombre, detalle: `Macro de ${p.codigo}, del ${fmtCorto(m.inicio)} al ${fmtCorto(m.fin)}`, marca: 'macro' },
            group: 'Plan de trabajo', aliases: [p.nombre, p.codigo, 'macro'],
          },
        })),
        ...(data.micros ?? []).filter((mi) => mi.proyectoId === p.id).map((mi) => ({
          id: `micro:${p.id}:${mi.id}`,
          label: `${mi.nombre} — micro de ${p.codigo} · ${fmtCorto(mi.fecha)}`,
          auxiliaryData: {
            tarjeta: { label: mi.nombre, detalle: `Micro de ${p.codigo}, el ${fmtCorto(mi.fecha)}`, marca: 'micro' },
            group: 'Plan de trabajo', aliases: [p.nombre, p.codigo, 'micro'],
          },
        })),
        ...(p.entregables ?? []).map((e) => ({
          id: `ent:${p.id}:${e.id}`,
          label: `${e.nombre} — entregable de ${p.codigo}${e.fecha ? ` · ${fmtCorto(e.fecha)}` : ''}`,
          auxiliaryData: {
            tarjeta: { label: e.nombre, detalle: `Entregable de ${p.codigo}${e.fecha ? `, el ${fmtCorto(e.fecha)}` : ''}`, marca: 'proyecto', proyecto: p },
            group: 'Entregables', aliases: [p.nombre, p.codigo, 'entregable'],
          },
        })),
      ]),
      ...(data.oportunidades ?? []).map((o) => ({
        id: `opp:${o.id}`,
        label: `${o.nombre} · ${o.cliente || 'Cliente por definir'}`,
        auxiliaryData: {
          tarjeta: { label: o.nombre, detalle: o.cliente || 'Cliente por definir' },
          group: 'Oportunidades',
          aliases: [o.estado ?? '', o.tipoCliente ?? '', o.enfoque ?? ''],
        },
      })),
      { id: 'act:nuevo-proyecto', label: 'Nuevo proyecto', auxiliaryData: { group: 'Acciones', aliases: ['crear proyecto', 'agregar proyecto'] } },
      { id: 'act:reunion', label: 'Registrar reunión de estatus', auxiliaryData: { group: 'Acciones', aliases: ['reunión', 'estatus', 'lunes', 'nota'] } },
      { id: 'act:revisar', label: 'Ver lo que está por revisar', auxiliaryData: { group: 'Acciones', aliases: ['por revisar', 'pendientes', 'alertas', 'mi equipo'] } },
      { id: 'act:registrar', label: 'Registrar entrada de bitácora', auxiliaryData: { group: 'Acciones' } },
      { id: 'act:atajos', label: 'Ver atajos de teclado', auxiliaryData: { group: 'Acciones', aliases: ['teclado', 'atajos', 'ayuda', 'shortcuts'] } },
      { id: 'act:catalogos', label: 'Editar catálogos (categorías y estados)', auxiliaryData: { group: 'Acciones' } },
      { id: 'act:respaldos', label: 'Abrir historial de recuperación', auxiliaryData: { group: 'Acciones', aliases: ['backup', 'respaldo', 'restaurar'] } },
      { id: 'act:corte', label: 'Exportar informe de cartera a PDF', auxiliaryData: { group: 'Acciones', aliases: ['informe', 'reporte', 'dirección', 'corte ejecutivo'] } },
      { id: 'act:exportar', label: 'Exportar datos a JSON', auxiliaryData: { group: 'Acciones' } },
      { id: 'act:importar', label: 'Importar datos desde JSON', auxiliaryData: { group: 'Acciones' } },
    ];
    return createStaticSource(items, {
      keywords: (item) => item.auxiliaryData?.aliases ?? [],
    });
  }, [data.proyectos, data.macros, data.micros, data.oportunidades, data.ajustes?.proyectosFijados]);

  const ejecutar = (id) => {
    onOpenChange(false);
    const [tipo, valor, detalle] = id.split(':');
    if (tipo === 'mod') acciones.irAModulo(valor);
    else if (tipo === 'nav') acciones.abrirSeccion(valor, detalle);
    else if (tipo === 'proy') acciones.abrirProyecto(valor);
    else if (tipo === 'opp') acciones.abrirPuerto('oportunidades', valor);
    else if (tipo === 'macro' || tipo === 'micro') acciones.navegar(`/proyectos/${encodeURIComponent(valor)}/plan-trabajo?actividad=${tipo}:${encodeURIComponent(detalle)}`);
    else if (tipo === 'ent') acciones.navegar(`/proyectos/${encodeURIComponent(valor)}/insumos-entregables?entregable=${encodeURIComponent(detalle)}`);
    else if (valor === 'nuevo-proyecto') acciones.navegar('/proyectos?nuevo=1');
    else if (valor === 'reunion') acciones.navegar('/gestion-area/reuniones?registrar=estatus');
    else if (valor === 'revisar') acciones.navegar('/panorama/estado-alertas?alcance=mi-equipo');
    else if (valor === 'registrar') acciones.abrirBitacora(null);
    else if (valor === 'catalogos') acciones.abrirCatalogos();
    else if (valor === 'atajos') acciones.abrirAtajos?.();
    else if (valor === 'respaldos') acciones.abrirRespaldos();
    else if (valor === 'corte') acciones.corteEjecutivo();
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

  return (
    <div className="paleta-teclado" onKeyDownCapture={alTeclearCaptura}>
    <CommandPalette
      isOpen={abierta}
      onOpenChange={onOpenChange}
      searchSource={source}
      label="Paleta de comandos"
      input={<CommandPaletteInput placeholder="Busca un proyecto, macro, micro, entregable o acción…" />}
      footer={<span className="paleta-pie tnum">↑↓ navegar · ⏎ abrir · esc cerrar</span>}
      emptySearchText="Nada con ese nombre — prueba con el código del proyecto."
      emptyBootstrapText="Escribe para buscar."
      onValueChange={ejecutar}
      renderItem={(item) => (item.auxiliaryData?.tarjeta ? <OpcionTarjeta opcion={item.auxiliaryData.tarjeta} /> : item.label)}
    />
    </div>
  );
}
