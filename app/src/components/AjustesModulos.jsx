import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import AppDialogHeader from './AppDialogHeader.jsx';
import { IconAjustes } from '../lib/icons.js';
import { leerEspacio } from '../lib/espacio.js';
import { MODULOS_OPCIONALES, cambiarModulo, moduloActivo } from '../lib/modulos.js';
import AccesosNube from './AccesosNube.jsx';
import ServidorEscritorio from './ServidorEscritorio.jsx';
import './ajustes-modulos.css';

// Enlaces del equipo y claves de API viven en el Worker: solo en la app web.
const EN_LA_NUBE = import.meta.env.VITE_BACKEND === 'nube';
// La conexión con el servidor: solo en la app de escritorio.
const EN_ESCRITORIO = !EN_LA_NUBE && typeof window !== 'undefined' && Boolean(window.arttracker?.servidor);

// Ajustes › Módulos (núcleo simple). El núcleo (proyectos, plan, entregables,
// notas y calendario) siempre está; lo demás se enciende aquí. Apagar oculta
// el módulo del menú y sus alertas, y no borra ni cambia sus datos.
export default function AjustesModulos({ data, mutate, onCerrar, onCatalogos, onEspacio, soloLectura = false, accesoAbierto = false }) {
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-catalog)">
      <AppDialogHeader
        title="Ajustes"
        subtitle={EN_LA_NUBE && !soloLectura ? "Módulos que usas y accesos a la app web" : "Módulos que usas"}
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo form-stack">
        {accesoAbierto && (
          <div className="ajustes-acceso-abierto" role="status">
            <strong>Acceso abierto</strong>
            <span>Quien tenga la dirección de la app web puede ver y editar. Es temporal: ciérralo antes de subir datos de clientes.</span>
          </div>
        )}
        {/* Ajustes del espacio (tanda 3; arriba desde el 18 dic: el dueño no lo
            encontraba entre Catálogos y los accesos). Solo coordinación. */}
        {!soloLectura && onEspacio && (
          <section className="ajustes-espacio-entrada" aria-label="Ajustes del espacio">
            <IconAjustes className="ajustes-espacio-entrada-icono" aria-hidden="true" />
            <span className="ajustes-catalogos-texto">
              <strong>Ajustes del espacio</strong>
              <span>Acceso del equipo, organización, horario, tipos y plantillas.</span>
              <span className="ajustes-espacio-entrada-estado" data-abierta={leerEspacio(data).equipoAbierto}>
                {leerEspacio(data).equipoAbierto ? 'Abierta al equipo' : 'Cerrada al equipo'}
              </span>
            </span>
            <Button label="Abrir" variant="primary" onClick={onEspacio} />
          </section>
        )}
        <p className="ajustes-modulos-intro">
          Proyectos, plan, entregables, notas y calendario siempre están. Enciende solo lo que
          uses: lo apagado sale del menú y deja de avisar, y sus datos se conservan tal cual.
        </p>
        <ul className="ajustes-modulos-lista">
          {MODULOS_OPCIONALES.map((modulo) => (
            <li key={modulo.id} className="ajustes-modulos-fila">
              <Switch
                label={modulo.titulo}
                value={moduloActivo(data.ajustes, modulo.id)}
                isDisabled={soloLectura}
                onChange={(valor) => mutate(cambiarModulo(modulo.id, valor))}
              />
              <span className="ajustes-modulos-detalle">{modulo.descripcion}</span>
            </li>
          ))}
        </ul>
        {/* Catálogos (dueño, 13 dic): cambiar una categoría o un estado toca
            todos los proyectos, así que no está a un toque. Vive aquí, detrás
            de un botón, y solo en iPad y PC; en el iPhone se explica dónde. */}
        {!soloLectura && onCatalogos && (
          <section className="ajustes-catalogos" aria-label="Catálogos">
            <div className="ajustes-catalogos-texto">
              <strong>Catálogos</strong>
              <span>Las categorías de estudio y los estados de proyecto, con su nombre y su color. Un cambio aquí se ve en todos los proyectos.</span>
              <span className="ajustes-catalogos-telefono">Se editan desde el iPad o el computador.</span>
            </div>
            <Button className="ajustes-catalogos-boton" label="Editar catálogos" variant="secondary" onClick={onCatalogos} />
          </section>
        )}
        {EN_LA_NUBE && !soloLectura && <AccesosNube />}
        {EN_ESCRITORIO && <ServidorEscritorio />}
        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
