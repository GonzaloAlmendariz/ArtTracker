// Store de ArtTracker: estado global + persistencia.
// En Electron persiste vía IPC (archivo JSON en userData). En el build para la
// nube (VITE_BACKEND=nube, npm run build:nube) habla con el Worker de servicios/web/
// (lib/backend-nube.js). En el navegador de QA/desarrollo cae a localStorage
// con la misma forma de datos.
//
// App de escritorio conectada al servidor (Ajustes › Servidor, tanda 0c-2):
// usa el mismo backend que la web (backend-nube.js) con un fetch que va por
// IPC al proceso principal, que guarda la sesión. Cada estado que el servidor
// confirma se guarda como copia local; sin conexión se abre esa copia en solo
// lectura, y con una versión de la app más vieja que la mínima del servidor,
// también (lib/servidor-escritorio.js). Sin conectar, todo sigue con el
// archivo local, como siempre.
import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { anotarCambioPropio } from './cambio-propio.js';
import { descargarArchivo } from './descargar-archivo.js';
import { seedData } from './seed.js';
import { migrarDatos } from './domain.js';
import { construirRecordatorios } from './reminders.js';
import { errorConPaso } from './mensaje-error.js';
import { avisoCargaFallida, cargarDatosIniciales, guardadoPermitido } from './carga-datos.js';
import { cambioDeImportacion, datosDeExportacion } from './importar-datos.js';
import { quitarSecretos } from './secretos.js';
import { crearBackendNube } from './backend-nube.js';
import { aplicarCambios, calcularCambios } from './cambios.js';
import { autorDeSesion, fijarAutorSesion } from './mutators.js';
import { guardarCola, leerCola, puedenEsperar, sumarALaCola, vaciarCola } from './cola-del-equipo.js';
import { VERSION_APP } from './version-app.js';
import { abrirConServidor, fetchPorIpc } from './servidor-escritorio.js';
import AvisoServidor from '../components/AvisoServidor.jsx';
import AvisoComoEquipo from '../components/AvisoComoEquipo.jsx';
import { COMO_EQUIPO, esVistaDelEquipo } from './como-equipo.js';
import { avisarGuardado, conLoPropio, escucharVentanas, esVentanaCronograma, pedirDatos } from './entre-ventanas.js';
import { novedadesDeDemo } from './novedades-demo.js';
import { subirArchivoDemo } from './adjuntos-demo.js';
import { useDatosAlDia } from './use-dia-actual.js';

const LS_KEY = 'arttracker-data';
// La demo (solo dev, solo navegador) muestra una bandeja de novedades de ejemplo.
const DEMO_NOVEDADES = import.meta.env.DEV && typeof window !== 'undefined' && !window.arttracker
  && new URLSearchParams(window.location.search).has('demo');
const StoreCtx = createContext(null);
// ?demo=equipo: los datos completos detrás de la vista del equipo.
let demoEquipoCompleto = null;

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
      // ?demo=equipo: lo que lee una persona del equipo (vistaEquipo), para
      // revisar sus pantallas (tanda 6) sin servidor.
      if (variante === 'equipo') {
        const { vistaEquipo } = await import('./operaciones/consultas.js');
        // Con el reporte diario encendido (tanda 12). Los datos completos
        // quedan aquí: las acciones del equipo se aplican sobre ellos, como
        // en el servidor, y la pantalla recibe de nuevo su vista.
        demoEquipoCompleto = demoDataset({ conReporte: true });
        return vistaEquipo(demoEquipoCompleto, { personaId: 'todas' });
      }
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
// ?demo=equipo (solo desarrollo, navegador): las acciones del equipo se
// aplican en el navegador para revisar sus pantallas sin servidor.
const DEMO_EQUIPO = Boolean(import.meta.env.DEV) && !esNube && typeof window !== 'undefined' && !window.arttracker
  && new URLSearchParams(window.location.search).get('demo') === 'equipo';
