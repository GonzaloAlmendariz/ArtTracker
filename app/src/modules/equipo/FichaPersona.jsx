// La ficha de una persona (?persona=ID en Equipo › Personas): quién es, cómo
// viene su semana, en qué está y cuándo, lo que le toca y su horario. Arriba,
// las caras del equipo para pasar de una a otra.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../../app/ir-a.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { CambioDeDias, Capsula, Destacado, Hueco } from '../../components/Piezas.jsx';
import PasarAlPlan from '../../components/PasarAlPlan.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { Avatar } from '../../components/ui.jsx';
import { diasLibresDe, horasHabituales, textoDias } from '../../lib/availability.js';
import { rutaDeNota } from '../../lib/chat-avisos.js';
import { cuandoCorto } from '../../lib/chat-panel.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { compromisosPorResponsable } from '../../lib/compromisos.js';
import { addDays, contar, fmtCorto, hoyISO, lunesDe, RESPONSABILIDAD_LABEL } from '../../lib/domain.js';
import { proximaEntregaDe, funcionesDePersona, semanasDePersona } from '../../lib/equipo-semanas.js';
import { cambiosDeFecha, hechoDesdeElLunes } from '../../lib/ficha-persona.js';
import { IconActividades, IconAgregar, IconCopiar, IconEditar, IconEntregable, IconEquipo } from '../../lib/icons.js';
import { directos, jefeDirecto } from '../../lib/jerarquia.js';
import { jornadaDe, textoJornada } from '../../lib/jornada.js';
import { miDia, rutaActividad, rutaPersona, rutaProducto } from '../../lib/que-te-toca.js';
import { CURVA_REACOMODO, movimientoReducido } from '../../lib/reacomodo.js';
import AnotarEnFicha from './AnotarEnFicha.jsx';
import CambiosDeFecha from './CambiosDeFecha.jsx';
import ListaMiDia from './ListaMiDia.jsx';
import { cargoDe, fmtDias, MarcaTu, MedidorDias } from './piezas-equipo.jsx';
import QuienLaToma, { SobraBoton } from './QuienLaToma.jsx';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import SemanasPersona, { feriadosDeSemanas, Rombo, SEMANAS } from './SemanasPersona.jsx';
import TrabajoLibre from './TrabajoLibre.jsx';
import { alInicio, llegarCara, recordarCaras } from './viaje-ficha.js';
import './ficha-persona.css';

