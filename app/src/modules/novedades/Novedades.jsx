// Bandeja de novedades (versión 2, tanda 10): lo que cambió y te importa,
// en un solo lugar. Lo escribe el servidor al guardar cada cambio y al mirar
// Drive (servicios/web/src/novedades.js); aquí solo se lee, se marca leído y
// se enciende o apaga el resumen por correo de cada mañana.
//
// Arriba, lo que está por atender; abajo, lo que es para saber, por día (N2).
// Abrir la vista no marca nada: se marca al ir a una novedad (solo esa) o
// con «Marcar todo como leído».
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { useStore } from '../../lib/store.jsx';
import { diffDays, fmtCorto, hoyISO } from '../../lib/domain.js';
import { cuandoConHora } from '../../lib/revision.js';
import { diaEnZona } from '../../lib/operaciones/reloj.js';
import { agruparPorDia, fechaLlana } from '../../lib/novedades.js';
import { repartirNovedades } from '../../lib/novedades-por-atender.js';
import { avisarNovedades } from '../../lib/novedades-sin-leer.js';
import { EmptyState, PageHeader, ViewRegion } from '../../components/ui.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import {
  IconNovedades, IconNovedadAsignado, IconNovedadComentario, IconNovedadCorreo, IconNovedadDrive, IconNovedadMencion,
  IconNovedadObservaciones, IconNovedadParaRevisar, IconNovedadPlazo, IconNovedadPregunta, IconNovedadPropuesta, IconNovedadVistoBueno,
  IconActual, IconEnCurso, IconRecordatorio, IconDesplegar, IconSecReuniones,
} from '../../lib/icons.js';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { AntesAhora, CambioDeDias, MarcaTono } from '../../components/Piezas.jsx';
import './novedades.css';

const ICONO = {
  asignado: IconNovedadAsignado,
  observaciones: IconNovedadObservaciones,
  visto_bueno: IconNovedadVistoBueno,
  para_revisar: IconNovedadParaRevisar,
  plazo: IconNovedadPlazo,
  comentario: IconNovedadComentario,
  propuesta: IconNovedadPropuesta,
  drive: IconNovedadDrive,
  mencion: IconNovedadMencion,
  pregunta: IconNovedadPregunta,
  recordatorio: IconRecordatorio,
  correo: IconNovedadCorreo,
  terminada: IconActual,
  empezar: IconEnCurso,
  reunion: IconSecReuniones,
};
const HORA = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });
const horaDe = (iso) => { const d = new Date(iso ?? ''); return Number.isNaN(d.getTime()) ? '' : HORA.format(d); };
const diaLocal = (iso) => diaEnZona(new Date(iso), Intl.DateTimeFormat().resolvedOptions().timeZone);

// Lo que se dice bajo el título. Un plazo que cambió va con la fecha de antes
// tachada, la de ahora y cuántos días se movió.
function Detalle({ n }) {
  if (n.de && n.a) return <span className="novedad-detalle novedad-plazo"><AntesAhora antes={fechaLlana(n.de)} ahora={fechaLlana(n.a)} /><CambioDeDias dias={diffDays(n.de, n.a)} /></span>;
  return n.detalle ? <span className="novedad-detalle">{n.detalle}</span> : null;
}

