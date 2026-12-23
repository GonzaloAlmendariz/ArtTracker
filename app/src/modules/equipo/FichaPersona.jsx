// La ficha de una persona (?persona=ID en Equipo › Personas): quién es, cómo
// viene su semana, en qué está y cuándo, lo que le toca y su horario. Arriba,
// las caras del equipo para pasar de una a otra.
import { useEffect, useMemo, useRef } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../../app/ir-a.jsx';
import { RitmoSemanal } from '../../components/graficos-trabajo.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { Capsula, Destacado, Hueco } from '../../components/Piezas.jsx';
import { Avatar } from '../../components/ui.jsx';
import { horasHabituales } from '../../lib/availability.js';
import { cuandoCorto } from '../../lib/chat-panel.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { compromisosPorResponsable } from '../../lib/compromisos.js';
import { addDays, contar, fmtCorto, hoyISO, lunesDe, RESPONSABILIDAD_LABEL } from '../../lib/domain.js';
import { proximaEntregaDe, funcionesDePersona, semanasDePersona } from '../../lib/equipo-semanas.js';
import { ritmoSemanal } from '../../lib/graficos-trabajo.js';
import { IconAgregar, IconCopiar, IconEquipo } from '../../lib/icons.js';
import { directos, jefeDirecto } from '../../lib/jerarquia.js';
import { jornadaDe, textoJornada } from '../../lib/jornada.js';
import { miDia, rutaPersona, rutaProducto } from '../../lib/que-te-toca.js';
import ListaMiDia from './ListaMiDia.jsx';
import { cargoDe, fmtDias, MarcaTu, MedidorDias } from './piezas-equipo.jsx';
import SemanasPersona, { feriadosDeSemanas, Rombo, SEMANAS } from './SemanasPersona.jsx';
import './ficha-persona.css';

function Caras({ activos, persona, elegir }) {
  // En el teléfono la tira se desliza: la elegida queda a la vista.
  const ref = useRef(null);
  useEffect(() => {
    const tira = ref.current;
    const actual = tira?.querySelector('[aria-current="page"]');
    if (actual) tira.scrollLeft = actual.offsetLeft - (tira.clientWidth - actual.offsetWidth) / 2;
  }, [persona.id]);
  return (
    <nav className="fic-caras" ref={ref} aria-label="Personas del equipo">
      <button type="button" className="fic-cara fic-todos" onClick={() => elegir(null)}>
        <span className="fic-cara-todos"><IconEquipo aria-hidden="true" /></span><span>Todos</span>
      </button>
      {activos.map((p) => (
        <button key={p.id} type="button" className="fic-cara fila-tinte" aria-label={p.nombre} aria-current={p.id === persona.id ? 'page' : undefined} onClick={() => elegir(p.id)}>
          <Avatar resp={p} title="" /><span>{p.nombre}</span>
        </button>
      ))}
    </nav>
  );
}

const Bloque = ({ titulo, children, className = '' }) => (
  <section className={`panel fic-bloque ${className}`.trim()} aria-label={titulo}><h2>{titulo}</h2>{children}</section>
);

