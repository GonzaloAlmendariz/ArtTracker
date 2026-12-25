// Lo que las notas dejaron pendiente, al lado de ellas: lo atrasado, por hacer,
// en espera y por resolver. El círculo lo da por cerrado (con Deshacer) y "…" lleva a la
// nota o al plan; lo que se puede cambiar se pide con "Editar".
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../../../app/ir-a.jsx';
import IconoProyecto from '../../../components/IconoProyecto.jsx';
import MenuMas from '../../../components/MenuMas.jsx';
import { conAusencias } from '../../../components/AusenciaDe.jsx';
import { marcaElegida, opcionPersona, renderOpcionTarjeta } from '../../../components/OpcionTarjeta.jsx';
import PasarAlPlan from '../../../components/PasarAlPlan.jsx';
import SelectorFecha from '../../../components/SelectorFecha.jsx';
import { aplicarConDeshacer } from '../../../components/avisoDeshacer.jsx';
import { Avatar } from '../../../components/ui.jsx';
import { useEfectoAlCumplir } from '../../../components/useEfectoAlCumplir.jsx';
import { propuestaParaCompromiso } from '../../../lib/acordado.js';
import { alternarCompromiso } from '../../../lib/bitacora-format.js';
import { conAtrasadoAparte } from '../../../lib/notas-del-area.js';
import { COLECCIONES_OPERACION } from '../../../lib/deshacer.js';
import { IconActual, IconBandera, IconBitacora, IconCronograma, IconDesplegar, IconEditar, IconSecCalendario } from '../../../lib/icons.js';
import * as mut from '../../../lib/mutators.js';
import { conDia, deIso } from '../../../lib/notas-plan/dias.js';
import { aplicarLote } from '../../../lib/operaciones/index.js';
import { responsablesActivos } from '../../../lib/team-management.js';

const GRUPOS = [['atrasado', 'Atrasado'], ['hacer', 'Por hacer'], ['espera', 'En espera'], ['resolver', 'Por resolver']];
const dia = (iso) => conDia(deIso(iso));

function cuando(item, grupo, hoy) {
  const hoyMismo = item.fecha === hoy;
  if (grupo === 'espera') {
    return !item.fecha ? null : item.tarde ? `Debía llegar el ${dia(item.fecha)}` : `Llega ${hoyMismo ? 'hoy' : `el ${dia(item.fecha)}`}`;
  }
  if (!item.fecha) return null;
  if (grupo === 'resolver') return item.tarde ? `Se iba a revisar el ${dia(item.fecha)}` : `Se revisa ${hoyMismo ? 'hoy' : `el ${dia(item.fecha)}`}`;
  return item.tarde ? `Era para el ${dia(item.fecha)}` : `Para ${hoyMismo ? 'hoy' : `el ${dia(item.fecha)}`}`;
}

// Cómo se cierra cada clase de línea: la operación y lo que dice el aviso.
function cierreDe(item, data) {
  const nombre = item.textos[0];
  if (item.clase === 'compromiso') {
    const nota = data.bitacora.find((e) => e.id === item.entradaId);
    const indice = Number(item.id.split(':').at(-1));
    return nota && { cambio: mut.updEntrada(nota.id, { texto: alternarCompromiso(nota.texto, indice) }), colecciones: ['bitacora'], dice: `"${nombre}" quedó hecho` };
  }
  const pedido = {
    nota: { op: 'acuerdo.seguimiento', args: { entradaId: item.ref, estado: 'resuelto' }, dice: `"${nombre}" quedó resuelto` },
    insumo: { op: 'insumo.recibir', args: { proyectoId: item.proyectoId, insumoId: item.ref }, dice: `Llegó "${nombre}"` },
    macro: { op: 'espera.cerrar', args: { tipo: 'macro', id: item.ref }, dice: `Llegó "${nombre}"` },
    micro: item.grupo === 'espera'
      ? { op: 'espera.cerrar', args: { tipo: 'micro', id: item.ref }, dice: `Llegó "${nombre}"` }
      : { op: 'actividad.marcar_hecha', args: { tipo: 'micro', id: item.ref }, dice: `"${nombre}" quedó hecha` },
  }[item.clase];
  return { ...conOperacion(data, pedido), dice: pedido.dice };
}

function conOperacion(data, { op, args }) {
  const pedidos = [{ op, args }];
  const ctx = { canal: 'interfaz' };
  const prueba = aplicarLote(data, pedidos, ctx);
  return {
    colecciones: COLECCIONES_OPERACION,
    error: prueba.ok ? null : prueba.errores?.[0] ?? 'No se pudo guardar',
    cambio: (d) => { const r = aplicarLote(d, pedidos, ctx); return r.ok ? r.datos : d; },
  };
}

