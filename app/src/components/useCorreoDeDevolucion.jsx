// Al devolver una entrega o darle el visto bueno, el correo a quien la trabajó y
// su resultado a la vista: si salió o a qué hora sale, un aviso breve; si no, uno que se queda hasta cerrarlo, con
// el motivo y «Reintentar» solo para quienes faltaron. Sin servidor (la app
// con archivo local o la demo) no hace nada.
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { listaDeNombres } from '../lib/chat-recordar.js';
import { DURACION_AVISO } from '../lib/avisos.js';
import { useStoreOpcional } from '../lib/store.jsx';

export function useCorreoDeDevolucion() {
  const toast = useToast();
  const enviar = useStoreOpcional()?.correoDeDevolucion ?? null;
  return async function avisar(pedido) {
    if (!enviar) return;
    const uniqueID = `correo-devolucion-${pedido.entregableId}`;
    const r = await enviar(pedido);
    // El visto bueno se deshizo, o el producto es de quien lo dio: nada que decir.
    if (pedido.tipo === 'visto_bueno' && (r.codigo === 'sin_devolver' || (r.ok && !r.enviados?.length && !r.programados?.length && !r.faltan?.length))) return;
    const faltan = r.faltan ?? [];
    const salio = r.enviados?.length ? `Correo enviado a ${listaDeNombres(r.enviados)}`
      : r.programados?.length ? `El correo a ${listaDeNombres(r.programados)} sale ${r.cuando}` : null;
    if (r.ok && !faltan.length) {
      toast({ body: salio ?? `Sin correo: ${r.porque}`, uniqueID, autoHideDuration: DURACION_AVISO });
      return;
    }
    const a = faltan.length ? ` a ${listaDeNombres(faltan.map((p) => p.nombre))}` : '';
    let cerrar = null;
    cerrar = toast({
      body: [salio && `${salio}.`, `No salió el correo${a}.`, r.porque ?? r.error, r.reintenta && 'Se vuelve a intentar solo.'].filter(Boolean).join(' '),
      type: 'error',
      isAutoHide: false,
      uniqueID,
      endContent: (
        <Button label="Reintentar" variant="ghost" size="sm" onClick={() => {
          cerrar?.();
          avisar({ ...pedido, ...(faltan.length ? { solo: faltan.map((p) => p.id) } : {}) });
        }} />
      ),
    });
  };
}

// El visto bueno y la devolución se pueden deshacer: su correo sale cuando el
// aviso con "Deshacer" se cierra (el mouse encima lo detiene), cuando otro aviso
// de lo mismo lo reemplaza o si la página se cierra antes.
const enEspera = { visto_bueno: null, devolucion: null };

export function useCorreoAlCerrar(tipo) {
  const avisar = useCorreoDeDevolucion();
  const enviar = useStoreOpcional()?.correoDeDevolucion ?? null;
  // { salir, cancelar }: al cerrarse el aviso y al deshacer. Solo cuenta el primero.
  return function preparar(ids) {
    if (!enviar) return { salir() {}, cancelar() {} };
    enEspera[tipo]?.salir();
    const pedido = tipo === 'visto_bueno' ? { ...ids, tipo } : ids;
    const una = (hacer) => () => {
      if (enEspera[tipo] !== este) return;
      enEspera[tipo] = null;
      window.removeEventListener('pagehide', alIrse);
      hacer();
    };
    const este = { salir: una(() => avisar(pedido)), cancelar: una(() => {}) };
    const alIrse = una(() => enviar(pedido, { yaMismo: true }));
    enEspera[tipo] = este;
    window.addEventListener('pagehide', alIrse);
    return este;
  };
}
