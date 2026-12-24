import { useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { useStore } from '../lib/store.jsx';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppDateField from './AppDateField.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { COLECCIONES_OPERACION } from '../lib/deshacer.js';
import { aplicarLote } from '../lib/operaciones/index.js';
import { fecharCierre, pedidoConformidad, pedidosRapidos, textoRapido } from '../lib/hoy.js';
import {
  conLoQueSigue, fechasAnteriores, fechasPropuestas, pedidosDeLlegada, pedidosDeLoQueSigue, textoRecordatorio,
} from '../lib/hoy-entregas.js';
import { faltaParaEnviar, textoFaltaParaEnviar } from '../lib/antes-de-enviar.js';
import { alternarCompromiso } from '../lib/bitacora-format.js';
import { updEntrada } from '../lib/mutators.js';
import { addDays, fmtCorto } from '../lib/domain.js';
import { fechaCorta } from '../lib/selector-fecha.js';
import { nombreCorto } from '../lib/team-management.js';
import { llevarMarca } from '../lib/marca-viajera.js';
import { salirYAplicar } from '../lib/salida.js';
import { Avatar } from './ui.jsx';
import {
  IconActual, IconCopiar, IconDeshacer, IconEstadoEspera, IconMas, IconMoverFecha, IconNoAplica, IconOtroDia, IconPasoEnvio,
} from '../lib/icons.js';
import './cierre-rapido.css';

// Cerrar de un toque (dic 2026, pedido del dueño: la app quedó atrás porque
// decir «ya lo entregué» costaba tres pasos). «Entregado» o «Hecho» cierra la
// fila al momento, con deshacer. «Lo entregué otro día» y «Mover fecha» abren
// una fecha bajo la fila; nada pide confirmación. Lo usan Hoy y «Poner al día»
// de cada proyecto, con las mismas filas de lib/hoy.js (urgenciasDeHoy).
const FUERA_DE_LA_LISTA = 6;

export function useCierreRapido({ data, hoy }) {
  const { mutate, soloLectura } = useStore();
  const toast = useToast();
  // { clave, modo: 'otro_dia' | 'mover' | 'falta' | 'espera', fecha, falta, otra, de, que }
  const [enFila, setEnFila] = useState(null);
  const [errorFila, setErrorFila] = useState(null);
  // La fila que vuelve con «Deshacer» entra por donde salió.
  const [regresa, setRegresa] = useState(null);

  const aplicarPedidos = ({ item, pedidos, mensaje, fila = null, boton = null, despues = (d) => d }) => {
    const ctx = { canal: 'interfaz' };
    const prueba = aplicarLote(data, pedidos, ctx);
    if (!prueba.ok) {
      setErrorFila({ clave: item.clave, texto: `No se pudo: ${prueba.errores?.join('; ') || prueba.mensaje || 'inténtalo desde su proyecto'}.` });
      return;
    }
    setErrorFila(null);
    setEnFila(null);
    setRegresa(null);
    salirYAplicar(fila, () => aplicarConDeshacer({
      toast,
      mutate,
      colecciones: COLECCIONES_OPERACION,
      cambio: (d) => {
        const res = aplicarLote(d, pedidos, ctx);
        return res.ok ? despues(res.datos) : d;
      },
      mensaje,
      uniqueID: `rapido-${item.clave}`,
      alDeshacer: () => { if (fila) setRegresa(item.clave); },
    }), { parecido: '.hoy-rapido-boton', boton });
  };

  // `desde`: el botón tocado; su fila sale animada y el foco pasa a la vecina.
  // Una entrega que sigue con otro paso no sale: avanza en su lugar.
  // `ademas`: pedidos que van en el mismo cambio (los pasos siguientes).
  const cerrar = (item, { accion = 'hecha', fecha = null, dia = null, falta = '', espera = null, desde = null, ademas = [] } = {}) => {
    // La conformidad del cliente (dic 2026) se anota con su día; lo demás
    // cierra la fila y, si fue otro día, se fecha después.
    const esConformidad = item.tipo === 'conformidad';
    const vistoBueno = accion === 'hecha' && item.vistoBueno;
    const deEntrega = (estado) => [{ op: 'entregable.cambiar_estado', args: { proyectoId: item.entrega.proyectoId, entregableId: item.entrega.entregableId, estado } }];
    if (accion === 'enviado') {
      const proyecto = data.proyectos.find((p) => p.id === item.entrega.proyectoId);
      const falla = textoFaltaParaEnviar(faltaParaEnviar(data, proyecto.id, proyecto.entregables.find((e) => e.id === item.entrega.entregableId)));
      if (falla) {
        setEnFila(null);
        setErrorFila({ clave: item.clave, texto: `Todavía no se puede enviar. ${falla}.` });
        return;
      }
    }
    const pedidos = [
      ...(esConformidad ? pedidoConformidad(item, dia)
        : accion === 'enviado' ? deEntrega('entregado')
          : accion === 'espera' ? [{ op: 'espera.registrar', args: { tipo: item.lote.tipo, id: item.lote.id, ...espera } }]
            : vistoBueno ? deEntrega('aprobado') : pedidosRapidos(item, accion, fecha, { falta })),
      ...ademas,
    ];
    if (!pedidos.length) return;
    const entregable = item.lote?.tipo === 'entregable' || accion === 'enviado';
    const otroDia = dia && dia !== hoy ? ` el ${fmtCorto(dia)}` : '';
    const paso = item.sigue ? item.pasos?.find((p) => p.estado === 'ahora')?.nombre : null;
    const mensaje = esConformidad ? `Conformidad de "${item.titulo}" anotada${otroDia}`
      : accion === 'mover' ? `"${item.titulo}" pasó al ${fmtCorto(fecha)}`
        : accion === 'devolver' ? `"${item.titulo}" sigue abierta`
          : accion === 'no_aplica' ? `"${item.titulo}" ya no aplica`
            : accion === 'espera' ? `"${item.titulo}" quedó en espera`
              : vistoBueno ? `Visto bueno a "${item.titulo}"`
                : paso && accion === 'hecha' ? `${paso} de "${item.titulo}": hecho`
                  : `"${item.titulo}" ${entregable ? 'entregado' : 'hecho'}${otroDia}`;
    const fila = desde?.closest?.('li') ?? null;
    const sale = (accion === 'hecha' && !item.sigue) || accion === 'enviado' || accion === 'no_aplica' || accion === 'espera'
      || (accion === 'mover' && fecha > addDays(hoy, FUERA_DE_LA_LISTA));
    if (accion === 'mover') llevarMarca(fila, fecha);
    aplicarPedidos({
      item, pedidos, mensaje,
      fila: sale ? fila : null,
      boton: sale && desde?.matches?.('.hoy-rapido-boton') ? desde : null,
      despues: (d) => (!esConformidad && dia && dia !== hoy ? fecharCierre(d, item, dia) : d),
    });
  };

  // Llegó lo que se esperaba: la fila sale y el aviso dice qué se puede empezar.
  const llego = (item, desde) => {
    const fila = desde?.closest?.('li') ?? null;
    const destraba = item.espera?.destraba;
    const mensaje = destraba ? `Llegó. Ya se puede seguir con "${destraba}"` : `Llegó: "${item.titulo}"`;
    if (item.espera?.kind === 'compromiso') {
      const entrada = data.bitacora.find((e) => e.id === item.espera.entradaId);
      const n = Number(String(item.espera.compromisoId).split(':').at(-1));
      if (!entrada || !Number.isInteger(n)) return;
      salirYAplicar(fila, () => aplicarConDeshacer({
        toast, mutate, colecciones: ['bitacora'], mensaje, uniqueID: `rapido-${item.clave}`,
        cambio: (d) => updEntrada(entrada.id, { texto: alternarCompromiso(d.bitacora.find((e) => e.id === entrada.id)?.texto ?? '', n) })(d),
        alDeshacer: () => setRegresa(item.clave),
      }), { parecido: '.hoy-rapido-boton', boton: desde });
      return;
    }
    aplicarPedidos({ item, pedidos: pedidosDeLlegada(item, hoy), mensaje, fila, boton: desde });
  };

  const abrirMover = (item) => {
    const [primera] = fechasPropuestas(data, item, hoy);
    setErrorFila(null);
    setEnFila({ clave: item.clave, modo: 'mover', fecha: primera.fecha, otra: false });
  };

  return { data, cerrar, llego, abrirMover, regresa, enFila, setEnFila, errorFila, soloLectura };
}

// Una espera: «Llegó» y, al lado, copiar un recordatorio. La app no lo envía.
function AccionesEspera({ item, ctl, hoy }) {
  const [copiado, setCopiado] = useState(false);
  const proyecto = ctl.data.proyectos.find((p) => p.id === item.proyectoId);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoRecordatorio(item, proyecto?.nombre, hoy, fmtCorto));
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch { /* Sin permiso para copiar, el botón no cambia. */ }
  };
  return (
    <span className="hoy-rapido">
      <button type="button" className="btn-ghost hoy-rapido-boton" aria-label={`Llegó: ${item.titulo}`} onClick={(e) => ctl.llego(item, e.currentTarget)}>
        <IconActual aria-hidden="true" /> Llegó
      </button>
      <button type="button" className="btn-quiet hoy-rapido-copiar" data-copiado={copiado || undefined}
        aria-label={copiado ? 'Recordatorio copiado' : `Copiar recordatorio: ${item.titulo}`} title={copiado ? 'Copiado' : 'Copiar recordatorio'} onClick={copiar}>
        {copiado ? <IconActual aria-hidden="true" /> : <IconCopiar aria-hidden="true" />}
      </button>
    </span>
  );
}