const backendInicial = esNube ? crearBackendNube({ comoEquipo: COMO_EQUIPO }) : backendLocal;
// La conexión de la app de escritorio con el servidor (preload.cjs), si existe.
const servidorEscritorio = () => (!esNube && typeof window !== 'undefined' ? window.arttracker?.servidor ?? null : null);
// Sin conexión, cada cuánto se vuelve a probar el servidor.
const REINTENTO_SERVIDOR_MS = 30 * 1000;

// Con el servidor, un envío que falla se repite solo: cada vez más espaciado, y
// en el acto al volver la conexión o la ventana.
const REENVIOS_MS = [5000, 15000, 30000, 60000];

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
  // Backend activo: el de la web, el archivo local o, en la app de escritorio
  // conectada, el servidor por IPC (se decide al cargar).
  const backendRef = useRef(backendInicial);
  const [conServidor, setConServidor] = useState(esNube);
  // App de escritorio que usa el servidor: { modo, motivo, sincronizado }
  // (servidor-escritorio.js); null con el archivo local o en la web.
  const [servidor, setServidor] = useState(null);
  const sinSesionRef = useRef(false);
  const fetchServidorRef = useRef(null);
  const saveTimer = useRef(null);
  const loaded = useRef(false);
  const latestData = useRef(null);
  const skipNextSave = useRef(false);
  // Sin servidor y con dos ventanas: lo último que ambas conocen, y lo que se
  // tomó de la otra tal cual, que no se vuelve a guardar.
  const enComun = useRef(null);
  const tomado = useRef(null);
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
  const conServidorRef = useRef(conServidor);
  conServidorRef.current = conServidor;
  // Lo que el servidor todavía no recibió: null, o { sinConexion, notas } con los
  // ids de las notas por enviar. Los cambios ya están en el equipo (lib/por-enviar.js).
  const [porEnviar, setPorEnviar] = useState(null);
  const reenvio = useRef({ reloj: null, van: 0 });
  const reenviar = () => {
    clearTimeout(reenvio.current.reloj);
    reenvio.current.reloj = null;
    if (!puedeGuardar() || !latestData.current) return;
    guardar(latestData.current).catch(alFallarGuardado);
  };
  const alFallarGuardado = (e) => {
    const sinRemedio = !conServidorRef.current || e?.soloConsulta || e?.versionVieja || e?.rechazado;
    if (sinRemedio) {
      if (!e?.versionVieja) setPorEnviar(null);
      setError(avisoGuardado(e));
      return;
    }
    setPorEnviar({ sinConexion: Boolean(e?.sinConexion), notas: new Set(backendRef.current.notasSinEnviar?.(latestData.current)) });
    const { van } = reenvio.current;
    clearTimeout(reenvio.current.reloj);
    reenvio.current = { van: van + 1, reloj: setTimeout(reenviar, REENVIOS_MS[Math.min(van, REENVIOS_MS.length - 1)]) };
  };
  const hayPorEnviar = porEnviar !== null;
  useEffect(() => {
    if (!hayPorEnviar) return undefined;
    const alVolver = () => { if (document.visibilityState === 'visible') reenviar(); };
    window.addEventListener('online', reenviar);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.removeEventListener('online', reenviar);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [hayPorEnviar]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = async (datos) => {
    const comun = enComun.current;
    const listo = await backendRef.current.save(datos, adoptados.current.get(datos) ?? generacionRef.current);
    clearTimeout(reenvio.current.reloj);
    reenvio.current = { reloj: null, van: 0 };
    setPorEnviar(null);
    // Si mientras tanto llegó algo de la otra ventana, manda eso.
    if (enComun.current === comun) { enComun.current = datos; tomado.current = null; }
    // En la app instalada sin servidor, avisa el proceso principal.
    if (conServidorRef.current) avisarGuardado();
    else if (!window.arttracker) avisarGuardado(datos);
    return listo;
  };
  const puedeGuardar = () => guardadoPermitido({
    cargado: loaded.current, cargaFallida: cargaFallida.current, soloLectura: soloLecturaRef.current,
  });

  const fijarSoloLectura = (valor) => {
    soloLecturaRef.current = valor;
    setSoloLectura(valor);
  };

  // App de escritorio: abre lo del servidor (o la copia local sin conexión).
  const abrirServidor = () => abrirConServidor({
    fetchImpl: fetchServidorRef.current,
    backend: backendRef.current,
    // «Ver como equipo» nunca cae a la copia local (es la lectura completa).
    leerCopia: () => (COMO_EQUIPO ? Promise.resolve(null) : servidorEscritorio().leerCopia()),
    version: VERSION_APP,
    sinSesion: () => sinSesionRef.current,
  });

  useEffect(() => {
    (async () => {
      const srv = servidorEscritorio();
      const estado = srv ? await srv.estado().catch(() => null) : null;
      const usaServidor = Boolean(estado?.usar);
      let abierto = null;
      let cargar = () => backendRef.current.load();
      if (usaServidor) {
        fetchServidorRef.current = fetchPorIpc(srv.pedir);
        backendRef.current = crearBackendNube({
          fetchImpl: fetchServidorRef.current,
          comoEquipo: COMO_EQUIPO,
          // Por IPC no hay WebSocket: el chat pregunta cada pocos segundos.
          chatEnVivo: false,
          alSinSesion: () => { sinSesionRef.current = true; },
          // El servidor rechazó un guardado por versión vieja (426).
          alVersionVieja: () => {
            fijarSoloLectura(true);
            setServidor((actual) => ({ ...actual, modo: 'version-vieja' }));
          },
          // Cada estado que el servidor confirma queda como copia local.
          alConfirmar: (confirmados) => {
            srv.guardarCopia(confirmados)
              .then((sincronizado) => setServidor((actual) => (actual ? { ...actual, sincronizado } : actual)))
              .catch((e) => console.error(e));
          },
        });
        cargar = async () => {
          abierto = await abrirServidor();
          return abierto.datos;
        };
      }
      const { data: inicial, cargaFallida: fallo, error: errorCarga } = await cargarDatosIniciales(cargar, { vacio: seedData, migrar: migrarDatos });
      cargaFallida.current = fallo;
      if (fallo) setError(avisoCargaFallida(errorCarga));
      fijarSoloLectura(Boolean(backendRef.current.soloConsulta?.()) || (usaServidor && abierto?.modo !== 'servidor'));
      if (usaServidor) {
        setServidor({
          modo: abierto?.modo ?? 'sin-conexion',
          motivo: abierto?.motivo ?? (sinSesionRef.current ? 'sesion' : 'red'),
          sincronizado: abierto?.sincronizado ?? estado.sincronizado ?? null,
        });
      }
      setConServidor(esNube || usaServidor);
      enComun.current = inicial;
      setData(inicial);
      loaded.current = true;
      // Con el servidor, el historial se firma con la persona de la sesión.
      if ((esNube || abierto?.modo === 'servidor') && backendRef.current.yo) {
        backendRef.current.yo().then((yo) => fijarAutorSesion(yo?.personaId ?? null));
      }
    })();
  }, []);

  // Sin conexión (app de escritorio): se vuelve a probar el servidor cada
  // 30 s y al volver la red; si responde, se cargan sus datos y se sale del
  // modo lectura.
  const reintentando = useRef(false);
  const reintentarServidor = useCallback(async () => {
    if (!fetchServidorRef.current || reintentando.current) return false;
    reintentando.current = true;
    try {
      sinSesionRef.current = false;
      const abierto = await abrirServidor().catch(() => null);
      if (!abierto || abierto.modo === 'sin-conexion') {
        if (abierto) setServidor((actual) => ({ ...actual, motivo: abierto.motivo, sincronizado: abierto.sincronizado ?? actual?.sincronizado }));
        return false;
      }
      const migrados = migrarDatos(abierto.datos);
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      cargaFallida.current = false;
      setError(null);
      fijarSoloLectura(abierto.modo !== 'servidor');
      setServidor((actual) => ({ ...actual, modo: abierto.modo, motivo: null }));
      latestData.current = migrados;
      setData(migrados);
      if (abierto.modo === 'servidor') backendRef.current.yo?.().then((yo) => fijarAutorSesion(yo?.personaId ?? null));
      return true;
    } finally {
      reintentando.current = false;
    }
  }, []);
  useEffect(() => {
    if (servidor?.modo !== 'sin-conexion') return undefined;
    const intentar = () => { reintentarServidor(); };
    const reloj = setInterval(intentar, REINTENTO_SERVIDOR_MS);
    window.addEventListener('online', intentar);
    return () => {
      clearInterval(reloj);
      window.removeEventListener('online', intentar);
    };
  }, [servidor?.modo, reintentarServidor]);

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
    if (skipNextSave.current || data === tomado.current) {
      skipNextSave.current = false;
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      return;
    }
    if (!puedeGuardar()) return; // modo consulta: nada que guardar
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      guardar(data).catch(alFallarGuardado);
    }, 400);
  }, [data]);

  // Otra ventana de la app (el anotador en la suya, o el cronograma mientras se
  // lleva la reunión) guardó: se toman sus datos sin volver a guardarlos. Lo que
  // aquí cambió y todavía no se guarda se pone encima y se guarda después. Con
  // el servidor se le pregunta a él.
  useEffect(() => {
    const tomar = (datos) => {
      if (!loaded.current || cargaFallida.current || !datos) return;
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      const comun = enComun.current;
      enComun.current = datos;
      tomado.current = datos;
      latestData.current = conLoPropio(datos, comun, latestData.current);
      setData((actual) => conLoPropio(datos, comun, actual));
    };
    const dejarInstalada = window.arttracker?.onDatosActualizados?.(tomar);
    const dejarVentanas = escucharVentanas({
      alGuardar: (datos) => {
        if (conServidorRef.current) backendRef.current.refrescar?.().catch?.(() => {});
        else if (!window.arttracker) tomar(datos);
      },
      alPedir: () => { if (!conServidorRef.current && !window.arttracker && loaded.current) avisarGuardado(latestData.current); },
    });
    return () => { dejarInstalada?.(); dejarVentanas(); };
  }, []);
  const cargado = data !== null;
  useEffect(() => { if (cargado && !conServidor && esVentanaCronograma()) pedirDatos(); }, [cargado]); // eslint-disable-line react-hooks/exhaustive-deps

  // App web: el servidor devolvió datos fusionados, o alguien más guardó.
  // Se adoptan sin perder lo editado aquí mientras tanto: los cambios desde
  // `referencia` (lo que este estado tenía de base) se vuelven a aplicar
  // encima. Si no queda nada propio, el guardado siguiente no envía nada.
  useEffect(() => {
    const backend = backendRef.current;
    if (!conServidor || !backend.alRecibirDatos) return undefined;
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
  }, [conServidor]);

  // Con el servidor: traer cambios de otros al volver a la ventana y cada 60 s.
  useEffect(() => {
    const backend = backendRef.current;
    return conServidor && backend.vigilarCambios ? backend.vigilarCambios() : undefined;
  }, [conServidor]);

  useEffect(() => {
    if (!data || !window.arttracker?.syncReminders) return undefined;
    let active = true;
    const sync = () => window.arttracker.syncReminders(construirRecordatorios(data))
      .catch((e) => { if (active) setError(errorConPaso('No se pudieron programar los recordatorios.', 'Los eventos siguen en el Calendario. El próximo cambio vuelve a programarlos.', e)); });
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
      guardar(latestData.current).catch(alFallarGuardado);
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
  // Función estable: si cambiara con cada edición, la vista volvería a pedir
  // Drive tras cada cambio de datos.
  const leerDriveEstable = useCallback((id, opciones) => backendRef.current.drive(id, opciones), []);
  const leerDrive = conServidor && backendRef.current?.drive ? leerDriveEstable : null;
  const subirArchivoEstable = useCallback((archivo, destino, opciones) => backendRef.current.subirArchivo(archivo, destino, opciones), []);
  const mutate = useCallback((fn) => {
    anotarCambioPropio();
    setData((d) => {
      const siguiente = fn(d);
      const generacion = d ? adoptados.current.get(d) : undefined;
      if (generacion != null && siguiente && typeof siguiente === 'object' && siguiente !== d) {
        adoptados.current.set(siguiente, generacion);
      }
      return siguiente;
    });
  }, []);

  const exportar = useCallback(async () => {
    try {
      // La exportación es un archivo que puede viajar: sin tokens ni calendario privado.
      const exportable = quitarSecretos(data);
      if (window.arttracker) return await window.arttracker.export(exportable);
      descargarArchivo(JSON.stringify(exportable, null, 2), 'arttracker-export.json', 'application/json');
      return true;
    } catch (e) {
      setError(errorConPaso('No se pudieron exportar los datos.', 'Elige otra carpeta y vuelve a intentarlo.', e));
      return false;
    }
  }, [data]);

  // Elegir el archivo no cambia nada: devuelve lo que trae para confirmarlo.
  const elegirImportacion = useCallback(async () => {
    if (soloLecturaRef.current) {
      setError(avisoGuardado({ soloConsulta: true }));
      return null;
    }
    try {
      if (window.arttracker) {
        const elegido = await window.arttracker.import();
        return elegido ? { nombre: null, datos: datosDeExportacion(elegido) } : null;
      }
      const archivo = await new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/json';
        input.onchange = () => resolve(input.files?.[0] ?? null);
        input.oncancel = () => resolve(null);
        input.click();
      });
      return archivo ? { nombre: archivo.name, datos: datosDeExportacion(JSON.parse(await archivo.text())) } : null;
    } catch {
      setError(errorConPaso('Ese archivo no es una exportación de ArtTracker o está dañado.', 'Tus datos actuales no cambiaron. Elige el archivo que crea Más opciones › Exportar datos.'));
      return null;
    }
  }, []);

  // Reemplaza todo. Devuelve cómo deshacerlo, o null si antes no se había podido
  // leer nada: importar es entonces la recuperación, y no hay a qué volver.
  const importar = useCallback((nuevos) => {
    // Pudo pasar a solo lectura con la confirmación abierta: no se guardaría.
    if (soloLecturaRef.current) {
      setError(avisoGuardado({ soloConsulta: true }));
      return false;
    }
    const recupera = cargaFallida.current;
    cargaFallida.current = false;
    setError(null);
    const cambio = cambioDeImportacion(nuevos);
    mutate(cambio.aplicar);
    return recupera ? null : () => mutate(cambio.deshacer);
  }, [mutate]);

  const flushPending = useCallback(async () => {
    if (!puedeGuardar() || !latestData.current || !saveTimer.current) return true;
    clearTimeout(saveTimer.current);
    saveTimer.current = null;
    await guardar(latestData.current);
    return true;
  }, []);

  // El correo al devolver una entrega o darle el visto bueno: primero se guarda la devolución y luego
  // se pide el correo. Si otra persona guardó a la vez, la devolución llega al
  // servidor en el guardado siguiente: se espera y se vuelve a pedir.
  // `yaMismo`: la página se está cerrando y no hay tiempo de esperar.
  const correoDeDevolucion = useCallback(async (pedido, { yaMismo = false } = {}) => {
    if (yaMismo) return backendRef.current.correoDeDevolucion(pedido);
    for (let intento = 0; ; intento += 1) {
      await new Promise((r) => { setTimeout(r, intento ? 1200 : 60); });
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      try {
        if (puedeGuardar() && latestData.current) await guardar(latestData.current);
      } catch (e) {
        alFallarGuardado(e);
        return { ok: false, codigo: 'sin_guardar', error: 'El cambio todavía no se guardó.' };
      }
      const r = await backendRef.current.correoDeDevolucion(pedido);
      if (r.ok || r.codigo !== 'sin_devolver' || intento >= 2) return r;
    }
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

  // «Descargar respaldo» (app de escritorio): el documento actual, donde el
  // dueño elija. Sin tokens ni calendario privado, como Exportar datos.
  const descargarRespaldo = useCallback(async () => {
    if (!window.arttracker?.descargarRespaldo || !data) return false;
    try {
      return await window.arttracker.descargarRespaldo(quitarSecretos(data));
    } catch (e) {
      setError(errorConPaso('No se pudo descargar el respaldo.', 'Elige otra carpeta y vuelve a intentarlo.', e));
      return false;
    }
  }, [data]);

  // Tanda 7: el equipo no guarda el archivo entero; pide operaciones de su
  // lista corta y adopta la vista que devuelve el servidor.
  // `personaId` solo lo usa la demo ?demo=equipo (sin servidor): ahí la
  // operación se aplica en el navegador con las mismas reglas del servidor.
  // Lo marcado sin conexión: cuántos cambios esperan y los que no se pudieron
  // guardar al volver (lib/cola-del-equipo.js).
  const [porGuardar, setPorGuardar] = useState({ cuantos: 0, rechazados: [] });
  const enviandoCola = useRef(null); // el envío en marcha, para esperarlo
  const aplicarAqui = async (actual, pedidos, personaId) => {
    const { aplicarLote } = await import('./operaciones/index.js');
    const nombre = (actual?.responsables ?? []).find((r) => r.id === personaId)?.nombre ?? null;
    return aplicarLote(actual, pedidos, { canal: 'sesion', autorId: personaId, autor: nombre });
  };
  const enviarCola = useCallback(() => {
    // Lo que se marca mientras se envía espera a que termine: así llega en orden.
    if (enviandoCola.current) return enviandoCola.current;
    const personaId = autorDeSesion();
    const cola = leerCola();
    if (!personaId || !cola.some((x) => x.personaId === personaId) || !backendRef.current?.equipo) return Promise.resolve();
    const enviar = async () => {
      const { rechazados, datos, quedan } = await vaciarCola(cola, personaId, (pedidos) => backendRef.current.equipo.operar(pedidos));
      // Lo que se marcó mientras se enviaba sigue en la cola.
      const enviados = new Set(cola.filter((x) => !quedan.includes(x)).map((x) => JSON.stringify(x)));
      const ahora = leerCola().filter((x) => !enviados.has(JSON.stringify(x)));
      guardarCola(ahora);
      setPorGuardar((previo) => ({ cuantos: ahora.length, rechazados: rechazados.length ? rechazados : previo.rechazados }));
      // Lo rechazado no puede seguir marcado en la pantalla: se vuelve a la vista
      // del servidor, con lo que todavía espera puesto encima.
      const vista = datos ?? (rechazados.length ? await backendRef.current.load().catch(() => null) : null);
      if (!vista) return;
      let alDia = migrarDatos(vista);
      for (const { op, args } of ahora.filter((x) => x.personaId === personaId)) {
        const r = await aplicarAqui(alDia, [{ op, args }], personaId).catch(() => null);
        if (r?.ok) alDia = r.datos;
      }
      latestData.current = alDia;
      setData(alDia);
    };
    enviandoCola.current = enviar().finally(() => { enviandoCola.current = null; });
    return enviandoCola.current;
  }, []);
  useEffect(() => {
    if (!conServidor) return undefined;
    setPorGuardar((previo) => ({ ...previo, cuantos: leerCola().length }));
    const reloj = setInterval(enviarCola, REINTENTO_SERVIDOR_MS);
    const primero = setTimeout(enviarCola, 3000);
    window.addEventListener('online', enviarCola);
    return () => { clearInterval(reloj); clearTimeout(primero); window.removeEventListener('online', enviarCola); };
  }, [conServidor, enviarCola]);

  const accionDelEquipo = useCallback(async (operaciones, { personaId = null } = {}) => {
    const pedidos = [].concat(operaciones);
    if (DEMO_EQUIPO) {
      const [{ permisoDelEquipo }, { vistaEquipo }] = await Promise.all([
        import('./operaciones/equipo.js'), import('./operaciones/consultas.js'),
      ]);
      const actual = demoEquipoCompleto ?? latestData.current;
      for (const pedido of pedidos) {
        const motivo = permisoDelEquipo(actual, personaId, pedido);
        if (motivo) return { ok: false, codigo: 'no_permitida', error: motivo };
      }
      const r = await aplicarAqui(actual, pedidos, personaId);
      if (!r.ok) return { ok: false, codigo: r.codigo, error: [].concat(r.errores ?? []).join(' ') || 'No se pudo.' };
      if (demoEquipoCompleto) demoEquipoCompleto = r.datos;
      // Igual que con servidor: la vista se migra antes de mostrarla (sin
      // migrar le faltan listas como los insumos y la sección se cae).
      const vista = migrarDatos(demoEquipoCompleto ? vistaEquipo(r.datos, { personaId: 'todas' }) : r.datos);
      latestData.current = vista;
      setData(vista);
      return { ok: true, resultados: r.resultados, datos: vista };
    }
    // Con algo en la cola, lo nuevo espera detrás: así llega en orden.
    const quien = autorDeSesion() ?? personaId;
    const espera = puedenEsperar(pedidos) && Boolean(quien);
    const enCola = () => leerCola().some((x) => x.personaId === quien);
    if (espera && (enCola() || enviandoCola.current)) await enviarCola();
    const r = espera && enCola() ? { ok: false, codigo: 'red' } : await backendRef.current?.equipo?.operar(pedidos);
    if (espera && r?.codigo === 'red') {
      const local = await aplicarAqui(latestData.current, pedidos, quien).catch(() => null);
      if (!local?.ok) return r;
      const cola = sumarALaCola(leerCola(), pedidos, { personaId: quien, ahora: new Date().toISOString() });
      if (!guardarCola(cola)) return r;
      latestData.current = local.datos;
      setData(local.datos);
      setPorGuardar((previo) => ({ ...previo, cuantos: cola.length }));
      return { ok: true, enCola: true, datos: local.datos };
    }
    if (r?.ok && r.datos) setData(migrarDatos(r.datos));
    return r ?? { ok: false, codigo: 'sin_servidor', error: 'Hace falta el servidor.' };
  }, []);

  const olvidarRechazados = useCallback(() => setPorGuardar((previo) => ({ ...previo, rechazados: [] })), []);

  const vistaDelEquipo = esVistaDelEquipo(data);
  // Lo que aplica una marca sin conexión se trae mientras hay conexión: después
  // ya no se puede descargar.
  useEffect(() => {
    if (conServidor && vistaDelEquipo) import('./operaciones/index.js').catch(() => {});
  }, [conServidor, vistaDelEquipo]);

  // El reporte del día y la pregunta semanal de una persona (tanda 12). En la
  // vista del equipo los arma el servidor (la vista no lleva reportes ni
  // respuestas); con los datos completos (coordinación, demo), el navegador.
  const leerRutinas = useCallback(async (personaId) => {
    const { rutinasDePersona } = await import('./rutinas-equipo.js');
    if (DEMO_EQUIPO && demoEquipoCompleto) return { ok: true, personaId, ...rutinasDePersona(demoEquipoCompleto, personaId) };
    if (!esVistaDelEquipo(latestData.current)) return { ok: true, personaId, ...rutinasDePersona(latestData.current, personaId) };
    const r = await backendRef.current?.equipo?.rutinas?.();
    return r ?? { ok: false, codigo: 'sin_servidor', error: 'Hace falta el servidor.' };
  }, []);

  const datosAlDia = useDatosAlDia(data);
  const value = useMemo(
    () => ({
      data: datosAlDia,
      mutate,
      exportar,
      elegirImportacion,
      importar,
      listarRespaldos,
      restaurarRespaldo,
      // El historial de recuperación es del archivo local: con el servidor no aplica.
      recuperacionDisponible: !!window.arttracker?.listBackups && !servidor,
      // Guarda ya lo pendiente (la ventana del anotador lo usa antes de cerrarse).
      guardarAhora: flushPending,
      error,
      setError,
      porEnviar,
      // Lo que se guarde ahora no va a llegar todavía al servidor.
      sinEnvio: () => conServidorRef.current && (porEnviar !== null || navigator.onLine === false),
      alChocar: conServidor ? backendRef.current?.alChocar ?? null : null,
      // En la vista del equipo nada se guarda por `mutate` (tanda 7): la app
      // queda en lectura y lo del equipo va por accionDelEquipo. Un solo
      // criterio para ocultar los controles de coordinación.
      soloLectura: soloLectura || vistaDelEquipo,
      vistaDelEquipo,
      // «Ver como equipo»: la app muestra la vista del equipo, en lectura.
      comoEquipo: COMO_EQUIPO,
      // App de escritorio con el servidor: { modo, motivo, sincronizado } o null.
      servidor,
      reintentarServidor,
      descargarRespaldo,
      // Drive (tanda 6): solo con servidor; sin él, null y la vista lo dice.
      leerDrive,
      // Chat (versión 2): solo con servidor.
      chat: conServidor ? backendRef.current?.chat ?? null : null,
      // Lo que el equipo puede hacer (tanda 7): solo con servidor.
      accionDelEquipo: DEMO_EQUIPO || (conServidor && backendRef.current?.equipo) ? accionDelEquipo : null,
      // Subir un archivo para entregarlo con una versión: con servidor; en la
      // demo ?demo=equipo, en memoria del navegador (lib/adjuntos-demo.js).
      // No en la app de escritorio: su puente al servidor solo lleva texto.
      subirArchivo: conServidor && backendRef.current?.subirArchivo && !window.arttracker ? subirArchivoEstable : (DEMO_EQUIPO ? subirArchivoDemo : null),
      leerRutinas,
      porGuardar,
      olvidarRechazados,
      // Correo a quien corrige una entrega devuelta o recibe el visto bueno: solo con servidor.
      correoDeDevolucion: conServidor && backendRef.current?.correoDeDevolucion ? correoDeDevolucion : null,
      // Bandeja de novedades (versión 2, tanda 10): solo con servidor; en la
      // demo, una bandeja de ejemplo en memoria.
      novedades: conServidor ? backendRef.current?.novedades ?? null : (DEMO_NOVEDADES ? novedadesDeDemo : null),
    }),
    [datosAlDia, mutate, exportar, elegirImportacion, importar, listarRespaldos, restaurarRespaldo, flushPending, error, porEnviar, soloLectura, vistaDelEquipo, servidor, reintentarServidor, descargarRespaldo, leerDrive, subirArchivoEstable, conServidor, accionDelEquipo, leerRutinas, porGuardar, olvidarRechazados, correoDeDevolucion]
  );
  return (
    <StoreCtx.Provider value={value}>
      {children}
      {servidor && !COMO_EQUIPO && <AvisoServidor estado={servidor} onReintentar={reintentarServidor} />}
      {COMO_EQUIPO && <AvisoComoEquipo />}
    </StoreCtx.Provider>
  );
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
    elegirImportacion: async () => null,
    importar: () => null,
    listarRespaldos: async () => [],
    restaurarRespaldo: noopAsyncFalse,
    recuperacionDisponible: false,
    error: null,
    setError: noop,
    soloLectura: true,
  }), [data]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
