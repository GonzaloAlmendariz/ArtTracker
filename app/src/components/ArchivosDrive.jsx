// Archivos de Drive de un proyecto, por carpeta del mapa (tanda 6, parte A).
// Lee la copia que guarda el servidor (se refresca cada pocos minutos) y deja
// pedir «Actualizar ahora». Solo nombres, carpetas y fechas: nunca el
// contenido. Sin servidor o sin Drive conectado, lo dice en una línea.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { useStore } from '../lib/store.jsx';
import { archivoDeLectura, archivosParaEnviar, avisosDeArchivos, carpetaDeEntregable } from '../lib/drive-versiones.js';
import { carpetaIdDeUrl } from '../lib/drive-mapa.js';
import { cuandoConHora } from '../lib/revision.js';
import { abrirEnlace } from './ui.jsx';
import './archivos-drive.css';

const MOTIVOS = {
  sin_configurar: 'Drive aún no está conectado en el servidor.',
  sin_carpeta: 'El proyecto no tiene el enlace a su carpeta de Drive.',
  sin_permiso: 'Solo coordinación ve los archivos de Drive.',
  red: 'Sin conexión con el servidor.',
};

// Lectura de Drive del proyecto, con «Actualizar ahora». Exportado para que
// el detalle del entregable use la misma lectura.
export function useLecturaDrive(proyecto) {
  const { leerDrive } = useStore();
  const conCarpeta = Boolean(carpetaIdDeUrl(proyecto?.driveUrl));
  const [estado, setEstado] = useState({ cargando: false, lectura: null, error: null, codigo: null });
  const pedir = useCallback(async (forzar = false) => {
    if (!leerDrive || !conCarpeta) return;
    setEstado((previo) => ({ ...previo, cargando: true }));
    const r = await leerDrive(proyecto.id, { forzar });
    setEstado((previo) => ({
      cargando: false,
      lectura: r.lectura ?? previo.lectura,
      error: r.error ?? null,
      codigo: r.ok ? null : r.codigo,
    }));
  }, [leerDrive, conCarpeta, proyecto?.id]);
  useEffect(() => { void pedir(false); }, [pedir]);
  const motivo = !leerDrive ? 'Los archivos de Drive se ven en la app conectada al servidor.'
    : !conCarpeta ? MOTIVOS.sin_carpeta
      : estado.codigo && !estado.lectura ? (MOTIVOS[estado.codigo] ?? estado.error) : null;
  return { ...estado, motivo, actualizar: () => pedir(true), disponible: Boolean(leerDrive && conCarpeta) };
}

function FilaArchivo({ archivo, hoy }) {
  const ruta = (archivo.ruta ?? []).join(' › ');
  return (
    <li className="archivos-drive-fila">
      {archivo.enlace ? (
        <button type="button" className="archivos-drive-nombre" onClick={() => abrirEnlace(archivo.enlace)} title="Abrir en Drive">
          {archivo.nombre}
        </button>
      ) : <span className="archivos-drive-nombre">{archivo.nombre}</span>}
      {ruta && <span className="archivos-drive-ruta">{ruta}</span>}
      {archivo.modificado && <span className="archivos-drive-fecha">Cambió {cuandoConHora(archivo.modificado, hoy)}</span>}
    </li>
  );
}