export default function FichaPersona({ data, persona, activos, carga, perfil, elegir, onEditar }) {
  const hoy = hoyISO();
  const irA = useIrA();
  const toast = useToast();
  const ir = (ruta) => irA(ruta);
  const linea = useMemo(() => semanasDePersona(data, persona.id, { hoy, semanas: SEMANAS }), [data, persona.id, hoy]);
  const sombras = useMemo(() => feriadosDeSemanas(data, hoy), [data, hoy]);
  const dia = useMemo(() => miDia(data, persona.id, hoy), [data, persona.id, hoy]);
  const entrega = useMemo(() => proximaEntregaDe(data, persona.id, hoy), [data, persona.id, hoy]);
  const funciones = useMemo(() => funcionesDePersona(data, persona.id), [data, persona.id]);
  const ritmo = useMemo(() => ritmoSemanal(data, persona.id, hoy), [data, persona.id, hoy]);
  // Lo que quedó a su nombre en las notas.
  const pendientes = useMemo(() => compromisosPorResponsable(data).get(persona.id) ?? [], [data, persona.id]);
  const porId = new Map(activos.map((p) => [p.id, p]));
  const jefe = porId.get(jefeDirecto(data, persona.id));
  const aCargo = directos(data, persona.id).map((id) => porId.get(id)).filter(Boolean);
  const grupo = (data.gruposEquipo ?? []).find((g) => g.id === persona.grupoId);
  const cargo = cargoDe(persona);
  const horas = horasHabituales(data.responsables, persona.id);
  const lunes = lunesDe(hoy);
  const excepciones = (data.disponibilidades ?? [])
    .filter((d) => d.responsableId === persona.id && d.semana >= lunes && d.horasDisponibles !== horas)
    .sort((a, b) => a.semana.localeCompare(b.semana));
  const copiarCorreo = async () => {
    try {
      await navigator.clipboard.writeText(persona.correo);
      toast({ body: 'Correo copiado', uniqueID: 'correo-copiado' });
    } catch {
      toast({ body: persona.correo, uniqueID: 'correo-copiado' });
    }
  };

  return (
    <div className="fic">
      <Caras activos={activos} persona={persona} elegir={elegir} />
      <div className="fic-cuerpo" key={persona.id}>
        <section className="panel fic-hero" aria-label={persona.nombre}>
          <div className="fic-quien">
            <Avatar resp={persona} title="" />
            <div>
              <h2>{persona.nombre}{perfil.yo?.id === persona.id && <MarcaTu />}</h2>
              {(cargo || grupo) && <p>{[cargo, grupo?.nombre].filter(Boolean).join(', ')}</p>}
              <div className="fic-contacto">
                {!cargo && <Hueco Icon={IconAgregar} onClick={() => onEditar(persona)}>Cargo</Hueco>}
                {persona.correo
                  ? <Capsula tipo="fecha" Icon={IconCopiar} onClick={copiarCorreo} title="Copiar el correo">{persona.correo}</Capsula>
                  : <Hueco Icon={IconAgregar} onClick={() => onEditar(persona)}>Correo</Hueco>}
              </div>
            </div>
          </div>
          <div className="fic-cifras">
            {carga && <div className="fic-cifra"><span>Esta semana</span><MedidorDias dias={carga.dias} capacidad={carga.capacidad} /></div>}
            {entrega && (
              <button type="button" className="fic-cifra fic-cifra-entrega" onClick={() => ir(rutaProducto(entrega.proyecto.id, entrega.id))}>
                <Destacado etiqueta={<><Rombo proyecto={entrega.proyecto} />Próxima entrega</>} valor={cuandoCorto(entrega.fecha, hoy)} />
                <small style={{ '--p-color': colorPintado(entrega.proyecto.color) }}><IconoProyecto proyecto={entrega.proyecto} size="micro" /><span>{entrega.nombre}</span></small>
              </button>
            )}
          </div>
        </section>

        <div className="fic-columnas">
          <div className="fic-principal">
            {(linea.filas.length > 0 || linea.despues > 0) && <Bloque titulo="Próximas semanas"><SemanasPersona linea={linea} sombras={sombras} hoy={hoy} navegar={ir} /></Bloque>}
            {dia.total + dia.avisadas.length === 0 ? <Bloque titulo="Lo que le toca"><p className="fic-nada">Nada pendiente</p></Bloque> : <div className="hoy-lectura"><div className="mi-dia">
              <ListaMiDia data={data} dia={dia} hoy={hoy} navegar={ir} titulo={`Lo que le toca a ${persona.nombre}`} cuanto="Cuánto le toca"
                cabeza={<h2 className="fic-titulo">Lo que le toca</h2>} />
            </div></div>}
          </div>
          <div className="fic-lado">
            {funciones.length > 0 && (
              <Bloque titulo="Funciones">
                <ul className="fic-proyectos">
                  {funciones.map(({ proyecto, funciones: suyas }) => (
                    <li key={proyecto.id}>
                      <button type="button" className="fila-tinte" style={{ '--p-color': colorPintado(proyecto.color) }} onClick={() => ir(`/proyectos/${encodeURIComponent(proyecto.id)}/plan-trabajo`)}>
                        <IconoProyecto proyecto={proyecto} />
                        <span>{proyecto.nombre}<small>{suyas.map((f) => RESPONSABILIDAD_LABEL[f] ?? f).join(', ')}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Bloque>
            )}
            {pendientes.length > 0 && (
              <Bloque titulo="Pendientes de notas">
                <ul className="fic-pendientes">
                  {pendientes.map((c) => (
                    <li key={c.id}>{c.etiqueta}{c.fecha && <small className="tnum" data-vencido={c.fecha < hoy ? '' : undefined}>{c.fecha < hoy ? `Era para el ${fmtCorto(c.fecha)}` : cuandoCorto(c.fecha, hoy)}</small>}</li>
                  ))}
                </ul>
              </Bloque>
            )}
            <Bloque titulo="Horario">
              <dl className="fic-datos">
                <div><dt>{textoJornada(jornadaDe(data, persona.id))}</dt><dd className="tnum">{fmtDias(horas)} horas por semana</dd></div>
                {excepciones.map((x) => (
                  <div key={x.semana}>
                    <dt>{x.semana === lunes ? 'Esta semana' : `Del ${fmtCorto(x.semana)} al ${fmtCorto(addDays(x.semana, 4))}`}</dt>
                    <dd className="tnum">{x.horasDisponibles ? contar(x.horasDisponibles, 'hora', 'horas') : 'No trabaja'}{x.motivo && `, ${x.motivo.toLowerCase()}`}</dd>
                  </div>
                ))}
              </dl>
            </Bloque>
            {(jefe || aCargo.length > 0) && (
              <Bloque titulo="Estructura">
                <dl className="fic-datos fic-estructura">
                  {jefe && <div><dt>Responde a</dt><dd><Capsula tipo="persona" persona={jefe} onClick={() => ir(rutaPersona(jefe.id))} /></dd></div>}
                  {aCargo.length > 0 && <div><dt>A su cargo</dt><dd>{aCargo.map((p) => <Capsula key={p.id} tipo="persona" persona={p} onClick={() => ir(rutaPersona(p.id))} />)}</dd></div>}
                </dl>
              </Bloque>
            )}
            {ritmo?.total > 0 && <section className="panel fic-bloque"><RitmoSemanal ritmo={ritmo} quien={persona.nombre} titulo="Terminado por semana" /></section>}
          </div>
        </div>
      </div>
    </div>
  );
}