export function AccionesRapidas({ item, ctl, hoy }) {
  if (ctl.soloLectura) return null;
  if (item?.tipo === 'conformidad') {
    return (
      <span className="hoy-rapido">
        <button type="button" className="btn-ghost hoy-rapido-boton" onClick={(evento) => ctl.cerrar(item, { desde: evento.currentTarget })}
          aria-label={`Conformidad recibida: ${item.titulo}`}>
          <IconActual aria-hidden="true" /> Conformidad recibida
        </button>
        <DropdownMenu
          placement="below"
          hasChevron={false}
          button={{ label: `Más acciones para ${item.titulo}`, icon: <IconMas aria-hidden="true" />, variant: 'ghost', isIconOnly: true, size: 'sm' }}
          items={[{ label: 'La recibí otro día', icon: <IconOtroDia aria-hidden="true" />, onClick: () => ctl.setEnFila({ clave: item.clave, modo: 'otro_dia', fecha: addDays(hoy, -1) }) }]}
        />
      </span>
    );
  }
  if (item?.espera) return <AccionesEspera item={item} ctl={ctl} hoy={hoy} />;
  if (!item?.lote) return null;
  const texto = item.textoBoton ?? textoRapido(item);
  return (
    <span className="hoy-rapido">
      {!item.sinBoton && (
        <button type="button" className="btn-ghost hoy-rapido-boton" onClick={(evento) => ctl.cerrar(item, { desde: evento.currentTarget })}
          aria-label={`${texto}: ${item.titulo}`}>
          <IconActual aria-hidden="true" /> {texto}
        </button>
      )}
      <DropdownMenu
        placement="below"
        hasChevron={false}
        button={{ label: `Más acciones para ${item.titulo}`, icon: <IconMas aria-hidden="true" />, variant: 'ghost', isIconOnly: true, size: 'sm' }}
        items={[
          ...(item.lote.tipo === 'entregable' && !item.sinEnviar ? [{ label: 'Lo entregué otro día', icon: <IconOtroDia aria-hidden="true" />, onClick: () => ctl.setEnFila({ clave: item.clave, modo: 'otro_dia', fecha: addDays(hoy, -1) }) }] : []),
          ...(item.avisada ? [{ label: 'Todavía falta', icon: <IconDeshacer aria-hidden="true" />, onClick: () => ctl.setEnFila({ clave: item.clave, modo: 'falta', falta: '' }) }] : []),
          { label: 'Mover fecha', icon: <IconMoverFecha aria-hidden="true" />, onClick: () => ctl.abrirMover(item) },
          ...(item.siguientes?.length ? [{ label: 'Ya se envió', icon: <IconPasoEnvio aria-hidden="true" />, onClick: () => ctl.cerrar(item, { accion: 'enviado' }) }] : []),
          ...(item.lote.tipo !== 'entregable' && item.grupo === 'atrasado' ? [{ label: 'Ya no aplica', icon: <IconNoAplica aria-hidden="true" />, onClick: () => ctl.cerrar(item, { accion: 'no_aplica' }) }] : []),
        ]}
      />
    </span>
  );
}

