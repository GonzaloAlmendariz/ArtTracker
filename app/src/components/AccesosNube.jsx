import { useCallback, useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import './accesos-nube.css';

// Ajustes › accesos de la app web (núcleo simple, dic 2026). Solo en la nube
// y solo para quien edita. Dos secciones con el mismo gesto: crear, copiar una
// vez (el servidor guarda solo la huella) y revocar.
//   · Enlaces de acceso: el equipo entra a consultar sin cuenta.
//     GET /api/enlaces · POST /api/enlaces {nombre, correo} → {enlace, url}
//     POST /api/enlaces/<id>/revocar (servicios/web/src/enlaces.js)
//   · Sesiones con Google: quién tiene la app abierta y en cuántos aparatos;
//     cerrar todas las de una persona (si pierde el celular o deja el equipo).
//     GET /api/sesiones · POST /api/sesiones/cerrar {correo} (servicios/web/src/google.js)
//   · Google Drive: conectar la cuenta que lee nombres y carpetas (solo eso).
//     GET /api/drive · POST /api/drive/conectar → {url} · POST /api/drive/desconectar
//     (servicios/web/src/drive-conexion.js)
//   · Google Calendar: conectar la cuenta desde la que se envían las
//     invitaciones de las reuniones (con Meet). GET /api/calendario ·
//     POST /api/calendario/conectar → {url} · POST /api/calendario/desconectar
//     (servicios/web/src/calendario-google.js)
//   · Gmail: la cuenta desde la que salen recordatorios y devoluciones, con las
//     mismas rutas en /api/gmail (servicios/web/src/gmail.js)
//   · Claves para agentes: un asistente o un programa usa la API o el MCP.
//     GET /api/claves · POST /api/claves {nombre, alcance} → {clave, datos}
//     POST /api/claves/<id>/revocar (servicios/web/src/modulos.js)

// Lo que puede una clave (servicios/web/src/modulos.js valida la lista). «Proponer»
// solo deja propuestas en la bandeja (propuestas.crear); las acepta la persona.
const ALCANCE_POR_PERMISO = {
  leer: ['leer'],
  proponer: ['leer', 'proponer'],
  escribir: ['leer', 'escribir'],
};

async function pedir(ruta, opciones = {}) {
  const respuesta = await fetch(ruta, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...opciones,
  });
  let cuerpo = null;
  try { cuerpo = await respuesta.json(); } catch { /* sin cuerpo */ }
  if (!respuesta.ok) {
    const error = new Error(cuerpo?.error || `El servidor respondió ${respuesta.status}.`);
    error.estado = respuesta.status;
    throw error;
  }
  return cuerpo;
}

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const ENLACES = {
  id: 'enlaces',
  ruta: '/api/enlaces',
  titulo: 'Enlaces de acceso',
  intro: 'Un enlace personal deja que alguien del equipo entre a consultar los proyectos, el plan y el calendario, sin poder cambiar nada. Envíaselo solo a esa persona.',
  noConfigurado: 'Los enlaces personales todavía no están activados en el servidor.',
  campoNombre: 'Para quién es',
  ejemploNombre: 'Por ejemplo: Ana, campo',
  conCorreo: true,
  crear: 'Crear enlace',
  queCopiar: 'enlace',
  copiar: 'Copiar enlace',
  vacio: 'Todavía no hay enlaces activos.',
  listaEtiqueta: 'Enlaces activos',
  cuerpo: ({ nombre, correo }) => ({ nombre, correo: correo || undefined }),
  leerLista: (r) => r.enlaces ?? [],
  leerNuevo: (r, nombre) => ({ valor: r.url, nombre: r.enlace?.nombre ?? nombre }),
  activo: (e) => !e.revocado,
  detalle: (e) => [e.editor ? 'Puede editar' : 'Solo consulta', e.correo, e.creado && `creado el ${fecha(e.creado)}`].filter(Boolean).join(', '),
};

