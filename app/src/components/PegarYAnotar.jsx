// Notas › "Pegar un correo": se pega el correo entero y pasa a Escribir sin
// cabeceras, saludo, firma ni lo citado, para leerlo junto al plan como
// cualquier nota (falla F4, 23 dic: la misma frase se leía distinto aquí).
// "El lunes" cuenta desde el día en que se envió.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from './DialogoFormulario.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import { CLAVE_NOTA, guardarBorrador, leerBorrador } from '../lib/borrador.js';
import { hoyISO } from '../lib/domain.js';
import { correoComoNota } from '../lib/operaciones/anotador.js';
import { proyectoOperativo } from '../lib/project-lifecycle.js';
import './pegar-y-anotar.css';

export default function PegarYAnotar({ data, alContinuar, onCerrar, proyectoInicial = '', restoreFocusRef }) {
  const [texto, setTexto] = useState('');
  const [proyectoId, setProyectoId] = useState(proyectoInicial ?? '');
  const proyectos = useMemo(() => (data.proyectos ?? []).filter(proyectoOperativo), [data.proyectos]);
  const continuar = () => {
    const nota = correoComoNota(texto, { proyectos, hoy: hoyISO() });
    const suyo = proyectoId || nota.proyectoId;
    // Lo que ya se estaba escribiendo se queda, con el correo debajo.
    const previo = leerBorrador(CLAVE_NOTA, { campos: ['texto'] });
    const codigo = previo && proyectos.find((p) => p.id === suyo)?.codigo;
    guardarBorrador(CLAVE_NOTA, previo
      ? { ...previo, texto: `${previo.texto.trimEnd()}\n${codigo ? `${codigo}:\n` : ''}${nota.texto}` }
      : { texto: nota.texto, proyectoId: suyo, anclas: [], fecha: nota.fecha }, { campos: ['texto'] });
    onCerrar();
    alContinuar(suyo);
  };
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader title="Pegar un correo" onClose={onCerrar} restoreFocusRef={restoreFocusRef} />
      <div className="astryx-dialog-cuerpo pegar-anotar">
        <label className="field">
          <span>Correo</span>
          <textarea className="input pegar-anotar-texto" value={texto} rows={10} onChange={(event) => setTexto(event.target.value)} />
        </label>
        <label className="field">
          <span>Proyecto</span>
          <select className="input" value={proyectoId} onChange={(event) => setProyectoId(event.target.value)}>
            <option value="">Según el asunto</option>
            {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
        <div className="dialog-actions">
          <span className="dialog-actions-espacio" />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label="Continuar" variant="primary" isDisabled={!texto.trim()} title={texto.trim() ? undefined : 'Falta pegar el correo'} onClick={continuar} />
        </div>
      </div>
    </Dialog>
  );
}