export default function ArchivosDrive({ proyecto, hoy }) {
  const drive = useLecturaDrive(proyecto);
  // El equipo lee la última lectura; «Actualizar ahora» es de coordinación.
  const { vistaDelEquipo = false } = useStore();
  const { lectura } = drive;
  const avisos = useMemo(() => avisosDeArchivos(proyecto, lectura), [proyecto, lectura]);
  const nombreEntregable = (id) => proyecto.entregables?.find((e) => e.id === id)?.nombre ?? '';
  const sinArchivos = (lista) => !(lista ?? []).some((a) => a.tipo !== 'application/vnd.google-apps.folder');

  // Sin servidor o sin carpeta del proyecto, nada que mostrar (minimalismo).
  if (!drive.disponible) return null;
  return (
    <section className="archivos-drive" aria-label="Archivos en Drive" aria-busy={drive.cargando || undefined}>
      <header className="archivos-drive-cabeza">
        <h3 className="micro-label">Archivos en Drive</h3>
        {lectura?.actualizado && <span className="archivos-drive-fecha">Leído {cuandoConHora(lectura.actualizado, hoy)}</span>}
        {!vistaDelEquipo && <Button label={drive.cargando ? 'Leyendo…' : 'Actualizar ahora'} variant="ghost" size="sm" onClick={drive.actualizar} isDisabled={drive.cargando} />}
      </header>
      {drive.motivo && <p className="archivos-drive-motivo">{drive.motivo}</p>}
      {drive.error && lectura && <p className="archivos-drive-motivo">No se pudo leer Drive ahora; esta es la última lectura.</p>}
      {lectura?.incompleto && <p className="archivos-drive-motivo">La carpeta es grande: se muestra solo una parte.</p>}
      {avisos.length > 0 && (
        <ul className="archivos-drive-avisos" aria-label="Versiones que cambiaron">
          {avisos.map((aviso) => (
            <li key={`${aviso.entregableId}-${aviso.ronda}`}>
              <strong>{nombreEntregable(aviso.entregableId)}</strong>
              <span>{aviso.texto}{aviso.ronda ? ` (versión ${aviso.ronda})` : ''}</span>
            </li>
          ))}
        </ul>
      )}
      {lectura && (
        <div className="archivos-drive-carpetas">
          {lectura.carpetas.map((carpeta) => (
            <details key={carpeta.numero} className="archivos-drive-carpeta">
              <summary>
                <span>{carpeta.numero}. {carpeta.etiqueta ?? carpeta.nombre}</span>
                <span className="archivos-drive-cuenta">{(carpeta.archivos ?? []).length}</span>
              </summary>
              {sinArchivos(carpeta.archivos)
                ? <p className="archivos-drive-motivo">Sin archivos.</p>
                : <ul>{carpeta.archivos.filter((a) => a.tipo !== 'application/vnd.google-apps.folder').map((a) => <FilaArchivo key={a.id} archivo={a} hoy={hoy} />)}</ul>}
            </details>
          ))}
          {lectura.faltantes?.length > 0 && (
            <p className="archivos-drive-motivo">No están en Drive las carpetas {lectura.faltantes.join(', ')} del mapa.</p>
          )}
          {lectura.fueraDelMapa?.length > 0 && (
            <details className="archivos-drive-carpeta" data-fuera="">
              <summary>
                <span>Fuera de las carpetas del mapa</span>
                <span className="archivos-drive-cuenta">{lectura.fueraDelMapa.length}</span>
              </summary>
              <ul>{lectura.fueraDelMapa.map((a) => <FilaArchivo key={a.id} archivo={a} hoy={hoy} />)}</ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

// Los archivos agrupados por carpeta, en el orden en que llegan.
function seccionesDeArchivos(archivos) {
  const grupos = new Map();
  for (const a of archivos) {
    const titulo = a.carpeta != null ? `Carpeta ${a.carpeta}` : 'Fuera de las carpetas';
    if (!grupos.has(titulo)) grupos.set(titulo, []);
    grupos.get(titulo).push({ value: a.id, label: a.nombre ?? a.id });
  }
  return [...grupos].map(([title, options]) => ({ type: 'section', title, options }));
}

// Al registrar que llegó una versión: qué archivo de Drive es. Primero los de
// la carpeta del entregable. Opcional; sin Drive no se muestra.
export function ElegirArchivo({ proyecto, entregable, data, value, onChange, label = 'Archivo de esta versión' }) {
  const drive = useLecturaDrive(proyecto);
  const carpeta = carpetaDeEntregable(data, entregable);
  const opciones = useMemo(() => archivosParaEnviar(drive.lectura, { carpeta }), [drive.lectura, carpeta]);
  if (!drive.lectura || !opciones.length) return null;
  return (
    <Selector
      label={label}
      placeholder="Sin archivo"
      hasClear
      hasSearch
      searchPlaceholder="Buscar archivo"
      options={seccionesDeArchivos(opciones)}
      value={value?.id ?? null}
      onChange={(id) => onChange(id ? archivoDeLectura(drive.lectura, id) : null)}
    />
  );
}