const CLAVES = {
  id: 'claves',
  ruta: '/api/claves',
  titulo: 'Claves para agentes',
  intro: 'Una clave deja que un asistente o un programa consulte tus proyectos (o también los cambie) por la API o el MCP. Créala con un nombre que diga dónde la usarás.',
  campoNombre: 'Nombre de la clave',
  ejemploNombre: 'Por ejemplo: Claude en el iPhone',
  conEscritura: true,
  crear: 'Crear clave',
  queCopiar: 'clave',
  copiar: 'Copiar clave',
  vacio: 'Todavía no hay claves activas.',
  listaEtiqueta: 'Claves activas',
  nota: 'Cómo conectar un agente: docs/tecnico/api.md del repositorio.',
  cuerpo: ({ nombre, permiso }) => ({ nombre, alcance: ALCANCE_POR_PERMISO[permiso] ?? ['leer'] }),
  leerLista: (r) => r.claves ?? [],
  leerNuevo: (r, nombre) => ({ valor: r.clave, nombre: r.datos?.nombre ?? nombre }),
  activo: (c) => !c.revocada,
  detalle: (c) => [
    (c.alcance ?? []).includes('escribir') ? 'Consulta y cambia'
      : (c.alcance ?? []).includes('proponer') ? 'Consulta y deja propuestas' : 'Solo consulta',
    c.creadaEn && `creada el ${fecha(c.creadaEn)}`,
  ].filter(Boolean).join(', '),
};

