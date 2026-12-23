import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import AppDialogHeader from './AppDialogHeader.jsx';
import { MarcaTono } from './Piezas.jsx';
import { ViewSwitch } from './ui.jsx';
import {
  IconAjustes, IconCatalogos, IconEquipo, IconSecCierre, IconSecCierreDia, IconSecIndicadores,
  IconSecPresupuesto, IconSecRiesgos, IconSiguiente, IconTema, IconTemaClaro, IconTemaOscuro,
} from '../lib/icons.js';
import { leerEspacio } from '../lib/espacio.js';
import { MODULOS_OPCIONALES, cambiarModulo, moduloActivo } from '../lib/modulos.js';
import AccesosNube from './AccesosNube.jsx';
import ServidorEscritorio from './ServidorEscritorio.jsx';
import './ajustes-modulos.css';

// Enlaces del equipo y claves de API viven en el Worker: solo en la app web.
const EN_LA_NUBE = import.meta.env.VITE_BACKEND === 'nube';
// La conexión con el servidor: solo en la app de escritorio.
const EN_ESCRITORIO = !EN_LA_NUBE && typeof window !== 'undefined' && Boolean(window.arttracker?.servidor);

const ICONO_MODULO = {
  presupuesto: IconSecPresupuesto,
  riesgos: IconSecRiesgos,
  indicadores: IconSecIndicadores,
  equipo: IconEquipo,
  'cierre-dia': IconSecCierreDia,
  cierre: IconSecCierre,
};
const TEMAS = [
  { id: 'light', label: 'Claro', Icon: IconTemaClaro },
  { id: 'dark', label: 'Oscuro', Icon: IconTemaOscuro },
];

// Una fila de Ajustes: marca, nombre, detalle corto y su control a la derecha.
// Con `onClick`, la fila entera es el botón y lleva a otra pantalla.
function Fila({ Icon, apagada = false, titulo, detalle, estado, control, onClick, className = '' }) {
  const Caja = onClick ? 'button' : 'div';
  return (
    <Caja className={`ajustes-fila ${className}`.trim()} {...(onClick ? { type: 'button', onClick } : {})}>
      <MarcaTono Icon={Icon} apagada={apagada} />
      <span className="ajustes-fila-cuerpo">
        <span className="ajustes-fila-texto">
          <strong>{titulo}</strong>
          {detalle && <span>{detalle}</span>}
        </span>
        {estado}
      </span>
      {control ?? <IconSiguiente className="ajustes-fila-ir" aria-hidden="true" />}
    </Caja>
  );
}

// Ajustes: apariencia, el espacio, los catálogos y los módulos opcionales. El
// núcleo (proyectos, plan, entregables, notas y calendario) siempre está; lo
// demás se enciende aquí. Apagar oculta el módulo del menú y sus alertas, y no
// borra ni cambia sus datos.
export default function AjustesModulos({
  data, mutate, onCerrar, onCatalogos, onEspacio, soloLectura = false, accesoAbierto = false, tema = 'light', onCambiarTema,
}) {
  const abierta = leerEspacio(data).equipoAbierto;
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-wide)">
      <AppDialogHeader title="Ajustes" onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo form-stack ajustes">
        {accesoAbierto && (
          <div className="ajustes-acceso-abierto" role="status">
            <strong>Acceso abierto</strong>
            <span>Quien tenga la dirección de la app web puede ver y editar. Es temporal: ciérralo antes de subir datos de clientes.</span>
          </div>
        )}
        <section className="ajustes-grupo" aria-label="General" tabIndex={-1} data-autofocus>
          {onCambiarTema && (
            <Fila
              Icon={IconTema}
              titulo="Apariencia"
              control={<ViewSwitch label="Apariencia" options={TEMAS} value={tema} onChange={onCambiarTema} />}
            />
          )}
          {/* Ajustes del espacio (tanda 3; arriba desde el 18 dic: el dueño no lo
              encontraba entre Catálogos y los accesos). Solo coordinación. */}
          {!soloLectura && onEspacio && (
            <Fila
              Icon={IconAjustes}
              titulo="Ajustes del espacio"
              detalle="Equipo, organización, horario y plantillas"
              estado={<span className="ajustes-estado" data-abierta={abierta}>{abierta ? 'Abierta al equipo' : 'Cerrada al equipo'}</span>}
              onClick={onEspacio}
            />
          )}
          {/* Catálogos (dueño, 13 dic): cambiar una categoría o un estado toca
              todos los proyectos, así que no está a un toque. Vive aquí y solo
              en iPad y PC; el teléfono oculta la fila. */}
          {!soloLectura && onCatalogos && (
            <Fila
              className="ajustes-catalogos-boton"
              Icon={IconCatalogos}
              titulo="Catálogos"
              detalle="Categorías de estudio y estados, para todos los proyectos"
              onClick={onCatalogos}
            />
          )}
        </section>
        <section className="ajustes-seccion" aria-labelledby="ajustes-modulos-titulo">
          <h3 id="ajustes-modulos-titulo">Secciones opcionales</h3>
          <div className="ajustes-grupo ajustes-grupo--doble">
            {MODULOS_OPCIONALES.map((modulo) => {
              const encendido = moduloActivo(data.ajustes, modulo.id);
              return (
                <Fila
                  key={modulo.id}
                  Icon={ICONO_MODULO[modulo.id] ?? IconAjustes}
                  apagada={!encendido}
                  titulo={modulo.titulo}
                  detalle={modulo.descripcion}
                  control={(
                    <Switch
                      label={modulo.titulo}
                      isLabelHidden
                      value={encendido}
                      isDisabled={soloLectura}
                      onChange={(valor) => mutate(cambiarModulo(modulo.id, valor))}
                    />
                  )}
                />
              );
            })}
          </div>
          <p className="ajustes-nota">Al apagar una, sale del menú y sus datos se conservan.</p>
        </section>
        {EN_LA_NUBE && !soloLectura && <AccesosNube />}
        {EN_ESCRITORIO && <ServidorEscritorio />}
        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
