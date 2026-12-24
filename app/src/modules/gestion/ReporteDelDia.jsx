// El reporte del día: una sola hoja para contar el día entero, con un título
// por proyecto, y al lado lo que pasó y lo que viene en cada uno (dueño, 23 dic:
// "toda la sección debe ponerse al día"). Es la misma vista de Escribir: lo que
// se escribe mueve el plan. Deja una nota tipo reporte en cada proyecto.
import { useMemo, useState } from 'react';
import { BotonFlotar } from '../../components/AnotadorFlotante.jsx';
import PasoDePeriodo from '../../components/PasoDePeriodo.jsx';
import { PageHeader } from '../../components/ui.jsx';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { hoyISO } from '../../lib/domain.js';
import { diaDeTrabajo } from '../../lib/momento-dia.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { desdeBorradorAnterior, diaPorProyecto, diasDelReporte, notasDelReporte, notasGenerales, reporteEnTexto } from '../../lib/reporte-del-dia.js';
import { estadoReportesDelDia } from '../../lib/reporte-equipo.js';
import CorregirNota from '../bitacora/escribir/CorregirNota.jsx';
import EscribirConPlan, { CLAVE_REPORTE } from '../bitacora/escribir/EscribirConPlan.jsx';
import DiasDelReporte from './DiasDelReporte.jsx';

const ANOTADOR = { tipo: 'reporte', titulo: 'Reporte del día', props: {} };
const CLAVE_ANTERIOR = 'arttracker:borrador-reunion-particular:reporte';

// Lo que quedó a medio escribir con la vista anterior pasa a la hoja una vez.
function pasarBorradorAnterior(data) {
  const viejo = leerBorrador(CLAVE_ANTERIOR, { campos: ['textos', 'texto', 'sinProyecto'] });
  if (!viejo) return;
  const texto = desdeBorradorAnterior(viejo, data.proyectos ?? []);
  if (texto && !leerBorrador(CLAVE_REPORTE, { campos: ['texto'] })) guardarBorrador(CLAVE_REPORTE, { texto, fecha: viejo.fecha, anclas: [] });
  borrarBorrador(CLAVE_ANTERIOR);
}

// `flotante`: dentro del panel aparte o de su ventana, que ya tienen su título.
export default function ReporteDelDia({ data, mutate, flotante = false, onCerrar = null }) {
  // Pasada la medianoche todavía se cuenta el día que termina.
  const [fecha, setFecha] = useState(() => {
    pasarBorradorAnterior(data);
    return leerBorrador(CLAVE_REPORTE, { campos: ['texto'] })?.fecha ?? diaDeTrabajo(new Date()) ?? hoyISO();
  });
  const [corrigiendo, setCorrigiendo] = useState(null);
  const hoy = hoyISO();
  const reporte = useMemo(() => {
    const guardadas = notasDelReporte(data, fecha);
    return {
      fecha, esHoy: fecha === hoy, generales: notasGenerales(data, fecha), guardadas, conNota: new Set(guardadas.map((n) => n.proyectoId)), filas: diaPorProyecto(data, { fecha }),
      personas: estadoReportesDelDia(data, fecha).personas, enTexto: () => reporteEnTexto(data, fecha), alCorregir: setCorrigiendo,
      titulo: fecha === hoy ? 'Hoy' : conDia(deIso(fecha)), alGuardar: onCerrar,
    };
  }, [data, fecha, hoy, onCerrar]);
  const dias = useMemo(() => diasDelReporte(data, { fecha, hoy }), [data, fecha, hoy]);
  const nota = corrigiendo ? data.bitacora.find((n) => n.id === corrigiendo) : null;
  const elegir = (dia) => { setCorrigiendo(null); setFecha(dia); };
  const tira = <DiasDelReporte {...dias} fecha={fecha} hoy={hoy} alElegir={elegir} />;
  return (
    <div className={`page-frame has-toolbar gestion-frame ${flotante ? 'dia-flotante' : ''}`.trim()}>
      {flotante ? tira : <PageHeader eyebrow="Notas" title="Reporte del día" action={<>{tira}<BotonFlotar anotador={ANOTADOR} /></>} />}
      <PasoDePeriodo vista="dia" periodo={fecha} raiz=".es-reporte" piezas=".np-derecha" soloCorre />
      {nota
        ? <CorregirNota key={nota.id} data={data} mutate={mutate} nota={nota} alTerminar={() => setCorrigiendo(null)} />
        : <EscribirConPlan data={data} mutate={mutate} reporte={reporte} />}
    </div>
  );
}