const MOTIVO = {
  siguiente: () => 'El siguiente día hábil',
  semana: () => 'En una semana',
  libre: (persona, data) => (persona.id === data.ajustes?.miResponsableId ? 'Libre ese día' : `${nombreCorto(persona, data.responsables)} libre ese día`),
};

// Mover (dueño, 23 dic): dos o tres fechas con su motivo y, antes de guardar, a
// qué día pasa cada paso siguiente. Desde la tercera vez se ven las anteriores
// y se ofrece dejarla en espera o cerrarla como «Ya no aplica».
function MoverFila({ item, ctl, hoy }) {
  const { data, enFila, setEnFila } = ctl;
  const propuestas = fechasPropuestas(data, item, hoy);
  const anteriores = fechasAnteriores(data, item);
  const sigue = conLoQueSigue(data, item, enFila.fecha);
  const pedidos = pedidosDeLoQueSigue(item, sigue);
  const corridos = sigue.filter((s) => s.a !== s.fecha);
  const persona = (id) => data.responsables.find((r) => r.id === id) ?? null;
  const esActividad = item.lote.tipo !== 'entregable';
  const mover = (e, ademas) => ctl.cerrar(item, { accion: 'mover', fecha: enFila.fecha, ademas, desde: e.currentTarget });
  return (
    <div className="hoy-rapido-fecha hoy-mover" role="group" aria-label={`Mover ${item.titulo}`}>
      {anteriores.length > 0 && (
        <p className="hoy-mover-antes"><strong>Fechas anteriores</strong> <span className="tnum">{anteriores.map((f) => fmtCorto(f)).join(', ')}</span></p>
      )}
      <div className="hoy-mover-opciones" role="radiogroup" aria-label="Nueva fecha">
        {[...propuestas].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((p) => (
          <button key={p.fecha} type="button" role="radio" aria-checked={!enFila.otra && enFila.fecha === p.fecha} className="hoy-mover-opcion"
            onClick={() => setEnFila({ ...enFila, fecha: p.fecha, otra: false })}>
            <strong className="tnum">{fechaCorta(p.fecha, hoy).replace(/^./, (c) => c.toUpperCase())}</strong>
            <span>{MOTIVO[p.motivo](persona(p.personaId), data)}</span>
          </button>
        ))}
        <button type="button" role="radio" aria-checked={enFila.otra} className="hoy-mover-opcion"
          onClick={() => setEnFila({ ...enFila, otra: true })}>
          <strong>Otra fecha</strong>
          <span>Elegir en el calendario</span>
        </button>
      </div>
      {enFila.otra && (
        <AppDateField label="Nueva fecha" value={enFila.fecha} min={hoy} onChange={(v) => setEnFila({ ...enFila, fecha: v ?? '' })} />
      )}
      {sigue.length > 0 && (
        <ul className="hoy-mover-sigue" aria-label="Pasos siguientes" aria-live="polite">
          {sigue.map((s) => (
            <li key={s.id}>
              <span>{s.nombre}</span>
              {persona(s.quien) && <Avatar resp={persona(s.quien)} title={persona(s.quien).nombre} />}
              {s.a !== s.fecha && <s className="tnum">{fmtCorto(s.fecha)}</s>}
              <strong key={s.a} className="tnum">{fmtCorto(s.a)}</strong>
              {s.choca && <span className="hoy-mover-choca">Choca con lo acordado</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="hoy-mover-botones">
        <button type="button" className="btn-cta" disabled={!enFila.fecha} onClick={(e) => mover(e, pedidos)}>
          {corridos.length ? `Mover los ${corridos.length + 1} pasos` : 'Mover'}
        </button>
        {corridos.length > 0 && <button type="button" className="btn-ghost" onClick={(e) => mover(e, [])}>Solo este paso</button>}
        {anteriores.length > 0 && esActividad && (
          <>
            <button type="button" className="btn-ghost" onClick={() => setEnFila({ clave: item.clave, modo: 'espera', de: '', que: '' })}>
              <IconEstadoEspera aria-hidden="true" /> Dejar en espera
            </button>
            <button type="button" className="btn-ghost" onClick={(e) => ctl.cerrar(item, { accion: 'no_aplica', desde: e.currentTarget })}>
              <IconNoAplica aria-hidden="true" /> Ya no aplica
            </button>
          </>
        )}
        <button type="button" className="btn-ghost" onClick={() => setEnFila(null)}>Cancelar</button>
      </div>
    </div>
  );
}

export function FechaRapida({ item, ctl, hoy }) {
  const { enFila, setEnFila, errorFila } = ctl;
  return (
    <>
      {/* «Todavía falta» (M23): qué falta, que la persona lee en su fila. Se
          puede dejar vacío. */}
      {enFila?.clave === item.clave && enFila.modo === 'falta' && (
        <form className="hoy-rapido-fecha" data-modo="falta" aria-label={`Todavía falta en ${item.titulo}`}
          onSubmit={(e) => { e.preventDefault(); ctl.cerrar(item, { accion: 'devolver', falta: enFila.falta }); }}>
          <TextInput label="Qué falta (opcional)" value={enFila.falta} maxLength={300} hasAutoFocus onChange={(falta) => setEnFila({ ...enFila, falta })} />
          <button type="submit" className="btn-cta">Devolver</button>
          <button type="button" className="btn-ghost" onClick={() => setEnFila(null)}>Cancelar</button>
        </form>
      )}
      {enFila?.clave === item.clave && enFila.modo === 'mover' && <MoverFila item={item} ctl={ctl} hoy={hoy} />}
      {enFila?.clave === item.clave && enFila.modo === 'espera' && (
        <form className="hoy-rapido-fecha" data-modo="espera" aria-label={`Dejar en espera ${item.titulo}`}
          onSubmit={(e) => {
            e.preventDefault();
            ctl.cerrar(item, { accion: 'espera', espera: { de: enFila.de.trim(), que: enFila.que.trim() }, desde: e.currentTarget });
          }}>
          <TextInput label="De quién se espera" value={enFila.de} maxLength={80} hasAutoFocus onChange={(de) => setEnFila({ ...enFila, de })} />
          <TextInput label="Qué se espera" value={enFila.que} maxLength={160} onChange={(que) => setEnFila({ ...enFila, que })} />
          <button type="submit" className="btn-cta" disabled={!enFila.de.trim() || !enFila.que.trim()}>Dejar en espera</button>
          <button type="button" className="btn-ghost" onClick={() => setEnFila(null)}>Cancelar</button>
        </form>
      )}
      {enFila?.clave === item.clave && enFila.modo === 'otro_dia' && (
        <div className="hoy-rapido-fecha" role="group" aria-label={`Fecha de entrega de ${item.titulo}`}>
          <AppDateField
            label={item.tipo === 'conformidad' ? 'La recibí el' : 'Se entregó el'}
            value={enFila.fecha}
            max={hoy}
            onChange={(v) => setEnFila({ ...enFila, fecha: v ?? '' })}
          />
          <button type="button" className="btn-cta" disabled={!enFila.fecha}
            title={enFila.fecha ? undefined : 'Elige una fecha'}
            onClick={(e) => ctl.cerrar(item, { dia: enFila.fecha, desde: e.currentTarget })}>
            {item.tipo === 'conformidad' ? 'Anotar conformidad' : 'Marcar entregado'}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setEnFila(null)}>Cancelar</button>
        </div>
      )}
      {errorFila?.clave === item.clave && <p className="hoy-lote-error hoy-rapido-error" role="alert">{errorFila.texto}</p>}
    </>
  );
}
