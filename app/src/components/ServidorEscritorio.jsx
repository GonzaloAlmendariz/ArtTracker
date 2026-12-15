import { useCallback, useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import { useStore } from '../lib/store.jsx';
import { cuandoSeSincronizo } from '../lib/servidor-escritorio.js';
import './servidor-escritorio.css';

// Ajustes › Servidor (app de escritorio, tanda 0c-2). Conectar esta Mac con
// el servidor de ArtTracker pegando el enlace personal; el proceso principal
// canjea el enlace y guarda la sesión cifrada (app/electron/servidor.cjs).
// Conectar no cambia nada por sí solo:
//   - servidor vacío: se avisa y la Mac sigue con su archivo; pasar los datos
//     de esta Mac al servidor es un paso aparte (tanda 0c-3);
//   - servidor con datos: se pregunta antes de pasar a leer y guardar ahí.
// «Descargar respaldo» guarda el documento actual donde el dueño elija.

const ultimaSincronizacion = (iso) => {
  const cuando = cuandoSeSincronizo(iso);
  if (!cuando) return 'Todavía no se sincroniza.';
  return cuando.startsWith('del ') ? `Datos ${cuando}` : `Hoy a ${cuando}`;
};

export default function ServidorEscritorio() {
  const srv = window.arttracker?.servidor;
  const { servidor: modoServidor, guardarAhora, descargarRespaldo } = useStore();
  const toast = useToast();
  const [estado, setEstado] = useState(null);
  const [quien, setQuien] = useState(null);
  const [enlace, setEnlace] = useState('');
  const [trabajo, setTrabajo] = useState({ ocupado: false, error: '' });
  // Lo que encontró al revisar el servidor: 'vacio' | 'con-datos' | null.
  const [revision, setRevision] = useState(null);
  const [confirmar, setConfirmar] = useState(null); // 'usar' | 'olvidar' | null

  const refrescar = useCallback(async () => {
    const actual = await srv.estado();
    setEstado(actual);
    if (actual.conectado) {
      const r = await srv.pedir('/api/yo', {}).catch(() => null);
      try { setQuien(r?.status === 200 ? JSON.parse(r.body) : null); } catch { setQuien(null); }
    } else {
      setQuien(null);
    }
    return actual;
  }, [srv]);
  useEffect(() => { refrescar(); }, [refrescar]);

  // Mira si el servidor tiene datos, sin traerlos a la app ni subir nada.
  const revisarServidor = async () => {
    const r = await srv.pedir('/api/datos', {});
    if (r?.error === 'sin_conexion') return { error: 'No se pudo llegar al servidor. Revisa la conexión a internet.' };
    if (r?.status === 404) return { revision: 'vacio' };
    if (r?.status === 200) return { revision: 'con-datos' };
    if (r?.status === 403) return { error: 'Tu enlace puede consultar, pero no editar. Para usar el servidor desde esta Mac hace falta un enlace de editor.' };
    return { error: `El servidor respondió ${r?.status ?? 'sin datos'}. Vuelve a intentarlo.` };
  };

  const conectar = async (event) => {
    event.preventDefault();
    setTrabajo({ ocupado: true, error: '' });
    setRevision(null);
    const res = await srv.conectar(enlace);
    if (!res.ok) {
      setTrabajo({ ocupado: false, error: res.error });
      return;
    }
    setEnlace('');
    const actual = await refrescar();
    // Ya la usaba (la sesión había vencido): vuelve a cargar desde el servidor.
    if (actual.usar) {
      await guardarAhora?.().catch(() => {});
      window.location.reload();
      return;
    }
    const revisado = await revisarServidor();
    setTrabajo({ ocupado: false, error: revisado.error ?? '' });
    setRevision(revisado.revision ?? null);
    if (revisado.revision === 'con-datos') setConfirmar('usar');
  };

  const revisar = async () => {
    setTrabajo({ ocupado: true, error: '' });
    const revisado = await revisarServidor();
    setTrabajo({ ocupado: false, error: revisado.error ?? '' });
    setRevision(revisado.revision ?? null);
    if (revisado.revision === 'con-datos') setConfirmar('usar');
  };

  const usarServidor = async () => {
    setTrabajo({ ocupado: true, error: '' });
    try {
      await guardarAhora?.(); // lo último de esta Mac queda en su archivo
    } catch { /* el archivo local queda como estaba */ }
    const res = await srv.usar(true);
    if (!res.ok) {
      setTrabajo({ ocupado: false, error: res.error });
      setConfirmar(null);
      return;
    }
    window.location.reload();
  };

  const olvidar = async () => {
    setTrabajo({ ocupado: true, error: '' });
    const usaba = estado?.usar;
    await srv.olvidar();
    setConfirmar(null);
    setRevision(null);
    if (usaba) {
      window.location.reload();
      return;
    }
    await refrescar();
    setTrabajo({ ocupado: false, error: '' });
  };

  const descargar = async () => {
    const ok = await descargarRespaldo();
    if (ok) toast({ body: 'Respaldo descargado', uniqueID: 'descargar-respaldo' });
  };

  if (!estado) return null;
  const conectado = estado.conectado;
  const nombre = quien?.nombre || estado.correo || quien?.correo;
  const sincronizado = modoServidor?.sincronizado ?? estado.sincronizado;

  return (
    <section className="servidor-escritorio" aria-labelledby="servidor-escritorio-titulo">
      <header className="servidor-escritorio-cabecera">
        <h3 id="servidor-escritorio-titulo" className="servidor-escritorio-titulo">Servidor</h3>
        <span className="servidor-escritorio-estado" data-estado={conectado ? 'conectado' : 'sin-conectar'}>
          {conectado ? 'Conectado' : 'Sin conectar'}
        </span>
      </header>

      {conectado ? (
        <dl className="servidor-escritorio-datos">
          <div><dt>Cuenta</dt><dd>{nombre}{quien?.nombre && estado.correo ? ` (${estado.correo})` : ''}</dd></div>
          <div><dt>Servidor</dt><dd>{estado.url.replace(/^https?:\/\//, '')}</dd></div>
          <div>
            <dt>Esta Mac</dt>
            <dd>{estado.usar ? 'Lee y guarda en el servidor.' : 'Sigue usando su archivo local.'}</dd>
          </div>
          {estado.usar && <div><dt>Última sincronización</dt><dd>{ultimaSincronizacion(sincronizado)}</dd></div>}
        </dl>
      ) : (
        <form className="servidor-escritorio-form" onSubmit={conectar}>
          <p className="servidor-escritorio-nota">
            {estado.vencida
              ? 'Tu sesión con el servidor venció. Pega de nuevo tu enlace personal para seguir.'
              : 'Pega tu enlace personal del servidor. Esta Mac lo canjea una vez y guarda la sesión en el llavero; el enlace no se guarda.'}
          </p>
          <label className="field">
            <span>Tu enlace personal</span>
            <input
              className="input"
              type="url"
              autoComplete="off"
              spellCheck={false}
              value={enlace}
              placeholder="https://…/entrar#…"
              onChange={(event) => setEnlace(event.target.value)}
            />
          </label>
          <Button type="submit" label={trabajo.ocupado ? 'Conectando…' : 'Conectar'} variant="secondary" isDisabled={!enlace.trim() || trabajo.ocupado} />
        </form>
      )}

      {revision === 'vacio' && (
        <p className="servidor-escritorio-aviso" role="status">
          <strong>El servidor está vacío.</strong> Pasar los datos de esta Mac al servidor se hará en un paso aparte.
          Hasta entonces, esta Mac sigue con su archivo local, como siempre.
        </p>
      )}
      {trabajo.error && <p className="servidor-escritorio-error" role="alert">{trabajo.error}</p>}

      <div className="servidor-escritorio-acciones">
        {conectado && !estado.usar && revision !== 'vacio' && (
          <Button label="Usar los datos del servidor…" variant="secondary" size="sm" isDisabled={trabajo.ocupado} onClick={revisar} />
        )}
        {window.arttracker?.descargarRespaldo && (
          <Button label="Descargar respaldo" variant="secondary" size="sm" onClick={descargar} />
        )}
        {conectado && (
          <Button label="Olvidar conexión" variant="ghost" size="sm" isDisabled={trabajo.ocupado} onClick={() => setConfirmar('olvidar')} />
        )}
      </div>
      <p className="servidor-escritorio-nota servidor-escritorio-pie">
        {estado.usar
          ? 'Esta Mac guarda una copia para consultar sin internet y un respaldo por día de los últimos 30 días.'
          : 'Descargar respaldo guarda los datos de ahora en un archivo, en la carpeta que elijas.'}
      </p>

      {confirmar === 'usar' && (
        <ConfirmActionDialog
          title="Usar los datos del servidor"
          eyebrow="Antes de cambiar"
          confirmLabel="Usar el servidor"
          busy={trabajo.ocupado}
          onConfirm={usarServidor}
          onClose={() => setConfirmar(null)}
          note="Si te quedas sin internet, ves la última copia y puedes editar cuando vuelva la conexión."
        >
          <p>Desde ahora, esta Mac lee y guarda en el servidor. El archivo de esta Mac queda como estaba, sin borrarse.</p>
        </ConfirmActionDialog>
      )}
      {confirmar === 'olvidar' && (
        <ConfirmActionDialog
          title="Olvidar la conexión"
          eyebrow="Antes de cambiar"
          confirmLabel="Olvidar conexión"
          busy={trabajo.ocupado}
          onConfirm={olvidar}
          onClose={() => setConfirmar(null)}
          note="Para volver a conectar, pega otra vez tu enlace personal."
        >
          <p>
            {estado.usar
              ? 'Esta Mac deja de usar el servidor y vuelve a abrir su archivo local, tal como quedó antes de conectarte. Lo guardado en el servidor sigue allí.'
              : 'Esta Mac borra la sesión guardada. Tus datos no cambian.'}
          </p>
        </ConfirmActionDialog>
      )}
    </section>
  );
}
