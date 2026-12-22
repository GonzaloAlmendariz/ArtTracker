// Al devolver una entrega o darle el visto bueno, el correo a quien la trabajó y
// su resultado a la vista: si salió, un aviso breve; si no, uno que se queda hasta cerrarlo, con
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
    if (pedido.tipo === 'visto_bueno' && (r.codigo === 'sin_devolver' || (r.ok && !r.enviados?.length && !r.faltan?.length))) return;
    const faltan = r.faltan ?? [];
    const salio = r.enviados?.length ? `Correo enviado a ${listaDeNombres(r.enviados)}` : null;
    if (r.ok && !faltan.length) {
      toast({ body: salio ?? `Sin correo: ${r.porque}`, uniqueID, autoHideDuration: DURACION_AVISO });
      return;
    }
    const a = faltan.length ? ` a ${listaDeNombres(faltan.map((p) => p.nombre))}` : '';
    let cerrar = null;
    cerrar = toast({
      body: [salio && `${salio}.`, `No salió el correo${a}.`, r.porque ?? r.error].filter(Boolean).join(' '),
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

// El visto bueno se da con un toque y se puede deshacer: su correo espera a que
// pase ese momento. Si la página se cierra antes, sale en ese instante.
const ESPERA = DURACION_AVISO + 2000;

export function useCorreoDeVistoBueno() {
  const avisar = useCorreoDeDevolucion();
  const enviar = useStoreOpcional()?.correoDeDevolucion ?? null;
  // Devuelve cómo cancelarlo, para «Deshacer».
  return function programar(ids) {
    if (!enviar) return () => {};
    const pedido = { ...ids, tipo: 'visto_bueno' };
    let espera = null;
    const cancelar = () => { clearTimeout(espera); window.removeEventListener('pagehide', alCerrar); };
    const alCerrar = () => { cancelar(); enviar(pedido, { yaMismo: true }); };
    espera = setTimeout(() => { cancelar(); avisar(pedido); }, ESPERA);
    window.addEventListener('pagehide', alCerrar);
    return cancelar;
  };
}