function SeccionAcceso({ tipo }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState(null);
  const [apagado, setApagado] = useState(false);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [permiso, setPermiso] = useState('leer');
  const [nuevo, setNuevo] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [porRevocar, setPorRevocar] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setLista(tipo.leerLista(await pedir(tipo.ruta)));
      setError(null);
    } catch (e) {
      if (e.estado === 404 && tipo.noConfigurado) setApagado(true);
      else setError(e.message);
    }
  }, [tipo]);
  useEffect(() => { cargar(); }, [cargar]);

  const crear = async (event) => {
    event.preventDefault();
    const limpio = nombre.trim();
    if (!limpio || ocupado) return;
    setOcupado(true);
    try {
      const r = await pedir(tipo.ruta, { method: 'POST', body: JSON.stringify(tipo.cuerpo({ nombre: limpio, correo: correo.trim(), permiso })) });
      setNuevo(tipo.leerNuevo(r, limpio));
      setCopiado(false);
      setNombre('');
      setCorreo('');
      setPermiso('leer');
      await cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  const revocar = async (id) => {
    setOcupado(true);
    try {
      await pedir(`${tipo.ruta}/${encodeURIComponent(id)}/revocar`, { method: 'POST' });
      setPorRevocar(null);
      await cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(nuevo.valor);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  const tituloId = `accesos-${tipo.id}-titulo`;
  const activos = (lista ?? []).filter(tipo.activo);

  return (
    <section className="accesos" aria-labelledby={tituloId}>
      <h3 id={tituloId} className="accesos-titulo">{tipo.titulo}</h3>
      <p className="accesos-intro">{tipo.intro}</p>

      {apagado ? (
        <p className="accesos-vacio">{tipo.noConfigurado}</p>
      ) : (
        <>
          {nuevo && (
            <div className="accesos-nueva" role="status">
              <strong>{tipo.queCopiar === 'enlace' ? 'Enlace' : 'Clave'} "{nuevo.nombre}": cópialo ahora, no se vuelve a mostrar</strong>
              <code className="accesos-codigo">{nuevo.valor}</code>
              <span className="accesos-acciones">
                <Button label={copiado ? 'Copiado' : tipo.copiar} variant="primary" size="sm" onClick={copiar} />
                <Button label="Listo" variant="ghost" size="sm" onClick={() => setNuevo(null)} />
              </span>
            </div>
          )}

          <form className="accesos-form" onSubmit={crear}>
            <label className="field">
              <span>{tipo.campoNombre}</span>
              <input
                className="input"
                value={nombre}
                maxLength={80}
                placeholder={tipo.ejemploNombre}
                onChange={(event) => setNombre(event.target.value)}
              />
            </label>
            {tipo.conCorreo && (
              <label className="field">
                <span>Correo (opcional, para reconocerlo en la lista)</span>
                <input
                  className="input"
                  type="email"
                  value={correo}
                  maxLength={120}
                  onChange={(event) => setCorreo(event.target.value)}
                />
              </label>
            )}
            {tipo.conEscritura && (
              <label className="field">
                <span>Qué puede hacer</span>
                <select className="input" value={permiso} onChange={(event) => setPermiso(event.target.value)}>
                  <option value="leer">Solo consultar</option>
                  <option value="proponer">Consultar y dejar propuestas en la bandeja</option>
                  <option value="escribir">Consultar y hacer cambios</option>
                </select>
              </label>
            )}
            <Button label={tipo.crear} variant="secondary" size="sm" type="submit" isDisabled={!nombre.trim() || ocupado} />
          </form>

          {error && <p className="accesos-error" role="alert">{error}</p>}

          {lista && (
            activos.length === 0 ? (
              <p className="accesos-vacio">{tipo.vacio}</p>
            ) : (
              <ul className="accesos-lista" aria-label={tipo.listaEtiqueta}>
                {activos.map((item) => (
                  <li key={item.id} className="accesos-fila">
                    <span className="accesos-dato">
                      <strong>{item.nombre}</strong>
                      <small>{tipo.detalle(item)}</small>
                    </span>
                    {porRevocar === item.id ? (
                      <span className="accesos-acciones">
                        <Button label="Revocar ya" variant="destructive" size="sm" isDisabled={ocupado} onClick={() => revocar(item.id)} />
                        <Button label="Cancelar" variant="ghost" size="sm" onClick={() => setPorRevocar(null)} />
                      </span>
                    ) : (
                      <Button label="Revocar" variant="ghost" size="sm" onClick={() => setPorRevocar(item.id)} />
                    )}
                  </li>
                ))}
              </ul>
            )
          )}
        </>
      )}
      {tipo.nota && <small className="accesos-nota">{tipo.nota}</small>}
    </section>
  );
}

const ROL = { coordinacion: 'Coordinación', equipo: 'Equipo' };

// Una fila por persona: sus sesiones abiertas con Google y un botón para
// cerrarlas todas. Sin «Entrar con Google» configurado no se muestra.
function SesionesGoogle() {
  const [sesiones, setSesiones] = useState(null);
  const [error, setError] = useState(null);
  const [apagado, setApagado] = useState(false);
  const [porCerrar, setPorCerrar] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setSesiones((await pedir('/api/sesiones')).sesiones ?? []);
      setError(null);
    } catch (e) {
      if (e.estado === 404) setApagado(true);
      else setError(e.message);
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const cerrar = async (correo) => {
    setOcupado(true);
    try {
      await pedir('/api/sesiones/cerrar', { method: 'POST', body: JSON.stringify({ correo }) });
      setPorCerrar(null);
      await cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  if (apagado) return null;
  const personas = [];
  for (const s of sesiones ?? []) {
    const persona = personas.find((p) => p.correo === s.correo);
    if (persona) {
      persona.sesiones.push(s);
    } else {
      personas.push({ correo: s.correo, nombre: s.nombre, rol: s.rol, conAcceso: s.conAcceso, sesiones: [s] });
    }
  }
  const detalle = (p) => {
    const ultima = p.sesiones.map((s) => s.creada).sort().at(-1);
    return [
      p.conAcceso ? ROL[p.rol] : 'Ya no tiene acceso',
      p.sesiones.length === 1 ? '1 sesión abierta' : `${p.sesiones.length} sesiones abiertas`,
      ultima && `la última desde el ${fecha(ultima)}`,
    ].filter(Boolean).join(', ');
  };

  return (
    <section className="accesos" aria-labelledby="accesos-sesiones-titulo">
      <h3 id="accesos-sesiones-titulo" className="accesos-titulo">Sesiones con Google</h3>
      <p className="accesos-intro">
        Quién entró con su cuenta de Google y en cuántos aparatos sigue abierta. Si alguien pierde el celular o deja el
        equipo, cierra sus sesiones: tendrá que volver a entrar. Para quitarle el acceso del todo, retírala del equipo.
      </p>
      {error && <p className="accesos-error" role="alert">{error}</p>}
      {sesiones && (
        personas.length === 0 ? (
          <p className="accesos-vacio">Nadie tiene una sesión abierta con Google.</p>
        ) : (
          <ul className="accesos-lista" aria-label="Sesiones abiertas por persona">
            {personas.map((p) => (
              <li key={p.correo} className="accesos-fila">
                <span className="accesos-dato">
                  <strong>{p.nombre || p.correo}</strong>
                  <small>{[p.nombre && p.correo, detalle(p)].filter(Boolean).join(', ')}</small>
                </span>
                {porCerrar === p.correo ? (
                  <span className="accesos-acciones">
                    <Button label="Cerrar ya" variant="destructive" size="sm" isDisabled={ocupado} onClick={() => cerrar(p.correo)} />
                    <Button label="Cancelar" variant="ghost" size="sm" onClick={() => setPorCerrar(null)} />
                  </span>
                ) : (
                  <Button label={p.sesiones.length === 1 ? 'Cerrar sesión' : 'Cerrar todas'} variant="ghost" size="sm" onClick={() => setPorCerrar(p.correo)} />
                )}
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}

// Google Drive: con qué cuenta lee la app las carpetas de los proyectos.
// «Conectar Drive» lleva a Google y vuelve; la app solo ve nombres, carpetas,
// fechas y enlaces, nunca el contenido. Si el servidor no tiene el cliente de
// Google configurado, lo dice en una línea.
function ConexionDrive() {
  const [estado, setEstado] = useState(null);
  const [error, setError] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [porDesconectar, setPorDesconectar] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setEstado(await pedir('/api/drive'));
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const conectar = async () => {
    setOcupado(true);
    try {
      const { url } = await pedir('/api/drive/conectar', { method: 'POST', body: '{}' });
      window.location.assign(url);
    } catch (e) {
      setError(e.message);
      setOcupado(false);
    }
  };
  const quitar = async () => {
    setOcupado(true);
    try {
      await pedir('/api/drive/desconectar', { method: 'POST', body: '{}' });
      setPorDesconectar(false);
      await cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  if (!estado && !error) return null;
  const desdeLaApp = Boolean(estado?.desdeLaApp);
  let linea;
  if (estado?.conectado && estado.modo === 'cuenta_servicio') linea = `Conectado con la cuenta de servicio ${estado.correo}. Se cambia en el servidor.`;
  else if (estado?.conectado && desdeLaApp) linea = `Conectado${estado.cuenta ? ` con ${estado.cuenta}` : ''}${estado.conectadaEl ? ` desde el ${fecha(estado.conectadaEl)}` : ''}.`;
  else if (estado?.conectado) linea = 'Conectado con tu cuenta, configurada en el servidor.';
  else if (estado?.puedeConectar) linea = 'Todavía no está conectado.';
  else linea = 'Para conectarlo falta configurar el cliente de Google en el servidor (ver la guía de Google).';

  return (
    <section className="accesos" aria-labelledby="accesos-drive-titulo">
      <h3 id="accesos-drive-titulo" className="accesos-titulo">Google Drive</h3>
      <p className="accesos-intro">
        La app lee la carpeta de Drive de cada proyecto para ordenar sus archivos. Solo ve nombres, carpetas, fechas y
        enlaces; nunca abre el contenido. Conecta la cuenta que ve las carpetas de los proyectos.
      </p>
      {error && <p className="accesos-error" role="alert">{error}</p>}
      {estado && (
        <div className="accesos-fila">
          <span className="accesos-dato">
            <strong>{estado.conectado ? 'Drive conectado' : 'Drive sin conectar'}</strong>
            <small>{linea}</small>
          </span>
          {estado.puedeConectar && (
            porDesconectar ? (
              <span className="accesos-acciones">
                <Button label="Desconectar ya" variant="destructive" size="sm" isDisabled={ocupado} onClick={quitar} />
                <Button label="Cancelar" variant="ghost" size="sm" onClick={() => setPorDesconectar(false)} />
              </span>
            ) : (
              <span className="accesos-acciones">
                <Button
                  label={desdeLaApp ? 'Cambiar de cuenta' : 'Conectar Drive'}
                  variant={desdeLaApp ? 'ghost' : 'primary'}
                  size="sm"
                  isDisabled={ocupado}
                  onClick={conectar}
                />
                {desdeLaApp && <Button label="Desconectar" variant="ghost" size="sm" onClick={() => setPorDesconectar(true)} />}
              </span>
            )
          )}
        </div>
      )}
    </section>
  );
}

const CALENDARIO = {
  id: 'calendario',
  ruta: '/api/calendario',
  titulo: 'Google Calendar y Meet',
  intro: 'Al agendar una reunión, la app crea el evento en este calendario con su enlace de Meet y Google envía la invitación a quienes elijas. Si cambias la hora o la quitas, Google les avisa.',
  nombre: 'Calendar',
  conectar: 'Conectar Google Calendar',
  sinConectar: 'Todavía no está conectado. Sin conectar, cada reunión se puede abrir en Google Calendar ya llena.',
};

const GMAIL = {
  id: 'gmail',
  ruta: '/api/gmail',
  titulo: 'Gmail',
  intro: 'Los recordatorios del chat y las entregas que devuelves también llegan por correo, desde esta cuenta. La app solo puede enviar; no lee tus correos.',
  nombre: 'Gmail',
  conectar: 'Conectar Gmail',
  sinConectar: 'Todavía no está conectado. Los recordatorios y las entregas devueltas solo se ven en la app.',
};

// Una cuenta de Google con un solo permiso (Calendar o Gmail). Mismo gesto que Drive.
function ConexionGoogle({ tipo }) {
  const [estado, setEstado] = useState(null);
  const [error, setError] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [porDesconectar, setPorDesconectar] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setEstado(await pedir(tipo.ruta));
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [tipo]);
  useEffect(() => { cargar(); }, [cargar]);

  const conectar = async () => {
    setOcupado(true);
    try {
      const { url } = await pedir(`${tipo.ruta}/conectar`, { method: 'POST', body: '{}' });
      window.location.assign(url);
    } catch (e) {
      setError(e.message);
      setOcupado(false);
    }
  };
  const quitar = async () => {
    setOcupado(true);
    try {
      await pedir(`${tipo.ruta}/desconectar`, { method: 'POST', body: '{}' });
      setPorDesconectar(false);
      await cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  if (!estado && !error) return null;
  let linea;
  if (estado?.conectado) linea = `Conectado${estado.cuenta ? ` con ${estado.cuenta}` : ''}${estado.conectadaEl ? ` desde el ${fecha(estado.conectadaEl)}` : ''}.`;
  else if (estado?.puedeConectar) linea = tipo.sinConectar;
  else linea = 'Para conectarlo falta configurar el cliente de Google en el servidor (ver la guía de Google).';

  return (
    <section className="accesos" aria-labelledby={`accesos-${tipo.id}-titulo`}>
      <h3 id={`accesos-${tipo.id}-titulo`} className="accesos-titulo">{tipo.titulo}</h3>
      <p className="accesos-intro">{tipo.intro}</p>
      {error && <p className="accesos-error" role="alert">{error}</p>}
      {estado && (
        <div className="accesos-fila">
          <span className="accesos-dato">
            <strong>{tipo.nombre} {estado.conectado ? 'conectado' : 'sin conectar'}</strong>
            <small>{linea}</small>
          </span>
          {estado.puedeConectar && (
            porDesconectar ? (
              <span className="accesos-acciones">
                <Button label="Desconectar ya" variant="destructive" size="sm" isDisabled={ocupado} onClick={quitar} />
                <Button label="Cancelar" variant="ghost" size="sm" onClick={() => setPorDesconectar(false)} />
              </span>
            ) : (
              <span className="accesos-acciones">
                <Button
                  label={estado.conectado ? 'Cambiar de cuenta' : tipo.conectar}
                  variant={estado.conectado ? 'ghost' : 'primary'}
                  size="sm"
                  isDisabled={ocupado}
                  onClick={conectar}
                />
                {estado.conectado && <Button label="Desconectar" variant="ghost" size="sm" onClick={() => setPorDesconectar(true)} />}
              </span>
            )
          )}
        </div>
      )}
    </section>
  );
}

export default function AccesosNube() {
  return (
    <>
      <SesionesGoogle />
      <ConexionDrive />
      <ConexionGoogle tipo={CALENDARIO} />
      <ConexionGoogle tipo={GMAIL} />
      <SeccionAcceso tipo={ENLACES} />
      <SeccionAcceso tipo={CLAVES} />
    </>
  );
}