function Caras({ activos, persona, elegir }) {
  // En el teléfono la tira se desliza: la elegida queda a la vista.
  const ref = useRef(null);
  useEffect(() => {
    const tira = ref.current;
    const actual = tira?.querySelector('[aria-current="page"]');
    if (actual) tira.scrollLeft = actual.offsetLeft - (tira.clientWidth - actual.offsetWidth) / 2;
  }, [persona.id]);
  // La marca se desliza hasta la elegida; la primera vez aparece en su sitio.
  const [marca, setMarca] = useState(null);
  useLayoutEffect(() => {
    const actual = ref.current?.querySelector('[aria-current="page"]');
    if (!actual) return undefined;
    const medir = () => setMarca({ left: actual.offsetLeft, width: actual.offsetWidth });
    medir();
    const observa = new ResizeObserver(medir);
    observa.observe(actual);
    observa.observe(ref.current);
    return () => observa.disconnect();
  }, [persona.id]);
  return (
    <nav className="fic-caras" ref={ref} aria-label="Personas del equipo">
      {marca && <i className="fic-marca" style={marca} aria-hidden="true" />}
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

const Bloque = ({ titulo, accion = null, children, className = '' }) => (
  <section className={`panel fic-bloque ${className}`.trim()} aria-label={titulo}>{accion ? <header><h2>{titulo}</h2>{accion}</header> : <h2>{titulo}</h2>}{children}</section>
);

// Las barras del mismo proyecto se estiran desde donde las tenía la persona anterior.
const barrasDe = (raiz) => new Map([...raiz.querySelectorAll('.sem[data-grande] .sem-renglon[data-proyecto]')]
  .map((r) => [r.dataset.proyecto, [...r.querySelectorAll('.sem-barra')].map((b) => ({ left: b.style.left, width: b.style.width }))]));
function estirarBarras(raiz, antes) {
  for (const [proyecto, previas] of antes) {
    const fila = raiz.querySelector(`.sem[data-grande] .sem-renglon[data-proyecto="${CSS.escape(proyecto)}"]`);
    fila?.querySelectorAll('.sem-barra').forEach((barra, i) => {
      if (!previas[i]) return;
      barra.style.animation = 'none';
      barra.animate([previas[i], { left: barra.style.left, width: barra.style.width }], { duration: 360, easing: CURVA_REACOMODO });
    });
  }
}

// Con las flechas del teclado, o deslizando sobre su cabecera, se pasa a la
// persona de al lado.
function usePasarDePersona(activos, persona, elegir) {
  const vecina = (paso) => activos[activos.findIndex((p) => p.id === persona.id) + paso]?.id;
  const ultima = useRef(null);
  ultima.current = (paso) => { const id = vecina(paso); if (id) elegir(id); };
  useEffect(() => {
    const tecla = (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable], [role="radio"], [role="tab"], [role="menu"], dialog') || [...document.querySelectorAll('dialog[open], [role="menu"]')].some((x) => x.checkVisibility())) return;
      e.preventDefault();
      ultima.current(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  const toque = useRef(null);
  return {
    onTouchStart: (e) => { toque.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; },
    onTouchEnd: (e) => {
      if (!toque.current) return;
      const x = e.changedTouches[0].clientX - toque.current.x;
      const y = e.changedTouches[0].clientY - toque.current.y;
      toque.current = null;
      if (Math.abs(x) > 56 && Math.abs(x) > 2 * Math.abs(y)) ultima.current(x < 0 ? 1 : -1);
    },
  };
}

export default function FichaPersona({ data, persona, activos, carga, perfil, elegir, onEditar, mutate = null, acciones = null }) {
  // La pregunta de quién toma una actividad es de esta persona: al pasar a otra, se cierra.
  const [tomaDe, setTomaDe] = useState(null);
  const [previa, setPrevia] = useState(null);
  // Lo que se está escribiendo en "Anotar", ya dibujado.
  const [anotado, setAnotado] = useState(null);
  const [anotaEn, setAnotaEn] = useState(null);
  const anotando = anotaEn === persona.id;
  const cerrarNota = () => { setAnotaEn(null); setAnotado(null); };
  const conLoEscrito = anotado?.datos ?? data;
  const preguntando = tomaDe === persona.id;
  const montada = useMontadoAlSalir(preguntando, 200);
  const cerrarToma = () => setTomaDe(null);
  const hoy = hoyISO();
  const irA = useIrA();
  const toast = useToast();
  const ir = (ruta) => irA(ruta);
  const linea = useMemo(() => semanasDePersona(conLoEscrito, persona.id, { hoy, semanas: SEMANAS }), [conLoEscrito, persona.id, hoy]);
  const sombras = useMemo(() => feriadosDeSemanas(data, hoy, persona.id), [data, hoy, persona.id]);
  const dia = useMemo(() => miDia(data, persona.id, hoy), [data, persona.id, hoy]);
  const entrega = useMemo(() => proximaEntregaDe(data, persona.id, hoy), [data, persona.id, hoy]);
  const funciones = useMemo(() => funcionesDePersona(data, persona.id), [data, persona.id]);
  const movidas = useMemo(() => cambiosDeFecha(data, persona.id, hoy), [data, persona.id, hoy]);
  const hecho = useMemo(() => hechoDesdeElLunes(data, persona.id, hoy), [data, persona.id, hoy]);
  // Lo que quedó a su nombre en las notas.
  const pendientes = useMemo(() => compromisosPorResponsable(data).get(persona.id) ?? [], [data, persona.id]);
  const porId = new Map(activos.map((p) => [p.id, p]));
  const jefe = porId.get(jefeDirecto(data, persona.id));
  const aCargo = directos(data, persona.id).map((id) => porId.get(id)).filter(Boolean);
  const grupo = (data.gruposEquipo ?? []).find((g) => g.id === persona.grupoId);
  const cargo = cargoDe(persona);
  const horas = horasHabituales(data.responsables, persona.id);
  const libres = diasLibresDe(data.responsables, persona.id);
  const lunes = lunesDe(hoy);
  const excepciones = (data.disponibilidades ?? [])
    .filter((d) => d.responsableId === persona.id && d.semana >= lunes && (d.horasDisponibles !== horas || d.dias?.length > 0))
    .sort((a, b) => a.semana.localeCompare(b.semana));
  const deslizar = usePasarDePersona(activos, persona, elegir);

  // De qué lado entra: el de la persona a la que se pasa. Al llegar desde una
  // tarjeta, la cara viaja y lo demás sube detrás.
  const raiz = useRef(null);
  const orden = activos.findIndex((p) => p.id === persona.id);
  const [paso, setPaso] = useState({ id: persona.id, orden, hacia: '' });
  if (paso.id !== persona.id) setPaso({ id: persona.id, orden, hacia: orden > paso.orden ? 'derecha' : 'izquierda' });
  const barras = useRef(null);
  const primera = useRef(true);
  useLayoutEffect(() => {
    const el = raiz.current;
    if (barras.current && !movimientoReducido()) estirarBarras(el, barras.current);
    else if (primera.current) {
      alInicio(el);
      if (llegarCara(persona.id, el.querySelector('.fic-quien > .avatar'))) setPaso((p) => ({ ...p, hacia: 'viaje' }));
    }
    primera.current = false;
    return () => { barras.current = barrasDe(el); };
  }, [persona.id]);
  useLayoutEffect(() => {
    const el = raiz.current;
    return () => recordarCaras([[el.dataset.persona, el.querySelector('.fic-quien > .avatar')]]);
  }, []);
  const copiarCorreo = async () => {
    try {
      await navigator.clipboard.writeText(persona.correo);
      toast({ body: 'Correo copiado', uniqueID: 'correo-copiado' });
    } catch {
      toast({ body: persona.correo, uniqueID: 'correo-copiado' });
    }
  };

  return (
    <div className="fic" ref={raiz} data-persona={persona.id}>
      <Caras activos={activos} persona={persona} elegir={elegir} />
      <div className="fic-cuerpo"><div className="fic-hoja" key={persona.id} data-hacia={paso.hacia}>
        <section className="panel fic-hero" aria-label={persona.nombre} {...deslizar}>
          {acciones && <div className="fic-acciones">{acciones}</div>}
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
            {carga && <div className="fic-cifra"><span>{carga.queda && !carga.ausencia ? 'Queda esta semana' : 'Esta semana'}</span><MedidorDias {...carga} sobraBoton={mutate && ((texto) => <SobraBoton abierto={preguntando} onClick={() => setTomaDe(preguntando ? null : persona.id)}>{texto}</SobraBoton>)} /></div>}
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
            {(mutate || linea.filas.length > 0 || linea.despues > 0 || linea.ausencias.length > 0) && (
              <Bloque titulo="Próximas semanas" accion={mutate && <Button label="Anotar" variant="secondary" size="sm" icon={<IconEditar aria-hidden="true" />} aria-expanded={anotando} onClick={() => (anotando ? cerrarNota() : setAnotaEn(persona.id))} />}>
                {mutate && <AnotarEnFicha key={persona.id} abierta={anotando} data={data} persona={persona} hoy={hoy} mutate={mutate} alDibujar={setAnotado} alCerrar={cerrarNota} />}
                <SemanasPersona linea={linea} sombras={sombras} hoy={hoy} navegar={ir} previa={anotado?.previa ?? previa} />
                <CambiosDeFecha cambios={movidas} navegar={ir} />
              </Bloque>
            )}
            {mutate && <TrabajoLibre data={data} persona={persona} hoy={hoy} libre={linea.filas.length === 0} mutate={mutate} />}
            {dia.total + dia.avisadas.length === 0 ? <Bloque titulo="Pendientes"><p className="fic-nada">Nada pendiente</p></Bloque> : <div className="hoy-lectura"><div className="mi-dia">
              <ListaMiDia data={data} dia={dia} hoy={hoy} navegar={ir} titulo={`Pendientes de ${persona.nombre}`} cuanto="Cantidad de pendientes"
                cabeza={<h2 className="fic-titulo">Pendientes</h2>} />
            </div></div>}
          </div>
          <div className="fic-lado">
            {montada && <QuienLaToma key={persona.id} data={data} persona={persona} semana={lunes} mutate={mutate} alPrever={setPrevia} onCerrar={cerrarToma} sale={!preguntando} />}
            {hecho.length > 0 && (
              <Bloque titulo="Terminado esta semana">
                <ul className="fic-proyectos">
                  {hecho.map((x) => {
                    const Icono = x.tipo === 'version' ? IconEntregable : IconActividades;
                    return (
                      <li key={`${x.tipo}:${x.id}`}>
                        <button type="button" className="fila-tinte" style={{ '--p-color': colorPintado(x.proyecto.color) }} onClick={() => ir(x.tipo === 'version' ? rutaProducto(x.proyecto.id, x.id) : rutaActividad(x.proyecto.id, x.tipo, x.id))}>
                          <Icono className="fic-hecho" aria-hidden="true" />
                          <span>{x.nombre}<small>{x.tipo === 'version' ? 'Enviado' : 'Terminado'} el {fmtCorto(x.dia)}, {x.proyecto.nombre}</small></span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Bloque>
            )}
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
                  {pendientes.map((c) => {
                    const proyecto = data.proyectos.find((p) => p.id === c.proyectoId);
                    return (
                      <li key={c.id}>
                        <button type="button" className="fila-tinte" style={{ '--p-color': colorPintado(proyecto?.color) }} onClick={() => ir(rutaDeNota(`${c.proyectoId}/${c.entradaId}`))}>
                          <span>{c.titulo || c.etiquetaSinEstado}
                            <small>
                              {proyecto && <ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} />}
                              {c.fecha && <span className="tnum" data-vencido={c.fecha < hoy ? '' : undefined}>{c.fecha < hoy ? `Era para el ${fmtCorto(c.fecha)}` : cuandoCorto(c.fecha, hoy)}</span>}
                            </small>
                          </span>
                        </button>
                        {mutate && <PasarAlPlan data={data} mutate={mutate} compromiso={c} />}
                      </li>
                    );
                  })}
                </ul>
              </Bloque>
            )}
            <Bloque titulo="Horario">
              <dl className="fic-datos">
                <div><dt>{textoJornada(jornadaDe(data, persona.id))}</dt><dd className="tnum">{fmtDias(horas)} horas por semana{libres.length > 0 && `, no trabaja ${textoDias(libres)}`}</dd></div>
                {excepciones.map((x) => (
                  <div key={x.semana}>
                    <dt>{x.semana === lunes ? 'Esta semana' : `Del ${fmtCorto(x.semana)} al ${fmtCorto(addDays(x.semana, 4))}`}</dt>
                    <dd className="tnum">{x.horasDisponibles ? `${fmtDias(x.horasDisponibles)} ${x.horasDisponibles === 1 ? 'hora' : 'horas'}` : 'No trabaja'}{x.dias?.length > 0 && `, no trabaja ${textoDias(x.dias)}`}{x.motivo && `, ${x.motivo.toLowerCase()}`}</dd>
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
          </div>
        </div>
      </div></div>
    </div>
  );
}
