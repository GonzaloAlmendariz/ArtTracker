// La versión aprobada, ¿ya está en Drive? (dueño, 21 dic 2026: la versión
// final la sube él a la carpeta del proyecto; la app lo comprueba). Lee la
// misma copia de la carpeta que «Archivos de Drive» y compara por nombre
// (lib/version-en-drive.js). Para lo que falta, deja descargarlo aquí mismo.
import { Button } from '@astryxdesign/core/Button';
import { useLecturaDrive } from './ArchivosDrive.jsx';
import { abrirEnlace } from './ui.jsx';
import { estadoEnDrive } from '../lib/version-en-drive.js';
import { normalizarAdjuntos, urlDeAdjunto, extensionDe } from '../lib/adjuntos.js';
import { urlDemo } from '../lib/adjuntos-demo.js';
import { IconActualizar, IconAlerta, IconCarpetaDrive, IconDescargar, IconHecha, IconPendiente } from '../lib/icons.js';
import './subir-archivos.css';
import './puntos-sin-marcar.css';

function Descargar({ adjunto }) {
  if (!adjunto) return <span />;
  const escritorio = typeof window !== 'undefined' && window.arttracker?.servidor?.descargarArchivo ? window.arttracker.servidor : null;
  return escritorio ? (
    <button type="button" className="subir-archivos-descargar" aria-label={`Descargar ${adjunto.nombre}`}
      onClick={() => { void escritorio.descargarArchivo(adjunto.id, adjunto.nombre); }}>
      <IconDescargar aria-hidden="true" />
    </button>
  ) : (
    <a className="subir-archivos-descargar" href={urlDemo(adjunto.id) ?? urlDeAdjunto(adjunto)} download={adjunto.nombre} aria-label={`Descargar ${adjunto.nombre}`}>
      <IconDescargar aria-hidden="true" />
    </a>
  );
}

export default function VersionEnDrive({ data, proyecto, entregable, soloLoQueFalta = false }) {
  const drive = useLecturaDrive(proyecto);
  const estado = estadoEnDrive(entregable, drive.lectura, { data });
  if (!estado) return null;
  // Junto a "Marcar entregado": solo si falta algo, y cuál. No impide marcarlo.
  if (soloLoQueFalta) {
    if (!drive.lectura || !estado.faltan) return null;
    const nombres = estado.archivos.filter((f) => !f.enDrive).map((f) => f.nombre);
    return (
      <section className="aviso-revision" aria-label="Archivos que faltan en Drive">
        <IconAlerta aria-hidden="true" />
        <div>
          <strong>{estado.faltan === 1 ? 'Falta' : 'Faltan'} {estado.faltan} de {estado.archivos.length} archivos en Drive</strong>
          <ul>{nombres.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
        {proyecto.driveUrl && <Button label="Abrir carpeta" size="sm" variant="secondary" onClick={() => abrirEnlace(proyecto.driveUrl)} />}
      </section>
    );
  }
  const adjuntos = normalizarAdjuntos(estado.ronda.adjuntos);
  const total = estado.archivos.length;
  const titulo = !drive.lectura
    ? (drive.cargando ? 'Comprobando Drive…' : 'Versión aprobada')
    : estado.faltan === 0 ? 'Versión aprobada en Drive'
      : estado.faltan === total ? 'Falta subir la versión aprobada a Drive'
        : `${estado.faltan === 1 ? 'Falta' : 'Faltan'} ${estado.faltan} de ${total} archivos en Drive`;
  return (
    <section className="version-en-drive" data-falta={drive.lectura && estado.faltan ? '' : undefined} aria-label="Versión aprobada en Drive">
      <header className="version-en-drive-cabeza">
        {drive.lectura && estado.faltan === 0
          ? <IconHecha className="version-en-drive-icono" data-tono="ok" aria-hidden="true" />
          : <IconCarpetaDrive className="version-en-drive-icono" aria-hidden="true" />}
        <span className="version-en-drive-titulo">{titulo}</span>
      </header>
      {drive.motivo && <p className="version-en-drive-motivo">{drive.motivo}</p>}
      <ul className="subir-archivos-lista version-en-drive-lista">
        {estado.archivos.map((f, i) => {
          const adjunto = adjuntos.find((a) => a.nombre === f.nombre) ?? null;
          const ext = extensionDe(f.nombre);
          return (
            <li key={`${i}:${f.nombre}`} className="subir-archivos-fila version-en-drive-fila">
              {ext ? <span className="subir-archivos-ext">{ext}</span> : <span />}
              <span className="subir-archivos-nombre">
                {f.nombre}
                {f.renombrado && f.enDrive && <span className="version-en-drive-como">En Drive como "{f.enDrive.nombre}"</span>}
              </span>
              {!drive.lectura ? <span /> : f.enDrive ? (
                f.enDrive.enlace ? (
                  <button type="button" className="version-en-drive-estado" data-tono="ok" onClick={() => abrirEnlace(f.enDrive.enlace)} title="Abrir en Drive">
                    <IconHecha aria-hidden="true" />En Drive
                  </button>
                ) : <span className="version-en-drive-estado" data-tono="ok"><IconHecha aria-hidden="true" />En Drive</span>
              ) : (
                <span className="version-en-drive-estado"><IconPendiente aria-hidden="true" />Falta</span>
              )}
              {!f.enDrive ? <Descargar adjunto={adjunto} /> : <span />}
            </li>
          );
        })}
      </ul>
      {drive.disponible && (
        <footer className="version-en-drive-pie">
          {proyecto.driveUrl && (
            <Button size="sm" variant="secondary" icon={<IconCarpetaDrive aria-hidden="true" />} onClick={() => abrirEnlace(proyecto.driveUrl)}>
              Abrir carpeta
            </Button>
          )}
          <Button size="sm" variant="ghost" icon={<IconActualizar aria-hidden="true" />} disabled={drive.cargando} onClick={drive.actualizar}>
            Volver a comprobar
          </Button>
        </footer>
      )}
    </section>
  );
}