const ESTADOS = [
  { value: 'requiere_accion', label: 'Requiere acción' },
  { value: 'en_seguimiento', label: 'En seguimiento' },
  { value: 'registrado', label: 'Ya no seguirlo' },
];

// Para cuándo es, o cuándo llega: la operación que lo cambia, o null si esa línea
// no lleva fecha propia (una actividad se mueve en el plan).
function pedidoDeFecha(item, fecha, nota) {
  switch (item.clase) {
    case 'compromiso': return nota && mut.entradaBitacoraEditable(nota) ? { op: 'compromiso.cambiar_fecha', args: { entradaId: nota.id, indice: Number(item.id.split(':').at(-1)), fecha } } : null;
    case 'nota': return { op: 'acuerdo.seguimiento', args: { entradaId: item.ref, fecha } };
    case 'insumo': return { op: 'insumo.reprogramar', args: { proyectoId: item.proyectoId, insumoId: item.ref, esperadoPara: fecha } };
    default: return item.grupo === 'espera' ? { op: 'espera.reprogramar', args: { tipo: item.clase, id: item.ref, hasta: fecha } } : null;
  }
}

// Llega ya abierto: se pidió desde "…".
function CambiarFecha({ item, alElegir, alCancelar }) {
  const boton = useRef(null);
  useEffect(() => { boton.current?.click(); }, []);
  return (
    <div className="nt-editar">
      <div className="nt-editar-fecha"><span>{ROTULO_FECHA[item.grupo]}</span><SelectorFecha etiqueta={ROTULO_FECHA[item.grupo]} valor={item.fecha} onCambio={alElegir} refDisparador={boton} /></div>
      <div className="nt-editar-botones"><Button label="Cancelar" variant="ghost" onClick={alCancelar} /></div>
    </div>
  );
}
const ROTULO_FECHA = { hacer: 'Fecha', espera: 'Llega el', resolver: 'Fecha de revisión' };

function EditarAsunto({ item, data, alGuardar, alCancelar }) {
  const [forma, setForma] = useState({ estado: item.estado, responsableId: item.quienes[0] ?? '', fecha: item.fecha });
  const personas = [{ value: '', label: 'Sin responsable' }, ...conAusencias(data, responsablesActivos(data).map((r) => opcionPersona(r)), forma.fecha)];
  return (
    <form className="nt-editar" onSubmit={(e) => { e.preventDefault(); alGuardar({ ...forma, responsableId: forma.responsableId || null, fecha: forma.fecha || null }); }}>
      <Selector label="Estado" options={ESTADOS} value={forma.estado} onChange={(estado) => setForma({ ...forma, estado })} />
      <Selector label="Responsable" placeholder="Elige a una persona" options={personas} renderOption={renderOpcionTarjeta} startIcon={marcaElegida(personas, forma.responsableId)} value={forma.responsableId} onChange={(responsableId) => setForma({ ...forma, responsableId })} />
      <div className="nt-editar-fecha"><span>Fecha de revisión</span><SelectorFecha etiqueta="Fecha de revisión" permiteVaciar valor={forma.fecha} onCambio={(fecha) => setForma({ ...forma, fecha: fecha || null })} /></div>
      <div className="nt-editar-botones"><Button label="Cancelar" variant="ghost" onClick={alCancelar} /><Button label="Guardar" variant="primary" type="submit" /></div>
    </form>
  );
}

