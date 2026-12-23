// Visor de una versión (versión 2): el Word o el PDF que se envió, con la
// vista previa de Google Drive. La revisión y los comentarios sobre el texto
// se hacen en Drive, como siempre (dueño, 15 dic: «que el sistema de
// comentarios y revisiones se mantenga en […] Drive»): el visor lleva a
// comentar allí. En la app queda solo una nota breve y abierta por versión
// (qué corregir en resumen, para cuándo se necesita), que va a la
// conversación del entregable con su versión. Si Google no deja verlo aquí
// (sin sesión de Google o sin acceso), se abre en Drive.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Dialog } from './DialogoFormulario.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import { borrarMensaje, comentarEntregable, mensajesDe } from '../lib/conversacion-entregable.js';
import { claseDeArchivo, urlAbrirEnDrive, urlVistaPrevia } from '../lib/visor-drive.js';
import { cuandoConHora } from '../lib/revision.js';
import { autorDeSesion } from '../lib/mutators.js';
import { useStoreOpcional } from '../lib/store.jsx';
import { abrirEnlace } from './ui.jsx';
import { canalDirectoEntre, destinatariosDeNota, textoDeAvisoDeNota } from '../lib/aviso-de-nota.js';
import { Switch } from '@astryxdesign/core/Switch';
import './visor-version.css';

// Una nota breve, no una revisión: lo largo va en los comentarios de Drive.
const MAX_NOTA = 500;

export default function VisorVersion({
  proyectoId, entregable, version, hoy, mutate = null, perfilId = null, nombreDe = () => null, soloLectura = false, onCerrar,
}) {
  const store = useStoreOpcional();
  const [texto, setTexto] = useState('');
  const conServidor = Boolean(store?.leerDrive);
  const autorId = autorDeSesion() ?? (conServidor ? null : perfilId);
  const puedeEscribir = Boolean(mutate) && !soloLectura && !store?.soloLectura;
  const archivo = version?.archivo ?? null;
  const vista = urlVistaPrevia(archivo);
  const enDrive = urlAbrirEnDrive(archivo);
  const clase = claseDeArchivo(archivo?.nombre);
  const comentarios = mensajesDe(entregable).filter((m) => m.ronda === version?.n);
  const largo = texto.trim().length;
  const demasiadoLargo = largo > MAX_NOTA;
  // La nota también llega por mensaje directo a quien envió la versión, con
  // el enlace al entregable y al archivo (lib/aviso-de-nota.js). Solo con el
  // chat del servidor y una persona propia en la sesión.
  const chat = store?.chat ?? null;
  const destinatarios = chat && autorId ? destinatariosDeNota(entregable, { enviadoPor: version?.enviadoPor }, autorId) : [];
  const nombres = destinatarios.map((id) => nombreDe(id)).filter(Boolean);
  const [avisar, setAvisar] = useState(true);
  const [aviso, setAviso] = useState(null);
  const enviar = async () => {
    if (!texto.trim() || demasiadoLargo || !puedeEscribir) return;
    const nota = texto;
    mutate(comentarEntregable({ proyectoId, entregableId: entregable.id, texto: nota, autorId, ronda: version.n }));
    setTexto('');
    setAviso(null);
    if (!avisar || !destinatarios.length) return;
    const mensaje = textoDeAvisoDeNota({ proyectoId, entregable, version: version.n, nota, archivo });
    const resultados = await Promise.all(destinatarios.map(async (id) => {
      const canal = canalDirectoEntre(autorId, id);
      if (!canal) return false;
      try { return (await chat.enviar(canal, mensaje))?.ok !== false; } catch { return false; }
    }));
    setAviso(resultados.every(Boolean)
      ? `Se avisó a ${nombres.join(' y ') || 'quien la envió'} por mensaje directo.`
      : 'La nota quedó guardada, pero no se pudo enviar por el chat.');
  };
  const borrar = (mensajeId) => mutate?.(borrarMensaje({ proyectoId, entregableId: entregable.id, mensajeId }));

  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="min(1280px, calc(100vw - var(--space-6)))" maxHeight="calc(100vh - var(--space-6))">
      <AppDialogHeader
        title={`Versión ${version.n}${archivo?.nombre ? `: ${archivo.nombre}` : ''}`}
        subtitle={entregable.nombre}
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo visor-version">
        <section className="visor-version-documento" aria-label={clase ? `${clase} de la versión ${version.n}` : `Archivo de la versión ${version.n}`}>
          {vista ? (
            <iframe
              className="visor-version-marco"
              src={vista}
              title={`Vista previa de ${archivo?.nombre ?? `la versión ${version.n}`}`}
              referrerPolicy="no-referrer"
              allow="fullscreen"
            />
          ) : (
            <p className="visor-version-sin">Esta versión no tiene un archivo de Drive para mostrar.</p>
          )}
          <p className="visor-version-pie">
            <span>Los comentarios sobre el texto se hacen en Drive. ¿No se ve? Google pide tener abierta una cuenta con acceso.</span>
            {enDrive && <Button label="Comentar en Drive" variant="secondary" size="sm" onClick={() => abrirEnlace(enDrive)} />}
          </p>
        </section>
        <section className="visor-version-comentarios" aria-label={`Notas de la versión ${version.n}`}>
          <h4 className="micro-label">Notas de esta versión</h4>
          {comentarios.length > 0 ? (
            <ol className="visor-version-lista">
              {comentarios.map((m) => (
                <li key={m.id} className="visor-version-comentario" data-borrado={m.borradoEn ? '' : undefined}>
                  <p className="visor-version-cabeza">
                    <strong>{(m.autorId && nombreDe(m.autorId)) || 'Sin autor'}</strong>
                    <time className="tnum" dateTime={m.en}>{cuandoConHora(m.en, hoy)}</time>
                  </p>
                  {m.borradoEn
                    ? <p className="visor-version-texto is-borrado">Nota borrada</p>
                    : <p className="visor-version-texto">{m.texto}</p>}
                  {puedeEscribir && !m.borradoEn && (!m.autorId || m.autorId === autorId) && (
                    <Button label="Borrar" variant="ghost" size="sm" className="visor-version-borrar" onClick={() => borrar(m.id)} />
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="visor-version-vacio">Una nota breve para quien la hizo: qué corregir en resumen o para cuándo la necesitas.</p>
          )}
          {puedeEscribir && (
            <div className="visor-version-escribir">
              <TextArea
                label="Nota"
                isLabelHidden
                placeholder="Por ejemplo: corregir la tabla 2, la necesito el jueves a las 10"
                value={texto}
                rows={3}
                onChange={setTexto}
                status={demasiadoLargo ? { type: 'error', message: `Máximo ${MAX_NOTA} caracteres. Esta nota tiene ${largo}. Un comentario más largo va en Drive.` } : undefined}
                onKeyDown={(evento) => {
                  if (evento.key === 'Enter' && (evento.metaKey || evento.ctrlKey)) { evento.preventDefault(); enviar(); }
                }}
              />
              {destinatarios.length > 0 && (
                <Switch
                  label={`Avisar a ${nombres.join(' y ') || 'quien la envió'} por mensaje directo`}
                  value={avisar}
                  onChange={setAvisar}
                />
              )}
              {aviso && <p className="visor-version-aviso" role="status">{aviso}</p>}
              <Button label="Dejar nota" variant="primary" size="sm" onClick={enviar} isDisabled={!texto.trim() || demasiadoLargo} />
            </div>
          )}
        </section>
      </div>
    </Dialog>
  );
}
