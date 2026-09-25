// Paleta de comandos (⌘K / Ctrl+K): saltar a módulos, proyectos y acciones.
// Astryx bajo la identidad ArtTracker (D6); textos es-PE en input y pie propios.
import { useMemo } from 'react';
import { CommandPalette, CommandPaletteInput } from '@astryxdesign/core/CommandPalette';
import { createStaticSource } from '@astryxdesign/core/Typeahead';
import { ESTADO_PROYECTO_LABEL } from '../lib/domain.js';
import { NAVIGATION_MODULES, navigationSearchTerms } from '../app/navigation.js';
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
          group: 'Proyectos fijados',
          aliases: [p.codigo, p.cliente ?? '', ESTADO_PROYECTO_LABEL[p.estado] ?? ''],
        },
      })),
      ...NAVIGATION_MODULES.map((modulo) => ({
        id: `mod:${modulo.id}`,
        label: `${modulo.label} — ${DESCRIPCION_MODULO[modulo.id]}`,
        auxiliaryData: { group: 'Módulos', aliases: navigationSearchTerms(modulo) },
      })),
      ...NAVIGATION_MODULES.flatMap((modulo) => seccionesDe(modulo).map((seccion) => ({
        id: `nav:${modulo.id}:${seccion.id}`,
        label: `${seccion.label} — ${modulo.label}`,
        auxiliaryData: {
          group: 'Destinos',
          aliases: [...navigationSearchTerms(seccion), ...navigationSearchTerms(modulo)],
        },
      }))),
      ...data.proyectos.filter((p) => !fijados.has(p.id)).map((p) => ({
        id: `proy:${p.id}`,
        label: `${p.nombre} · ${p.codigo}`,
        auxiliaryData: {
          group: 'Proyectos',
          aliases: [p.codigo, p.cliente ?? '', ESTADO_PROYECTO_LABEL[p.estado] ?? ''],
        },
      })),
      ...(data.oportunidades ?? []).map((o) => ({
        id: `opp:${o.id}`,
        label: `${o.nombre} · ${o.cliente || 'Cliente por definir'}`,
        auxiliaryData: {
          group: 'Oportunidades',
          aliases: [o.estado ?? '', o.tipoCliente ?? '', o.enfoque ?? ''],
        },
      })),
      { id: 'act:registrar', label: 'Registrar entrada de bitácora', auxiliaryData: { group: 'Acciones' } },
      { id: 'act:catalogos', label: 'Editar catálogos (categorías y estados)', auxiliaryData: { group: 'Acciones' } },
      { id: 'act:respaldos', label: 'Abrir historial de recuperación', auxiliaryData: { group: 'Acciones', aliases: ['backup', 'respaldo', 'restaurar'] } },
      { id: 'act:corte', label: 'Exportar informe de cartera a PDF', auxiliaryData: { group: 'Acciones', aliases: ['informe', 'reporte', 'dirección', 'corte ejecutivo'] } },
      { id: 'act:exportar', label: 'Exportar datos a JSON', auxiliaryData: { group: 'Acciones' } },
      { id: 'act:importar', label: 'Importar datos desde JSON', auxiliaryData: { group: 'Acciones' } },
    ];
    return createStaticSource(items, {
      keywords: (item) => item.auxiliaryData?.aliases ?? [],
    });
  }, [data.proyectos, data.oportunidades, data.ajustes?.proyectosFijados]);

  const ejecutar = (id) => {
    onOpenChange(false);
    const [tipo, valor, detalle] = id.split(':');
    if (tipo === 'mod') acciones.irAModulo(valor);
    else if (tipo === 'nav') acciones.abrirSeccion(valor, detalle);
    else if (tipo === 'proy') acciones.abrirProyecto(valor);
    else if (tipo === 'opp') acciones.abrirPuerto('oportunidades', valor);
    else if (valor === 'registrar') acciones.abrirBitacora(null);
    else if (valor === 'catalogos') acciones.abrirCatalogos();
    else if (valor === 'respaldos') acciones.abrirRespaldos();
    else if (valor === 'corte') acciones.corteEjecutivo();
    else if (valor === 'exportar') acciones.exportar();
    else if (valor === 'importar') acciones.importar();
  };

  return (
    <CommandPalette
      isOpen={abierta}
      onOpenChange={onOpenChange}
      searchSource={source}
      label="Paleta de comandos"
      input={<CommandPaletteInput placeholder="Salta a un módulo, proyecto o acción…" />}
      footer={<span className="paleta-pie tnum">↑↓ navegar · ⏎ abrir · esc cerrar</span>}
      emptySearchText="Nada con ese nombre — prueba con el código del proyecto."
      emptyBootstrapText="Escribe para buscar."
      onValueChange={ejecutar}
    />
  );
}
