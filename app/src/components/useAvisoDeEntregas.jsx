// Cuando el equipo envía una versión, quien coordina lo ve al momento en
// cualquier pantalla (dueño, 22 dic: «un aviso en la aplicación […] además del
// chat»): qué llegó y «Revisar». Se queda hasta cerrarlo o hasta que la
// entrega se toma o se lee en Novedades, y no se repite. Con varias a la vez, un
// solo aviso que lleva a Por revisar.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { entregasPorAvisar } from '../lib/novedades.js';

const CLAVE = 'arttracker.entregas-avisadas';
const leerDesde = () => { try { return localStorage.getItem(CLAVE) ?? ''; } catch { return ''; } };
const guardarDesde = (en) => { try { localStorage.setItem(CLAVE, en); } catch { /* sin almacenamiento */ } };

// Devuelve lo que se llama con las novedades de cada vuelta.
export function useAvisoDeEntregas({ data, navegar }) {
  const toast = useToast();
  const [novedades, setNovedades] = useState([]);
  // El aviso puede seguir en pantalla al cambiar de sección: «Revisar» usa la
  // navegación de ese momento, para que «Volver a …» lleve a donde se estaba.
  const ir = useRef(navegar);
  useEffect(() => { ir.current = navegar; });
  const abierto = useRef(null); // { ids, cerrar } del aviso en pantalla
  useEffect(() => {
    const siguen = entregasPorAvisar(novedades, data);
    if (abierto.current && !siguen.some((n) => abierto.current.ids.has(n.id))) {
      abierto.current.cerrar?.();
      abierto.current = null;
    }
    const entregas = entregasPorAvisar(novedades, data, leerDesde());
    if (!entregas.length) return;
    guardarDesde(entregas[0].en);
    const [una] = entregas;
    const sola = entregas.length === 1;
    const cerrar = () => abierto.current?.cerrar?.();
    const alCerrar = toast({
      body: (
        <span data-aviso-fijo>
          {sola ? una.texto : `Llegaron ${entregas.length} entregas por revisar`}
          {sola && una.detalle && <small>{una.detalle}</small>}
        </span>
      ),
      uniqueID: 'entregas-recibidas',
      isAutoHide: false,
      endContent: <Button label="Revisar" variant="ghost" size="sm" onClick={() => { cerrar(); ir.current(sola ? una.ruta : '/panorama/revisiones'); }} />,
    });
    abierto.current = { ids: new Set(entregas.map((n) => n.id)), cerrar: alCerrar };
  }, [novedades, data]); // eslint-disable-line react-hooks/exhaustive-deps
  return useCallback((lista) => setNovedades(lista), []);
}
