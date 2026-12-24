// Una pestaña que lleva días abierta sigue con la versión con que se abrió, y
// nada lo decía: el Cronograma guardaba cambios sin pedir el motivo un día
// después de publicado (dueño, 24 dic). Al volver a la pestaña, y cada cierto
// rato, se pregunta si hay otra. Recargar lo decide la persona: puede estar
// escribiendo.
import { useEffect, useState } from 'react';
import { hayVersionNueva } from '../lib/version-app.js';
import { IconCerrar, IconActualizar } from '../lib/icons.js';
import { IconButton } from './ui.jsx';
import './aviso-version-nueva.css';

const MINUTO = 60_000;
const ENTRE_PREGUNTAS = 5 * MINUTO;
const CADA_RATO = 30 * MINUTO;
const CERRADO_POR = 2 * 60 * MINUTO; // cerrarlo no lo olvida

export default function AvisoVersionNueva() {
  const [hay, setHay] = useState(false);
  const [cerradoHasta, setCerradoHasta] = useState(0);
  useEffect(() => {
    let vive = true;
    let ultima = Date.now(); // recién abierta está al día
    const mirar = async () => {
      if (document.visibilityState !== 'visible' || Date.now() < cerradoHasta || Date.now() - ultima < ENTRE_PREGUNTAS) return;
      ultima = Date.now();
      if (await hayVersionNueva() && vive) setHay(true);
    };
    const reloj = window.setInterval(mirar, CADA_RATO);
    document.addEventListener('visibilitychange', mirar);
    window.addEventListener('focus', mirar);
    return () => {
      vive = false;
      window.clearInterval(reloj);
      document.removeEventListener('visibilitychange', mirar);
      window.removeEventListener('focus', mirar);
    };
  }, [cerradoHasta]);
  if (!hay) return null;
  return (
    <div className="aviso-version" role="status">
      <IconActualizar aria-hidden="true" />
      <span><strong>Hay una versión nueva de ArtTracker.</strong> Recarga la página para usarla.</span>
      <button type="button" className="btn-cta" onClick={() => window.location.reload()}>Recargar</button>
      <IconButton label="Cerrar aviso" Icon={IconCerrar} onClick={() => { setHay(false); setCerradoHasta(Date.now() + CERRADO_POR); }} />
    </div>
  );
}
