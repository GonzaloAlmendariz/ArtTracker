// Opción de lista como tarjeta: una marca con color que significa algo (el
// chip del proyecto, el avatar con el color del cargo, la barra de macro o
// micro del cronograma, el nivel en la escala de riesgo) + el nombre y, debajo,
// su detalle. Reemplaza las etiquetas unidas con «—» o «·» (pedido del dueño,
// 27 sep 2026). El botón de la lista muestra solo el nombre.
import IconoProyecto from './IconoProyecto.jsx';
import { MarcaAusencia } from './AusenciaDe.jsx';
import { Avatar } from './ui.jsx';
import { ROL_LABEL } from '../lib/domain.js';
import { tramosDeCoincidencia } from '../lib/buscar.js';
import './opcion-tarjeta.css';

export function opcionProyecto(proyecto) {
  return { value: proyecto.id, label: proyecto.nombre, detalle: proyecto.codigo, marca: 'proyecto', proyecto };
}

export function opcionPersona(persona, detalle = ROL_LABEL[persona.rol] ?? 'Cargo por confirmar') {
  return { value: persona.id, label: persona.nombre, detalle, marca: 'persona', persona };
}

export function opcionActividad(tipo, value, nombre) {
  return { value, label: nombre, detalle: tipo === 'macro' ? 'Macro' : 'Micro', marca: tipo };
}

export function MarcaOpcion({ opcion }) {
  if (opcion?.Icon) return <opcion.Icon className="opcion-marca-icono" data-accion={opcion.accion || undefined} />;
  if (!opcion?.marca) return null;
  if (opcion.marca === 'proyecto' && opcion.proyecto) return <IconoProyecto proyecto={opcion.proyecto} size="compacto" />;
  if (opcion.marca === 'persona' && opcion.persona) return <Avatar resp={opcion.persona} title="" />;
  if (opcion.marca === 'macro' || opcion.marca === 'micro') {
    return <span className="opcion-marca-actividad" data-tipo={opcion.marca} aria-hidden="true"><i /></span>;
  }
  return null;
}

// `consulta`: lo escrito en el buscador; marca en el nombre lo que coincide.
export function OpcionTarjeta({ opcion, consulta = '' }) {
  const nombre = opcion.label ?? opcion.value;
  return (
    <span className="opcion-tarjeta">
      <span className="opcion-tarjeta-marca" aria-hidden="true"><MarcaOpcion opcion={opcion} /></span>
      <span className="opcion-tarjeta-texto">
        <span className="opcion-tarjeta-nombre">{consulta
          ? tramosDeCoincidencia(nombre, consulta).map((t, i) => (t.marca ? <mark key={i}>{t.texto}</mark> : t.texto))
          : nombre}</span>
        {opcion.detalle && <span className="opcion-tarjeta-detalle" data-tarde={opcion.tarde || undefined}>{opcion.detalle}</span>}
        {opcion.ausencia && <MarcaAusencia>{opcion.ausencia}</MarcaAusencia>}
      </span>
    </span>
  );
}

// Para `renderOption` de Selector y MultiSelector de Astryx.
export const renderOpcionTarjeta = (opcion) => <OpcionTarjeta opcion={opcion} />;

// Marca de la opción elegida, para el `startIcon` del botón de un Selector.
export function marcaElegida(opciones, valor) {
  const opcion = opciones.find((item) => item.value === valor);
  return opcion ? <MarcaOpcion opcion={opcion} /> : undefined;
}
