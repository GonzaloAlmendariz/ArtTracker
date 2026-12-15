import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { avisoServidor } from '../lib/servidor-escritorio.js';
import { abrirEnlace } from './ui.jsx';
import './aviso-servidor.css';

// App de escritorio con el servidor como única fuente: un aviso tranquilo,
// abajo, cuando la app está en solo lectura porque no hay conexión (con la
// hora de la copia) o porque hay una versión nueva que descargar. En modo
// normal no se muestra nada.
export default function AvisoServidor({ estado, onReintentar }) {
  // La hora se vuelve a leer cada minuto: «de las 3:40 p. m.» pasa a llevar
  // la fecha cuando cambia el día.
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), 60 * 1000);
    return () => clearInterval(reloj);
  }, []);
  const [probando, setProbando] = useState(false);
  const aviso = avisoServidor(estado, ahora);
  if (!aviso) return null;
  const reintentar = async () => {
    setProbando(true);
    try { await onReintentar?.(); } finally { setProbando(false); }
  };
  return (
    <section className="aviso-servidor" data-tipo={aviso.tipo} role="status" aria-live="polite" aria-label="Estado del servidor">
      <span className="aviso-servidor-texto">
        <strong>{aviso.titulo}</strong>
        <span>{aviso.detalle}</span>
      </span>
      {aviso.accion && (
        <Button label={aviso.accion.etiqueta} variant="primary" size="sm" onClick={() => abrirEnlace(aviso.accion.url)} />
      )}
      {aviso.tipo === 'sin-conexion' && onReintentar && (
        <Button label={probando ? 'Probando…' : 'Reintentar'} variant="secondary" size="sm" isDisabled={probando} onClick={reintentar} />
      )}
    </section>
  );
}
