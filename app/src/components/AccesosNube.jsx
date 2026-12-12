import { useCallback, useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import './accesos-nube.css';

// Ajustes › accesos de la app web (núcleo simple, dic 2026). Solo en la nube
// y solo para quien edita. Dos secciones con el mismo gesto: crear, copiar una
// vez (el servidor guarda solo la huella) y revocar.
//   · Enlaces de acceso: el equipo entra a consultar sin cuenta.
//     GET /api/enlaces · POST /api/enlaces {nombre, correo} → {enlace, url}
//     POST /api/enlaces/<id>/revocar (servicios/web/src/enlaces.js)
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
              <strong>{tipo.queCopiar === 'enlace' ? 'Enlace' : 'Clave'} «{nuevo.nombre}»: cópialo ahora, no se vuelve a mostrar</strong>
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

export default function AccesosNube() {
  return (
    <>
      <SeccionAcceso tipo={ENLACES} />
      <SeccionAcceso tipo={CLAVES} />
    </>
  );
}