function Linea({ item, data, mutate, hoy, conProyecto, sale, senalada, conDestino, alCerrar, alEditar, alFechar, alVerNota, alSenalar }) {
  const irA = useIrA();
  const [abierto, setAbierto] = useState(null);
  const proyecto = data.proyectos.find((p) => p.id === item.proyectoId);
  const quienes = item.quienes.map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean);
  const plazo = cuando(item, item.grupo, hoy);
  const resuelto = item.grupo === 'resueltos';
  const accion = resuelto ? 'Volver a abrir' : { espera: 'Ya llegó', resolver: 'Marcar como resuelto' }[item.grupo] ?? 'Marcar como hecho';
  const nota = data.bitacora.find((e) => e.id === item.entradaId);
  const conFecha = !resuelto && Boolean(pedidoDeFecha(item, hoy, nota));
  const cabePlan = useMemo(() => item.clase === 'compromiso' && !resuelto
    && Boolean(propuestaParaCompromiso(data, { entradaId: item.entradaId, linea: item.compromiso?.linea ?? item.linea }, hoy)), [data, item, hoy, resuelto]);
  const enPlan = ['micro', 'macro'].includes(item.clase) ? `plan-trabajo?actividad=${encodeURIComponent(`${item.clase}:${item.ref}`)}` : item.clase === 'insumo' ? 'insumos-entregables' : null;
  return (
    <li
      className="nt-linea"
      style={{ '--p-color': 'var(--text-soft)' }}
      data-linea={item.id}
      data-sale={sale ? '' : undefined}
      data-entrada={item.clase === 'nota' ? item.ref : undefined}
      data-destacable={conDestino && item.clase === 'nota' ? `entrada:${item.ref}` : undefined}
      aria-current={senalada ? 'true' : undefined}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse' && nota && !sale) alSenalar?.({ id: item.id, entradaId: nota.id }); }}
      onPointerLeave={() => alSenalar?.(null)}
    >
      <div className="nt-linea-caja">
        <button type="button" className={`np-marca ${sale === 'hecha' || resuelto ? 'es-hecha' : ''}`} disabled={Boolean(sale)} title={accion} aria-label={`${accion}: ${item.textos.join(', ')}`} onClick={() => alCerrar(item)}><IconActual aria-hidden="true" /></button>
        {/* El texto lleva a la nota; con teclado, "Ver la nota" está en "…". */}
        <div className="nt-linea-que" data-lleva={nota ? '' : undefined} onClick={nota ? () => alVerNota(nota) : undefined}>
          {item.textos.map((texto, i) => <p key={i}>{texto}</p>)}
          <small>
            {conProyecto && proyecto && <span title={proyecto.nombre}><IconoProyecto proyecto={proyecto} size="micro" />{proyecto.codigo || proyecto.nombre}</span>}
            {item.de && <span>{item.de}</span>}
            {plazo && <span className={item.tarde ? 'es-tarde' : ''}>{plazo}</span>}
            {/* Tocar aquí no lleva a la nota. */}
            {!plazo && conFecha && !sale && !abierto && <span onClick={(e) => e.stopPropagation()}><SelectorFecha className="nt-poner-fecha" etiqueta={ROTULO_FECHA[item.grupo]} texto="Fecha" onCambio={(fecha) => fecha && alFechar(item, fecha)} /></span>}
          </small>
        </div>
        {quienes.length > 0 && <span className="lin-quienes">{quienes.slice(0, 2).map((r) => <Avatar key={r.id} resp={r} title={r.nombre} />)}</span>}
        {!sale && !abierto && (
          <MenuMas label={`Más acciones: ${item.textos[0]}`} items={[
            ...(item.clase === 'nota' && !resuelto ? [{ label: 'Editar', icon: <IconEditar aria-hidden="true" />, onClick: () => setAbierto('editar') }] : []),
            ...(conFecha && item.fecha && item.clase !== 'nota' ? [{ label: 'Cambiar la fecha', icon: <IconSecCalendario aria-hidden="true" />, onClick: () => setAbierto('fecha') }] : []),
            ...(cabePlan ? [{ label: 'Pasar al plan', icon: <IconCronograma aria-hidden="true" />, onClick: () => setAbierto('plan') }] : []),
            ...(nota ? [{ label: 'Ver la nota', icon: <IconBitacora aria-hidden="true" />, onClick: () => alVerNota(nota) }] : []),
            ...(enPlan ? [{ label: item.clase === 'insumo' ? 'Ver en el proyecto' : 'Ver en el plan', icon: <IconCronograma aria-hidden="true" />, onClick: () => irA(`/proyectos/${encodeURIComponent(item.proyectoId)}/${enPlan}`, { nombre: item.textos[0] }) }] : []),
          ]} />
        )}
        {abierto === 'editar' && <EditarAsunto item={item} data={data} alCancelar={() => setAbierto(null)} alGuardar={(forma) => { alEditar(item, forma); setAbierto(null); }} />}
        {abierto === 'fecha' && <CambiarFecha item={item} alCancelar={() => setAbierto(null)} alElegir={(fecha) => { setAbierto(null); if (fecha && fecha !== item.fecha) alFechar(item, fecha); }} />}
        {abierto === 'plan' && <div className="nt-al-plan"><PasarAlPlan data={data} mutate={mutate} compromiso={{ entradaId: item.entradaId, linea: item.compromiso?.linea ?? item.linea }} alCerrar={() => setAbierto(null)} /></div>}
      </div>
    </li>
  );
}

