// El reporte del día: una sola hoja para contar el día entero, con un título
// por proyecto, y al lado lo que pasó y lo que viene en cada uno (dueño, 23 dic:
// "toda la sección debe ponerse al día"). Es la misma vista de Escribir: lo que
// se escribe mueve el plan. Deja una nota tipo reporte en cada proyecto.
import { useCallback, useMemo, useState } from 'react';
import { BotonFlotar } from '../../components/AnotadorFlotante.jsx';
import PasoDePeriodo from '../../components/PasoDePeriodo.jsx';
import { PageHeader } from '../../components/ui.jsx';
import { borradoresDe, borrarBorrador, diaDelBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { hoyISO } from '../../lib/domain.js';
import { diaDeTrabajo } from '../../lib/momento-dia.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { desdeBorradorAnterior, diaPorProyecto, diasDelReporte, notasDelReporte, notasGenerales, reporteEnTexto } from '../../lib/reporte-del-dia.js';
import { estadoReportesDelDia } from '../../lib/reporte-equipo.js';
import { useAlCambiarDia, useDiaDeTrabajo } from '../../lib/use-dia-actual.js';
import CorregirNota from '../bitacora/escribir/CorregirNota.jsx';
import EscribirConPlan, { CLAVE_REPORTE } from '../bitacora/escribir/EscribirConPlan.jsx';
import DiasDelReporte from './DiasDelReporte.jsx';

const ANOTADOR = { tipo: 'reporte', titulo: 'Reporte del día', props: {} };
const CLAVE_ANTERIOR = 'arttracker:borrador-reunion-particular:reporte';

const CLAVE_SIN_DIA = 'arttracker:borrador-reporte';
const CON_TEXTO = { campos: ['texto'] };

// Lo que quedó a medio escribir con las versiones anteriores pasa a su día una vez.
function pasarBorradoresAnteriores(data) {
  const pasar = (clave, texto, borrador) => {
    const destino = `${CLAVE_REPORTE}${diaDelBorrador(borrador) ?? diaDeTrabajo(new Date()) ?? hoyISO()}`;
    if (texto && !leerBorrador(destino, CON_TEXTO)) guardarBorrador(destino, { texto, anclas: borrador.anclas ?? [] }, CON_TEXTO);
    borrarBorrador(clave);
  };
  const sinDia = leerBorrador(CLAVE_SIN_DIA, CON_TEXTO);
  if (sinDia) pasar(CLAVE_SIN_DIA, sinDia.texto, sinDia);
  const viejo = leerBorrador(CLAVE_ANTERIOR, { campos: ['textos', 'texto', 'sinProyecto'] });
  if (viejo) pasar(CLAVE_ANTERIOR, desdeBorradorAnterior(viejo, data.proyectos ?? []), { fecha: viejo.fecha });
}

// `flotante`: dentro del panel aparte o de su ventana, que ya tienen su título.
export default function ReporteDelDia({ data, mutate, flotante = false, onCerrar = null }) {
  // Pasada la medianoche todavía se cuenta el día que termina.
  const [fecha, setFecha] = useState(() => {
    pasarBorradoresAnteriores(data);
    return diaDeTrabajo(new Date()) ?? hoyISO();
  });
  const [corrigiendo, setCorrigiendo] = useState(null);
  // Abierto desde ayer: pasa al reporte de hoy, salvo que quede algo a medio
  // escribir o corregir en el de ayer.
  useAlCambiarDia(useDiaDeTrabajo(), (ayer, hoyDeTrabajo) => {
    if (fecha === ayer && !corrigiendo && !leerBorrador(`${CLAVE_REPORTE}${ayer}`, CON_TEXTO)) setFecha(hoyDeTrabajo);
  });
  // Deshacer un guardado de un día que ya no está abierto devuelve su borrador.
  const [devueltos, setDevueltos] = useState(0);
  const alDevolver = useCallback(() => setDevueltos((n) => n + 1), []);
  // Los otros días con algo escrito y sin guardar.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const conBorrador = useMemo(() => borradoresDe(CLAVE_REPORTE, CON_TEXTO).filter((dia) => dia !== fecha), [fecha, devueltos]);
  const hoy = hoyISO();
  const reporte = useMemo(() => {
    const guardadas = notasDelReporte(data, fecha);
    return {
      fecha, esHoy: fecha === hoy, generales: notasGenerales(data, fecha), guardadas, conNota: new Set(guardadas.map((n) => n.proyectoId)), filas: diaPorProyecto(data, { fecha }),
      personas: estadoReportesDelDia(data, fecha).personas, enTexto: () => reporteEnTexto(data, fecha), alCorregir: setCorrigiendo,
      titulo: fecha === hoy ? 'Hoy' : conDia(deIso(fecha)), alGuardar: onCerrar, alDevolver,
    };
  }, [data, fecha, hoy, onCerrar, alDevolver]);
  const dias = useMemo(() => diasDelReporte(data, { fecha, hoy }), [data, fecha, hoy]);
  const nota = corrigiendo ? data.bitacora.find((n) => n.id === corrigiendo) : null;
  const elegir = (dia) => { setCorrigiendo(null); setFecha(dia); };
  const tira = <DiasDelReporte {...dias} fecha={fecha} hoy={hoy} conBorrador={conBorrador} alElegir={elegir} />;
  return (
    <div className={`page-frame has-toolbar gestion-frame ${flotante ? 'dia-flotante' : ''}`.trim()}>
      {flotante ? tira : <PageHeader eyebrow="Notas" title="Reporte del día" action={<>{tira}<BotonFlotar anotador={ANOTADOR} /></>} />}
      <PasoDePeriodo vista="dia" periodo={fecha} raiz=".es-reporte" piezas=".np-derecha" soloCorre />
      {nota
        ? <CorregirNota key={nota.id} data={data} mutate={mutate} nota={nota} alTerminar={() => setCorrigiendo(null)} />
        : <EscribirConPlan key={`${fecha}:${devueltos}`} data={data} mutate={mutate} reporte={reporte} />}
    </div>
  );
}
