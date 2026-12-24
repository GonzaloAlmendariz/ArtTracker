import { useEffect, useMemo } from 'react';
import { Selector } from '@astryxdesign/core/Selector';
import { useStore } from '../../lib/store.jsx';
import { hoyISO } from '../../lib/domain.js';
import { esVistaDelEquipo } from '../../lib/como-equipo.js';
import { miDia, personaDelEspacio } from '../../lib/que-te-toca.js';
import { Cifras, PageHeader } from '../../components/ui.jsx';
import TareaDelEquipo from '../../components/TareaDelEquipo.jsx';
import AvisoPorGuardar from '../../components/AvisoPorGuardar.jsx';
import ListaMiDia from './ListaMiDia.jsx';
import { PreguntaSemanal, ReporteDelDia, useRutinas } from './RutinasDelEquipo.jsx';
import { personaDemoRecordada, recordarPersonaDemo, usePersonaSesion } from '../../lib/use-persona-sesion.js';
import { useConsultaMedios } from '../../lib/use-en-telefono.js';
import '../puerto/hoy.css';
import AvisarAusencia from './AvisarAusencia.jsx';
import './tu-espacio.css';

export { usePersonaSesion };

const fechaConDia = (iso) => {
  const texto = new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// Mi día (vistas por rol, 16 dic, E1): lo que le toca a cada persona, en una
// sola lista. Arriba el reporte del día; debajo actividades y productos
// juntos, cada uno una vez, por cuándo le tocan. Lo que cambió vive en
// Novedades. Es la vista del equipo: coordinación ve lo mismo, con más, en la
// ficha de cada persona (Equipo › Personas).
export default function TuEspacio({ navegar, persona: elegida = null, onPersona, tarea = null, onTarea = null }) {
  const { data, accionDelEquipo } = useStore();
  const hoy = hoyISO();
  const sesion = usePersonaSesion();
  const equipo = esVistaDelEquipo(data);
  // Regla del dueño (15 dic): en la vista del equipo cada persona ve solo su
  // propio espacio. (La demo ?demo=equipo, solo en desarrollo, deja elegir
  // para revisar la pantalla.)
  const puedeElegir = Boolean(onPersona) && Boolean(import.meta.env?.DEV) && !sesion;
  const personaId = personaDelEspacio(data, {
    elegida: puedeElegir ? (elegida ?? personaDemoRecordada()) : null, sesion, demo: Boolean(import.meta.env?.DEV),
  });
  useEffect(() => { if (puedeElegir && personaId) recordarPersonaDemo(personaId); }, [puedeElegir, personaId]);
  const activas = useMemo(() => (data.responsables ?? []).filter((r) => r.estado !== 'retirado'), [data.responsables]);
  const persona = activas.find((r) => r.id === personaId) ?? null;
  const dia = useMemo(() => miDia(data, personaId, hoy), [data, personaId, hoy]);
  // Pregunta semanal y reporte del día (tanda 12): solo en la vista del
  // equipo, de la persona de la sesión (en la demo, la elegida).
  const conRutinas = equipo && Boolean(accionDelEquipo) && Boolean(persona);
  const [rutinas, recargarRutinas] = useRutinas(conRutinas ? personaId : null);
  // Lo ya enviado o respondido baja al final y las tareas suben (23 dic). En pantalla
  // ancha va al lado y no estorba. La pregunta sube el día de la reunión.
  const ancha = useConsultaMedios('(min-width: 1200px)');
  const reporteAlFinal = !ancha && Boolean(rutinas?.reporte?.enviado);
  const preguntaAlFinal = !ancha && Boolean(rutinas?.pregunta?.proyectos?.length) && (rutinas.pregunta.cierra?.dia > hoy
    || !rutinas.pregunta.proyectos.some((p) => p.actividades?.length && !p.respuesta));
  const pregunta = conRutinas && <PreguntaSemanal pregunta={rutinas?.pregunta} accion={accionDelEquipo} personaId={personaId} alResponder={recargarRutinas} />;
  const reporte = conRutinas && <ReporteDelDia reporte={rutinas?.reporte} accion={accionDelEquipo} personaId={personaId} alEnviar={recargarRutinas} />;

  const elegir = puedeElegir && (
    <Selector
      label="Ver el espacio de"
      isLabelHidden
      placeholder="Elige a una persona"
      options={activas.map((r) => ({ value: r.id, label: r.nombre }))}
      value={personaId ?? ''}
      onChange={(v) => onPersona(v || null)}
    />
  );

  return (
    <div className="page-frame tu-espacio-frame">
      <PageHeader
        eyebrow={fechaConDia(hoy)}
        title="Mi día"
        meta={persona ? <Cifras items={[
          dia.productos > 0 && { valor: dia.productos, etiqueta: dia.productos === 1 ? 'producto a cargo' : 'productos a cargo' },
          dia.enRevision > 0 && { valor: dia.enRevision, etiqueta: 'en revisión' },
        ]} /> : null}
        action={persona && activas.length > 1 ? elegir : null}
      />
      {conRutinas && tarea && <TareaDelEquipo key={tarea} clave={tarea} personaId={personaId} navegar={navegar} onCerrar={() => onTarea?.(null)} />}
      <div className="page-frame-body es-workbench">
        <div className="tu-espacio hoy-lectura">
          {equipo && <AvisoPorGuardar />}
          {!persona ? (
            <section className="panel tu-espacio-sin-persona">
              <p className="hoy-vacio">{puedeElegir ? 'Elige de quién es el espacio para ver lo que le toca.' : 'Tu cuenta todavía no está unida a una persona del equipo. Pídeselo a coordinación.'}</p>
              {puedeElegir && activas.length > 0 && <div className="tu-espacio-elegir">{elegir}</div>}
            </section>
          ) : (
            <div className="lista-lectura mi-dia">
              {conRutinas && (
                <div className="mi-dia-lado">
                  {!reporteAlFinal && reporte}
                  {!preguntaAlFinal && pregunta}
                  <AvisarAusencia data={data} personaId={personaId} accion={accionDelEquipo} hoy={hoy} />
                </div>
              )}
              <ListaMiDia key={personaId} data={data} dia={dia} hoy={hoy} personaId={conRutinas ? personaId : null} navegar={navegar} onTarea={conRutinas ? onTarea : null} />
              {reporteAlFinal && reporte}
              {preguntaAlFinal && pregunta}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