function Grupo({ titulo, sinTitulo = false, items, aLaVista, abiertoPor, dibujar }) {
  const [todo, setTodo] = useState(false);
  const vivos = items.filter((x) => !x.sale);
  const ver = todo || items.some((x) => x.id === abiertoPor) || items.length <= aLaVista + 1 ? items : items.slice(0, aLaVista);
  if (!items.length) return null;
  return (
    <section className="nt-grupo" aria-label={titulo}>
      <h3 className={sinTitulo ? 'sr-only' : undefined}>{titulo}{vivos.length > 0 && <span className="tnum">{vivos.length}</span>}</h3>
      <ul>{ver.map(dibujar)}</ul>
      {items.length > aLaVista + 1 && (ver !== items || todo) && (
        <button type="button" className="lin-accion" aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `${items.length - ver.length} más`}<IconDesplegar aria-hidden="true" /></button>
      )}
    </section>
  );
}

// En una columna las notas van debajo: se ve lo atrasado y la cifra de cada grupo,
// que se abre y se cierra al tocarla.
function Casillas({ grupos, elegido, alElegir }) {
  return (
    <div className="nt-casillas" role="group" aria-label="Filtrar pendientes">
      {GRUPOS.filter(([grupo]) => grupo !== 'atrasado' && grupos[grupo].length > 0).map(([grupo, titulo]) => {
        const vivos = grupos[grupo].filter((x) => !x.sale);
        return (
          <button key={grupo} type="button" aria-pressed={grupo === elegido} onClick={() => alElegir(grupo === elegido ? null : grupo)}>
            <b className="tnum">{vivos.length}</b><span>{titulo}</span>
          </button>
        );
      })}
    </div>
  );
}

// Lo que tarda en irse una línea ya marcada: se ve el visto y se cierra.
const SE_VA_EN = 700;

const VIVOS = GRUPOS.map(([grupo]) => grupo);

