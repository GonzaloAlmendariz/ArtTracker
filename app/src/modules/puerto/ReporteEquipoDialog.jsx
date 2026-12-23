// Reporte del equipo: conectar el servicio web, encender el pedido diario y
// entregar a cada persona su enlace. Cada quien llena su reporte desde el
// celular o la computadora; ArtTracker lo trae al Cierre del día.
import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { Avatar, IconButton, abrirEnlace } from '../../components/ui.jsx';
import { ajustesCierreDia, personasDelCierre } from '../../lib/cierre-dia.js';
import { SERVICIO_REPORTE_PREDETERMINADO, ajustesReporteEquipo, enlaceDePersona, enlaceDelEquipo } from '../../lib/reporte-equipo.js';
import {
  conectarServicio, olvidarServicio, refrescarConexion, useEstadoReporte,
} from '../../lib/reporte-equipo-sync.js';
import { IconActualizar, IconCopiar } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';

const horaBonita = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'p. m.' : 'a. m.'}`;
};

function Conexion() {
  const conexion = useEstadoReporte();
  const [url, setUrl] = useState(SERVICIO_REPORTE_PREDETERMINADO);
  const [clave, setClave] = useState('');
  const [estado, setEstado] = useState({ enviando: false, error: '' });

  if (!conexion.disponible) {
    return <p className="reporte-nota">La conexión con el servicio funciona en la app de escritorio.</p>;
  }
  if (conexion.configurado) {
    return (
      <div className="reporte-conectado">
        <span>
          <strong>Conectado</strong>
          <small>{conexion.url}</small>
        </span>
        <button type="button" className="btn-ghost" onClick={() => olvidarServicio()}>Desconectar</button>
      </div>
    );
  }
  const conectar = async (event) => {
    event.preventDefault();
    setEstado({ enviando: true, error: '' });
    const res = await conectarServicio({ url, clave });
    setEstado({ enviando: false, error: res.ok ? '' : res.error });
    if (res.ok) { setUrl(SERVICIO_REPORTE_PREDETERMINADO); setClave(''); }
  };
  return (
    <form className="reporte-conectar" onSubmit={conectar}>
      {/* Qué es y por qué se pide, antes de los campos. */}
      <p className="reporte-nota">
        El equipo llena su reporte en una página web. Para publicar ahí las tareas de cada día y traer los reportes,
        ArtTracker se conecta una sola vez con ese servicio. La dirección ya está puesta. Falta la clave.
      </p>
      <label>
        <span>Dirección del servicio</span>
        <input className="input" type="url" autoComplete="off" spellCheck={false} value={url}
          placeholder="https://arttracker-reporte.tu-cuenta.workers.dev" onChange={(event) => setUrl(event.target.value)} />
      </label>
      <label>
        <span>Clave del servicio</span>
        <input className="input" type="password" autoComplete="off" spellCheck={false} value={clave}
          placeholder="Pega aquí la clave del servicio" onChange={(event) => setClave(event.target.value)} />
      </label>
      <small>La clave es la línea CLAVE_DUENO del archivo servicios/reporte-equipo/.dev.vars. Se pide una sola vez y queda guardada en el llavero de tu Mac.</small>
      {estado.error && <small className="field-error" role="alert">{estado.error}</small>}
      <button type="submit" className="btn-ghost" disabled={!url.trim() || !clave.trim() || estado.enviando}>
        {estado.enviando ? 'Conectando…' : 'Conectar'}
      </button>
    </form>
  );
}

export default function ReporteEquipoDialog({ data, mutate, onClose }) {
  const toast = useToast();
  const conexion = useEstadoReporte();
  const ajustes = ajustesReporteEquipo(data);
  const { activo, enlaces, equipo } = ajustes;
  const enlaceEquipo = equipo && conexion.configurado ? enlaceDelEquipo(conexion.url, equipo) : '';
  const { hora, sabado } = ajustesCierreDia(data);
  const personas = personasDelCierre(data);
  useEffect(() => { refrescarConexion(); }, []);

  const copiar = async (texto, aviso) => {
    try {
      await navigator.clipboard.writeText(texto);
      toast({ body: aviso, uniqueID: 'reporte-copiado' });
    } catch {
      toast({ body: 'No se pudo copiar. Selecciona el enlace y cópialo a mano.', uniqueID: 'reporte-copiado' });
    }
  };
  const mensajeGrupo = (enlace) => `Reporte diario del equipo: ${enlace}\n\n`
    + `Cada integrante abre el enlace desde su computadora, selecciona su nombre, registra el estado de sus tareas y confirma el envío. `
    + `Plazo: ${horaBonita(hora)} de cada día laborable.`;
  const mensajePara = (persona, enlace) => `Buenos días, ${persona.nombre.split(' ')[0]}. A partir de hoy, el reporte diario se registra en el siguiente enlace personal: ${enlace}\n\n`
    + `El plazo de envío es a las ${horaBonita(hora)} de cada día laborable. En el formulario se marcan los proyectos trabajados y el estado de cada tarea. `
    + 'Se recomienda abrirlo desde la computadora. El enlace es personal y no debe compartirse.';

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title="Reporte del equipo" onClose={onClose} />
      <div className="astryx-dialog-cuerpo form-stack reporte-equipo">
        <p className="reporte-nota">
          Cada integrante registra el estado de sus tareas, proyecto por proyecto, y confirma el envío. Con la app abierta al
          equipo, quien tiene correo lo llena en su espacio, con su propia cuenta. El enlace es para quien aún no tiene acceso.
          El plazo de envío es a las <strong>{horaBonita(hora)}</strong>. A esa hora llega el aviso con los reportes recibidos y pendientes.
        </p>

        <section className="reporte-bloque" aria-label="Servicio web">
          <h3 className="micro-label">Conexión con el formulario del equipo</h3>
          <Conexion />
        </section>

        <section className="reporte-bloque" aria-label="Pedido diario">
          <span className="reporte-interruptor">
            <Switch
              label="Pedir el reporte diario al equipo"
              value={activo}
              onChange={(valor) => mutate(mut.activarReporteEquipo(valor))}
            />
          </span>
          {activo && (
            <span className="reporte-interruptor">
              <Switch
                label="Todas las tareas son obligatorias"
                description="Apagado, cada persona puede enviar su reporte aunque le falten tareas por registrar."
                value={ajustes.obligatorio}
                onChange={(valor) => mutate(mut.exigirReporteCompleto(valor))}
              />
            </span>
          )}
        </section>

        {activo && (
          <section className="reporte-bloque" aria-label="Enlace del equipo">
            <h3 className="micro-label">Enlace del equipo</h3>
            <p className="reporte-nota">Un solo enlace para todos, por ejemplo en la descripción del grupo de WhatsApp. Al abrirlo, cada integrante selecciona su nombre.</p>
            {enlaceEquipo ? (
              <>
                <code className="reporte-enlace">{enlaceEquipo}</code>
                <span className="reporte-persona-acciones">
                  <Button label="Enviar por WhatsApp" variant="ghost" onClick={() => abrirEnlace(`https://wa.me/?text=${encodeURIComponent(mensajeGrupo(enlaceEquipo))}`)} />
                  <Button label="Copiar mensaje para el grupo" variant="ghost" onClick={() => copiar(mensajeGrupo(enlaceEquipo), 'Mensaje para el grupo copiado')} />
                  <IconButton label="Copiar solo el enlace del equipo" Icon={IconCopiar} onClick={() => copiar(enlaceEquipo, 'Enlace del equipo copiado')} />
                  <IconButton
                    label="Cambiar el enlace del equipo"
                    Icon={IconActualizar}
                    onClick={() => {
                      mutate(mut.renovarEnlaceEquipo());
                      toast({ body: 'El enlace anterior del equipo deja de funcionar. Actualiza el del grupo.', uniqueID: 'reporte-enlace' });
                    }}
                  />
                </span>
              </>
            ) : equipo
              ? <small className="reporte-nota">El enlace aparece al conectar el servicio.</small>
              : <button type="button" className="btn-ghost" onClick={() => mutate(mut.renovarEnlaceEquipo())}>Crear el enlace del equipo</button>}
          </section>
        )}

        {activo && (
          <section className="reporte-bloque" aria-label="Enlaces personales">
            <h3 className="micro-label">Enlaces personales y días de trabajo</h3>
            <ul className="reporte-personas">
              {personas.map((persona) => {
                const token = enlaces[persona.id];
                const enlace = token && conexion.configurado ? enlaceDePersona(conexion.url, token) : '';
                return (
                  <li key={persona.id}>
                    <span className="reporte-persona-nombre"><Avatar resp={persona} />{persona.nombre}</span>
                    <span className="reporte-persona-sabado">
                      <Switch
                        label="Trabaja los sábados"
                        value={sabado.includes(persona.id)}
                        onChange={(valor) => mutate(mut.marcarTrabajaSabado(persona.id, valor))}
                      />
                    </span>
                    {enlace ? (
                      <>
                        <code className="reporte-enlace">{enlace}</code>
                        <span className="reporte-persona-acciones">
                          {/* WhatsApp abre con el mensaje escrito; ahí se elige el contacto. */}
                          <Button label="Enviar por WhatsApp" variant="ghost" onClick={() => abrirEnlace(`https://wa.me/?text=${encodeURIComponent(mensajePara(persona, enlace))}`)} />
                          <Button label="Copiar mensaje" variant="ghost" onClick={() => copiar(mensajePara(persona, enlace), `Mensaje para ${persona.nombre} copiado`)} />
                          <IconButton label={`Copiar solo el enlace de ${persona.nombre}`} Icon={IconCopiar} onClick={() => copiar(enlace, `Enlace de ${persona.nombre} copiado`)} />
                          <IconButton
                            label={`Cambiar el enlace de ${persona.nombre}`}
                            Icon={IconActualizar}
                            onClick={() => {
                              mutate(mut.renovarEnlaceReporte(persona.id));
                              toast({ body: `El enlace anterior de ${persona.nombre} deja de funcionar. Envíale el nuevo.`, uniqueID: 'reporte-enlace' });
                            }}
                          />
                        </span>
                      </>
                    ) : (
                      token
                        ? <small className="reporte-nota">El enlace aparece al conectar el servicio.</small>
                        : <button type="button" className="btn-ghost" onClick={() => mutate(mut.renovarEnlaceReporte(persona.id))}>Darle un enlace</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="dialog-actions">
          <span style={{ flex: 1 }} />
          <Button label="Listo" variant="primary" onClick={onClose} />
        </div>
      </div>
    </Dialog>
  );
}