export default function Novedades({ navegar }) {
  const { novedades: api, chat, data } = useStore();
  // El proyecto con su icono y su color (18 dic), como en Hoy; si ya no
  // existe, su nombre en texto.
  const proyectoDe = (n) => (n.proyectoId && (data?.proyectos ?? []).find((p) => p.id === n.proyectoId)) || null;
  const hoy = hoyISO();
  const [estado, setEstado] = useState({ cargando: true, error: null, novedades: [], noLeidas: 0, preferencias: { correoDiario: true }, correo: { configurado: false } });
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [aviso, setAviso] = useState(null);

  const cargar = useCallback(async () => {
    if (!api) return;
    const r = await api.estado();
    if (r.ok) {
      setEstado({ cargando: false, error: null, novedades: r.novedades ?? [], noLeidas: r.noLeidas ?? 0, preferencias: r.preferencias ?? { correoDiario: true }, correo: r.correo ?? { configurado: false } });
    } else {
      setEstado((previo) => ({ ...previo, cargando: false, error: r.error }));
    }
  }, [api]);

  useEffect(() => {
    void cargar();
    const reloj = setInterval(cargar, 60_000);
    return () => clearInterval(reloj);
  }, [cargar]);

  useEffect(() => { if (!estado.cargando) avisarNovedades(estado.novedades); }, [estado.cargando, estado.novedades]);

  const { porAtender, paraSaber } = useMemo(() => repartirNovedades(estado.novedades, data), [estado.novedades, data]);
  const grupos = useMemo(() => agruparPorDia(paraSaber, {
    hoy,
    // De madrugada, lo de hace un rato va en "Hoy", no bajo la fecha que empieza.
    diaDe: (en) => { const dia = diaLocal(en); return dia > hoy ? hoy : dia; },
  }), [paraSaber, hoy]);

  // Lo que está por atender no va por día: el de hoy dice la hora y el resto, la fecha.
  const cuandoCorto = (en) => (diaLocal(en) >= hoy ? horaDe(en) : fmtCorto(diaLocal(en)));

  const marcarTodo = async () => {
    // Hasta la última que se ve: una que llegó mientras tanto sigue sin leer.
    const ultima = estado.novedades.reduce((max, n) => (n.en > max ? n.en : max), '');
    const r = await api.marcarLeido(ultima || null);
    if (!r.ok) { setAviso(r.error); return; }
    setAviso(null);
    setEstado((previo) => ({
      ...previo,
      noLeidas: r.noLeidas,
      novedades: previo.novedades.map((n) => ({ ...n, leida: n.leida || n.en <= r.leidoHasta })),
    }));
  };
  const [abiertas, setAbiertas] = useState(() => new Set());
  // Abrir una marca solo esa: las anteriores siguen sin leer.
  const marcarUna = async (n) => {
    const r = await api.marcarLeidas([n.id]);
    if (!r.ok) { setAviso(r.error); return; }
    setAviso(null);
    setEstado((previo) => ({ ...previo, noLeidas: r.noLeidas, novedades: previo.novedades.map((x) => (x.id === n.id ? { ...x, leida: true } : x)) }));
  };
  const ir = async (n) => {
    // Lo de una reunión se abre aquí mismo: cada cambio lleva a lo suyo.
    if (n.cambios?.length) setAbiertas((previas) => { const s = new Set(previas); if (!s.delete(n.id)) s.add(n.id); return s; });
    // Sin esperar al servidor: con mala conexión, tocar parecía no hacer nada.
    if (!n.leida) void marcarUna(n);
    if (n.ruta) navegar?.(n.ruta);
  };
  // «Confirmo» de un «/recordar» sin abrir el chat.
  const [confirmando, setConfirmando] = useState(null);
  const confirmar = async (n) => {
    if (!chat?.confirmar || !n.objetivo?.id) return;
    setConfirmando(n.id);
    const r = await chat.confirmar(n.objetivo.id);
    setConfirmando(null);
    if (!r.ok) { setAviso(r.error); return; }
    setAviso(null);
    const en = r.mensaje?.recordatorio?.confirmaron ? Object.values(r.mensaje.recordatorio.confirmaron).at(-1) : new Date().toISOString();
    setEstado((previo) => ({
      ...previo,
      novedades: previo.novedades.map((x) => (x.tipo === 'recordatorio' && x.objetivo?.id === n.objetivo.id ? { ...x, confirmada: x.confirmada ?? en } : x)),
    }));
    if (!n.leida) await marcarUna(n);
  };
  const cambiarCorreo = async (valor) => {
    setEstado((previo) => ({ ...previo, preferencias: { ...previo.preferencias, correoDiario: valor } }));
    const r = await api.preferencias({ correoDiario: valor });
    if (!r.ok) {
      setAviso(r.error);
      setEstado((previo) => ({ ...previo, preferencias: { ...previo.preferencias, correoDiario: !valor } }));
    }
  };
  const verCorreo = async () => {
    const r = await api.resumen();
    setVistaPrevia(r.ok ? r : { error: r.error });
  };

  // Un recordatorio de otro día ya no "vence hoy".
  const textoDe = (n) => (n.tipo === 'recordatorio' && diaLocal(n.en) < hoy ? n.texto.replace(/^Vence hoy/, 'Venció').replace(/ para hoy$/, '') : n.texto);
  const fila = (n, cuando) => {
    const Icono = ICONO[n.tipo] ?? IconNovedades;
    const pideConfirmar = n.tipo === 'recordatorio' && n.objetivo?.tipo === 'mensaje' && chat?.confirmar;
    const conCambios = n.cambios?.length > 0;
    const abierta = conCambios && abiertas.has(n.id);
    return (
      <li key={n.id} data-con-accion={pideConfirmar ? '' : undefined}>
        <button
          type="button"
          className="novedad"
          data-no-leida={n.leida ? undefined : ''}
          data-tipo={n.tipo}
          aria-expanded={conCambios ? abierta : undefined}
          onClick={() => ir(n)}
          aria-label={`${n.leida ? '' : 'Sin leer: '}${textoDe(n)}${n.proyecto ? `, ${n.proyecto}` : ''}`}
        >
          <MarcaTono Icon={Icono} tamano="chica" proyecto={proyectoDe(n)} apagada={n.leida} />
          <span className="novedad-cuerpo">
            <span className="novedad-texto">
              {textoDe(n)}
              {conCambios && <IconDesplegar className="novedad-expandir" size={14} aria-hidden="true" />}
            </span>
            <span className="novedad-pie">
              {proyectoDe(n)
                ? <ProyectoIdentidad proyecto={proyectoDe(n)} size="micro" mostrarCodigo={false} className="novedad-proyecto" />
                : n.proyecto && <span className="novedad-proyecto">{n.proyecto}</span>}
              <Detalle n={n} />
            </span>
          </span>
          {/* El día ya es el título del grupo («Hoy», «Ayer»): aquí solo
              la hora, siempre en la misma columna. El día completo
              queda en el globo. */}
          <time className="novedad-hora tnum" dateTime={n.en} title={cuandoConHora(n.en, hoy)}>{cuando}</time>
          {/* Sin leer: el tono de la fila y un punto (18 dic); la palabra
              «Nueva» repetida en cada fila competía con los títulos. */}
          <span className="novedad-marca" data-leida={n.leida ? '' : undefined} title={n.leida ? undefined : 'Sin leer'}>{!n.leida && <span className="sr-only">Nueva</span>}</span>
        </button>
        {conCambios && (
          <div className="novedad-abre" data-abierta={abierta || undefined} inert={!abierta}>
            <ul className="novedad-cambios">
              {n.cambios.map((c, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <li key={i}>
                  <button type="button" className="novedad-cambio" onClick={() => c.ruta && navegar?.(c.ruta)}>
                    <span className="novedad-cambio-texto">{c.texto}</span>
                    {!n.proyectoId && c.proyecto && (proyectoDe(c)
                      ? <ProyectoIdentidad proyecto={proyectoDe(c)} size="micro" mostrarCodigo={false} className="novedad-proyecto" />
                      : <span className="novedad-proyecto">{c.proyecto}</span>)}
                    <Detalle n={c} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {pideConfirmar && (n.confirmada
          ? <span className="novedad-confirmada"><IconActual size={13} aria-hidden="true" />Confirmaste <time className="tnum" dateTime={n.confirmada}>{horaDe(n.confirmada)}</time></span>
          : <Button label="Confirmo" size="sm" variant="primary" className="novedad-accion" isLoading={confirmando === n.id} onClick={() => confirmar(n)} />)}
      </li>
    );
  };

  if (!api) {
    return (
      <div className="page-frame novedades-frame">
        <PageHeader eyebrow="Hoy" title="Novedades" />
        {/* Suelto en la página, el icono, el título y la nota se repartían el
            alto de la ventana (18 dic); va en su caja, como el chat. */}
        <ViewRegion center flat label="Novedades sin servidor">
          <EmptyState Icon={IconNovedades} title="Las novedades necesitan el servidor" description="Funcionan en la web y en la app conectada al servidor, en Ajustes › Servidor." />
        </ViewRegion>
      </div>
    );
  }
  if (estado.error && !estado.novedades.length) {
    return (
      <div className="page-frame novedades-frame">
        <PageHeader eyebrow="Hoy" title="Novedades" />
        {/* Suelto en la página, el icono, el título y la nota se repartían el
            alto de la ventana (18 dic); va en su caja, como el chat. */}
        <ViewRegion center flat label="Novedades sin servidor">
          <EmptyState Icon={IconNovedades} title="Las novedades no están disponibles" description={estado.error} />
        </ViewRegion>
      </div>
    );
  }

  return (
    <div className="page-frame novedades-frame">
      <PageHeader
        eyebrow="Hoy"
        title="Novedades"
        action={estado.noLeidas > 0 ? <Button label="Marcar todo como leído" variant="secondary" size="sm" onClick={() => marcarTodo()} /> : null}
      />
      {aviso && <p className="novedades-aviso" role="alert">{aviso}</p>}

      <div className="novedades" data-con-correo={estado.correo.configurado ? '' : undefined}>
        <section className="novedades-lista" aria-label="Novedades" aria-busy={estado.cargando || undefined}>
          {!estado.cargando && !estado.novedades.length && (
            <div className="novedades-vacio">
              <EmptyState Icon={IconNovedades} variant="compact" title="No hay novedades" description="Aquí aparece lo que cambie en tu trabajo: lo que te asignan, lo que vuelve con observaciones y lo que llega a Drive." />
            </div>
          )}
          {porAtender.length > 0 && (
            <section className="novedades-dia" aria-labelledby="novedades-por-atender">
              <h2 id="novedades-por-atender" className="novedades-parte">Por atender <span className="tnum">{porAtender.length}</span></h2>
              <ul>{porAtender.map((n) => fila(n, cuandoCorto(n.en)))}</ul>
            </section>
          )}
          {porAtender.length > 0 && grupos.length > 0 && <h2 className="novedades-parte">Para saber</h2>}
          {grupos.map((g) => (
            <section key={g.dia} className="novedades-dia" aria-label={g.titulo}>
              <h2 className="micro-label">{g.titulo}</h2>
              <ul>
                {g.novedades.map((n) => fila(n, horaDe(n.en)))}
              </ul>
            </section>
          ))}
        </section>

        {/* El resumen por correo existe en el servidor pero el dueño decidió no
            enviarlo (C9, 15 dic 2026): solo se ofrece si alguien lo enciende. */}
        {estado.correo.configurado && (
          <aside className="novedades-correo" aria-label="Resumen por correo">
            <h2 className="micro-label">Resumen por correo</h2>
            <Switch
              label="Recibir un resumen cada mañana"
              value={estado.preferencias.correoDiario}
              onChange={cambiarCorreo}
            />
            <p className="novedades-nota">
              Llega a la hora en que empieza tu jornada, solo en tus días de trabajo y solo si tienes algo pendiente o novedades sin leer.
            </p>
            <Button label="Ver el correo de hoy" variant="ghost" size="sm" onClick={verCorreo} />
          </aside>
        )}
      </div>

      {vistaPrevia && (
        <Dialog isOpen onOpenChange={(abierto) => !abierto && setVistaPrevia(null)} purpose="info" width="var(--dialog-width-form)">
          <AppDialogHeader title="El correo de hoy" onClose={() => setVistaPrevia(null)} />
          <div className="astryx-dialog-cuerpo novedades-vista-previa">
            {vistaPrevia.error
              ? <p>{vistaPrevia.error}</p>
              : (
                <>
                  <p className="novedades-asunto"><strong>Asunto:</strong> {vistaPrevia.asunto}</p>
                  {vistaPrevia.vacio && <p className="novedades-nota">Hoy no saldría: no tienes nada pendiente ni novedades sin leer.</p>}
                  <pre className="novedades-texto-correo">{vistaPrevia.texto}</pre>
                </>
              )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