export default function Pendiente({ data, mutate, hoy, pendiente: todo, personaId, alElegirPersona, conProyecto, unaColumna = false, entradaId = null, conDestino = false, alVerNota, alSenalar = null, porRegistrar = null }) {
  const pendiente = useMemo(() => conAtrasadoAparte(todo), [todo]);
  const toast = useToast();
  const efecto = useEfectoAlCumplir();
  const [saliendo, setSaliendo] = useState(() => new Map());
  const [verResueltos, setVerResueltos] = useState(() => pendiente.resueltos.some((x) => x.entradaId === entradaId && conDestino));
  // Lo que dejó de estar pendiente desde otro lado (su casilla en la nota) sale
  // con el mismo movimiento que al marcarlo aquí.
  const [antes, setAntes] = useState({ pendiente, personaId });
  if (antes.pendiente !== pendiente || antes.personaId !== personaId) {
    setAntes({ pendiente, personaId });
    if (antes.personaId === personaId) {
      const quedan = new Set(VIVOS.flatMap((g) => pendiente[g].map((x) => x.id)));
      const idas = VIVOS.flatMap((en) => antes.pendiente[en].map((item, lugar) => ({ item: { ...item, en, grupo: item.era }, lugar })))
        .filter(({ item }) => !quedan.has(item.id) && !saliendo.has(item.id));
      if (idas.length) setSaliendo(new Map([...saliendo, ...idas.map((x) => [x.item.id, { ...x, sale: !x.item.entradaId || data.bitacora.some((n) => n.id === x.item.entradaId) ? 'hecha' : 'quitada' }])]));
    }
  }
  useEffect(() => {
    if (!saliendo.size) return undefined;
    const reloj = setTimeout(() => setSaliendo(new Map()), SE_VA_EN);
    return () => clearTimeout(reloj);
  }, [saliendo]);
  const grupos = useMemo(() => Object.fromEntries([...VIVOS, 'resueltos'].map((grupo) => {
    const items = pendiente[grupo].map((x) => ({ ...x, en: grupo, grupo: x.era ?? grupo }));
    // Se queda en su sitio mientras se va.
    for (const { item, lugar, sale } of saliendo.values()) if (item.en === grupo && !items.some((x) => x.id === item.id)) items.splice(lugar, 0, { ...item, sale });
    return [grupo, items];
  })), [pendiente, saliendo]);

  const cerrar = (item) => {
    if (item.grupo === 'resueltos') {
      mutate(conOperacion(data, { op: 'acuerdo.seguimiento', args: { entradaId: item.ref, estado: 'en_seguimiento' } }).cambio);
      return;
    }
    const cierre = cierreDe(item, data);
    if (!cierre || cierre.error) { toast({ body: cierre?.error ?? 'La nota ya no está', uniqueID: 'pendiente-no' }); return; }
    // Si el verbo propone un paso siguiente, el aviso lo ofrece.
    if (item.compromiso && efecto.ofrecer(item.compromiso)) mutate(cierre.cambio);
    else aplicarConDeshacer({ toast, mutate, cambio: cierre.cambio, colecciones: cierre.colecciones, mensaje: cierre.dice, uniqueID: 'pendiente-hecho' });
  };
  const editar = (item, { estado, responsableId, fecha }) => {
    const { cambio, error } = conOperacion(data, { op: 'acuerdo.seguimiento', args: { entradaId: item.ref, estado, responsableId, fecha } });
    if (error) toast({ body: error, uniqueID: 'pendiente-no' });
    else aplicarConDeshacer({ toast, mutate, cambio, colecciones: ['bitacora'], mensaje: estado === 'registrado' ? 'La nota ya no se sigue' : 'Seguimiento actualizado', uniqueID: 'pendiente-editado' });
  };
  const fechar = (item, fecha) => {
    const { cambio, error } = conOperacion(data, pedidoDeFecha(item, fecha, data.bitacora.find((e) => e.id === item.entradaId)));
    if (error) toast({ body: error, uniqueID: 'pendiente-no' });
    else aplicarConDeshacer({ toast, mutate, cambio, colecciones: COLECCIONES_OPERACION, mensaje: `"${item.textos[0]}" pasa al ${dia(fecha)}`, uniqueID: 'pendiente-editado' });
  };
  const personas = pendiente.personas.map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean);
  const conAlgo = GRUPOS.filter(([grupo]) => grupos[grupo].length > 0);
  const [pedido, setPedido] = useState(null);
  const abiertoPor = conDestino && entradaId ? `nota:${entradaId}` : null;
  // En una columna, sin elegir: donde está lo que se vino a ver o lo atrasado.
  const conCifras = unaColumna && conAlgo.length > 1;
  const elegido = [pedido, abiertoPor && VIVOS.find((g) => grupos[g].some((x) => x.id === abiertoPor)), 'atrasado'].find((g) => g && grupos[g].length) ?? null;
  const aLaVista = unaColumna ? 3 : 6;
  const dibujar = (item) => (
    <Linea key={item.id} item={item} data={data} mutate={mutate} hoy={hoy} conProyecto={conProyecto} sale={item.sale ?? null} senalada={conDestino && item.entradaId === entradaId && item.clase === 'nota'}
      conDestino={conDestino} alCerrar={cerrar} alEditar={editar} alFechar={fechar} alVerNota={alVerNota} alSenalar={alSenalar} />
  );
  return (
    <aside className="nt-pendiente" aria-label="Pendiente">
      <header>
        <h2>Pendiente</h2>
        {(personas.length > 1 || personaId) && (
          <div className="nt-personas" role="group" aria-label="Ver lo de una persona">
            {personas.map((r) => (
              <button key={r.id} type="button" aria-pressed={r.id === personaId} aria-label={r.nombre} title={r.nombre} onClick={() => alElegirPersona(r.id === personaId ? null : r.id)}><Avatar resp={r} title="" /></button>
            ))}
          </div>
        )}
      </header>
      {!conAlgo.length && <p className="lin-nada">Nada pendiente</p>}
      {conCifras && <Casillas grupos={grupos} elegido={elegido} alElegir={setPedido} />}
      {conAlgo.filter(([grupo]) => !conCifras || grupo === elegido).map(([grupo, titulo]) => (
        <Grupo key={grupo} titulo={titulo} sinTitulo={conCifras && grupo !== 'atrasado'} items={grupos[grupo]} aLaVista={aLaVista} abiertoPor={abiertoPor} dibujar={dibujar} />
      ))}
      {verResueltos && <Grupo titulo="Resueltos" items={grupos.resueltos} aLaVista={aLaVista} abiertoPor={abiertoPor} dibujar={dibujar} />}
      {grupos.resueltos.length > 0 && (
        <button type="button" className="lin-accion nt-ver-resueltos" aria-expanded={verResueltos} onClick={() => setVerResueltos(!verResueltos)}><IconBandera aria-hidden="true" />{verResueltos ? 'Ocultar resueltos' : 'Ver resueltos'}</button>
      )}
      {porRegistrar}
      {efecto.dialogo}
    </aside>
  );
}
