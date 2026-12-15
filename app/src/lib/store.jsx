// Store de ArtTracker: estado global + persistencia.
// En Electron persiste vía IPC (archivo JSON en userData). En el build para la
// nube (VITE_BACKEND=nube, npm run build:nube) habla con el Worker de servicios/web/
// (lib/backend-nube.js). En el navegador de QA/desarrollo cae a localStorage
// con la misma forma de datos.
import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { seedData } from './seed.js';
import { migrarDatos } from './domain.js';
import { construirRecordatorios } from './reminders.js';
import { errorConPaso } from './mensaje-error.js';
import { avisoCargaFallida, cargarDatosIniciales, guardadoPermitido } from './carga-datos.js';
import { conservarSecretos, quitarSecretos } from './secretos.js';
import { crearBackendNube } from './backend-nube.js';
import { aplicarCambios, calcularCambios } from './cambios.js';
import { fijarAutorSesion } from './mutators.js';

const LS_KEY = 'arttracker-data';
const StoreCtx = createContext(null);

const backendLocal = {
  async load() {
    // Dataset de demo auditable (solo dev, solo navegador): con `?demo` en la
    // URL carga una cartera ficticia rica para QA visual. La guarda `!window.arttracker`
    // garantiza que nunca se active en Electron ni toque los datos reales.
    if (import.meta.env.DEV && !window.arttracker
      && new URLSearchParams(window.location.search).has('demo')) {
      const { demoDataset } = await import('./demo-dataset.js');
      // ?demo=reunion: la misma demo con una reunión de estatus reciente;
      // ?demo=reporte: con el reporte del equipo encendido y envíos de hoy.
      const variante = new URLSearchParams(window.location.search).get('demo');
      return demoDataset({ conReunion: variante === 'reunion', conReporte: variante === 'reporte' });
    }
    if (window.arttracker) return window.arttracker.load();
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  async save(data) {
    if (window.arttracker) return window.arttracker.save(data);
    localStorage.setItem(LS_KEY, JSON.stringify(data));
    return true;
  },
};

const esNube = import.meta.env.VITE_BACKEND === 'nube';
const backend = esNube ? crearBackendNube() : backendLocal;

const avisoGuardado = (e) => (e?.soloConsulta
  ? errorConPaso('Tu acceso puede consultar ArtTracker, pero no editarlo.', 'Los cambios que hagas aquí no se guardan. Si necesitas editar, pide un enlace de editor.', e)
  : errorConPaso('No se pudieron guardar los últimos cambios.', 'Siguen en pantalla: el próximo cambio reintenta el guardado. Para no perderlos, usa Más opciones › Exportar datos.', e));

export function StoreProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  // true cuando quien abre la app web no está entre los editores: los datos
  // vienen de la consulta recortada y nada se guarda. La interfaz lo usa para
  // esconder los controles de edición.
  const [soloLectura, setSoloLectura] = useState(false);
  const saveTimer = useRef(null);
  const loaded = useRef(false);
  const latestData = useRef(null);
  const skipNextSave = useRef(false);
  // Si no se pudieron leer los datos, no se guarda nada hasta que el usuario
  // restaure un respaldo o importe datos (lib/carga-datos.js).
  const cargaFallida = useRef(false);
  const soloLecturaRef = useRef(false);
  // App web: cada vez que se adoptan datos del servidor (fusión o cambios de
  // otros) el backend sube la «generación». El estado adoptado se marca con
  // ella y cada guardado la lleva: el backend descarta guardados de datos que
  // todavía no incluyen lo adoptado (enviarlos desharía cambios de otros).
  const generacionRef = useRef(0);
  const adoptados = useRef(new WeakMap());
  const guardar = (datos) => backend.save(datos, adoptados.current.get(datos) ?? generacionRef.current);
  const puedeGuardar = () => guardadoPermitido({
    cargado: loaded.current, cargaFallida: cargaFallida.current, soloLectura: soloLecturaRef.current,
  });

  useEffect(() => {
    cargarDatosIniciales(() => backend.load(), { vacio: seedData, migrar: migrarDatos })
      .then(({ data: inicial, cargaFallida: fallo, error: errorCarga }) => {
        cargaFallida.current = fallo;
        if (fallo) setError(avisoCargaFallida(errorCarga));
        soloLecturaRef.current = Boolean(backend.soloConsulta?.());
        setSoloLectura(soloLecturaRef.current);
        setData(inicial);
        loaded.current = true;
        // En la web, el historial se firma con la persona de la sesión.
        if (esNube && backend.yo) backend.yo().then((yo) => fijarAutorSesion(yo?.personaId ?? null));
      });
  }, []);

  useEffect(() => {
    if (!loaded.current || !data) return;
    latestData.current = data;
    const generacion = adoptados.current.get(data);
    if (generacion != null) generacionRef.current = generacion;
    if (cargaFallida.current) {
      // Sin guardar: el aviso vuelve a mostrarse si lo cerraron y siguen cambiando cosas.
      setError((actual) => actual ?? avisoCargaFallida());
      return;
    }
    if (skipNextSave.current) {
      skipNextSave.current = false;
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      return;
    }
    if (!puedeGuardar()) return; // modo consulta: nada que guardar
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      guardar(data).catch((e) => setError(avisoGuardado(e)));
    }, 400);
  }, [data]);

  // Otra ventana de la app (el anotador en su propia ventana) guardó: se
  // toman sus datos tal cual, sin volver a guardarlos.
  useEffect(() => {
    if (!window.arttracker?.onDatosActualizados) return undefined;
    return window.arttracker.onDatosActualizados((datos) => {
      if (!loaded.current || cargaFallida.current || !datos) return;
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      skipNextSave.current = true;
      latestData.current = datos;
      setData(datos);
    });
  }, []);

  // App web: el servidor devolvió datos fusionados, o alguien más guardó.
  // Se adoptan sin perder lo editado aquí mientras tanto: los cambios desde
  // `referencia` (lo que este estado tenía de base) se vuelven a aplicar
  // encima. Si no queda nada propio, el guardado siguiente no envía nada.
  useEffect(() => {
    if (!backend.alRecibirDatos) return undefined;
    return backend.alRecibirDatos((recibidos, { referencia, generacion }) => {
      if (!loaded.current || cargaFallida.current || !recibidos) return;
      const migrados = migrarDatos(recibidos);
      setData((actual) => {
        const propios = actual && referencia ? calcularCambios(referencia, actual) : [];
        const siguiente = propios.length ? aplicarCambios(migrados, propios).datos : migrados;
        adoptados.current.set(siguiente, generacion);
        return siguiente;
      });
    });
  }, []);

  // App web: traer cambios de otros al volver a la pestaña y cada 60 s.
  useEffect(() => (backend.vigilarCambios ? backend.vigilarCambios() : undefined), []);

  useEffect(() => {
    if (!data || !window.arttracker?.syncReminders) return undefined;
    let active = true;
    const sync = () => window.arttracker.syncReminders(construirRecordatorios(data))
      .catch((e) => { if (active) setError(errorConPaso('No se pudieron programar los recordatorios.', 'Los eventos siguen en el Calendario; el próximo cambio vuelve a programarlos.', e)); });
    sync();
    const timer = setInterval(sync, 12 * 60 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [data]);

  // Una recarga o cierre puede ocurrir dentro de los 400 ms del debounce.
  // Vaciamos el último estado al ocultar/descargar el documento para que el
  // último cambio visible nunca se pierda. En navegador el guardado es
  // síncrono (localStorage); en Electron el IPC se envía antes de descargar.
  useEffect(() => {
    const flush = () => {
      if (!puedeGuardar() || !latestData.current || !saveTimer.current) return;
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      guardar(latestData.current).catch((e) => setError(avisoGuardado(e)));
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // mutate recibe un producer inmutable: (data) => nuevaData
  // La generación de lo adoptado viaja con cada cambio local: si React junta
  // la adopción y un cambio en un mismo render, el estado final sigue marcado.
  const mutate = useCallback((fn) => setData((d) => {
    const siguiente = fn(d);
    const generacion = d ? adoptados.current.get(d) : undefined;
    if (generacion != null && siguiente && typeof siguiente === 'object' && siguiente !== d) {
      adoptados.current.set(siguiente, generacion);
    }
    return siguiente;
  }), []);

  const exportar = useCallback(async () => {
    try {
      // La exportación es un archivo que puede viajar: sin tokens ni calendario privado.
      const exportable = quitarSecretos(data);
      if (window.arttracker) return await window.arttracker.export(exportable);
      const blob = new Blob([JSON.stringify(exportable, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'arttracker-export.json';
      a.click();
      URL.revokeObjectURL(a.href);
      return true;
    } catch (e) {
      setError(errorConPaso('No se pudieron exportar los datos.', 'Elige otra carpeta y vuelve a intentarlo.', e));
      return false;
    }
  }, [data]);

  const importar = useCallback(async () => {
    if (soloLecturaRef.current) {
      setError(avisoGuardado({ soloConsulta: true }));
      return false;
    }
    if (window.arttracker) {
      try {
        const d = await window.arttracker.import();
        if (d) {
          // Importar es una recuperación elegida: vuelve a guardar normalmente.
          cargaFallida.current = false;
          setError(null);
          setData((actuales) => conservarSecretos(migrarDatos(d), actuales));
        }
        return !!d;
      } catch (e) {
        setError(errorConPaso('No se pudieron importar los datos.', 'Tus datos actuales no cambiaron. Elige un archivo creado con Más opciones › Exportar datos.', e));
        return false;
      }
    }
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return resolve(false);
        try {
          const importados = migrarDatos(JSON.parse(await file.text()));
          cargaFallida.current = false;
          setError(null);
          setData((actuales) => conservarSecretos(importados, actuales));
          resolve(true);
        } catch {
          setError(errorConPaso('Ese archivo no es una exportación de ArtTracker.', 'Tus datos actuales no cambiaron. Elige el archivo que crea Más opciones › Exportar datos.'));
          resolve(false);
        }
      };
      input.click();
    });
  }, []);

  const flushPending = useCallback(async () => {
    if (!puedeGuardar() || !latestData.current || !saveTimer.current) return true;
    clearTimeout(saveTimer.current);
    saveTimer.current = null;
    await guardar(latestData.current);
    return true;
  }, []);

  const listarRespaldos = useCallback(async () => {
    if (!window.arttracker?.listBackups) return [];
    try {
      await flushPending();
      return await window.arttracker.listBackups();
    } catch (e) {
      setError(errorConPaso('No se pudo leer el historial de recuperación.', 'Cierra el historial y vuelve a abrirlo.', e));
      throw e;
    }
  }, [flushPending]);

  const restaurarRespaldo = useCallback(async (id) => {
    if (!window.arttracker?.restoreBackup) return false;
    try {
      await flushPending();
      const restored = await window.arttracker.restoreBackup(id);
      if (!restored) return false;
      const migrated = migrarDatos(restored);
      // El proceso principal ya escribió el corte de forma atómica y creó un
      // punto previo. Evita que el efecto de React lo guarde por segunda vez.
      skipNextSave.current = true;
      latestData.current = migrated;
      cargaFallida.current = false;
      setError(null);
      setData(migrated);
      return true;
    } catch (e) {
      setError(errorConPaso('No se pudo restaurar el respaldo.', 'Vuelve a intentarlo o elige otro respaldo de la lista.', e));
      return false;
    }
  }, [flushPending]);

  const value = useMemo(
    () => ({
      data,
      mutate,
      exportar,
      importar,
      listarRespaldos,
      restaurarRespaldo,
      recuperacionDisponible: !!window.arttracker?.listBackups,
      // Guarda ya lo pendiente (la ventana del anotador lo usa antes de cerrarse).
      guardarAhora: flushPending,
      error,
      setError,
      soloLectura,
    }),
    [data, mutate, exportar, importar, listarRespaldos, restaurarRespaldo, flushPending, error, soloLectura]
  );
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

// Para piezas que también se usan fuera de la app (el kit visual): sin
// proveedor devuelve null en vez de fallar.
export function useStoreOpcional() {
  return useContext(StoreCtx);
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore fuera de StoreProvider');
  return ctx;
}

// Proveedor de solo-lectura para el visor web publicado: sirve un snapshot
// inmutable con `mutate`/persistencia neutralizados. Reutiliza el mismo
// StoreCtx para que useStore() (y todo el árbol del Gantt) funcione sin cambios,
// sin tocar backend/window.arttracker. La UI de edición se apaga vía readOnly.
const noop = () => {};
const noopAsyncFalse = async () => false;
export function ViewerStoreProvider({ data, children }) {
  const value = useMemo(() => ({
    data,
    mutate: noop,
    exportar: noopAsyncFalse,
    importar: noopAsyncFalse,
    listarRespaldos: async () => [],
    restaurarRespaldo: noopAsyncFalse,
    recuperacionDisponible: false,
    error: null,
    setError: noop,
    soloLectura: true,
  }), [data]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
