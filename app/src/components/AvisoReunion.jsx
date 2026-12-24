// "En 15 minutos: Reunión con el cliente", con la hora, quiénes van y un botón
// para abrirla. Sale una vez por fecha, con ArtTracker abierto (la app de
// escritorio usa los avisos del sistema).
import { useEffect, useRef } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../app/ir-a.jsx';
import { cuantoFalta, reunionesPorAvisar, reunionPorEmpezar } from '../lib/aviso-reunion.js';
import { useStore } from '../lib/store.jsx';
import { Avatar } from './ui.jsx';
import './aviso-reunion.css';

const LLAVE = 'arttracker:reuniones-avisadas';
const CADA_MS = 20000;
const leerVistos = () => { try { const v = JSON.parse(localStorage.getItem(LLAVE)); return Array.isArray(v) ? v : []; } catch { return []; } };

export default function AvisoReunion() {
  const { data } = useStore();
  const toast = useToast();
  const irA = useIrA();
  const ahora = useRef(null);
  ahora.current = { data, irA };
  const vistos = useRef(null);
  const abiertos = useRef(new Map());
  useEffect(() => {
    if (window.arttracker?.syncReminders) return undefined;
    vistos.current ??= leerVistos();
    const mirar = () => {
      const { data: datos } = ahora.current;
      if (!datos || document.visibilityState === 'hidden') return;
      // "En 15 minutos" ya no es cierto al empezar la reunión, ni si se movió o
      // se canceló: el aviso se retira solo.
      for (const [clave, cerrar] of abiertos.current) {
        if (reunionPorEmpezar(datos, clave)) continue;
        abiertos.current.delete(clave);
        cerrar?.();
      }
      const [toca] = reunionesPorAvisar(datos, { vistos: vistos.current });
      if (!toca) return;
      vistos.current = [...vistos.current, toca.clave].slice(-60);
      try { localStorage.setItem(LLAVE, JSON.stringify(vistos.current)); } catch { /* sin espacio: solo esta sesión */ }
      const { evento } = toca;
      const personas = (evento.responsableIds ?? []).map((id) => datos.responsables.find((r) => r.id === id)).filter(Boolean);
      let cerrar = null;
      cerrar = toast({
        uniqueID: `reunion:${toca.clave}`,
        isAutoHide: false,
        body: (
          <span className="reunion-pronto">
            <span>{cuantoFalta(toca.faltan)}, <span className="tnum">{evento.horaInicio}{evento.horaFin ? ` a ${evento.horaFin}` : ''}</span></span>
            <b>{evento.titulo}</b>
            {personas.length > 1 && <span className="reunion-pronto-personas">{personas.slice(0, 6).map((p) => <Avatar key={p.id} resp={p} />)}{personas.length > 6 && <small>y {personas.length - 6} más</small>}</span>}
          </span>
        ),
        endContent: <Button label="Abrir" variant="ghost" size="sm" onClick={() => { cerrar?.(); ahora.current.irA(`/calendario?evento=${encodeURIComponent(evento.id)}`); }} />,
      });
      abiertos.current.set(toca.clave, cerrar);
    };
    mirar();
    const reloj = setInterval(mirar, CADA_MS);
    document.addEventListener('visibilitychange', mirar);
    return () => { clearInterval(reloj); document.removeEventListener('visibilitychange', mirar); };
  }, [toast]);
  return null;
}
