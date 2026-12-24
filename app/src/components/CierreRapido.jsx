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
import { addDays, feriadosSet, fmtCorto, primerDiaHabil } from '../lib/domain.js';
import { salirYAplicar } from '../lib/salida.js';
import { IconActual, IconDeshacer, IconMas, IconMoverFecha, IconNoAplica, IconOtroDia } from '../lib/icons.js';
import './cierre-rapido.css';

// Cerrar de un toque (dic 2026, pedido del dueño: la app quedó atrás porque
// decir «ya lo entregué» costaba tres pasos). «Entregado» o «Hecho» cierra la
// fila al momento, con deshacer. «Lo entregué otro día» y «Mover fecha» abren
// una fecha bajo la fila; nada pide confirmación. Lo usan Hoy y «Poner al día»
// de cada proyecto, con las mismas filas de lib/hoy.js (urgenciasDeHoy).
export function useCierreRapido({ data, hoy }) {
  const { mutate, soloLectura } = useStore();
  const toast = useToast();
  const [enFila, setEnFila] = useState(null); // { clave, modo: 'otro_dia' | 'mover' | 'falta', fecha, falta }
  const [errorFila, setErrorFila] = useState(null);

  // `desde`: el botón tocado; su fila sale animada y el foco pasa a la vecina.
  const cerrar = (item, { accion = 'hecha', fecha = null, dia = null, falta = '', desde = null } = {}) => {
    // La conformidad del cliente (dic 2026) se anota con su día; lo demás
    // cierra la fila y, si fue otro día, se fecha después.
    const esConformidad = item.tipo === 'conformidad';
    const pedidos = esConformidad ? pedidoConformidad(item, dia) : pedidosRapidos(item, accion, fecha, { falta });
    if (!pedidos.length) return;
    const ctx = { canal: 'interfaz' };
    const prueba = aplicarLote(data, pedidos, ctx);
    if (!prueba.ok) {
      setErrorFila({ clave: item.clave, texto: `No se pudo: ${prueba.errores?.join('; ') || prueba.mensaje || 'inténtalo desde su proyecto'}.` });
      return;
    }
    setErrorFila(null);
    setEnFila(null);
    const entregable = item.lote?.tipo === 'entregable';
    salirYAplicar(desde?.closest?.('li') ?? null, () => aplicarConDeshacer({
      toast,
      mutate,
      colecciones: COLECCIONES_OPERACION,
      cambio: (d) => {
        const res = aplicarLote(d, pedidos, ctx);
        if (!res.ok) return d;
        return !esConformidad && dia && dia !== hoy ? fecharCierre(res.datos, item, dia) : res.datos;
      },
      mensaje: esConformidad
        ? `Conformidad de "${item.titulo}" anotada${dia && dia !== hoy ? ` el ${fmtCorto(dia)}` : ''}`
        : accion === 'mover'
        ? `"${item.titulo}" pasó al ${fmtCorto(fecha)}`
        : accion === 'devolver'
          ? `"${item.titulo}" sigue abierta`
        : accion === 'no_aplica'
          ? `"${item.titulo}" ya no aplica`
          : `"${item.titulo}" ${entregable ? 'entregado' : 'hecho'}${dia && dia !== hoy ? ` el ${fmtCorto(dia)}` : ''}`,
      uniqueID: `rapido-${item.clave}`,
    }), { parecido: '.hoy-rapido-boton', boton: accion === 'hecha' && desde?.matches?.('.hoy-rapido-boton') ? desde : null });
  };

  // En una semana, en un día que se trabaje.
  const enUnaSemana = primerDiaHabil(addDays(hoy, 7), feriadosSet(data));

  return { cerrar, enUnaSemana, enFila, setEnFila, errorFila, soloLectura };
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
  if (!item?.lote) return null;
  return (
    <span className="hoy-rapido">
      <button type="button" className="btn-ghost hoy-rapido-boton" onClick={(evento) => ctl.cerrar(item, { desde: evento.currentTarget })}
        aria-label={`${textoRapido(item)}: ${item.titulo}`}>
        <IconActual aria-hidden="true" /> {textoRapido(item)}
      </button>
      <DropdownMenu
        placement="below"
        hasChevron={false}
        button={{ label: `Más acciones para ${item.titulo}`, icon: <IconMas aria-hidden="true" />, variant: 'ghost', isIconOnly: true, size: 'sm' }}
        items={[
          ...(item.lote.tipo === 'entregable' ? [{ label: 'Lo entregué otro día', icon: <IconOtroDia aria-hidden="true" />, onClick: () => ctl.setEnFila({ clave: item.clave, modo: 'otro_dia', fecha: addDays(hoy, -1) }) }] : []),
          ...(item.avisada ? [{ label: 'Todavía falta', icon: <IconDeshacer aria-hidden="true" />, onClick: () => ctl.setEnFila({ clave: item.clave, modo: 'falta', falta: '' }) }] : []),
          { label: 'Mover fecha', icon: <IconMoverFecha aria-hidden="true" />, onClick: () => ctl.setEnFila({ clave: item.clave, modo: 'mover', fecha: ctl.enUnaSemana }) },
          ...(item.lote.tipo !== 'entregable' && item.grupo === 'atrasado' ? [{ label: 'Ya no aplica', icon: <IconNoAplica aria-hidden="true" />, onClick: () => ctl.cerrar(item, { accion: 'no_aplica' }) }] : []),
        ]}
      />
    </span>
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
      {enFila?.clave === item.clave && enFila.modo !== 'falta' && (
        <div className="hoy-rapido-fecha" role="group" aria-label={enFila.modo === 'mover' ? `Mover ${item.titulo}` : `Fecha de entrega de ${item.titulo}`}>
          <AppDateField
            label={enFila.modo === 'mover' ? 'Nueva fecha' : item.tipo === 'conformidad' ? 'La recibí el' : 'Se entregó el'}
            value={enFila.fecha}
            {...(enFila.modo === 'mover' ? { min: hoy } : { max: hoy })}
            onChange={(v) => setEnFila({ ...enFila, fecha: v ?? '' })}
          />
          <button type="button" className="btn-cta" disabled={!enFila.fecha}
            title={enFila.fecha ? undefined : 'Elige una fecha'}
            onClick={() => (enFila.modo === 'mover'
              ? ctl.cerrar(item, { accion: 'mover', fecha: enFila.fecha })
              : ctl.cerrar(item, { dia: enFila.fecha }))}>
            {enFila.modo === 'mover' ? 'Mover' : item.tipo === 'conformidad' ? 'Anotar conformidad' : 'Marcar entregado'}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setEnFila(null)}>Cancelar</button>
        </div>
      )}
      {errorFila?.clave === item.clave && <p className="hoy-lote-error hoy-rapido-error" role="alert">{errorFila.texto}</p>}
    </>
  );
}
